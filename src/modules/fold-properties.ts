/**
 * Fold properties: a note's properties panel starts folded, so the note
 * itself is what you see first.
 *
 * It acts once per note per tab: unfold the panel and it stays open until you open
 * that note again. Obsidian remembers each note's fold, so a note folded once opens
 * folded anyway; the one time this module unfolds is for a note that must open
 * unfolded (its own `anv-fold-properties: false`, or "Leave notes with a layout open").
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
	/** Fold only notes that match one of these. Empty: any. */
	properties: PropertyRule[];
	/** Never fold notes that match one of these. */
	skipProperties: PropertyRule[];
	/** Let a note's own property overrule every other rule. */
	overrideOn: boolean;
	/** That property's name. Empty: no note has one. */
	overrideProperty: string;
	/** Names it had: still read, until no note uses them. */
	formerOverrideProperties?: string[];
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
	properties: [],
	skipProperties: [],
	overrideOn: true,
	overrideProperty: "anv-fold-properties",
	minProperties: 1,
	leaveNewOpen: true,
	view: "both",
	leaveLayoutsOpen: false,
};

/** A fresh copy of the defaults, its lists not shared with anything. */
export function defaultFoldSettings(): FoldSettings {
	return {
		...DEFAULT_FOLD_SETTINGS,
		folders: [],
		skipFolders: [],
		tags: [],
		skipTags: [],
		properties: [],
		skipProperties: [],
	};
}

/**
 * A property a note must have, or must not: by name alone, or with a value. Names and
 * values are compared ignoring case.
 */
export interface PropertyRule {
	name: string;
	/** Absent: any value, empty included, so long as the note has the property. */
	value?: string;
}

/** How young a note counts as new. */
export const NEW_NOTE_MS = 60_000;

/** What `decide` needs to know about a note. */
export interface NoteFacts {
	path: string;
	/** The note's properties, as Obsidian read them. */
	properties: Record<string, unknown>;
	/** Lower case, without "#". */
	tags: string[];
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

/**
 * "status: draft, cover" → [{ name: "status", value: "draft" }, { name: "cover" }]: commas
 * or lines between rules, the first colon between a name and its value.
 */
export function parsePropertyRules(text: string): PropertyRule[] {
	const out: PropertyRule[] = [];
	for (const part of text.split(/[,\n]/)) {
		const colon = part.indexOf(":");
		const name = (colon < 0 ? part : part.slice(0, colon)).trim();
		const value = colon < 0 ? undefined : part.slice(colon + 1).trim();
		if (!name) continue;
		const rule: PropertyRule = value ? { name, value } : { name };
		if (!out.some((r) => sameText(r.name, rule.name) && r.value === rule.value)) out.push(rule);
	}
	return out;
}

/** Rules as typed back into the setting. */
export function formatPropertyRules(rules: PropertyRule[]): string {
	return rules.map((rule) => (rule.value === undefined ? rule.name : `${rule.name}: ${rule.value}`)).join(", ");
}

export const sameText = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A property's value as text to compare, or each item's for a list. */
function valueTexts(value: unknown): string[] {
	if (Array.isArray(value)) return value.flatMap(valueTexts);
	if (typeof value === "string") return [value];
	if (typeof value === "number" || typeof value === "boolean") return [String(value)];
	return [];
}

/** The note's value for a property name, matched ignoring case; absent when it has none. */
export function propertyOf(properties: Record<string, unknown>, name: string): { value: unknown } | undefined {
	for (const key of Object.keys(properties)) if (sameText(key, name)) return { value: properties[key] };
	return undefined;
}

/** An owned property's value: under its name, or else under a name it had. */
export function ownedOf(properties: Record<string, unknown>, name: string, former: string[] = []): { value: unknown } | undefined {
	for (const n of [name, ...former]) {
		const found = n ? propertyOf(properties, n) : undefined;
		if (found) return found;
	}
	return undefined;
}

const matchesRule = (properties: Record<string, unknown>, rule: PropertyRule): boolean => {
	const found = propertyOf(properties, rule.name);
	if (!found) return false;
	return rule.value === undefined || valueTexts(found.value).some((text) => sameText(text, rule.value ?? ""));
};

const matchesAny = (properties: Record<string, unknown>, rules: PropertyRule[]): boolean =>
	rules.some((rule) => matchesRule(properties, rule));

export function unique(items: string[]): string[] {
	const out: string[] = [];
	for (const item of items) if (item && !out.includes(item)) out.push(item);
	return out;
}

/** A note's own say: true/yes folds, false/no keeps open, anything else is ignored. */
export function readOverride(value: unknown): boolean | undefined {
	if (typeof value === "boolean") return value;
	if (typeof value !== "string") return undefined;
	const word = value.trim().toLowerCase();
	if (word === "true" || word === "yes") return true;
	if (word === "false" || word === "no") return false;
	return undefined;
}

export const inFolders = (path: string, folders: string[]): boolean =>
	folders.some((folder) => path.startsWith(`${folder}/`));

/** A tag matches itself and every tag nested under it: "project" covers "project/active". */
export const hasTag = (noteTags: string[], wanted: string[]): boolean =>
	noteTags.some((tag) => wanted.some((want) => tag === want || tag.startsWith(`${want}/`)));

/**
 * What happens to a note's properties as it opens, rule by rule:
 *
 * 1. The note's own property (`anv-fold-properties`, unless renamed) decides, if it has one.
 * 2. Notes with a layout stay open, if "Leave notes with a layout open" is on.
 * 3. Skipped folders, tags and properties, and new notes, are left alone.
 * 4. Then the note must be in the folders, have the tags, match the properties and
 *    have as many properties as asked for,
 * 5. and be open in the view asked for.
 *
 * "fold" folds it. "open" keeps it open, and asks other Anvil plugins to as well.
 * undefined leaves it alone here, and leaves other plugins to their own settings.
 */
export function decide(note: NoteFacts, settings: FoldSettings): PropertiesOnOpen | undefined {
	const overrideName = settings.overrideOn ? settings.overrideProperty.trim() : "";
	if (overrideName) {
		const own = readOverride(ownedOf(note.properties, overrideName, settings.formerOverrideProperties)?.value);
		if (own !== undefined) return own ? "fold" : "open";
	}
	if (note.hasLayout && settings.leaveLayoutsOpen) return "open";

	if (inFolders(note.path, settings.skipFolders)) return undefined;
	if (hasTag(note.tags, settings.skipTags)) return undefined;
	if (matchesAny(note.properties, settings.skipProperties)) return undefined;
	if (settings.leaveNewOpen && note.ageMs < NEW_NOTE_MS) return undefined;

	if (settings.folders.length > 0 && !inFolders(note.path, settings.folders)) return undefined;
	if (settings.tags.length > 0 && !hasTag(note.tags, settings.tags)) return undefined;
	if (settings.properties.length > 0 && !matchesAny(note.properties, settings.properties)) return undefined;
	// The note's own say isn't one of the properties it is folded for.
	const own = overrideName ? [overrideName, ...(settings.formerOverrideProperties ?? [])] : [];
	const count = Object.keys(note.properties).filter((key) => !own.some((n) => sameText(key, n))).length;
	if (count === 0 || count < settings.minProperties) return undefined;

	if (settings.view !== "both" && settings.view !== note.view) return undefined;
	return "fold";
}

/**
 * Why a note's properties fold or not as it opens, in words, following `decide`:
 * its own property, a layout kept open, the rules, or nothing that applies.
 */
export function foldReason(note: NoteFacts, settings: FoldSettings): string {
	const overrideName = settings.overrideOn ? settings.overrideProperty.trim() : "";
	if (overrideName) {
		const own = readOverride(ownedOf(note.properties, overrideName, settings.formerOverrideProperties)?.value);
		if (own !== undefined) return own ? `Its own "${overrideName}" folds them as it opens.` : `Its own "${overrideName}" keeps them open.`;
	}
	if (note.hasLayout && settings.leaveLayoutsOpen) return "Kept open as it opens, since it holds a layout.";
	return decide(note, settings) === "fold" ? "Your rules fold them as it opens." : "Your rules leave them as they open.";
}

/** A line opening an Anvil-Layouts block, as Anvil-Layouts itself recognizes one. */
const LAYOUT_FENCE = new RegExp(`^ {0,3}(?:\`{3,}|~{3,})\\s*${LAYOUTS_BLOCK_LANGUAGE}\\s*$`, "m");

export function holdsLayout(text: string): boolean {
	return LAYOUT_FENCE.test(text);
}

/** What `decide` needs, from Obsidian's cache, the note's text and the view it is open in. */
export async function noteFacts(app: App, file: TFile, view: MarkdownView): Promise<NoteFacts> {
	// Read through the cache, not the view: just after a note opens, the view may not hold it yet.
	const text = await app.vault.cachedRead(file);
	const cache = app.metadataCache.getFileCache(file);
	const { position: _position, ...properties } = (cache?.frontmatter ?? {}) as Record<string, unknown>;
	return {
		path: file.path,
		properties,
		tags: unique((cache ? (getAllTags(cache) ?? []) : []).map((tag) => tag.replace(/^#/, "").toLowerCase())),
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

	/** Whether the note in `view` has its properties folded: null when it shows none. */
	isFolded(view: MarkdownView): boolean | null {
		const shown = this.propertiesIn(view);
		return shown ? shown.hasClass("is-collapsed") : null;
	}

	/** Folds or unfolds the properties in `view` now, with their heading's own click. */
	toggle(view: MarkdownView): void {
		this.propertiesIn(view)?.querySelector<HTMLElement>(".metadata-properties-heading")?.click();
	}

	/**
	 * Calls back when the properties in `view` fold or unfold, by any means (their own
	 * heading included), until the returned function is called.
	 */
	watchFold(view: MarkdownView, callback: () => void): () => void {
		const shown = this.propertiesIn(view);
		if (!shown) return () => {};
		let folded = shown.hasClass("is-collapsed");
		const observer = new MutationObserver(() => {
			const now = shown.hasClass("is-collapsed");
			if (now === folded) return;
			folded = now;
			callback();
		});
		observer.observe(shown, { attributes: true, attributeFilter: ["class"] });
		return () => observer.disconnect();
	}

	/** Why the note in `view` folds or not as it opens, in words. */
	async reasonFor(view: MarkdownView): Promise<string> {
		return view.file ? foldReason(await noteFacts(this.app, view.file, view), this.settings()) : "";
	}

	/** The properties panel `view` shows now, in the mode it is in. */
	private propertiesIn(view: MarkdownView): HTMLElement | null {
		return view.containerEl.querySelector<HTMLElement>(
			view.getMode() === "preview"
				? ".markdown-reading-view .metadata-container"
				: ".markdown-source-view .metadata-container"
		);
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
		const shown = this.propertiesIn(view);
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
