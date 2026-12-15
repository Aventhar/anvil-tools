/**
 * Fonts: imports font files into the vault and registers them with every window, so
 * any CSS can name them (layouts, styled symbols, the user's own snippets), and packs
 * them into font packages to take elsewhere.
 *
 * Moved here from Anvil-Layouts, which owned font import until Anvil-Tools took it
 * over; the font list, file reading and registering are the same code. A font is a
 * file in `<Anvil folder>/Fonts` plus an entry in this plugin's data.
 */

import { App, Component, normalizePath } from "obsidian";
import type { FontFamilySummary, FontToInstall, InstalledFonts } from "../kit";
import { Embedding, FONT_EXTENSIONS, FontEntry, FontInfo, FontLibrary, cleanFamily, isUsableFont, readFontInfo, sameBytes } from "../fonts/font-files";

const EMBEDDINGS: Embedding[] = ["installable", "editable", "preview", "restricted", "unknown"];
const isEmbedding = (value: unknown): value is Embedding => EMBEDDINGS.includes(value as Embedding);
import { ZipEntry, readZip, writeZip } from "../fonts/zip";
import { ANVIL_SUBFOLDERS, ToolContext, anvilSubfolder } from "./context";
import { ensureFolder, freePath, writeUnique } from "../vault-files";

export interface FontsData {
	entries: FontEntry[];
}

export function defaultFontsData(): FontsData {
	return { entries: [] };
}

/** The manifest inside a font package. */
export interface PackageManifest {
	format: "anvil-fonts";
	version: 1;
	fonts: Array<{ file: string; family: string; weight: string; style: FontEntry["style"]; embedding: FontEntry["embedding"] }>;
}

export const PACKAGE_MANIFEST = "fonts.json";

/** Families in the library, each with its faces, in name order. */
export function familiesOf(entries: FontEntry[]): Array<{ family: string; faces: FontEntry[] }> {
	const byFamily = new Map<string, FontEntry[]>();
	for (const entry of entries) {
		const faces = byFamily.get(entry.family) ?? [];
		faces.push(entry);
		byFamily.set(entry.family, faces);
	}
	return [...byFamily]
		.map(([family, faces]) => ({ family, faces }))
		.sort((a, b) => a.family.localeCompare(b.family));
}

/** Whether two entries are the same face: family (any case), weight and style. */
export function sameFace(a: Pick<FontEntry, "family" | "weight" | "style">, b: Pick<FontEntry, "family" | "weight" | "style">): boolean {
	return a.family.toLowerCase() === b.family.toLowerCase() && a.weight === b.weight && a.style === b.style;
}

const fileNameOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

const isFontFile = (name: string): boolean =>
	FONT_EXTENSIONS.includes(name.slice(name.lastIndexOf(".") + 1).toLowerCase());

/** The manifest and zip entries for a package of these faces, read from `read`. */
export function packageFiles(faces: FontEntry[], read: (path: string) => ArrayBuffer | null): ZipEntry[] {
	const used = new Set<string>();
	const files: ZipEntry[] = [];
	const manifest: PackageManifest = { format: "anvil-fonts", version: 1, fonts: [] };
	for (const face of faces) {
		const bytes = read(face.path);
		if (!bytes) continue;
		// Two faces from different folders may share a file name: number the second.
		let name = fileNameOf(face.path);
		for (let n = 2; used.has(name.toLowerCase()); n++) {
			const dot = fileNameOf(face.path).lastIndexOf(".");
			const base = fileNameOf(face.path);
			name = dot > 0 ? `${base.slice(0, dot)} ${n}${base.slice(dot)}` : `${base} ${n}`;
		}
		used.add(name.toLowerCase());
		const file = `Fonts/${name}`;
		files.push({ path: file, data: new Uint8Array(bytes) });
		manifest.fonts.push({ file, family: face.family, weight: face.weight, style: face.style, embedding: face.embedding });
	}
	files.unshift({ path: PACKAGE_MANIFEST, data: new TextEncoder().encode(JSON.stringify(manifest, null, "\t")) });
	return files;
}

/** The faces a package holds: from its manifest where it has one, else just its font files. */
export function readManifest(entries: ZipEntry[]): PackageManifest | null {
	const file = entries.find((e) => e.path === PACKAGE_MANIFEST);
	if (!file) return null;
	try {
		const parsed = JSON.parse(new TextDecoder().decode(file.data)) as Partial<PackageManifest>;
		if (parsed.format !== "anvil-fonts" || !Array.isArray(parsed.fonts)) return null;
		if (typeof parsed.version === "number" && parsed.version > 1) {
			throw new Error("This font package was made by a newer version of Anvil-Tools. Update it to import the package.");
		}
		return { format: "anvil-fonts", version: 1, fonts: parsed.fonts.filter((f) => f && typeof f.file === "string" && typeof f.family === "string") };
	} catch (error) {
		if (error instanceof Error && error.message.includes("newer version")) throw error;
		return null;
	}
}

export interface PackageResult {
	added: string[];
	/** Faces already in the library, the same file: nothing to do. */
	alreadyHad: number;
	/** Faces in the library under the same name but a different file: not imported. */
	conflicts: string[];
	/** Files that aren't fonts Obsidian can use. */
	unusable: string[];
}

/** How long the Anvil folder's name must stay put before fonts move to it. */
const MOVE_SETTLE_MS = 1500;

export class FontsModule extends Component {
	readonly library: FontLibrary;
	readonly app: App;
	private movingFrom: string | null = null;
	private moveTimer: number | undefined;

	constructor(private ctx: ToolContext) {
		super();
		this.app = ctx.app;
		this.library = new FontLibrary(ctx.app, () => this.entries());
	}

	entries(): FontEntry[] {
		return this.ctx.data().fonts.entries;
	}

	/** Where imported fonts are written. */
	folder(): string {
		return anvilSubfolder(this.ctx.data(), "fonts");
	}

	/** Where font packages are saved. */
	exportFolder(): string {
		return anvilSubfolder(this.ctx.data(), "exports");
	}

	families(): FontFamilySummary[] {
		return familiesOf(this.entries()).map(({ family, faces }) => ({
			family,
			faces: faces.map(({ weight, style }) => ({ weight, style })),
		}));
	}

	onload(): void {
		const { workspace, vault } = this.app;
		this.registerEvent(workspace.on("window-open", (_, win) => this.library.attach(win.document)));
		this.registerEvent(workspace.on("window-close", (_, win) => this.library.detach(win.document)));

		// Vault events fire for every file while the vault first loads, so they are only
		// listened to once that is over.
		workspace.onLayoutReady(async () => {
			this.library.attach(activeDocument);
			workspace.iterateAllLeaves((leaf) => this.library.attach(leaf.view.containerEl.doc));
			await this.library.reload();
			this.ctx.fontsChanged({});

			const isFont = (path: string): boolean => this.entries().some((font) => font.path === path);
			// Paths follow each rename at once; the files are reread once, after the burst:
			// moving a folder renames every file in it in turn.
			this.registerEvent(
				vault.on("rename", (file, oldPath) => {
					let changed = false;
					for (const font of this.entries()) {
						if (font.path === oldPath) font.path = file.path;
						else if (font.path.startsWith(`${oldPath}/`)) font.path = file.path + font.path.slice(oldPath.length);
						else continue;
						changed = true;
					}
					if (!changed) return;
					void this.ctx.save();
					this.library.scheduleReload();
				})
			);
			for (const event of ["create", "modify", "delete"] as const) {
				this.registerEvent(
					vault.on(event as "create", (file) => {
						if (isFont(file.path)) this.library.scheduleReload();
					})
				);
			}
		});
	}

	onunload(): void {
		window.clearTimeout(this.moveTimer);
		this.library.clear();
	}

	/**
	 * The Anvil folder moved from `fromRoot`: fonts in its Fonts folder move to the new
	 * one, after the typing stops. Fonts kept anywhere else stay where they are.
	 */
	anvilFolderMoved(fromRoot: string): void {
		this.movingFrom ??= normalizePath(`${fromRoot}/${ANVIL_SUBFOLDERS.fonts}`);
		window.clearTimeout(this.moveTimer);
		this.moveTimer = window.setTimeout(() => {
			const from = this.movingFrom;
			this.movingFrom = null;
			if (from) void this.moveFonts(from, this.folder());
		}, MOVE_SETTLE_MS);
	}

	private async moveFonts(from: string, to: string): Promise<void> {
		if (from === to) return;
		const moving = this.entries().filter((f) => f.path.startsWith(`${from}/`));
		if (moving.length === 0) return;
		await this.ensureFolder(to);
		for (const font of moving) {
			const file = this.app.vault.getFileByPath(font.path);
			if (!file) continue;
			// The rename listener updates the entry's path.
			await this.app.fileManager.renameFile(file, this.freePath(normalizePath(`${to}/${file.name}`)));
		}
		// The old folder goes if nothing else is in it.
		const old = this.app.vault.getFolderByPath(from);
		if (old && old.children.length === 0) await this.app.fileManager.trashFile(old);
	}

	/**
	 * Saves a font file into the vault and adds it to the library. A face the library
	 * already has is replaced in the library, its old file left where it is: the
	 * import dialog showed the name, and deleting a file isn't this function's call.
	 */
	async addFont(fileName: string, bytes: ArrayBuffer, info: FontInfo): Promise<{ entry: FontEntry; replaced: boolean }> {
		const path = await this.writeUnique(this.folder(), fileName, bytes);
		const entry: FontEntry = { ...info, path };
		const entries = this.entries();
		const index = entries.findIndex((f) => sameFace(f, info));
		if (index === -1) entries.push(entry);
		else entries[index] = entry;
		await this.ctx.save();
		return { entry, replaced: index !== -1 };
	}

	/** After fonts are added: reread them and say so. */
	async afterChange(renamed: Record<string, string> = {}): Promise<void> {
		await this.library.reload();
		this.ctx.fontsChanged(renamed);
	}

	/**
	 * Saves corrected names, weights and styles. Returns the families that no longer
	 * exist, each with the one it became, for plugins that name them to follow.
	 */
	async updateFonts(updates: Array<{ path: string; info: FontInfo }>): Promise<Record<string, string>> {
		const entries = this.entries();
		const before = new Set(entries.map((f) => f.family));
		const movedTo = new Map<string, string>();
		for (const { path, info } of updates) {
			const font = entries.find((f) => f.path === path);
			if (!font) continue;
			if (font.family !== info.family && !movedTo.has(font.family)) movedTo.set(font.family, info.family);
			Object.assign(font, info);
		}
		const after = new Set(entries.map((f) => f.family));
		const renamed: Record<string, string> = {};
		for (const [from, to] of movedTo) if (before.has(from) && !after.has(from)) renamed[from] = to;
		await this.ctx.save();
		await this.afterChange(renamed);
		return renamed;
	}

	/** Takes a family out of the library, its files going the way of any deleted file. */
	async removeFamily(family: string): Promise<void> {
		const fonts = this.ctx.data().fonts;
		const going = fonts.entries.filter((f) => f.family === family);
		fonts.entries = fonts.entries.filter((f) => f.family !== family);
		await this.ctx.save();
		for (const font of going) {
			const file = this.app.vault.getFileByPath(font.path);
			if (file) await this.app.fileManager.trashFile(file);
		}
		await this.afterChange();
	}

	/** Packs these families into a font package in the exports folder. Returns its path. */
	async exportPackage(families: string[]): Promise<string> {
		const wanted = new Set(families);
		const faces = this.entries().filter((f) => wanted.has(f.family));
		const files = packageFiles(faces, (path) => this.library.read(path));
		const zip = writeZip(files);
		const name = families.length === 1 ? `${families[0]} fonts.zip` : `Fonts ${new Date().toISOString().slice(0, 10)}.zip`;
		return this.writeUnique(this.exportFolder(), name, zip.slice().buffer);
	}

	/**
	 * Imports a font package. Faces the library has already are skipped; a face it has
	 * under the same name but from a different file is reported, never written over.
	 * A zip without a manifest is read file by file, each face from the font itself.
	 */
	async importPackage(bytes: ArrayBuffer): Promise<PackageResult> {
		const entries = await readZip(bytes);
		const manifest = readManifest(entries);
		const result: PackageResult = { added: [], alreadyHad: 0, conflicts: [], unusable: [] };
		const fonts = entries.filter((e) => isFontFile(e.path));
		for (const file of fonts) {
			const data = file.data.slice().buffer;
			const name = fileNameOf(file.path);
			const listed = manifest?.fonts.find((f) => f.file === file.path);
			const info: FontInfo = listed
				? { family: listed.family, weight: listed.weight, style: listed.style === "italic" ? "italic" : "normal", embedding: listed.embedding ?? "unknown" }
				: await readFontInfo(data, name);
			const outcome = await this.installFace(name, data, info);
			if (outcome === "unusable") result.unusable.push(name);
			else if (outcome === "same") result.alreadyHad++;
			else if (outcome === "kept") result.conflicts.push(`${info.family} (${name})`);
			else if (!result.added.includes(info.family)) result.added.push(info.family);
		}
		await this.ctx.save();
		await this.afterChange();
		return result;
	}

	/**
	 * Installs fonts handed over by another Anvil plugin (AnvilToolsApi.installFonts).
	 * The same rules as a package: never over a face already installed.
	 */
	async installFonts(fonts: FontToInstall[]): Promise<InstalledFonts> {
		const result: InstalledFonts = { added: [], kept: [], unusable: [] };
		for (const font of fonts) {
			const info: FontInfo = {
				family: cleanFamily(font.family) || "Imported font",
				weight: font.weight,
				style: font.style === "italic" ? "italic" : "normal",
				embedding: isEmbedding(font.embedding) ? font.embedding : "unknown",
			};
			const outcome = await this.installFace(fileNameOf(font.fileName) || `${info.family}.woff2`, font.data, info);
			if (outcome === "added" && !result.added.includes(info.family)) result.added.push(info.family);
			if (outcome === "kept" && !result.kept.includes(info.family)) result.kept.push(info.family);
			if (outcome === "unusable") result.unusable.push(font.fileName);
		}
		await this.ctx.save();
		await this.afterChange();
		return result;
	}

	/**
	 * One face, unless the library has it: "same" when it has this very file, "kept"
	 * when it has a different file under that name, which is left as it is.
	 */
	private async installFace(fileName: string, data: ArrayBuffer, info: FontInfo): Promise<"added" | "same" | "kept" | "unusable"> {
		if (!(await isUsableFont(data))) return "unusable";
		const have = this.entries().find((f) => sameFace(f, info));
		if (have) {
			const existing = this.library.read(have.path);
			return existing && sameBytes(existing, data) ? "same" : "kept";
		}
		const path = await this.writeUnique(this.folder(), fileName, data);
		this.entries().push({ ...info, path });
		return "added";
	}

	/** Writes a file into a folder, never over another. Returns its path. */
	async writeUnique(folder: string, fileName: string, bytes: ArrayBuffer): Promise<string> {
		return (await writeUnique(this.app, folder, fileName, bytes)).path;
	}

	private freePath(path: string): string {
		return freePath(this.app, path);
	}

	private ensureFolder(folder: string): Promise<void> {
		return ensureFolder(this.app, folder);
	}
}
