/**
 * Note view: a note opens in the view chosen for it, Reading or editing, by
 * its folder, its tags or a property of its own. A locked note opens in Reading view
 * and stays there until it is unlocked.
 *
 * Like folding properties, it acts once per note per tab: switch views by hand and
 * that's where the note stays until it is opened again. A locked note is the
 * exception: switching it to editing switches it back, with a word why.
 *
 * Which view a note gets is decided by `decideView`, from facts about the note, so
 * the rules can be tested without Obsidian.
 */

import { App, Component, MarkdownView, Notice, TFile, WorkspaceLeaf, getAllTags } from "obsidian";
import { NEW_NOTE_MS, hasTag, inFolders, ownedOf, readOverride, unique } from "./fold-properties";

/**
 * Where a note opens. "editing" is whichever editing view Obsidian is set to open in;
 * "source" and "live" ask for Source mode or Live Preview themselves.
 */
export type NoteView = "reading" | "editing" | "source" | "live";

export interface NoteViewSettings {
	/** Notes in these folders, and their subfolders, open in Reading view. */
	readingFolders: string[];
	/** Notes with one of these tags, or one nested under it, open in Reading view. */
	readingTags: string[];
	/** Notes in these folders open for editing, even inside a Reading folder. */
	editingFolders: string[];
	/** Notes with one of these tags open for editing, even with a Reading tag. */
	editingTags: string[];
	/** Let a note's own property choose its view. */
	overrideOn: boolean;
	/** That property's name. */
	overrideProperty: string;
	/** Names it had: still read, until no note uses them. */
	formerOverrideProperties?: string[];
	/** Leave a note made in the last minute in the view it opened in, ready to write in. */
	leaveNewAlone: boolean;
	/** Let a property lock a note in Reading view. */
	lockOn: boolean;
	/** That property's name. */
	lockProperty: string;
	/** Names it had: still read, until no note uses them. */
	formerLockProperties?: string[];
}

export const DEFAULT_NOTE_VIEW_SETTINGS: Readonly<NoteViewSettings> = {
	readingFolders: [],
	readingTags: [],
	editingFolders: [],
	editingTags: [],
	overrideOn: true,
	overrideProperty: "anv-default-view",
	leaveNewAlone: true,
	lockOn: true,
	lockProperty: "anv-locked",
};

/** A fresh copy of the defaults, its lists not shared with anything. */
export function defaultNoteViewSettings(): NoteViewSettings {
	return { ...DEFAULT_NOTE_VIEW_SETTINGS, readingFolders: [], readingTags: [], editingFolders: [], editingTags: [] };
}

/** What `decideView` needs to know about a note. */
export interface ViewFacts {
	path: string;
	/** The note's properties, as Obsidian read them. */
	properties: Record<string, unknown>;
	/** Lower case, without "#". */
	tags: string[];
	/** Milliseconds since the note was made. */
	ageMs: number;
}

export interface ViewDecision {
	view: NoteView;
	/** Locked: kept in Reading view until unlocked. */
	locked: boolean;
}

/** The words a note's property may use for each view, any case. */
const VIEW_WORDS: Record<string, NoteView> = {
	reading: "reading",
	read: "reading",
	preview: "reading",
	editing: "editing",
	edit: "editing",
	source: "source",
	"source mode": "source",
	live: "live",
	"live preview": "live",
	"live-preview": "live",
};

/** A note's own choice of view, or undefined for anything not a view's name. */
export function readView(value: unknown): NoteView | undefined {
	if (typeof value !== "string") return undefined;
	return VIEW_WORDS[value.trim().toLowerCase()];
}

/** Whether a note is locked: its lock property is true or yes. */
export function isLocked(properties: Record<string, unknown>, settings: NoteViewSettings): boolean {
	const name = settings.lockOn ? settings.lockProperty.trim() : "";
	return name !== "" && readOverride(ownedOf(properties, name, settings.formerLockProperties)?.value) === true;
}

/**
 * The view a note opens in, rule by rule:
 *
 * 1. A locked note opens in Reading view, and is kept there.
 * 2. The note's own property (`anv-default-view`, unless renamed) decides, if it names a view.
 * 3. New notes are left as they opened, if "Leave new notes alone" is on.
 * 4. Editing folders and tags, then Reading ones: a note matching both is edited, so
 *    a Drafts folder inside a Reading folder can still open for editing.
 *
 * undefined leaves the note in the view Obsidian opened it in.
 */
export function decideView(note: ViewFacts, settings: NoteViewSettings): ViewDecision | undefined {
	if (isLocked(note.properties, settings)) return { view: "reading", locked: true };

	const overrideName = settings.overrideOn ? settings.overrideProperty.trim() : "";
	if (overrideName) {
		const own = readView(ownedOf(note.properties, overrideName, settings.formerOverrideProperties)?.value);
		if (own) return { view: own, locked: false };
	}
	if (settings.leaveNewAlone && note.ageMs < NEW_NOTE_MS) return undefined;

	if (inFolders(note.path, settings.editingFolders) || hasTag(note.tags, settings.editingTags)) {
		return { view: "editing", locked: false };
	}
	if (inFolders(note.path, settings.readingFolders) || hasTag(note.tags, settings.readingTags)) {
		return { view: "reading", locked: false };
	}
	return undefined;
}

/** What `decideView` needs, from Obsidian's cache. */
export function viewFacts(app: App, file: TFile): ViewFacts {
	const cache = app.metadataCache.getFileCache(file);
	const { position: _position, ...properties } = (cache?.frontmatter ?? {}) as Record<string, unknown>;
	return {
		path: file.path,
		properties,
		tags: unique((cache ? (getAllTags(cache) ?? []) : []).map((tag) => tag.replace(/^#/, "").toLowerCase())),
		ageMs: Date.now() - file.stat.ctime,
	};
}

/** Whether a view already shows a note the way asked. */
export function showsView(mode: "preview" | "source", sourceMode: boolean, want: NoteView): boolean {
	switch (want) {
		case "reading":
			return mode === "preview";
		case "editing":
			return mode === "source";
		case "source":
			return mode === "source" && sourceMode;
		case "live":
			return mode === "source" && !sourceMode;
	}
}

export class NoteDefaultViewModule extends Component {
	/** The note each tab last opened, so a tab switched back to isn't switched again. */
	private seen = new WeakMap<WorkspaceLeaf, string>();
	/** Locked notes a tab has shown in Reading view, so switching them to editing is undone. */
	private heldLocked = new WeakMap<WorkspaceLeaf, string>();
	/** Locked notes unlocked in a tab, until the tab shows another note or closes. */
	private unlocked = new WeakMap<WorkspaceLeaf, string>();
	private stopped = false;

	constructor(
		private app: App,
		private settings: () => NoteViewSettings
	) {
		super();
	}

	onload(): void {
		// Both, as for folding: a note opened in a new tab while it is active elsewhere
		// changes the tab but not the active file.
		this.registerEvent(this.app.workspace.on("file-open", () => this.openActive()));
		this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.openActive()));
		// Switching views is a layout change: a locked note switched to editing goes back.
		this.registerEvent(this.app.workspace.on("layout-change", () => this.keepLocked()));
		this.openActive();
	}

	onunload(): void {
		this.stopped = true;
	}

	/** Lets the active note (or the one in `shown`), if locked, be edited until its tab shows another note or closes. */
	unlockActive(shown?: MarkdownView): void {
		const view = this.activeNote(shown);
		if (!view?.file) return;
		if (!isLocked(viewFacts(this.app, view.file).properties, this.settings())) {
			new Notice("This note isn't locked.");
			return;
		}
		this.unlocked.set(view.leaf, view.file.path);
		this.heldLocked.delete(view.leaf);
		void this.show(view, "editing");
	}

	/** Locks the active note (or the one in `shown`) with its property, and shows it in Reading view. */
	async lockActive(shown?: MarkdownView): Promise<void> {
		const view = this.activeNote(shown);
		const file = view?.file;
		if (!view || !file) return;
		const settings = this.settings();
		const name = settings.lockProperty.trim();
		if (!settings.lockOn || !name) {
			new Notice("Turn on Lock notes with a property in Note view's settings first.");
			return;
		}
		this.unlocked.delete(view.leaf);
		if (!isLocked(viewFacts(this.app, file).properties, settings)) {
			await this.app.fileManager.processFrontMatter(file, (frontmatter: Record<string, unknown>) => {
				// The note's own spelling of the name, if it has the property already.
				const key = Object.keys(frontmatter).find((k) => k.toLowerCase() === name.toLowerCase()) ?? name;
				frontmatter[key] = true;
			});
		}
		await this.show(view, "reading");
		if (view.file === file) this.heldLocked.set(view.leaf, file.path);
	}

	/** Takes the lock property off the active note (or the one in `shown`), for good. */
	async removeLockActive(shown?: MarkdownView): Promise<void> {
		const view = this.activeNote(shown);
		const file = view?.file;
		if (!view || !file) return;
		const settings = this.settings();
		if (!isLocked(viewFacts(this.app, file).properties, settings)) {
			new Notice("This note isn't locked.");
			return;
		}
		// Under its name, and any name it had.
		const names = [settings.lockProperty, ...(settings.formerLockProperties ?? [])].map((n) => n.trim().toLowerCase());
		await this.app.fileManager.processFrontMatter(file, (frontmatter: Record<string, unknown>) => {
			for (const key of Object.keys(frontmatter)) if (names.includes(key.toLowerCase())) delete frontmatter[key];
		});
		this.heldLocked.delete(view.leaf);
		this.unlocked.delete(view.leaf);
	}

	/** The note in front, or the one given, such as the Anvil sidebar's. */
	private activeNote(shown?: MarkdownView): MarkdownView | undefined {
		const view = shown ?? this.app.workspace.getActiveViewOfType(MarkdownView);
		if (!view?.file || view.file.extension !== "md") {
			new Notice("Open a note first.");
			return undefined;
		}
		return view;
	}

	private openActive(): void {
		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		const file = view?.file;
		if (!view || !file || file.extension !== "md") return;
		if (this.seen.get(view.leaf) === file.path) return;
		this.seen.set(view.leaf, file.path);
		// Unlocking lasts while the tab shows that note: opening another ends it.
		if (this.unlocked.get(view.leaf) !== file.path) this.unlocked.delete(view.leaf);
		if (this.heldLocked.get(view.leaf) !== file.path) this.heldLocked.delete(view.leaf);

		const decision = decideView(viewFacts(this.app, file), this.settings());
		if (!decision) return;
		if (decision.locked) {
			if (this.unlocked.has(view.leaf)) return;
			this.heldLocked.set(view.leaf, file.path);
		}
		void this.show(view, decision.view);
	}

	/** Puts every locked note shown in Reading view and since switched to editing back. */
	private keepLocked(): void {
		if (this.stopped) return;
		const settings = this.settings();
		for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
			const view = leaf.view;
			if (!(view instanceof MarkdownView) || !view.file) continue;
			if (this.heldLocked.get(leaf) !== view.file.path || this.unlocked.get(leaf) === view.file.path) continue;
			if (view.getMode() === "preview") continue;
			// Unlocked by editing the property itself, from another tab or another device.
			if (!isLocked(viewFacts(this.app, view.file).properties, settings)) {
				this.heldLocked.delete(leaf);
				continue;
			}
			new Notice("This note is locked. To edit it, run Unlock this note until it's closed.");
			void this.show(view, "reading");
		}
	}

	/** Switches a view to the one asked for, unless it is there already. */
	private async show(view: MarkdownView, want: NoteView): Promise<void> {
		if (this.stopped) return;
		const state = view.getState();
		const sourceMode = state.source === true;
		if (showsView(view.getMode(), sourceMode, want)) return;
		const next: Record<string, unknown> = { ...state, mode: want === "reading" ? "preview" : "source" };
		if (want === "source") next.source = true;
		if (want === "live") next.source = false;
		await view.setState(next, { history: false });
	}
}
