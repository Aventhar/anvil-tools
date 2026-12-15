/**
 * Styled symbols in Reading view, and anywhere else Obsidian renders Markdown:
 * embeds, hover previews, callouts, tables.
 */

import { MarkdownPostProcessor } from "obsidian";
import { ResourceUrl, renderSymbol } from "./display";
import { SymbolRule, findMatches } from "./rules";

/** Text in these keeps its meaning only as typed, or is a symbol already. */
const LEAVE_ALONE = "code, pre, kbd, a, .math, .frontmatter, .metadata-container, script, style, .at-symbol";

export function symbolsPostProcessor(rules: () => SymbolRule[], resourceUrl: ResourceUrl): MarkdownPostProcessor {
	return (el) => {
		const current = rules();
		if (current.length === 0) return;
		const doc = el.ownerDocument;
		const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		const found: Text[] = [];
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const text = node as Text;
			if (!text.data.trim() || text.parentElement?.closest(LEAVE_ALONE)) continue;
			found.push(text);
		}
		// Replaced after walking, so the walk never trips over its own changes.
		for (const text of found) {
			const matches = findMatches(text.data, current);
			if (matches.length === 0) continue;
			const frag = doc.createDocumentFragment();
			let at = 0;
			for (const match of matches) {
				if (match.from > at) frag.append(text.data.slice(at, match.from));
				frag.append(renderSymbol(doc, match.rule, text.data.slice(match.from, match.to), resourceUrl));
				at = match.to;
			}
			if (at < text.data.length) frag.append(text.data.slice(at));
			text.replaceWith(frag);
		}
	};
}
