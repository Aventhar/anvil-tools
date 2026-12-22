/**
 * The tools for styling notes: Note styles, Base styles, Inline glyphs and Import
 * fonts, as the settings tab and the commands know them.
 */

import { Component, Notice, Setting, SettingDefinition } from "obsidian";
import { TOOLS_MODULES, emojiName, fontLabel, iconName } from "../kit";
import { plural } from "../kit/text";
import { addRowActions } from "../kit/ui/fields";
import { FontExportModal } from "../fonts/export-modal";
import { describeFace } from "../fonts/font-files";
import { FontEditModal, chooseFiles, importFontFiles } from "../fonts/font-import";
import { chooseNoteStyle, editNoteStyle } from "../notestyles/commands";
import { noteStyleRows } from "../notestyles/rows";
import { NoteStyleModal } from "../notestyles/style-modal";
import { renderSymbol } from "../symbols/display";
import { SymbolRuleModal } from "../symbols/rule-modal";
import { SymbolRule, characterCode, newRule } from "../symbols/rules";
import { BaseStylesModule } from "./base-styles";
import { baseStyleRows } from "./base-styles-rows";
import { baseStylesExchange, glyphExchange, noteStylesExchange } from "./exchange-commands";
import { FontsModule, familiesOf } from "./fonts";
import { NoteStylesModule } from "./note-styles";
import { StyledSymbolsModule } from "./styled-symbols";
import { ToolModule, emptyRow, onModule } from "./types";

/** Picks a font package and imports it, saying what came in and what didn't. */
async function importPackage(fonts: FontsModule): Promise<void> {
	const [file] = await chooseFiles(activeDocument, ".zip", false);
	if (!file) return;
	try {
		const result = await fonts.importPackage(await file.arrayBuffer());
		const parts: string[] = [];
		parts.push(result.added.length ? `Added ${result.added.join(", ")}.` : "No new fonts.");
		if (result.alreadyHad) parts.push(`${result.alreadyHad} already installed.`);
		if (result.conflicts.length) {
			parts.push(`Not imported, since a different font has the same name here: ${result.conflicts.join(", ")}.`);
		}
		if (result.unusable.length) parts.push(`Not fonts Obsidian can use: ${result.unusable.join(", ")}.`);
		new Notice(parts.join(" "), 10000);
	} catch (error) {
		new Notice(`Couldn't import ${file.name}: ${error instanceof Error ? error.message : String(error)}`);
	}
}

/** One row per family, drawn in its own font, with Edit and Delete. */
function fontRows(component: Component): SettingDefinition[] {
	if (!(component instanceof FontsModule)) return [];
	const fonts = component;
	const families = familiesOf(fonts.entries());
	if (families.length === 0) return [emptyRow("fonts-empty", "No fonts imported yet.")];
	return families.map(({ family, faces }) => {
		const missing = faces.filter((f) => fonts.library.isMissing(f.path));
		const restricted = faces.some((f) => f.embedding === "restricted");
		return {
			name: family,
			id: `fonts-family-${family}`,
			desc: createFragment((frag) => {
				frag.appendText(
					faces
						.slice()
						.sort((a, b) => a.weight.localeCompare(b.weight) || a.style.localeCompare(b.style))
						.map(describeFace)
						.join(", ")
				);
				if (restricted) {
					frag.createDiv({ cls: "at-font-warning", text: "Its license restricts sharing: it starts unchecked when exporting." });
				}
				if (missing.length > 0) {
					frag.createDiv({ cls: "at-font-warning", text: `File not found: ${missing.map((f) => f.path).join(", ")}` });
				}
			}),
			render: (setting: Setting) => {
				setting.nameEl.addClass("at-font-family-name");
				// The font by a variable the stylesheet reads, as the suite sets every style.
				setting.nameEl.setCssProps({ "--at-font-family": `"${family}"` });
				addRowActions(setting, {
					edit: () => new FontEditModal(fonts.app, fonts, faces, () => {}).open(),
					delete: {
						app: fonts.app,
						name: family,
						detail:
							`Its ${faces.length === 1 ? "file goes" : `${faces.length} files go`} the way of any deleted file, ` +
							"and anything using it falls back to another font.",
						run: () => fonts.removeFamily(family),
					},
				});
			},
		};
	});
}

/** Opens the window for a new glyph. */
function newGlyph(module: StyledSymbolsModule): void {
	new SymbolRuleModal(module, newRule(`rule-${Date.now().toString(36)}`), true).open();
}

/** Picks a zip of pictures and unpacks it under Vectors, or Raster for raster pictures. */
async function importIconLibrary(module: StyledSymbolsModule): Promise<void> {
	const [file] = await chooseFiles(activeDocument, ".zip", false);
	if (!file) return;
	const working = new Notice(`Unpacking ${file.name}…`, 0);
	try {
		const { folder, pictures, skipped } = await module.importIconLibrary(file.name, await file.arrayBuffer());
		const already = skipped ? ` ${plural(skipped, "was", "were")} there already.` : "";
		new Notice(
			pictures + skipped === 0
				? `Nothing to import: ${file.name} has no pictures in it (SVG, PNG, JPEG, GIF, WebP, AVIF or BMP files).`
				: `${plural(pictures, "picture")} saved to ${folder}.${already}`
		);
	} catch (error) {
		new Notice(`Couldn't import ${file.name}: ${error instanceof Error ? error.message : String(error)}`);
	} finally {
		working.hide();
	}
}

/** What a rule shows, in words, for its row in settings. */
function describeRule(rule: SymbolRule): string {
	const parts: string[] = [];
	if (rule.source === "character") parts.push(`Character ${characterCode(rule.show)}`);
	if (rule.source === "emoji") parts.push(`Emoji: ${emojiName(rule.show) || characterCode(rule.show)}`);
	if (rule.source === "icon") parts.push(`Icon: ${iconName(rule.show)}`);
	if (rule.source === "svg") parts.push(`Picture: ${rule.show}`);
	if (rule.source === "text") parts.push("The text, restyled");
	if (rule.font && (rule.source === "character" || rule.source === "text")) parts.push(fontLabel(rule.font));
	if (rule.replace) parts.push("replaced as you type");
	return parts.join(" · ");
}

/** One row per rule: what it matches, what it shows, with Edit and Delete. */
function symbolRows(component: Component): SettingDefinition[] {
	if (!(component instanceof StyledSymbolsModule)) return [];
	const module = component;
	const rules = [...module.rules()].sort((a, b) => a.match.localeCompare(b.match));
	if (rules.length === 0) return [emptyRow("symbols-empty", "No glyphs yet.")];
	return rules.map((rule) => ({
		name: rule.match,
		id: `symbols-rule-${rule.id}`,
		desc: describeRule(rule),
		render: (setting: Setting) => {
			setting.nameEl.addClass("at-symbol-rule-match");
			setting.controlEl.createSpan({ cls: "at-symbol-rule-preview" }).append(
				renderSymbol(rule, rule.replace ? rule.show : rule.match, module.resourceUrl)
			);
			addRowActions(setting, {
				edit: () => new SymbolRuleModal(module, rule, false).open(),
				delete: {
					app: module.app,
					name: `the glyph for ${rule.match}`,
					detail: rule.replace
						? "Characters it already wrote into notes stay there, unstyled."
						: "Notes keep the text as typed; it's just no longer shown as a glyph.",
					run: () => module.deleteRule(rule.id),
				},
			});
		},
	}));
}

export const NOTES_TOOLS: ToolModule[] = [
	{
		id: "note-styles",
		name: "Note styles",
		job: "notes",
		description:
			"Styles you make and name, for notes without a layout: the background, a picture behind the note or a page with a border, " +
			"the text, headings, quotes, lists, tables and properties. A note gets one by its property, its tags, its folder or the default.",
		create: (ctx) => new NoteStylesModule(ctx),
		settings: [],
		controls: {},
		rows: noteStyleRows,
		commands: [
			onModule(NoteStylesModule, "choose", "Choose this note's style", chooseNoteStyle),
			onModule(NoteStylesModule, "edit", "Edit this note's style", editNoteStyle),
			onModule(NoteStylesModule, "new", "New note style", (m) => new NoteStyleModal(m, null).open(), {
				name: "New note style…",
				desc: "Make a style and name it. It shows on the note in front as you change it.",
			}),
		],
		exchange: noteStylesExchange(),
	},
	{
		id: "base-styles",
		name: "Base styles",
		job: "notes",
		description:
			"Styles the table view of every base: the header row, the rows, and every other row, each " +
			"with its own font, size and colors. Anything left empty keeps the theme's style.",
		create: (ctx) => new BaseStylesModule(ctx),
		settings: [],
		controls: {},
		exchange: baseStylesExchange(),
		rows: baseStyleRows,
	},
	{
		id: "styled-symbols",
		name: "Inline glyphs",
		job: "notes",
		description:
			"Shows short text you type, such as [2] or :react:, as a glyph: a character in a font " +
			"you choose, an emoji, an icon, a picture (SVG, PNG and more), or the text itself restyled. Notes keep the text " +
			"as typed unless a glyph is set to replace it as you type.",
		create: (ctx) => new StyledSymbolsModule(ctx),
		settings: [],
		controls: {},
		commands: [
			onModule(StyledSymbolsModule, "add", "New inline glyph", newGlyph, {
				name: "New inline glyph…",
				desc: "Choose the text to match, and what it shows as.",
			}),
			onModule(StyledSymbolsModule, "import-icons", "Import icon library", importIconLibrary, {
				name: "Import icon library…",
				desc:
					"A zip of pictures, such as an icon set downloaded from its site. It's unpacked into a " +
					"folder of its own under the Anvil folder, its license beside it: in Vectors for SVG files, " +
					"in Raster for PNG, JPEG, GIF, WebP, AVIF or BMP files. Its pictures can then be chosen " +
					"on the glyph picker's Picture tab.",
			}),
		],
		rows: symbolRows,
		exchange: glyphExchange(),
	},
	{
		id: TOOLS_MODULES.fonts,
		name: "Import fonts",
		job: "notes",
		description:
			"Imports font files into the vault, so layouts, CSS snippets and themes can use them " +
			"on every device the vault goes to, and packs them into font packages to take to " +
			"another vault. Fonts are kept in the Fonts folder under the Anvil folder.",
		create: (ctx) => new FontsModule(ctx),
		settings: [],
		controls: {},
		commands: [
			onModule(FontsModule, "import", "Import fonts", (m) => importFontFiles(m, activeDocument, () => {}), {
				name: "Import fonts…",
				desc: "Choose .woff2, .woff, .ttf or .otf files. You can check each one's name, weight and style before it is saved.",
			}),
		],
		rows: fontRows,
		exchange: {
			what: "fonts",
			desc:
				"Pack the families you choose into a zip, for another vault or another person, or bring in a zip made " +
				"by Export fonts, or any zip of font files. Fonts already here are skipped.",
			exportAsks: true,
			export: onModule(FontsModule, "export", "Export fonts", (m) => new FontExportModal(m).open()),
			import: onModule(FontsModule, "import-package", "Import font package", importPackage),
		},
	},
];
