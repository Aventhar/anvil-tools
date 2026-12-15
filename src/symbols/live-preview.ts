/**
 * Styled symbols in the editor. In Live Preview each match is drawn as its symbol,
 * except where the cursor or selection touches it, which shows the text as typed so
 * it can be edited, as Obsidian does with its own formatting. Source mode is left alone.
 * Rules that replace as you type do so in either mode.
 */

import { syntaxTree } from "@codemirror/language";
import { EditorState, Extension, RangeSetBuilder } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate, WidgetType } from "@codemirror/view";
import { editorLivePreviewField } from "obsidian";
import { ResourceUrl, renderSymbol } from "./display";
import { SymbolRule, findMatches, replacementFor } from "./rules";

/**
 * Syntax that keeps its text as typed: code, maths, links and their addresses,
 * HTML, comments, properties. A symbol there would change what it means.
 */
const LEAVE_ALONE = /code|math|frontmatter|comment|url|link|html|escape|hashtag/i;
const BARE_BRACKETS = /hmd-barelink/;

function leftAlone(state: EditorState, pos: number): boolean {
	for (let node: ReturnType<ReturnType<typeof syntaxTree>["resolveInner"]> | null = syntaxTree(state).resolveInner(pos, 1); node; node = node.parent) {
		// Text in plain brackets, [like this], is marked as a bare link, but isn't one.
		if (LEAVE_ALONE.test(node.name) && !BARE_BRACKETS.test(node.name)) return true;
	}
	return false;
}

class SymbolWidget extends WidgetType {
	constructor(
		private rule: SymbolRule,
		private text: string,
		private resourceUrl: ResourceUrl
	) {
		super();
	}

	eq(other: SymbolWidget): boolean {
		return other.rule === this.rule && other.text === this.text;
	}

	toDOM(view: EditorView): HTMLElement {
		return renderSymbol(view.dom.ownerDocument, this.rule, this.text, this.resourceUrl);
	}
}

/**
 * The editor extension for these rules. Made again whenever the rules change, so
 * every open editor redraws with the new ones.
 */
export function symbolsExtension(rules: SymbolRule[], resourceUrl: ResourceUrl): Extension {
	const build = (view: EditorView): DecorationSet => {
		const builder = new RangeSetBuilder<Decoration>();
		if (!view.state.field(editorLivePreviewField, false)) return builder.finish();
		const selection = view.state.selection.ranges;
		for (const { from, to } of view.visibleRanges) {
			const text = view.state.doc.sliceString(from, to);
			for (const match of findMatches(text, rules)) {
				const start = from + match.from;
				const end = from + match.to;
				// Touched by the cursor or a selection: show the text, to edit it.
				if (selection.some((r) => r.from <= end && r.to >= start)) continue;
				if (leftAlone(view.state, start)) continue;
				builder.add(
					start,
					end,
					Decoration.replace({ widget: new SymbolWidget(match.rule, text.slice(match.from, match.to), resourceUrl) })
				);
			}
		}
		return builder.finish();
	};

	const drawing = ViewPlugin.fromClass(
		class {
			decorations: DecorationSet;
			constructor(view: EditorView) {
				this.decorations = build(view);
			}
			update(update: ViewUpdate): void {
				const modeChanged =
					update.startState.field(editorLivePreviewField, false) !== update.state.field(editorLivePreviewField, false);
				if (update.docChanged || update.viewportChanged || update.selectionSet || modeChanged) {
					this.decorations = build(update.view);
				}
			}
		},
		{ decorations: (plugin) => plugin.decorations }
	);

	const replacing = EditorView.inputHandler.of((view, from, to, inserted) => {
		// Only typing: one character or a few, not a paste or another plugin's change.
		if (inserted.length === 0 || inserted.length > 4 || view.state.selection.ranges.length > 1) return false;
		const lineStart = view.state.doc.lineAt(from).from;
		const before = view.state.doc.sliceString(lineStart, from) + inserted;
		const found = replacementFor(before, rules);
		if (!found) return false;
		const start = lineStart + before.length - found.length;
		if (start > from || leftAlone(view.state, Math.max(start, lineStart))) return false;
		view.dispatch({
			changes: { from: start, to, insert: found.insert },
			selection: { anchor: start + found.insert.length },
			userEvent: "input.type",
		});
		return true;
	});

	return rules.some((r) => r.replace) ? [drawing, replacing] : [drawing];
}
