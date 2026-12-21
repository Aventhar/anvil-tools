/**
 * Hidden properties: chosen properties are hidden from the properties panel. They
 * stay in the note, and work as before; only the row is out of sight.
 *
 * Obsidian draws each property as a `.metadata-property` row with its name in
 * `data-property-key`. This module marks the rows to hide with a class, and
 * styles.css hides them: no style is written from code. A watcher on each window
 * marks rows as they are drawn, renamed or added.
 */

import { App, Component } from "obsidian";
import type { ToolContext } from "./context";
import type { AnvilToolsData } from "../settings";

export interface HiddenPropertiesSettings {
	/** Property names to hide, compared ignoring case. */
	names: string[];
	/** Also hide the properties the other tools read, while those tools use them. */
	hideToolProperties: boolean;
	/** Leave them showing in the Properties sidebar, where they can still be edited. */
	showInSidebar: boolean;
	/** Hide a note's properties panel when every property in it is hidden. */
	hideEmptyPanel: boolean;
}

export function defaultHiddenPropertiesSettings(): HiddenPropertiesSettings {
	return { names: [], hideToolProperties: true, showInSidebar: true, hideEmptyPanel: true };
}

/** "cssclasses, Aliases" → ["cssclasses", "aliases"]: commas or lines, any case, each once. */
export function parsePropertyNames(text: string): string[] {
	const out: string[] = [];
	for (const part of text.split(/[,\n]/)) {
		const name = part.trim().toLowerCase();
		if (name && !out.includes(name)) out.push(name);
	}
	return out;
}

/**
 * The properties the other tools read, while each is on and reading it: Fold
 * properties' and Note view's own say, and Note view's lock.
 */
export function toolPropertyNames(data: AnvilToolsData): string[] {
	const names: string[] = [];
	if (data.modules["fold-properties"] && data.foldProperties.overrideOn) names.push(data.foldProperties.overrideProperty, ...(data.foldProperties.formerOverrideProperties ?? []));
	if (data.modules["note-default-view"]) {
		if (data.noteView.overrideOn) names.push(data.noteView.overrideProperty, ...(data.noteView.formerOverrideProperties ?? []));
		if (data.noteView.lockOn) names.push(data.noteView.lockProperty, ...(data.noteView.formerLockProperties ?? []));
	}
	if (data.modules["note-styles"]) names.push(data.noteStyles.property, ...(data.noteStyles.formerProperties ?? []));
	return names.map((name) => name.trim().toLowerCase()).filter(Boolean);
}

/** Every property name to hide, lower case. */
export function hiddenNames(data: AnvilToolsData): Set<string> {
	const settings = data.hiddenProperties;
	return new Set([...settings.names, ...(settings.hideToolProperties ? toolPropertyNames(data) : [])]);
}

/** On a row to hide. */
const HIDDEN_ROW = "at-hidden-property";
/** On a panel whose every row is hidden, when such panels are hidden. */
const EMPTY_PANEL = "at-all-properties-hidden";
/** On the body while hidden properties are shown for now, by the command. */
const SHOWING = "at-showing-hidden-properties";

/** An element, in any window. */
const isElement = (node: Node): node is HTMLElement => node.nodeType === Node.ELEMENT_NODE;

const ROW = ".metadata-property";
const PANEL = ".metadata-container";
const SIDEBAR = '.workspace-leaf-content[data-type="file-properties"]';

export class HiddenPropertiesModule extends Component {
	private watchers = new Map<Document, MutationObserver>();
	/** Shown for now by the command, until it's run again or the module stops. Not saved. */
	private showing = false;

	private app: App;
	private data: () => AnvilToolsData;

	constructor(private ctx: ToolContext) {
		super();
		this.app = ctx.app;
		this.data = () => ctx.data();
	}

	onload(): void {
		const { workspace } = this.app;
		// Its own settings, and the property names other tools read, can change at any time.
		this.ctx.onSettingsChanged(this, () => this.refresh());
		this.registerEvent(workspace.on("window-open", (_, win) => this.attach(win.document)));
		this.registerEvent(workspace.on("window-close", (_, win) => this.detach(win.document)));
		workspace.onLayoutReady(() => {
			this.attach(activeDocument);
			workspace.iterateAllLeaves((leaf) => this.attach(leaf.view.containerEl.doc));
		});
	}

	onunload(): void {
		for (const doc of Array.from(this.watchers.keys())) this.detach(doc);
	}

	/** Shows hidden properties for now, or hides them again. */
	toggleShowing(): void {
		this.showing = !this.showing;
		for (const doc of this.watchers.keys()) doc.body.toggleClass(SHOWING, this.showing);
	}

	get isShowing(): boolean {
		return this.showing;
	}

	/** Marks every row again, after the settings changed. */
	refresh(): void {
		for (const doc of this.watchers.keys()) this.markAll(doc);
	}

	private attach(doc: Document): void {
		if (this.watchers.has(doc)) return;
		const watcher = new MutationObserver((mutations) => this.changed(mutations));
		watcher.observe(doc.body, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["data-property-key"],
		});
		this.watchers.set(doc, watcher);
		doc.body.toggleClass(SHOWING, this.showing);
		this.markAll(doc);
	}

	/** Stops watching a window, and takes every mark off it. */
	private detach(doc: Document): void {
		this.watchers.get(doc)?.disconnect();
		this.watchers.delete(doc);
		doc.body.removeClass(SHOWING);
		for (const el of Array.from(doc.querySelectorAll(`.${HIDDEN_ROW}, .${EMPTY_PANEL}`))) {
			el.removeClasses([HIDDEN_ROW, EMPTY_PANEL]);
		}
	}

	private markAll(doc: Document): void {
		const names = hiddenNames(this.data());
		for (const row of Array.from(doc.querySelectorAll<HTMLElement>(ROW))) this.markRow(row, names);
		for (const panel of Array.from(doc.querySelectorAll<HTMLElement>(PANEL))) this.markPanel(panel);
	}

	/** Rows drawn, removed or renamed: mark them, and look again at the panels they're in. */
	private changed(mutations: MutationRecord[]): void {
		const names = hiddenNames(this.data());
		const panels = new Set<HTMLElement>();
		const touch = (target: Node): void => {
			// By node type, not instanceof: a pop-out window's elements have its own classes.
			if (!isElement(target)) return;
			const node = target;
			const rows = node.matches(ROW) ? [node] : Array.from(node.querySelectorAll<HTMLElement>(ROW));
			for (const row of rows) this.markRow(row, names);
			const panel = node.closest<HTMLElement>(PANEL);
			if (panel) panels.add(panel);
			for (const inner of Array.from(node.querySelectorAll<HTMLElement>(PANEL))) panels.add(inner);
		};
		for (const mutation of mutations) {
			if (mutation.type === "attributes") {
				touch(mutation.target);
				continue;
			}
			// Rows added; and the panel a row was taken out of.
			mutation.addedNodes.forEach(touch);
			if (mutation.removedNodes.length > 0 && isElement(mutation.target)) {
				const panel = mutation.target.closest<HTMLElement>(PANEL);
				if (panel) panels.add(panel);
			}
		}
		for (const panel of panels) this.markPanel(panel);
	}

	private markRow(row: HTMLElement, names: Set<string>): void {
		const key = (row.getAttribute("data-property-key") ?? "").trim().toLowerCase();
		const inSidebar = this.data().hiddenProperties.showInSidebar && row.closest(SIDEBAR) !== null;
		row.toggleClass(HIDDEN_ROW, key !== "" && names.has(key) && !inSidebar);
	}

	/** A panel whose every row is hidden is hidden too, when that's asked for. */
	private markPanel(panel: HTMLElement): void {
		const rows = Array.from(panel.querySelectorAll<HTMLElement>(ROW));
		const empty =
			this.data().hiddenProperties.hideEmptyPanel &&
			rows.length > 0 &&
			rows.every((row) => row.hasClass(HIDDEN_ROW));
		panel.toggleClass(EMPTY_PANEL, empty);
	}
}
