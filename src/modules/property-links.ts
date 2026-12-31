/**
 * Property links: links, bold, italics and other formatting drawn in properties, in the
 * cells of bases and in notes' properties panels. Obsidian draws a link there only when
 * it's all of a value, and shows the code of everything else. Notes and bases aren't
 * changed.
 *
 * A property's value in either is a field, and Obsidian saves what's in it. So nothing
 * in it is touched: the drawn text is an element of its own beside the field, which is
 * hidden while it isn't being typed in (styles.css). Cells that only show a value, such
 * as a formula's or a card's, have their text swapped for it, and get it back when the
 * tool is turned off.
 *
 * Bases makes and reuses cells as a table scrolls, so each base and panel is watched
 * while it's on the page. Drawing a cell that's already right changes nothing, which is what ends
 * the round of changes a drawing starts.
 */

import { Component, FileView, HoverParent, HoverPopover, Keymap, Menu, TFile, getLinkpath } from "obsidian";
import { symbolsPostProcessor } from "../symbols/reading";
import type { ToolContext } from "./context";
import { Inline, inlineParts, isFormatted, misreadLink } from "./property-links-text";

export interface PropertyLinksSettings {
	inBases: boolean;
	/** In a note's properties, and the sidebar's view of them. */
	inPanel: boolean;
}

export function defaultPropertyLinksSettings(): PropertyLinksSettings {
	return { inBases: true, inPanel: true };
}

const BASE = ".bases-view";
const PANEL = ".metadata-container";
const CELL = "[data-property-type]";
/** What a field shows its value in: a text's, a text's that's a link, and a list item's. */
const FIELD = ".metadata-input-longtext, .metadata-link-inner, .multi-select-pill-content";
/** The same where a value is only shown: each item of a list, or the cell itself. */
const ITEM = ".value-list-element";
const SHOWN = "bases-rendered-value";

const TEXT = "at-property-text";
/** On the field that a drawn text stands in for. */
const HIDDEN = "at-property-source";

const isElement = (node: Node): node is HTMLElement => node.nodeType === Node.ELEMENT_NODE;

const TAGS = { strong: "strong", em: "em", del: "del", mark: "mark" } as const;

export class PropertyLinksModule extends Component implements HoverParent {
	hoverPopover: HoverPopover | null = null;
	/** Each window's watcher for bases and panels coming and going. */
	private pages = new Map<Document, MutationObserver>();
	/** Each base's and panel's watcher for its values. */
	private views = new Map<HTMLElement, MutationObserver>();
	/** What a drawn text stands for, to tell when its cell has another value. */
	private values = new WeakMap<HTMLElement, string>();
	/** What a cell that only shows a value had in it, by the text drawn there. */
	private swapped = new WeakMap<HTMLElement, Node[]>();
	/** Inline glyphs, while that tool is on. */
	private readonly glyphs: (el: HTMLElement) => void;

	constructor(private readonly ctx: ToolContext) {
		super();
		const draw = symbolsPostProcessor(
			() => (this.ctx.data().modules["styled-symbols"] === true ? this.ctx.data().symbols.rules : []),
			(path) => {
				const file = this.ctx.app.vault.getFileByPath(path);
				return file ? this.ctx.app.vault.getResourcePath(file) : null;
			}
		) as (el: HTMLElement) => void;
		this.glyphs = draw;
	}

	onload(): void {
		const { workspace } = this.ctx.app;
		this.ctx.onSettingsChanged(this, () => this.redraw());
		this.registerEvent(workspace.on("window-open", (_, win) => this.attach(win.document)));
		this.registerEvent(workspace.on("window-close", (_, win) => this.detach(win.document)));
		workspace.onLayoutReady(() => {
			this.attach(activeDocument);
			workspace.iterateAllLeaves((leaf) => this.attach(leaf.view.containerEl.doc));
		});
	}

	onunload(): void {
		for (const doc of Array.from(this.pages.keys())) this.detach(doc);
	}

	private attach(doc: Document): void {
		if (this.pages.has(doc)) return;
		const watcher = new MutationObserver((mutations) => {
			let removed = false;
			for (const mutation of mutations) {
				removed ||= mutation.removedNodes.length > 0;
				mutation.addedNodes.forEach((node) => {
					if (!isElement(node)) return;
					this.placesIn(node).forEach((place) => this.watch(place));
				});
			}
			if (removed) this.forgetGone();
		});
		watcher.observe(doc.body, { childList: true, subtree: true });
		this.pages.set(doc, watcher);
		this.placesIn(doc.body).forEach((place) => this.watch(place));
	}

	private detach(doc: Document): void {
		this.pages.get(doc)?.disconnect();
		this.pages.delete(doc);
		for (const [view, watcher] of Array.from(this.views)) {
			if (view.doc !== doc) continue;
			watcher.disconnect();
			this.views.delete(view);
			this.undrawIn(view);
		}
	}

	/** The bases and panels the settings ask for in part of a page. */
	private placesIn(el: HTMLElement): HTMLElement[] {
		const { inBases, inPanel } = this.ctx.data().propertyLinks;
		const wanted = [...(inBases ? [BASE] : []), ...(inPanel ? [PANEL] : [])].join(", ");
		if (!wanted) return [];
		return [...(el.matches(wanted) ? [el] : []), ...(el.firstElementChild ? Array.from(el.querySelectorAll<HTMLElement>(wanted)) : [])];
	}

	private undrawIn(place: HTMLElement): void {
		place.querySelectorAll<HTMLElement>(`.${TEXT}`).forEach((text) => this.undraw(text));
	}

	/** Draws a base's cells, or a panel's values, and again whenever one is added or its value changes. */
	private watch(view: HTMLElement): void {
		if (this.views.has(view)) return;
		const watcher = new MutationObserver((mutations) => {
			const cells = new Set<HTMLElement>();
			for (const { target, addedNodes } of mutations) {
				const at = isElement(target) ? target : target.parentElement;
				if (!at || at.closest(`.${TEXT}`)) continue;
				const cell = at.closest<HTMLElement>(CELL);
				if (cell) cells.add(cell);
				else addedNodes.forEach((node) => isElement(node) && this.cellsIn(node).forEach((c) => cells.add(c)));
			}
			cells.forEach((cell) => this.draw(cell));
		});
		watcher.observe(view, {
			childList: true,
			subtree: true,
			characterData: true,
			attributes: true,
			attributeFilter: ["data-href", "data-property-type"],
		});
		this.views.set(view, watcher);
		this.cellsIn(view).forEach((cell) => this.draw(cell));
	}

	/** Lets go of bases and panels no longer in any window. */
	private forgetGone(): void {
		for (const [view, watcher] of Array.from(this.views)) {
			if (view.isConnected) continue;
			watcher.disconnect();
			this.views.delete(view);
		}
	}

	private cellsIn(el: HTMLElement): HTMLElement[] {
		return [...(el.matches(CELL) ? [el] : []), ...Array.from(el.querySelectorAll<HTMLElement>(CELL))];
	}

	/** Everything again, after a setting or a glyph changed. */
	private redraw(): void {
		for (const [view, watcher] of Array.from(this.views)) {
			watcher.disconnect();
			this.undrawIn(view);
		}
		this.views.clear();
		for (const doc of this.pages.keys()) this.placesIn(doc.body).forEach((place) => this.watch(place));
	}

	private draw(cell: HTMLElement): void {
		if (cell.hasClass(SHOWN)) {
			const items = Array.from(cell.querySelectorAll<HTMLElement>(ITEM));
			for (const item of items.length > 0 ? items : [cell]) this.drawShown(item);
		} else cell.querySelectorAll<HTMLElement>(FIELD).forEach((field) => this.drawField(field));
	}

	/** A field's value drawn beside it. */
	private drawField(field: HTMLElement): void {
		const there = field.nextElementSibling;
		const drawn = there && isElement(there) && there.hasClass(TEXT) ? there : null;
		const value = this.formattedValue(field, field.dataset.href);
		if (drawn && value !== null && this.values.get(drawn) === value) return;
		if (drawn) this.undraw(drawn);
		if (value === null) return;
		const text = this.textFor(value, field);
		// Selecting the text, but not a link in it, is selecting the field.
		if (field.isContentEditable) text.addEventListener("click", () => field.focus());
		field.addClass(HIDDEN);
		field.after(text);
	}

	/** A value that's only shown, drawn in its place. */
	private drawShown(el: HTMLElement): void {
		if (el.querySelector(`:scope > .${TEXT}`)) return;
		const children = Array.from(el.childNodes);
		const [only] = children;
		if (children.length !== 1) return;
		const link = isElement(only) && only.matches(".internal-link[data-href]") ? only : null;
		// Anything else in there is a picture, an icon or what a formula made.
		if (!link && only.nodeType !== Node.TEXT_NODE) return;
		const value = this.formattedValue(el, link?.dataset.href);
		if (value === null) return;
		const text = this.textFor(value, el);
		this.swapped.set(text, children);
		el.replaceChildren(text);
	}

	/** The value an element shows, or null when Obsidian already shows it as it should be. */
	private formattedValue(el: HTMLElement, href: string | undefined): string | null {
		const words = el.textContent ?? "";
		if (href !== undefined) return misreadLink(href, words);
		return isFormatted(inlineParts(words)) || this.hasGlyph(words) ? words : null;
	}

	private hasGlyph(words: string): boolean {
		const { modules, symbols } = this.ctx.data();
		return modules["styled-symbols"] === true && symbols.rules.some((rule) => rule.match !== "" && words.includes(rule.match));
	}

	private undraw(text: HTMLElement): void {
		const had = this.swapped.get(text);
		if (had) text.replaceWith(...had);
		else {
			text.previousElementSibling?.removeClass(HIDDEN);
			text.remove();
		}
	}

	private textFor(value: string, near: HTMLElement): HTMLElement {
		// Putting it in another window's page makes it that page's.
		const text = createSpan({ cls: TEXT });
		this.values.set(text, value);
		this.fill(text, inlineParts(value), this.sourceOf(near));
		this.glyphs(text);
		return text;
	}

	/**
	 * The note a value is in, where a short link is looked up from: a panel's note, or in
	 * a base the one its row links, when it shows one.
	 */
	private sourceOf(cell: HTMLElement): string {
		if (cell.closest(PANEL)) {
			let file: TFile | null = null;
			this.ctx.app.workspace.iterateAllLeaves((leaf) => {
				if (leaf.view instanceof FileView && leaf.view.containerEl.contains(cell)) file = leaf.view.file;
			});
			return ((file as TFile | null) ?? this.ctx.app.workspace.getActiveFile())?.path ?? "";
		}
		const row = cell.closest(".bases-tr, .bases-cards-item, .bases-list-item");
		const path = row?.querySelector<HTMLElement>(`.internal-link[data-href$=".md"]`)?.dataset.href;
		return path !== undefined && this.ctx.app.vault.getFileByPath(path) ? path : "";
	}

	private fill(el: HTMLElement, parts: Inline[], source: string): void {
		for (const part of parts) {
			if (part.type === "text") el.append(part.text);
			else if (part.type === "code") el.createEl("code", { text: part.text });
			else if (part.type === "link") this.addLink(el, part.target, part.text, source);
			else if (part.type === "url") {
				const link = el.createEl("a", { cls: "external-link", href: part.url, attr: { target: "_blank", rel: "noopener nofollow" } });
				link.addEventListener("click", (event) => event.stopPropagation());
				this.fill(link, part.inside, source);
			} else this.fill(el.createEl(TAGS[part.type]), part.inside, source);
		}
	}

	/** A link that works as one in a note: a click, a middle click, a preview and a menu. */
	private addLink(el: HTMLElement, target: string, words: string, source: string): void {
		const { workspace, metadataCache } = this.ctx.app;
		const link = el.createEl("a", { cls: "internal-link", text: words, attr: { "data-href": target } });
		if (!metadataCache.getFirstLinkpathDest(getLinkpath(target), source)) link.addClass("is-unresolved");
		const open = (event: MouseEvent): void => {
			event.preventDefault();
			event.stopPropagation();
			void workspace.openLinkText(target, source, Keymap.isModEvent(event));
		};
		link.addEventListener("click", open);
		link.addEventListener("auxclick", (event) => {
			if (event.button === 1) open(event);
		});
		// The cell would start editing.
		link.addEventListener("mousedown", (event) => event.stopPropagation());
		link.addEventListener("mouseover", (event) => {
			workspace.trigger("hover-link", { event, source: "preview", hoverParent: this, targetEl: link, linktext: target, sourcePath: source });
		});
		link.addEventListener("contextmenu", (event) => {
			const menu = new Menu();
			if (!workspace.handleLinkContextMenu(menu, target, source)) return;
			event.preventDefault();
			event.stopPropagation();
			menu.showAtMouseEvent(event);
		});
	}
}
