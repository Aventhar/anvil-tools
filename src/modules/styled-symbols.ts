/**
 * Inline glyphs: short text typed in a note, such as [2], shown as a symbol: a
 * character in a chosen font, an icon, a picture (SVG or raster), or the same text restyled.
 * Only shown, unless a rule says to replace as you type, so the note itself keeps
 * plain text that reads well anywhere, and switching the module off undoes it all.
 */

import { Component, MarkdownPostProcessor, MarkdownPreviewRenderer, MarkdownView, normalizePath } from "obsidian";
import { readZip } from "../fonts/zip";
import { libraryFiles, libraryName } from "../symbols/icon-library";
import { ensureFolder, writeUnique } from "../vault-files";
import { ANVIL_SUBFOLDERS, ToolContext, anvilSubfolder } from "./context";
import { familiesOf } from "./fonts";
import { ResourceUrl } from "../symbols/display";
import { AnvilSubfolder, GlyphListResult, isRaster, isVector } from "../kit";
import { glyphsOfFont } from "../symbols/font-source";
import { symbolsExtension } from "../symbols/live-preview";
import { symbolsPostProcessor } from "../symbols/reading";
import { RuleModalHost } from "../symbols/rule-modal";
import type { PaletteStore } from "../kit/palette-store";
import { SymbolRule, cleanRule } from "../symbols/rules";

const EXTENSION_ID = "styled-symbols";

export class StyledSymbolsModule extends Component implements RuleModalHost {
	readonly app;
	private readonly processor: MarkdownPostProcessor;
	/** The Anvil folder the picture folders are moving from, while its name is typed. */
	private movingFrom: string | null = null;
	private moveTimer: number | undefined;

	constructor(private ctx: ToolContext) {
		super();
		this.app = ctx.app;
		this.processor = symbolsPostProcessor(() => this.rules(), this.resourceUrl);
	}

	rules(): SymbolRule[] {
		return this.ctx.data().symbols.rules;
	}

	/** The suite's palette, offered by the glyph window's color fields. */
	get palette(): PaletteStore {
		return this.ctx.palette;
	}

	readonly resourceUrl: ResourceUrl = (path) => {
		const file = this.app.vault.getFileByPath(path);
		return file ? this.app.vault.getResourcePath(file) : null;
	};

	anvilFamilies(): string[] {
		return familiesOf(this.ctx.data().fonts.entries).map((f) => f.family);
	}

	glyphsOf(font: string, doc: Document): Promise<GlyphListResult> {
		return glyphsOfFont(this.app, font, this.ctx.data().fonts.entries, doc);
	}

	vectorsFolder(): string {
		return anvilSubfolder(this.ctx.data(), "vectors");
	}

	rasterFolder(): string {
		return anvilSubfolder(this.ctx.data(), "raster");
	}

	onload(): void {
		MarkdownPreviewRenderer.registerPostProcessor(this.processor);
		this.redraw();
		// A picture renamed: the rules showing it follow.
		this.registerEvent(
			this.app.vault.on("rename", (file, oldPath) => {
				let changed = false;
				for (const rule of this.rules()) {
					if (rule.source === "svg" && rule.show === oldPath) {
						rule.show = file.path;
						changed = true;
					}
				}
				if (changed) void this.ctx.save().then(() => this.redraw());
			})
		);
	}

	onunload(): void {
		window.clearTimeout(this.moveTimer);
		MarkdownPreviewRenderer.unregisterPostProcessor(this.processor);
		this.ctx.setEditorExtension(EXTENSION_ID, null);
		this.rerenderReading();
	}

	async saveRule(rule: SymbolRule): Promise<void> {
		const rules = this.rules();
		const clean = cleanRule(rule, rule.id);
		const index = rules.findIndex((r) => r.id === rule.id);
		if (index === -1) rules.push(clean);
		else rules[index] = clean;
		await this.ctx.save();
		this.redraw();
		this.ctx.settingsChanged();
	}

	/** Adds rules, already made clean and given ids of their own. */
	async addRules(rules: SymbolRule[]): Promise<void> {
		this.rules().push(...rules);
		await this.ctx.save();
		this.redraw();
		this.ctx.settingsChanged();
	}

	async deleteRule(id: string): Promise<void> {
		const settings = this.ctx.data().symbols;
		settings.rules = settings.rules.filter((r) => r.id !== id);
		await this.ctx.save();
		this.redraw();
		this.ctx.settingsChanged();
	}

	/**
	 * The Anvil folder moved from `fromRoot`: its Vectors and Raster folders follow,
	 * after the typing stops, unless one is already in the new place. Rules follow
	 * their pictures.
	 */
	anvilFolderMoved(fromRoot: string): void {
		this.movingFrom ??= fromRoot;
		window.clearTimeout(this.moveTimer);
		this.moveTimer = window.setTimeout(() => {
			const from = this.movingFrom;
			this.movingFrom = null;
			if (from === null) return;
			const kinds: AnvilSubfolder[] = ["vectors", "raster"];
			void (async () => {
				for (const kind of kinds) {
					await this.moveFolder(normalizePath(`${from}/${ANVIL_SUBFOLDERS[kind]}`), anvilSubfolder(this.ctx.data(), kind));
				}
			})();
		}, 1500);
	}

	private async moveFolder(from: string, to: string): Promise<void> {
		const folder = this.app.vault.getFolderByPath(from);
		if (!folder || from === to || this.app.vault.getAbstractFileByPath(to)) return;
		const parent = to.slice(0, to.lastIndexOf("/"));
		if (parent) await ensureFolder(this.app, parent);
		await this.app.fileManager.renameFile(folder, to);
	}

	/**
	 * Unpacks an icon library into a folder of its own under Vectors, or Raster for
	 * one of raster pictures. Files already there are kept: the same file is skipped,
	 * a different one is saved beside it.
	 */
	async importIconLibrary(zipName: string, bytes: ArrayBuffer): Promise<{ folder: string; pictures: number; skipped: number }> {
		const { kind, files } = libraryFiles(await readZip(bytes));
		const isPicture = kind === "vectors" ? isVector : isRaster;
		const folder = normalizePath(`${anvilSubfolder(this.ctx.data(), kind)}/${libraryName(zipName)}`);
		let pictures = 0;
		let skipped = 0;
		for (const file of files) {
			const slash = file.path.lastIndexOf("/");
			const into = slash < 0 ? folder : normalizePath(`${folder}/${file.path.slice(0, slash)}`);
			const { written } = await writeUnique(this.app, into, file.path.slice(slash + 1), file.data.slice().buffer);
			if (!isPicture(file.path)) continue;
			if (written) pictures++;
			else skipped++;
		}
		return { folder, pictures, skipped };
	}

	/** Every open note drawn again with the rules as they are now. */
	redraw(): void {
		this.ctx.setEditorExtension(EXTENSION_ID, symbolsExtension([...this.rules()], this.resourceUrl));
		this.rerenderReading();
	}

	private rerenderReading(): void {
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (leaf.view instanceof MarkdownView && leaf.view.getMode() === "preview") leaf.view.previewMode.rerender(true);
		});
	}
}
