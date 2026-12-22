/**
 * Export and import for note styles, inline glyphs, base styles, fold rules, hidden
 * properties, note view rules and the spelling list: each a pair of commands, shown
 * as one "Export and import …" row at the end of its tool's settings. Exports go to
 * the Exports folder inside the Anvil folder; imports add to what's here, and base
 * styles, the one set that can only be replaced, ask first.
 */

import { Component, Notice } from "obsidian";
import {
	BASE_STYLES_EXCHANGE,
	FOLD_RULES_EXCHANGE,
	GLYPHS_EXCHANGE,
	HIDDEN_EXCHANGE,
	NOTE_VIEW_RULES_EXCHANGE,
	WORDS_EXCHANGE,
	exportedRule,
	foldRulesOf,
	glyphsToImport,
	hasRules,
	importFoldRules,
	importViewRules,
	namesToImport,
	readBaseStyles,
	setsAnything,
	viewRulesOf,
	wordsFrom,
} from "../exchange-data";
import { ExchangeFileModal, exportAs, importAs } from "../kit/ui/exchange";
import { plural } from "../kit/text";
import { NOTE_STYLES_EXCHANGE, addImported, readStylesFile } from "../notestyles/model";
import { FoldPropertiesModule } from "./fold-properties";
import { NoteDefaultViewModule } from "./note-default-view";
import { NoteStylesModule } from "./note-styles";
import { askConfirm } from "../kit/ui/confirm";
import { sameValue } from "../kit/same";
import { BaseStylesModule } from "./base-styles";
import { ToolContext, anvilSubfolder } from "./context";
import { HiddenPropertiesModule } from "./hidden-properties";
import type { ModuleExchange } from "./types";
import { SpellcheckDictionaryModule } from "./spellcheck-dictionary";
import { StyledSymbolsModule } from "./styled-symbols";

const exports = (ctx: ToolContext): string => anvilSubfolder(ctx.data(), "exports");

/** The Export and Import commands of one tool, and the row they make in its settings. */
function pair(
	what: string,
	desc: string,
	run: { export: (c: Component, ctx: ToolContext) => void; import: (c: Component, ctx: ToolContext) => void }
): ModuleExchange {
	return {
		what,
		desc,
		export: { id: "export", name: `Export ${what}`, run: run.export },
		import: { id: "import", name: `Import ${what}`, run: run.import },
	};
}

export const glyphExchange = (): ModuleExchange =>
	pair(
		"inline glyphs",
		"Take your glyphs to another vault, or bring some in. Pictures and fonts they use travel separately. " +
			"A glyph whose text you already use for another is left out, so yours keeps working.",
		{
			export: (component, ctx) => {
				if (!(component instanceof StyledSymbolsModule)) return;
				const rules = component.rules();
				if (!rules.length) return void new Notice("Nothing to export: there are no inline glyphs yet.");
				void exportAs(ctx.app, exports(ctx), "Inline glyphs", GLYPHS_EXCHANGE, { rules: rules.map(exportedRule) });
			},
			import: (component, ctx) => {
				if (!(component instanceof StyledSymbolsModule)) return;
				importAs(ctx.app, exports(ctx), GLYPHS_EXCHANGE, async (body) => {
					const stamp = Date.now().toString(36);
					const { add, same, clashing } = glyphsToImport(component.rules(), body.rules, (i) => `rule-${stamp}-${i}`);
					if (add.length) await component.addRules(add);
					const parts = [
						add.length ? `Imported ${plural(add.length, "glyph")}.` : "No new glyphs.",
						same ? `${plural(same, "was", "were")} here already.` : "",
						clashing.length ? `Left out, as your glyphs use their text: ${clashing.join(", ")}.` : "",
					];
					new Notice(parts.filter(Boolean).join(" "));
				});
			},
		}
	);

export const baseStylesExchange = (): ModuleExchange =>
	pair(
		"base styles",
		"Take these base styles to another vault, or bring some in. Importing replaces yours, after asking.",
		{
			export: (component, ctx) => {
				if (!(component instanceof BaseStylesModule)) return;
				const styles = ctx.data().baseStyles;
				if (!setsAnything(styles)) return void new Notice("Nothing to export: no base styles are set yet.");
				void exportAs(ctx.app, exports(ctx), "Base styles", BASE_STYLES_EXCHANGE, { styles });
			},
			import: (component, ctx) => {
				if (!(component instanceof BaseStylesModule)) return;
				importAs(ctx.app, exports(ctx), BASE_STYLES_EXCHANGE, async (body) => {
					const styles = readBaseStyles(body.styles);
					if (!styles || !setsAnything(styles)) return void new Notice("Nothing to import: this file sets no base styles.");
					const now = ctx.data().baseStyles;
					if (sameValue(now, styles)) return void new Notice("Nothing to import: these are your base styles already.");
					if (
						setsAnything(now) &&
						!(await askConfirm(ctx.app, {
							title: "Replace your base styles?",
							message: "Every base style here is replaced by the file's. Export yours first to keep a copy.",
							confirm: "Replace",
							destructive: true,
						}))
					)
						return;
					ctx.data().baseStyles = styles;
					await ctx.save();
					component.refresh();
					ctx.settingsChanged();
					new Notice("Imported the base styles.");
				});
			},
		}
	);

export const hiddenExchange = (): ModuleExchange =>
	pair(
		"hidden properties",
		"Take the names of the properties you hide to another vault, or bring some in. None is taken away.",
		{
			export: (component, ctx) => {
				if (!(component instanceof HiddenPropertiesModule)) return;
				const names = ctx.data().hiddenProperties.names;
				if (!names.length) return void new Notice("Nothing to export: no properties are hidden yet.");
				void exportAs(ctx.app, exports(ctx), "Hidden properties", HIDDEN_EXCHANGE, { names });
			},
			import: (component, ctx) => {
				if (!(component instanceof HiddenPropertiesModule)) return;
				importAs(ctx.app, exports(ctx), HIDDEN_EXCHANGE, async (body) => {
					const adding = namesToImport(ctx.data().hiddenProperties.names, body.names);
					if (!adding.length) return void new Notice("Nothing to import: you hide every property in this file already.");
					ctx.data().hiddenProperties.names.push(...adding);
					await ctx.save();
					component.refresh();
					ctx.settingsChanged();
					new Notice(`Now hiding ${adding.join(", ")}.`);
				});
			},
		}
	);

export const wordsExchange = (): ModuleExchange =>
	pair(
		"spelling list",
		"Take the dictionary's words to another vault, or add some to the dictionary and the spelling list. None is taken away.",
		{
			export: (component, ctx) => {
				if (!(component instanceof SpellcheckDictionaryModule)) return;
				void component.words().then((words) => {
					if (words === null) return;
					if (!words.length) return void new Notice("Nothing to export: the dictionary has no words yet.");
					void exportAs(ctx.app, exports(ctx), "Spelling list", WORDS_EXCHANGE, { words: [...words].sort() });
				});
			},
			import: (component, ctx) => {
				if (!(component instanceof SpellcheckDictionaryModule)) return;
				importAs(ctx.app, exports(ctx), WORDS_EXCHANGE, async (body) => {
					const words = wordsFrom(body.words);
					if (!words.length) return void new Notice("Nothing to import: this file has no words in it.");
					const added = await component.addWords(words);
					new Notice(added ? `Added ${plural(added, "word")} to the dictionary.` : "Nothing to import: the dictionary has every word in this file already.");
				});
			},
		}
	);

export const foldRulesExchange = (): ModuleExchange =>
	pair(
		"fold rules",
		"Take the folders, tags and properties that decide folding to another vault, or bring some in. None of yours is taken away.",
		{
			export: (component, ctx) => {
				if (!(component instanceof FoldPropertiesModule)) return;
				const rules = foldRulesOf(ctx.data().foldProperties);
				if (!hasRules(rules)) return void new Notice("Nothing to export: no folders, tags or properties decide folding yet.");
				void exportAs(ctx.app, exports(ctx), "Fold rules", FOLD_RULES_EXCHANGE, rules);
			},
			import: (component, ctx) => {
				if (!(component instanceof FoldPropertiesModule)) return;
				importAs(ctx.app, exports(ctx), FOLD_RULES_EXCHANGE, async (body) => {
					const added = importFoldRules(ctx.data().foldProperties, body);
					if (!added) return void new Notice("Nothing to import: you have every rule in this file already.");
					await ctx.save();
					ctx.settingsChanged();
					new Notice(`Imported ${plural(added, "rule")}.`);
				});
			},
		}
	);

export const viewRulesExchange = (): ModuleExchange =>
	pair(
		"note view rules",
		"Take the folders and tags that choose a note's view to another vault, or bring some in. None of yours is taken away.",
		{
			export: (component, ctx) => {
				if (!(component instanceof NoteDefaultViewModule)) return;
				const rules = viewRulesOf(ctx.data().noteView);
				if (!hasRules(rules)) return void new Notice("Nothing to export: no folders or tags choose a view yet.");
				void exportAs(ctx.app, exports(ctx), "Note view rules", NOTE_VIEW_RULES_EXCHANGE, rules);
			},
			import: (component, ctx) => {
				if (!(component instanceof NoteDefaultViewModule)) return;
				importAs(ctx.app, exports(ctx), NOTE_VIEW_RULES_EXCHANGE, async (body) => {
					const added = importViewRules(ctx.data().noteView, body);
					if (!added) return void new Notice("Nothing to import: you have every rule in this file already.");
					await ctx.save();
					ctx.settingsChanged();
					new Notice(`Imported ${plural(added, "rule")}.`);
				});
			},
		}
	);

export const noteStylesExchange = (): ModuleExchange =>
	pair(
		"note styles",
		"Take every note style to another vault, or bring some in. One whose name you use already comes in as Name (imported); one you have already is skipped.",
		{
			export: (component) => {
				if (!(component instanceof NoteStylesModule)) return;
				const styles = component.settings().styles;
				if (!styles.length) return void new Notice("Nothing to export: there are no note styles yet.");
				void component.exportStyles(styles, "Note styles");
			},
			import: (component, ctx) => {
				if (!(component instanceof NoteStylesModule)) return;
				// Read by hand, not with importAs: exports made before the kit's shape are read too.
				new ExchangeFileModal(ctx.app, NOTE_STYLES_EXCHANGE.what, exports(ctx), async (file) => {
					const read = readStylesFile(await ctx.app.vault.read(file));
					if ("problem" in read) return void new Notice(read.problem);
					const { added, same } = addImported(component.settings(), read.styles);
					if (added.length) {
						await ctx.save();
						component.refresh();
						ctx.settingsChanged();
					}
					const parts = [
						added.length ? `Imported ${plural(added.length, "note style")}: ${added.join(", ")}.` : "No new note styles.",
						same ? `${plural(same, "was", "were")} here already.` : "",
					];
					new Notice(parts.filter(Boolean).join(" "));
				}).open();
			},
		}
	);
