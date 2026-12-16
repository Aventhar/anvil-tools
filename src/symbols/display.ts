/**
 * Drawing inline glyphs: one element for a match, used by Reading view and Live
 * Preview alike, so the two always look the same.
 */

import { setIcon } from "obsidian";
import { SymbolRule, symbolCssProps } from "./rules";

/** Turns a vault path into a URL the page can load, or null if there's no such file. */
export type ResourceUrl = (path: string) => string | null;

/**
 * The element for one match. The text it stands for is kept as its label, so screen
 * readers and tooltips still say what was typed.
 */
export function renderSymbol(rule: SymbolRule, text: string, resourceUrl: ResourceUrl): HTMLElement {
	// Made in the main window, and moved into a popout's document when placed there.
	const el = createSpan({ cls: "at-symbol" });
	el.setAttribute("aria-label", text);
	el.dataset.text = text;
	el.setCssProps(symbolCssProps(rule));
	if (rule.background) el.addClass("at-symbol-has-background");

	switch (rule.source) {
		case "text":
			el.setText(text);
			break;
		case "character":
			el.setText(rule.show);
			break;
		case "emoji":
			el.addClass("at-symbol-emoji");
			el.setText(rule.show);
			break;
		case "icon":
			el.addClass("at-symbol-icon");
			setIcon(el, rule.show);
			break;
		case "svg": {
			const url = resourceUrl(rule.show);
			if (!url) {
				// The picture is gone: the text stays readable rather than vanishing.
				el.addClass("at-symbol-missing");
				el.setText(text);
				break;
			}
			// SVG or raster alike. With a colour, the picture is a shape painted in it, like
			// an icon (its see-through parts are the background); without, it's shown as
			// drawn, in its own colours.
			el.addClass(rule.color ? "at-symbol-svg-tinted" : "at-symbol-svg");
			el.setCssProps({ "--at-symbol-svg": `url("${url.replace(/"/g, "%22")}")` });
			break;
		}
	}
	return el;
}
