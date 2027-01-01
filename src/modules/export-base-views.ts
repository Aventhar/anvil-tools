/**
 * Export base views: a view of a base as a base of its own, or as a code block to paste
 * into a note. The base it's in isn't changed.
 *
 * In a base's tab it's the view being shown, which the tab's own state names, and in the
 * view switcher (base-view-menu.ts) the one named there, in a note too. Otherwise a base
 * in a note doesn't say which view it's on, so the user chooses, as they do from a base's
 * menu in the file list.
 */

import { App, Component, FuzzySuggestModal, Menu, Notice, TFile, WorkspaceLeaf, getLinkpath, parseLinktext, parseYaml, stringifyYaml } from "obsidian";
import { writeUnique } from "../kit/vault-files";
import { SwitcherActions } from "./base-view-menu";
import { BaseConfig, baseBlocksIn, baseCodeBlock, singleView, viewNames } from "./base-view-text";
import type { ToolContext } from "./context";

export interface ExportBaseViewsSettings {
	/** Where new bases go. Empty is beside the base, or the note, the view is from. */
	folder: string;
	/** Open a new base once it's saved. */
	open: boolean;
}

export function defaultExportBaseViewsSettings(): ExportBaseViewsSettings {
	return { folder: "", open: true };
}

/** A view that can be exported. */
interface BaseView {
	base: BaseConfig;
	name: string;
	/** The base, or the note with the base in it. */
	file: TFile;
	/** Which base it's from, where a note has several. */
	from: string;
}

type Use = (view: BaseView) => void | Promise<void>;

/** The two things done with a view, as every menu says them. */
const SAVE = "Save view as a new base";
const COPY = "Copy view as a code block";
const SAVE_ICON = "file-output";
const COPY_ICON = "clipboard-copy";

/** An unnamed view, as the picker lists it and a new base is called. */
const UNNAMED = "Untitled view";

class ViewPickModal extends FuzzySuggestModal<BaseView> {
	constructor(
		app: App,
		private views: BaseView[],
		private use: Use
	) {
		super(app);
		this.setPlaceholder("Choose a view");
	}

	getItems(): BaseView[] {
		return this.views;
	}

	getItemText(view: BaseView): string {
		const name = view.name || UNNAMED;
		return this.views.some((other) => other.from !== view.from) ? `${name} (${view.from})` : name;
	}

	onChooseItem(view: BaseView): void {
		void this.use(view);
	}
}

export class ExportBaseViewsModule extends Component {
	constructor(private readonly ctx: ToolContext) {
		super();
	}

	onload(): void {
		this.addChild(
			new SwitcherActions(this.ctx.app, [
				{ title: SAVE, icon: SAVE_ICON, run: (name, button) => void this.withSwitcher(name, button, (view) => this.save(view)) },
				{ title: COPY, icon: COPY_ICON, run: (name, button) => void this.withSwitcher(name, button, (view) => this.copy(view)) },
			])
		);
		this.registerEvent(
			this.ctx.app.workspace.on("file-menu", (menu, file, _source, leaf) => {
				if (file instanceof TFile && file.extension === "base") this.addToMenu(menu, file, leaf);
			})
		);
	}

	/** Saves the view in front as a base. */
	saveActive(): Promise<void> {
		return this.withActive((view) => this.save(view));
	}

	/** Copies the view in front as a code block. */
	copyActive(): Promise<void> {
		return this.withActive((view) => this.copy(view));
	}

	private addToMenu(menu: Menu, file: TFile, leaf?: WorkspaceLeaf): void {
		const shown = leaf ? this.shownIn(leaf, file) : null;
		const add = (title: string, icon: string, use: Use): void => {
			menu.addItem((item) =>
				item
					.setSection("action")
					.setTitle(shown === null ? `${title}…` : title)
					.setIcon(icon)
					.onClick(() => void this.withBase(file, shown, use))
			);
		};
		add(SAVE, SAVE_ICON, (view) => this.save(view));
		add(COPY, COPY_ICON, (view) => this.copy(view));
	}

	/** The name of the view a tab shows, or null when it isn't showing this base. */
	shownIn(leaf: WorkspaceLeaf, file: TFile): string | null {
		const { type, state } = leaf.getViewState();
		return type === "bases" && state?.file === file.path && typeof state.viewName === "string" ? state.viewName : null;
	}

	private async withActive(use: Use): Promise<void> {
		const { vault, workspace } = this.ctx.app;
		const leaf = workspace.getMostRecentLeaf();
		const path = leaf?.getViewState().state?.file;
		const file = typeof path === "string" ? vault.getFileByPath(path) : null;
		if (leaf && file?.extension === "base") return this.withBase(file, this.shownIn(leaf, file), use);
		if (file?.extension === "md") return this.withNote(file, use);
		new Notice("Open a base first, or a note with a base in it.");
	}

	/** Whether a note shows a base, embedded or written in it as a code block. */
	async hasBase(note: TFile): Promise<boolean> {
		return this.embeddedIn(note).length > 0 || baseBlocksIn(await this.ctx.app.vault.cachedRead(note)).length > 0;
	}

	/** The view named in a view switcher, of the base in a tab or in a note. */
	private async withSwitcher(name: string, button: HTMLElement, use: Use): Promise<void> {
		const { metadataCache, vault, workspace } = this.ctx.app;
		let file: TFile | null = null;
		workspace.iterateAllLeaves((leaf) => {
			const path = leaf.view.containerEl.contains(button) ? leaf.getViewState().state?.file : undefined;
			if (typeof path === "string") file = vault.getFileByPath(path);
		});
		const tab = file as TFile | null;
		const link = button.closest(".internal-embed[src]")?.getAttribute("src");
		const embedded = link ? metadataCache.getFirstLinkpathDest(getLinkpath(link), tab?.path ?? "") : null;
		const base = embedded?.extension === "base" ? embedded : tab;
		if (base?.extension === "base") return this.withBase(base, name, use);
		if (base?.extension !== "md") return void new Notice("Couldn't tell which base this is. Open the base itself and try again.");
		const views = await this.viewsInNote(base);
		if (!views) return;
		// Written in the note: by its view's name, and the user chooses if several have it.
		const inBlocks = views.filter((view) => view.file === base);
		const named = inBlocks.filter((view) => view.name === name);
		this.choose(named.length > 0 ? named : inBlocks, use);
	}

	/** One view of a base file: the one named, or else one the user chooses. */
	private async withBase(file: TFile, name: string | null, use: Use): Promise<void> {
		const views = await this.viewsIn(file);
		if (!views) return;
		const shown = name === null ? undefined : views.find((view) => view.name === name);
		if (shown) await use(shown);
		else this.choose(views, use);
	}

	/** One view of the bases a note shows. */
	private async withNote(note: TFile, use: Use): Promise<void> {
		const views = await this.viewsInNote(note);
		if (!views) return;
		if (views.length === 0) new Notice("Nothing to export: this note has no base in it.");
		else this.choose(views, use);
	}

	/** The bases embedded in a note, each once, with the view it asks for. */
	private embeddedIn(note: TFile): Array<{ file: TFile; asked: string }> {
		const { metadataCache } = this.ctx.app;
		const found = new Map<string, { file: TFile; asked: string }>();
		for (const { link } of metadataCache.getFileCache(note)?.embeds ?? []) {
			const file = metadataCache.getFirstLinkpathDest(getLinkpath(link), note.path);
			if (file?.extension !== "base" || found.has(file.path)) continue;
			found.set(file.path, { file, asked: parseLinktext(link).subpath.replace(/^#/, "") });
		}
		return Array.from(found.values());
	}

	/** The views of the bases a note shows, embedded or written in it as a code block; null once one can't be read. */
	private async viewsInNote(note: TFile): Promise<BaseView[] | null> {
		const views: BaseView[] = [];
		for (const { file, asked } of this.embeddedIn(note)) {
			const inside = await this.viewsIn(file);
			if (!inside) return null;
			// The one the note asks for comes first.
			views.push(...inside.filter((view) => view.name === asked), ...inside.filter((view) => view.name !== asked));
		}
		const blocks = baseBlocksIn(await this.ctx.app.vault.cachedRead(note));
		for (const [i, yaml] of blocks.entries()) {
			const from = blocks.length > 1 ? `code block ${i + 1}` : "code block";
			const inside = this.read(yaml, note, from);
			if (!inside) return null;
			views.push(...inside);
		}
		return views;
	}

	private choose(views: BaseView[], use: Use): void {
		if (views.length === 0) new Notice("Nothing to export: this base has no views yet.");
		else if (views.length === 1) void use(views[0]);
		else new ViewPickModal(this.ctx.app, views, use).open();
	}

	private async viewsIn(file: TFile): Promise<BaseView[] | null> {
		return this.read(await this.ctx.app.vault.cachedRead(file), file, file.basename);
	}

	/** A base's views, or null, once said, when its YAML can't be read. */
	private read(yaml: string, file: TFile, from: string): BaseView[] | null {
		try {
			const base = (parseYaml(yaml) ?? {}) as BaseConfig;
			return viewNames(base).map((name) => ({ base, name, file, from }));
		} catch {
			new Notice(`Couldn't read the base in ${file.path}. Open it to see what's wrong.`);
			return null;
		}
	}

	private yamlOf(view: BaseView): string {
		return stringifyYaml(singleView(view.base, view.name));
	}

	private async save(view: BaseView): Promise<void> {
		const { vault, workspace } = this.ctx.app;
		const { folder, open } = this.ctx.data().exportBaseViews;
		try {
			const path = await writeUnique(this.ctx.app, folder || (view.file.parent?.path ?? "/"), view.name || UNNAMED, "base", this.yamlOf(view));
			new Notice(`Saved the view to ${path}.`);
			const file = open ? vault.getFileByPath(path) : null;
			if (file) await workspace.getLeaf("tab").openFile(file);
		} catch (err) {
			new Notice(`Couldn't save the view: ${err instanceof Error ? err.message : String(err)}`);
		}
	}

	private async copy(view: BaseView): Promise<void> {
		try {
			await activeWindow.navigator.clipboard.writeText(baseCodeBlock(this.yamlOf(view)));
			new Notice(`Copied ${view.name || UNNAMED}. Paste it into a note.`);
		} catch {
			new Notice("Couldn't copy the view: the clipboard isn't available. Select Obsidian's window and try again.");
		}
	}
}
