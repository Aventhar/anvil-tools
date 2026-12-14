/**
 * Fold properties on open: a note's properties panel starts folded, so the note
 * itself is what you see first.
 *
 * It only ever folds, and only once per note per tab: unfold the panel and it stays
 * open until you open that note again. Properties already folded, or not shown at
 * all, are left as they are.
 */

import { App, Component, MarkdownView, WorkspaceLeaf } from "obsidian";

export interface FoldSettings {
	/** Fold only in these folders, and their subfolders. Empty: everywhere. */
	folders: string[];
	/** Fold only when a note has at least this many properties. */
	minProperties: number;
}

export const DEFAULT_FOLD_SETTINGS: FoldSettings = { folders: [], minProperties: 1 };

/** "Notes, Projects/Active/" → ["Notes", "Projects/Active"]: commas or lines, no slashes at the ends. */
export function parseFolders(text: string): string[] {
	const out: string[] = [];
	for (const part of text.split(/[,\n]/)) {
		const folder = part.trim().replace(/^\/+|\/+$/g, "");
		if (folder && !out.includes(folder)) out.push(folder);
	}
	return out;
}

/** Whether a note at this path, with this many properties, should open folded. */
export function shouldFold(path: string, propertyCount: number, settings: FoldSettings): boolean {
	if (propertyCount === 0 || propertyCount < settings.minProperties) return false;
	if (settings.folders.length === 0) return true;
	return settings.folders.some((folder) => path.startsWith(`${folder}/`));
}

/** How many properties a note has, from Obsidian's cache. */
export function propertyCount(app: App, path: string): number {
	const file = app.vault.getFileByPath(path);
	const frontmatter = file ? app.metadataCache.getFileCache(file)?.frontmatter : undefined;
	if (!frontmatter) return 0;
	return Object.keys(frontmatter).filter((key) => key !== "position").length;
}

/** How long after a note opens its properties panel is drawn. */
const DRAW_DELAY_MS = 150;

export class FoldPropertiesModule extends Component {
	/** The note each tab last folded, so a tab switched back to isn't folded again. */
	private folded = new WeakMap<WorkspaceLeaf, string>();
	private timers = new Set<{ win: Window; id: number }>();

	constructor(
		private app: App,
		private settings: () => FoldSettings
	) {
		super();
	}

	onload(): void {
		// Both: opening a note in a new tab while the same note is active elsewhere
		// changes the tab but not the active file, so file-open alone would miss it.
		this.registerEvent(this.app.workspace.on("file-open", () => this.foldActive()));
		this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.foldActive()));
		this.foldActive();
	}

	onunload(): void {
		for (const { win, id } of this.timers) win.clearTimeout(id);
		this.timers.clear();
	}

	/** Whether the active note, if it is this one, would be folded. For the API. */
	folds(path: string): boolean {
		return shouldFold(path, propertyCount(this.app, path), this.settings());
	}

	private foldActive(): void {
		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		const file = view?.file;
		if (!view || !file || file.extension !== "md") return;
		if (this.folded.get(view.leaf) === file.path) return;
		this.folded.set(view.leaf, file.path);
		if (!this.folds(file.path)) return;

		// The window the note is in, so a note in a pop-out window is timed there.
		const win = view.containerEl.win;
		const timer = {
			win,
			id: win.setTimeout(() => {
				this.timers.delete(timer);
				if (view.file !== file) return;
				const reading = view.getMode() === "preview";
				const shown = view.containerEl.querySelector<HTMLElement>(
					reading
						? ".markdown-reading-view .metadata-container"
						: ".markdown-source-view .metadata-container"
				);
				// Only ever folds: properties already folded, or not shown, are left be.
				if (!shown || shown.hasClass("is-collapsed")) return;
				// The header's own click, as a person folds them: the same in either view.
				shown.querySelector<HTMLElement>(".metadata-properties-heading")?.click();
			}, DRAW_DELAY_MS),
		};
		this.timers.add(timer);
	}
}
