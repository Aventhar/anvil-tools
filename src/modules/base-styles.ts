/**
 * Base styles: how every base's table view looks, across the vault: its header row,
 * its rows, and every other row. Unset, each keeps the theme's look.
 *
 * Obsidian declares its Bases variables on the body (`--bases-table-header-background`
 * and the like). Those it has are set there; the rest are this module's own variables,
 * read by rules in styles.css while a class on the body says they're set. Set on the
 * body, anything nearer wins: an Anvil-Layouts block's settings, a callout's own.
 *
 * Bases draws only the rows in view, placing each by its `top`, and reuses them as the
 * table scrolls: which row is "every other" can't be told from the page's order. A
 * watcher marks each row from its place, while every other row has a look of its own.
 */

import { Component } from "obsidian";
import { anvilFolder, type ToolContext } from "./context";
import { fontFamilyCss } from "../kit/glyphs";
import { PaletteStore } from "../kit/palette-store";

export interface BaseStylesSettings {
	headerFont: string;
	headerSize: string;
	headerColor: string;
	headerBackground: string;
	rowFont: string;
	rowSize: string;
	rowColor: string;
	rowBackground: string;
	/** Every other row: the second, fourth, sixth. */
	altColor: string;
	altBackground: string;
	rowHeight: string;
}

export function defaultBaseStylesSettings(): BaseStylesSettings {
	return {
		headerFont: "",
		headerSize: "",
		headerColor: "",
		headerBackground: "",
		rowFont: "",
		rowSize: "",
		rowColor: "",
		rowBackground: "",
		altColor: "",
		altBackground: "",
		rowHeight: "",
	};
}

/** A bare number is pixels: "14" → "14px". Anything else as written. */
export function lengthValue(value: string): string {
	const text = value.trim();
	return /^\d+(\.\d+)?$/.test(text) ? `${text}px` : text;
}

export interface BaseStylesLook {
	/** Variables for the body: Obsidian's own Bases ones, and this module's. */
	props: Record<string, string>;
	/** Classes for the body, each saying one of this module's rules applies. */
	classes: string[];
}

/** What the settings set on the body. Plain code, so it's tested on its own. */
export function baseStylesLook(settings: BaseStylesSettings): BaseStylesLook {
	const props: Record<string, string> = {};
	const classes: string[] = [];
	const own = (name: string, value: string): void => {
		if (!value) return;
		props[`--at-base-${name}`] = value;
		classes.push(`at-base-${name}`);
	};
	const s = Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, String(value ?? "").trim()])) as unknown as BaseStylesSettings;

	// Obsidian's own.
	if (s.headerBackground) {
		props["--bases-table-header-background"] = s.headerBackground;
		props["--bases-table-header-background-hover"] = s.headerBackground;
	}
	if (s.headerColor) props["--bases-table-header-color"] = s.headerColor;
	if (s.rowSize) props["--bases-table-font-size"] = lengthValue(s.rowSize);
	if (s.rowHeight) props["--bases-table-row-height"] = lengthValue(s.rowHeight);

	// This module's.
	own("header-font", s.headerFont ? fontFamilyCss(s.headerFont) : "");
	own("header-size", s.headerSize ? lengthValue(s.headerSize) : "");
	own("row-font", s.rowFont ? fontFamilyCss(s.rowFont) : "");
	own("row-color", s.rowColor);
	own("row-background", s.rowBackground);
	own("alt-color", s.altColor);
	own("alt-background", s.altBackground);
	return { props, classes };
}

/** Whether every other row has a look of its own, so rows need marking. */
export const marksRows = (settings: BaseStylesSettings): boolean => Boolean(settings.altColor.trim() || settings.altBackground.trim());

/** On every other row of a base's table. */
export const ALT_ROW = "at-base-alt";
const TBODY = ".bases-tbody";
const ROW = ".bases-tr";

/**
 * Whether a row is one of every other, from its place: Bases sets each row's `top` to
 * its index times the row height, which it also sets on the table body.
 */
export function isAltRow(top: string, rowHeight: string): boolean {
	const at = parseFloat(top);
	const height = parseFloat(rowHeight);
	if (!Number.isFinite(at) || !Number.isFinite(height) || height <= 0) return false;
	return Math.round(at / height) % 2 === 1;
}

const isElement = (node: Node): node is HTMLElement => node.nodeType === Node.ELEMENT_NODE;

export class BaseStylesModule extends Component {
	/** What's set on each window's body now, to take off again. */
	private applied = new Map<Document, BaseStylesLook>();
	/** Each window's watcher for table bodies coming and going, while rows are marked. */
	private pageWatchers = new Map<Document, MutationObserver>();
	/** Each table body's watcher for its rows moving. */
	private bodyWatchers = new Map<HTMLElement, MutationObserver>();

	/** The suite's palette, offered by the color pickers. */
	readonly palette: PaletteStore;

	constructor(readonly ctx: ToolContext) {
		super();
		this.palette = this.addChild(new PaletteStore(ctx.app, { folder: () => anvilFolder(ctx.data()) }));
	}

	onload(): void {
		const { workspace } = this.ctx.app;
		this.ctx.onSettingsChanged(this, () => this.refresh());
		this.registerEvent(workspace.on("window-open", (_, win) => this.attach(win.document)));
		this.registerEvent(workspace.on("window-close", (_, win) => this.detach(win.document)));
		workspace.onLayoutReady(() => {
			this.attach(activeDocument);
			workspace.iterateAllLeaves((leaf) => this.attach(leaf.view.containerEl.doc));
		});
	}

	onunload(): void {
		for (const doc of Array.from(this.applied.keys())) this.detach(doc);
	}

	/** Sets the look again everywhere, after the settings changed. */
	refresh(): void {
		for (const doc of Array.from(this.applied.keys())) {
			this.unapply(doc);
			this.attach(doc);
		}
	}

	private settings(): BaseStylesSettings {
		return this.ctx.data().baseStyles;
	}

	private attach(doc: Document): void {
		if (this.applied.has(doc)) return;
		const look = baseStylesLook(this.settings());
		doc.body.setCssProps(look.props);
		doc.body.addClasses(look.classes);
		this.applied.set(doc, look);
		if (marksRows(this.settings())) this.watch(doc);
	}

	private detach(doc: Document): void {
		this.unapply(doc);
	}

	/** Takes the look, the marks and the watchers off a window. */
	private unapply(doc: Document): void {
		const look = this.applied.get(doc);
		if (look) {
			doc.body.setCssProps(Object.fromEntries(Object.keys(look.props).map((key) => [key, ""])));
			doc.body.removeClasses(look.classes);
		}
		this.applied.delete(doc);
		this.pageWatchers.get(doc)?.disconnect();
		this.pageWatchers.delete(doc);
		for (const [tbody, watcher] of Array.from(this.bodyWatchers)) {
			if (tbody.doc !== doc) continue;
			watcher.disconnect();
			this.bodyWatchers.delete(tbody);
		}
		for (const row of Array.from(doc.querySelectorAll(`.${ALT_ROW}`))) row.removeClass(ALT_ROW);
	}

	/** Watches a window for tables, and marks the rows of those it has. */
	private watch(doc: Document): void {
		const watcher = new MutationObserver((mutations) => {
			for (const mutation of mutations) {
				mutation.addedNodes.forEach((node) => {
					if (!isElement(node)) return;
					if (node.matches(TBODY)) this.watchBody(node);
					else node.querySelectorAll<HTMLElement>(TBODY).forEach((tbody) => this.watchBody(tbody));
				});
			}
			this.forgetGone();
		});
		watcher.observe(doc.body, { childList: true, subtree: true });
		this.pageWatchers.set(doc, watcher);
		doc.querySelectorAll<HTMLElement>(TBODY).forEach((tbody) => this.watchBody(tbody));
	}

	/** Marks a table's rows, and again whenever they're added or moved. */
	private watchBody(tbody: HTMLElement): void {
		if (this.bodyWatchers.has(tbody)) return;
		const watcher = new MutationObserver(() => this.markRows(tbody));
		watcher.observe(tbody, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
		this.bodyWatchers.set(tbody, watcher);
		this.markRows(tbody);
	}

	private markRows(tbody: HTMLElement): void {
		const height = tbody.style.getPropertyValue("--bases-table-row-height");
		for (const row of Array.from(tbody.children)) {
			if (!isElement(row) || !row.matches(ROW)) continue;
			row.toggleClass(ALT_ROW, isAltRow(row.style.top, height));
		}
	}

	/** Lets go of tables no longer in any window. */
	private forgetGone(): void {
		for (const [tbody, watcher] of Array.from(this.bodyWatchers)) {
			if (tbody.isConnected) continue;
			watcher.disconnect();
			this.bodyWatchers.delete(tbody);
		}
	}
}
