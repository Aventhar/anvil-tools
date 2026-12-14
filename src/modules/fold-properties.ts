/**
 * Fold properties on open: a note's properties panel starts folded, so the note
 * itself is what you see first.
 *
 * It acts once per note per tab: unfold the panel and it stays open until you open
 * that note again. Obsidian remembers each note's fold, so a note folded once opens
 * folded anyway; the one time this module unfolds is for a note that must open
 * unfolded (its own `fold-properties: false`, or "Leave notes with a layout open").
 *
 * Which notes fold is decided by `decide`, from facts about the note gathered by
 * `noteFacts`, so the rules can be tested without Obsidian.
 */

import { App, Component, MarkdownView, TFile, WorkspaceLeaf, getAllTags } from "obsidian";
import { LAYOUTS_BLOCK_LANGUAGE, PropertiesOnOpen } from "../kit";

/** Which view a note must open in to fold. */
export type FoldView = "both" | "reading" | "editing";

export interface FoldSettings {
	/** Fold only in these folders, and their subfolders. Empty: everywhere. */
	folders: string[];
	/** Never fold in these folders, or their subfolders. */
	skipFolders: string[];
	/** Fold only notes with one of these tags, or a tag nested under one. Empty: any. */
	tags: string[];
	/** Never fold notes with one of these tags, or a tag nested under one. */
	skipTags: string[];
	/** Fold only when a note has at least this many properties. */
	minProperties: number;
	/** Leave a note made in the last minute open, ready to fill in. */
	leaveNewOpen: boolean;
	view: FoldView;
	/** Keep notes that hold an Anvil-Layouts layout block open. */
	leaveLayoutsOpen: boolean;
}

export const DEFAULT_FOLD_SETTINGS: Readonly<FoldSettings> = {
	folders: [],
	skipFolders: [],
	tags: [],
	skipTags: [],
	minProperties: 1,
	leaveNewOpen: true,
	view: "both",
	leaveLayoutsOpen: false,
};

/** A fresh copy of the defaults, its lists not shared with anything. */
export function defaultFoldSettings(): FoldSettings {
	return { ...DEFAULT_FOLD_SETTINGS, folders: [], skipFolders: [], tags: [], skipTags: [] };
}

/** The property a note sets to `true` or `false` to overrule every other rule. */
export const OVERRIDE_PROPERTY = "fold-properties";

/** How young a note counts as new. */
export const NEW_NOTE_MS = 60_000;

/** What `decide` needs to know about a note. */
export interface NoteFacts {
	path: string;
	/** Properties, not counting the override itself. */
	propertyCount: number;
	/** Lower case, without "#". */
	tags: string[];
	/** The note's own `fold-properties`, if it has a usable one. */
	override: boolean | undefined;
	/** Milliseconds since the note was made. */
	ageMs: number;
	hasLayout: boolean;
	/** The view the note is open in. */
	view: "reading" | "editing";
}

/** "Notes, Projects/Active/" → ["Notes", "Projects/Active"]: commas or lines, no slashes at the ends. */
export function parseFolders(text: string): string[] {
	return unique(text.split(/[,\n]/).map((part) => part.trim().replace(/^\/+|\/+$/g, "")));
}

/** "#Project, draft/old" → ["project", "draft/old"]: commas, spaces or lines; no "#"; any case. */
export function parseTags(text: string): string[] {
	return unique(
		text.split(/[,\s]+/).map((part) => part.trim().replace(/^#+/, "").replace(/\/+$/, "").toLowerCase())
	);
}

function unique(items: string[]): string[] {
	const out: string[] = [];
	for (const item of items) if (item && !out.includes(item)) out.push(item);
	return out;
}

/** A note's own `fold-properties`: true/yes folds, false/no keeps open, anything else is ignored. */
export function readOverride(value: unknown): boolean | undefined {
	if (typeof value === "boolean") return value;
	if (typeof value !== "string") return undefined;
	const word = value.trim().toLowerCase();
	if (word === "true" || word === "yes") return true;
	if (word === "false" || word === "no") return false;
	return undefined;
}

const inFolders = (path: string, folders: string[]): boolean =>
	folders.some((folder) => path.startsWith(`${folder}/`));

/** A tag matches itself and every tag nested under it: "project" covers "project/active". */
const hasTag = (noteTags: string[], wanted: string[]): boolean =>
	noteTags.some((tag) => wanted.some((want) => tag === want || tag.startsWith(`${want}/`)));

/**
 * What happens to a note's properties as it opens, rule by rule:
 *
 * 1. The note's own `fold-properties` decides, if it has one.
 * 2. Notes with a layout stay open, if "Leave notes with a layout open" is on.
 * 3. Skipped folders, skipped tags and new notes are left alone.
 * 4. Then the note must be in the folders, have the tags and have the properties asked for,
 * 5. and be open in the view asked for.
 *
 * "fold" folds it. "open" keeps it open, and asks other Anvil plugins to as well.
 * undefined leaves it alone here, and leaves other plugins to their own settings.
 */
export function decide(note: NoteFacts, settings: FoldSettings): PropertiesOnOpen | undefined {
	if (note.override !== undefined) return note.override ? "fold" : "open";
	if (note.hasLayout && settings.leaveLayoutsOpen) return "open";

	if (inFolders(note.path, settings.skipFolders)) return undefined;
	if (hasTag(note.tags, settings.skipTags)) return undefined;
	if (settings.leaveNewOpen && note.ageMs < NEW_NOTE_MS) return undefined;

	if (settings.folders.length > 0 && !inFolders(note.path, settings.folders)) return undefined;
	if (settings.tags.length > 0 && !hasTag(note.tags, settings.tags)) return undefined;
	if (note.propertyCount === 0 || note.propertyCount < settings.minProperties) return undefined;

	if (settings.view !== "both" && settings.view !== note.view) return undefined;
	return "fold";
}

/** A line opening an Anvil-Layouts block, as Anvil-Layouts itself recognises one. */
const LAYOUT_FENCE = new RegExp(`^ {0,3}(?:\`{3,}|~{3,})\\s*${LAYOUTS_BLOCK_LANGUAGE}\\s*$`, "m");

export function holdsLayout(text: string): boolean {
	return LAYOUT_FENCE.test(text);
}

/** What `decide` needs, from Obsidian's cache, the note's text and the view it is open in. */
export async function noteFacts(app: App, file: TFile, view: MarkdownView): Promise<NoteFacts> {
	// Read through the cache, not the view: just after a note opens, the view may not hold it yet.
	const text = await app.vault.cachedRead(file);
	const cache = app.metadataCache.getFileCache(file);
	const frontmatter = (cache?.frontmatter ?? {}) as Record<string, unknown>;
	const keys = Object.keys(frontmatter).filter((key) => key !== "position" && key !== OVERRIDE_PROPERTY);
	return {
		path: file.path,
		propertyCount: keys.length,
		tags: unique((cache ? (getAllTags(cache) ?? []) : []).map((tag) => tag.replace(/^#/, "").toLowerCase())),
		override: readOverride(frontmatter[OVERRIDE_PROPERTY]),
		ageMs: Date.now() - file.stat.ctime,
		hasLayout: holdsLayout(text),
		view: view.getMode() === "preview" ? "reading" : "editing",
	};
}

/** How long after a note opens its properties panel is drawn. */
const DRAW_DELAY_MS = 150;

/** How many more times to look for a panel not drawn yet: about a second in all. */
const MAX_TRIES = 6;

export class FoldPropertiesModule extends Component {
	/** The note each tab last folded, so a tab switched back to isn't folded again. */
	private folded = new WeakMap<WorkspaceLeaf, string>();
	private timers = new Set<{ win: Window; id: number }>();
	/** Set on unload, so a note still being read when the module stops is left alone. */
	private stopped = false;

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
		this.stopped = true;
		for (const { win, id } of this.timers) win.clearTimeout(id);
		this.timers.clear();
	}

	/**
	 * The decision for a note, for the API. Asked as the note opens, so it is read from
	 * the view showing it: the active one if that's it, else any. A note open nowhere
	 * isn't being opened, so there is nothing to decide.
	 */
	async decisionFor(path: string): Promise<PropertiesOnOpen | undefined> {
		const active = this.app.workspace.getActiveViewOfType(MarkdownView);
		let view: MarkdownView | undefined = active?.file?.path === path ? active : undefined;
		if (!view) {
			for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
				if (leaf.view instanceof MarkdownView && leaf.view.file?.path === path) {
					view = leaf.view;
					break;
				}
			}
		}
		if (!view?.file) return undefined;
		return decide(await noteFacts(this.app, view.file, view), this.settings());
	}

	private foldActive(): void {
		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		const file = view?.file;
		if (!view || !file || file.extension !== "md") return;
		if (this.folded.get(view.leaf) === file.path) return;
		this.folded.set(view.leaf, file.path);
		// Decided once the panel is drawn, when the view the note opened in is settled.
		this.later(view, () => void this.apply(view, file, 0));
	}

	/** Runs after the draw delay, in the window the note is in, so pop-out windows are timed there. */
	private later(view: MarkdownView, run: () => void): void {
		const win = view.containerEl.win;
		const timer = {
			win,
			id: win.setTimeout(() => {
				this.timers.delete(timer);
				run();
			}, DRAW_DELAY_MS),
		};
		this.timers.add(timer);
	}

	private async apply(view: MarkdownView, file: TFile, tries: number): Promise<void> {
		if (this.stopped || view.file !== file) return;
		const shown = view.containerEl.querySelector<HTMLElement>(
			view.getMode() === "preview"
				? ".markdown-reading-view .metadata-container"
				: ".markdown-source-view .metadata-container"
		);
		if (!shown) {
			// A long note in Reading view can take a while to draw: look again, for a time.
			if (tries < MAX_TRIES) this.later(view, () => void this.apply(view, file, tries + 1));
			return;
		}
		const decision = decide(await noteFacts(this.app, file, view), this.settings());
		// The module may have been switched off, or the tab moved on, while the note was read.
		if (!decision || this.stopped || view.file !== file) return;
		// Clicked only to change it: properties already as decided are left be.
		if (shown.hasClass("is-collapsed") === (decision === "fold")) return;
		// The header's own click, as a person folds them: the same in either view.
		shown.querySelector<HTMLElement>(".metadata-properties-heading")?.click();
	}
}
