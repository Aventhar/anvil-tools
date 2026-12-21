/**
 * Note styles, running: gives each note's tab its style's look, as the note opens and
 * whenever its properties, its tags or the styles change. The look is CSS variables
 * and classes on the tab, so it reaches the note in Reading view and while editing,
 * its properties included, and nothing outside it.
 *
 * While a style is being changed in its window, its draft shows on every note that
 * uses it; closing the window puts the saved one back.
 */

import { Component, MarkdownView, Notice, TFile, WorkspaceLeaf, getAllTags, normalizePath } from "obsidian";
import { anvilFolder, anvilSubfolder, type ToolContext } from "./context";
import { PaletteStore } from "../kit/palette-store";
import { holdsLayout, ownedOf } from "./fold-properties";
import { NoteStyle, NoteStylesSettings, StyleChoice, StyleLook, StyleValues, chooseStyle, packStyles, styleLook } from "../notestyles/model";

export class NoteStylesModule extends Component {
	/** What's set on each tab now, to take off again. */
	private applied = new Map<WorkspaceLeaf, { look: StyleLook; key: string }>();
	/** Drafts shown while a style's window is open, by the style's name. */
	private drafts = new Map<string, StyleValues>();
	/** The tab that shows the draft whatever its note's style: the note in front as the window opened. */
	private tryOn: { leaf: WorkspaceLeaf; values: StyleValues } | null = null;
	/** Whether a note holds a layout, by path, as of its last change. */
	private layouts = new Map<string, { mtime: number; has: boolean }>();
	/** The suite's palette, offered by the color pickers. */
	readonly palette: PaletteStore;

	constructor(readonly ctx: ToolContext) {
		super();
		this.palette = this.addChild(new PaletteStore(ctx.app, { folder: () => anvilFolder(ctx.data()) }));
	}

	settings(): NoteStylesSettings {
		return this.ctx.data().noteStyles;
	}

	onload(): void {
		const { workspace, metadataCache, vault } = this.ctx.app;
		this.ctx.onSettingsChanged(this, () => this.refresh());
		this.registerEvent(workspace.on("layout-change", () => this.refresh()));
		this.registerEvent(workspace.on("file-open", () => this.refresh()));
		this.registerEvent(
			metadataCache.on("changed", (file) => {
				this.layouts.delete(file.path);
				this.refresh(file);
			})
		);
		this.registerEvent(vault.on("rename", () => this.refresh()));
		workspace.onLayoutReady(() => this.refresh());
	}

	onunload(): void {
		for (const leaf of Array.from(this.applied.keys())) this.apply(leaf, null);
	}

	/** Sets each note tab's look again: every tab, or those showing one note. */
	refresh(only?: TFile): void {
		const seen = new Set<WorkspaceLeaf>();
		this.ctx.app.workspace.iterateAllLeaves((leaf) => {
			if (!(leaf.view instanceof MarkdownView)) return;
			seen.add(leaf);
			const file = leaf.view.file;
			if (only && file !== only) return;
			if (this.tryOn?.leaf === leaf) {
				this.apply(leaf, this.tryOn.values);
				return;
			}
			void this.choiceFor(file).then((choice) => {
				// Still showing that note, by the time it was read.
				if (!(leaf.view instanceof MarkdownView) || leaf.view.file !== file) return;
				this.apply(leaf, choice ? this.valuesOf(choice.style) : null);
			});
		});
		// Tabs closed, or showing something else now.
		for (const leaf of Array.from(this.applied.keys())) if (!seen.has(leaf)) this.apply(leaf, null);
	}

	/** A style's values, or its draft while its window is open. */
	private valuesOf(style: NoteStyle): StyleValues {
		return this.drafts.get(style.name) ?? style.values;
	}

	/** The style a note gets, and why. */
	async choiceFor(file: TFile | null): Promise<StyleChoice | null> {
		if (!file || file.extension !== "md") return null;
		const settings = this.settings();
		if (!settings.styles.length) return null;
		const cache = this.ctx.app.metadataCache.getFileCache(file);
		const properties = (cache?.frontmatter ?? {}) as Record<string, unknown>;
		const own = ownedOf(properties, settings.property, settings.formerProperties)?.value;
		return chooseStyle(
			{
				path: file.path,
				tags: cache ? (getAllTags(cache) ?? []) : [],
				own: typeof own === "string" ? own : "",
				hasLayout: settings.leaveLayouts ? await this.holdsLayout(file) : false,
			},
			settings
		);
	}

	private async holdsLayout(file: TFile): Promise<boolean> {
		const known = this.layouts.get(file.path);
		if (known && known.mtime === file.stat.mtime) return known.has;
		const has = holdsLayout(await this.ctx.app.vault.cachedRead(file));
		this.layouts.set(file.path, { mtime: file.stat.mtime, has });
		return has;
	}

	/** A picture's URL, from its path in the vault or a link to it; null when there's no such file. */
	imageUrl(path: string): string | null {
		const { vault, metadataCache } = this.ctx.app;
		const clean = path.trim().replace(/^!?\[\[|\]\]$/g, "").split("|")[0].trim();
		const file = vault.getFileByPath(normalizePath(clean)) ?? metadataCache.getFirstLinkpathDest(clean, "");
		return file ? vault.getResourcePath(file) : null;
	}

	/** Puts a look on a tab, or takes it off with null. */
	private apply(leaf: WorkspaceLeaf, values: StyleValues | null): void {
		const el = leaf.view.containerEl;
		const key = values ? JSON.stringify(values) : "";
		const before = this.applied.get(leaf);
		if (before?.key === key && key) return;
		if (before) {
			el.setCssProps(Object.fromEntries(Object.keys(before.look.props).map((name) => [name, ""])));
			el.removeClasses(before.look.classes);
			this.applied.delete(leaf);
		}
		if (!values) return;
		const look = styleLook(values, (path) => this.imageUrl(path));
		el.setCssProps(look.props);
		el.addClasses(look.classes);
		this.applied.set(leaf, { look, key });
	}

	/**
	 * Shows a draft on every note with the style, and on `leaf` whatever its note's
	 * style; with null, the style as saved again.
	 */
	preview(name: string, values: StyleValues | null, leaf: WorkspaceLeaf | null = null): void {
		if (values) this.drafts.set(name, values);
		else this.drafts.delete(name);
		this.tryOn = values && leaf ? { leaf, values } : null;
		this.refresh();
	}

	/** Names a note's style in its property, or with null takes the property off. */
	async setNoteStyle(file: TFile, name: string | null): Promise<void> {
		const settings = this.settings();
		const names = [settings.property, ...(settings.formerProperties ?? [])].map((n) => n.toLowerCase());
		await this.ctx.app.fileManager.processFrontMatter(file, (frontmatter: Record<string, unknown>) => {
			// The note's own spelling of the name, if it has the property already.
			const keys = Object.keys(frontmatter).filter((k) => names.includes(k.toLowerCase()));
			for (const k of keys) delete frontmatter[k];
			if (name !== null) frontmatter[settings.property] = name;
		});
	}

	/** Writes styles to a file in the Exports folder, and says where. */
	async exportStyles(styles: NoteStyle[], fileName: string): Promise<void> {
		const { vault } = this.ctx.app;
		const folder = anvilSubfolder(this.ctx.data(), "exports");
		if (!vault.getFolderByPath(folder)) await vault.createFolder(folder);
		const safe = fileName.replace(/[\\/:*?"<>|#^[\]]/g, "").trim() || "Note styles";
		let path = normalizePath(`${folder}/${safe}.json`);
		for (let n = 2; vault.getAbstractFileByPath(path); n++) path = normalizePath(`${folder}/${safe} ${n}.json`);
		await vault.create(path, packStyles(styles));
		new Notice(`Exported to ${path}.`);
	}
}
