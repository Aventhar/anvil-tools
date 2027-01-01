/**
 * The view switcher of a base, the menu under its view's name, with actions of ours at
 * its end. Obsidian has no way to add to that menu, so it's found as it's put on the
 * page: a menu of its own, in the window's body. Should a later Obsidian make it another
 * way, the actions just aren't there; the commands and the base's own menu still are.
 *
 * They're put after the part that Obsidian draws again as it's searched or as a view's
 * settings open in it, so they stay.
 */

import { App, Component, setIcon } from "obsidian";

/** On the toolbar's item with the view's name, and on the menu it opens. */
const SWITCHER = "bases-toolbar-views-menu";
/** On the button whose menu is open. */
const OPEN = "has-active-menu";

export interface SwitcherAction {
	title: string;
	icon: string;
	/** Given the view's name, and the base's button, which is in the tab or note that shows it. */
	run: (view: string, button: HTMLElement) => void;
}

const isElement = (node: Node): node is HTMLElement => node.nodeType === Node.ELEMENT_NODE;

/** The name on a view switcher's button. */
const labelOf = (button: HTMLElement): string => button.querySelector(".text-button-label")?.textContent ?? "";

export class SwitcherActions extends Component {
	private watchers = new Map<Document, MutationObserver>();

	constructor(
		private readonly app: App,
		private readonly actions: SwitcherAction[]
	) {
		super();
	}

	onload(): void {
		const { workspace } = this.app;
		this.registerEvent(workspace.on("window-open", (_, win) => this.attach(win.document)));
		this.registerEvent(workspace.on("window-close", (_, win) => this.detach(win.document)));
		workspace.onLayoutReady(() => {
			this.attach(activeDocument);
			workspace.iterateAllLeaves((leaf) => this.attach(leaf.view.containerEl.doc));
		});
	}

	onunload(): void {
		for (const doc of Array.from(this.watchers.keys())) {
			this.detach(doc);
			doc.querySelectorAll(".at-view-actions").forEach((el) => el.remove());
		}
	}

	private attach(doc: Document): void {
		if (this.watchers.has(doc)) return;
		const watcher = new MutationObserver((mutations) => {
			for (const { addedNodes } of mutations) {
				addedNodes.forEach((node) => {
					if (isElement(node) && node.hasClass("menu") && node.hasClass(SWITCHER)) this.addTo(node);
				});
			}
		});
		// Only the body's own children: that's where menus go.
		watcher.observe(doc.body, { childList: true });
		this.watchers.set(doc, watcher);
	}

	private detach(doc: Document): void {
		this.watchers.get(doc)?.disconnect();
		this.watchers.delete(doc);
	}

	private addTo(menu: HTMLElement): void {
		const button = menu.doc.querySelector<HTMLElement>(`.${SWITCHER} .${OPEN}`);
		if (!button || menu.querySelector(".at-view-actions")) return;
		const list = menu.createDiv({ cls: "at-view-actions" });
		for (const { title, icon, run } of this.actions) {
			const item = list.createDiv({ cls: "at-view-action tappable", attr: { role: "button", tabindex: "0" } });
			setIcon(item.createSpan({ cls: "at-view-action-icon" }), icon);
			item.createSpan({ text: title });
			const choose = (): void => {
				// While a view's settings show, it's that view, which may not be the one in the base.
				const named = menu.querySelector<HTMLInputElement>(".view-config-menu input[type='text']");
				const view = named?.value ?? labelOf(button);
				// Selecting the button again closes its menu.
				button.click();
				run(view, button);
			};
			item.addEventListener("click", choose);
			item.addEventListener("keydown", (event) => {
				if (event.key !== "Enter" && event.key !== " ") return;
				event.preventDefault();
				event.stopPropagation();
				choose();
			});
		}
	}
}

/** Calls back when a base's tab comes to show another view, until the returned function is called. */
export function watchSwitcher(tab: HTMLElement, changed: () => void): () => void {
	const switcher = tab.querySelector<HTMLElement>(`.${SWITCHER}`);
	if (!switcher) return () => {};
	let name = labelOf(switcher);
	const watcher = new MutationObserver(() => {
		const now = labelOf(switcher);
		if (now === name) return;
		name = now;
		changed();
	});
	watcher.observe(switcher, { childList: true, subtree: true, characterData: true });
	return () => watcher.disconnect();
}
