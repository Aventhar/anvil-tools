/**
 * Cards in the settings that fold to their heading, all folded when the tab opens, so
 * the tools can be found at a glance.
 *
 * A folded card's rows are only out of sight (styles.css), not left out: Obsidian's
 * settings search lists no row that isn't drawn. When it goes to one in a folded card,
 * the card opens. Obsidian keeps a card's element while the tab is open, whatever is
 * redrawn in it, so the element itself is what remembers that it's open.
 */

import type { ExtraButtonComponent, SettingDefinitionItem } from "obsidian";

const FOLDABLE = "at-foldable";
const FOLDED = "at-folded";
/** On a tool's card while the tool is on. */
const ON = "at-tool-is-on";
/** What Obsidian puts on the row a search goes to. */
const FOUND = "is-flashing";

const isElement = (node: Node): node is HTMLElement => node.nodeType === Node.ELEMENT_NODE;

/** A card that folds. Anything else, and a card without a heading, is left as it is. */
export function foldable(item: SettingDefinitionItem): SettingDefinitionItem {
	if (!("type" in item) || (item.type !== "group" && item.type !== "list") || !item.heading) return item;
	const { heading, cls, extraButtons } = item;
	return {
		...item,
		cls: [cls, FOLDABLE, FOLDED].filter(Boolean).join(" "),
		extraButtons: [(button: ExtraButtonComponent) => addFold(button, heading), ...(extraButtons ?? [])],
	};
}

/** Says on a tool's card whether the tool is on. `row` is any row in it. */
export function markOn(row: HTMLElement, on: boolean): void {
	row.closest(`.${FOLDABLE}`)?.toggleClass(ON, on);
}

/** Makes a card's heading open and close it, with an arrow in front. */
function addFold(button: ExtraButtonComponent, heading: string): void {
	const arrow = button.extraSettingsEl;
	const card = arrow.closest<HTMLElement>(`.${FOLDABLE}`);
	const header = arrow.closest<HTMLElement>(".setting-item-heading");
	if (!card || !header) return;

	const fold = (folded: boolean): void => {
		card.toggleClass(FOLDED, folded);
		arrow.setAttr("aria-expanded", String(!folded));
	};
	const toggle = (): void => fold(!card.hasClass(FOLDED));
	button.setIcon("lucide-chevron-right").setTooltip(`Show or hide ${heading}`).onClick(toggle);
	arrow.addClass("at-fold-arrow");
	header.createSpan({ cls: "at-tool-on", text: "On" });
	header.prepend(arrow);
	header.addEventListener("click", (event) => {
		// The arrow answers for itself, and so do a card's other buttons, such as Colors' +.
		const at = event.targetNode;
		if (at && isElement(at) && at.closest(".clickable-icon")) return;
		toggle();
	});
	fold(true);

	new MutationObserver((mutations) => {
		if (!card.hasClass(FOLDED)) return;
		const found = mutations.map(({ target }) => target).find((node): node is HTMLElement => isElement(node) && node.hasClass(FOUND));
		if (!found) return;
		fold(false);
		found.scrollIntoView({ block: "center" });
		found.focus({ preventScroll: true });
	}).observe(card, { subtree: true, attributes: true, attributeFilter: ["class"] });
}
