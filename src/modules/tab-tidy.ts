/**
 * Tab tidy: one tab per note. Opening a note already open in another tab goes to
 * that tab instead. The new tab closes if it was empty, or goes back to the note it
 * showed before. A command closes the duplicates already open.
 *
 * Which tabs count as duplicates, and what happens, is decided by plain functions,
 * so the rules can be tested without Obsidian.
 */

import { App, Component, Notice, TFile, WorkspaceLeaf } from "obsidian";
import { plural } from "../kit/text";

export interface TabTidySettings {
	/**
	 * Let a note be open twice when the tabs are in different tab groups, such as a
	 * split beside it: only tabs in the same group count as duplicates.
	 */
	allowSplits: boolean;
}

export function defaultTabTidySettings(): TabTidySettings {
	return { allowSplits: true };
}

/** A tab, as the rules see it. */
export interface TabFacts {
	id: string;
	/** The file it shows, or null for an empty tab or one showing no file. */
	path: string | null;
	/** Its view type, such as "markdown" or "pdf": a note in Reading view and its canvas aren't duplicates. */
	type: string;
	/** Its tab group. */
	group: string;
}

/** Whether two tabs show the same file the same way, and count as duplicates under these settings. */
export function sameTab(a: TabFacts, b: TabFacts, settings: TabTidySettings): boolean {
	if (a.id === b.id || a.path === null || a.path !== b.path || a.type !== b.type) return false;
	return !settings.allowSplits || a.group === b.group;
}

/**
 * What happens to a tab that has just come to show a file another tab shows:
 * "close" a tab that was new or empty, "restore" one that showed another file
 * (`previous`), or nothing when it showed this file already, as switching tabs does.
 */
export function onDuplicate(previous: string | null | undefined, path: string): "close" | "restore" | "none" {
	if (previous === path) return "none";
	return previous ? "restore" : "close";
}

/**
 * The duplicates to close: for each set of tabs showing the same file, every tab but
 * one. The one kept is `keep` if it's among them, else the first.
 */
export function duplicatesToClose(tabs: TabFacts[], settings: TabTidySettings, keep?: string): string[] {
	const close: string[] = [];
	const handled = new Set<string>();
	for (const tab of tabs) {
		if (handled.has(tab.id) || tab.path === null) continue;
		const set = [tab, ...tabs.filter((other) => sameTab(tab, other, settings))];
		for (const member of set) handled.add(member.id);
		if (set.length < 2) continue;
		const kept = set.find((member) => member.id === keep) ?? set[0];
		for (const member of set) if (member !== kept) close.push(member.id);
	}
	return close;
}

export class TabTidyModule extends Component {
	/** The file each tab last showed, as this module saw it: what it goes back to. */
	private shown = new WeakMap<WorkspaceLeaf, string | null>();
	/** Ids for tabs, for the rules: stable while the module runs. */
	private ids = new WeakMap<object, string>();
	private nextId = 0;
	/** Set while the module itself is moving tabs, so its own changes aren't acted on. */
	private busy = false;
	private stopped = false;

	constructor(
		private app: App,
		private settings: () => TabTidySettings
	) {
		super();
	}

	onload(): void {
		const { workspace } = this.app;
		workspace.onLayoutReady(() => {
			// Tabs open at start are taken as they are, duplicates included: the command tidies them.
			for (const leaf of this.tabs()) this.shown.set(leaf, this.pathOf(leaf));
			this.registerEvent(workspace.on("file-open", () => this.checkActive()));
			this.registerEvent(workspace.on("active-leaf-change", () => this.checkActive()));
		});
	}

	onunload(): void {
		this.stopped = true;
	}

	/** Closes every duplicate tab, keeping the active one where it's among them. Says how many. */
	closeDuplicates(): void {
		const tabs = this.tabs();
		const active = this.app.workspace.getMostRecentLeaf();
		const close = new Set(
			duplicatesToClose(
				tabs.map((leaf) => this.factsOf(leaf)),
				this.settings(),
				active ? this.idOf(active) : undefined
			)
		);
		for (const leaf of tabs) if (close.has(this.idOf(leaf))) leaf.detach();
		new Notice(
			close.size === 0 ? "Nothing to close: no tab shows a note another tab shows." : `Closed ${plural(close.size, "duplicate tab")}.`
		);
	}

	private checkActive(): void {
		if (this.busy || this.stopped) return;
		const leaf = this.app.workspace.getMostRecentLeaf();
		if (!leaf || !this.isTab(leaf)) return;
		const path = this.pathOf(leaf);
		const previous = this.shown.get(leaf);
		this.shown.set(leaf, path);
		if (path === null) return;

		const facts = this.factsOf(leaf);
		const settings = this.settings();
		const other = this.tabs().find((tab) => sameTab(facts, this.factsOf(tab), settings));
		if (!other) return;
		const action = onDuplicate(previous, path);
		if (action === "none") return;
		// After the event: the tab is still being set up while it's handled.
		const win = leaf.view.containerEl.win;
		win.setTimeout(() => void this.goTo(other, leaf, action === "close" ? null : previous ?? null), 0);
	}

	/**
	 * Shows the tab that had the note, where the new one was scrolled to (a heading a
	 * link pointed at, say), and puts the new tab back: closed, or on its old file.
	 */
	private async goTo(existing: WorkspaceLeaf, duplicate: WorkspaceLeaf, previous: string | null): Promise<void> {
		if (this.stopped) return;
		this.busy = true;
		try {
			const where = duplicate.getEphemeralState() as Record<string, unknown>;
			const file = previous ? this.app.vault.getAbstractFileByPath(previous) : null;
			if (file instanceof TFile) {
				await duplicate.openFile(file, { active: false });
				this.shown.set(duplicate, file.path);
			} else {
				duplicate.detach();
			}
			this.app.workspace.setActiveLeaf(existing, { focus: true });
			if (Object.keys(where).length > 0) existing.setEphemeralState(where);
		} finally {
			this.busy = false;
		}
	}

	/** Tabs in the main area and pop-out windows: not the sidebars. */
	private tabs(): WorkspaceLeaf[] {
		const out: WorkspaceLeaf[] = [];
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (this.isTab(leaf)) out.push(leaf);
		});
		return out;
	}

	private isTab(leaf: WorkspaceLeaf): boolean {
		const root = leaf.getRoot();
		return root !== this.app.workspace.leftSplit && root !== this.app.workspace.rightSplit;
	}

	/** The file a tab shows, loaded or not yet: a tab not yet looked at still names its file. */
	private pathOf(leaf: WorkspaceLeaf): string | null {
		const file = (leaf.view as { file?: TFile | null }).file;
		if (file) return file.path;
		const state = leaf.getViewState().state as { file?: unknown } | undefined;
		return typeof state?.file === "string" ? state.file : null;
	}

	private factsOf(leaf: WorkspaceLeaf): TabFacts {
		return {
			id: this.idOf(leaf),
			path: this.pathOf(leaf),
			type: leaf.getViewState().type,
			group: leaf.parent ? this.idOf(leaf.parent) : "",
		};
	}

	private idOf(item: object): string {
		let id = this.ids.get(item);
		if (!id) {
			id = `t${++this.nextId}`;
			this.ids.set(item, id);
		}
		return id;
	}
}
