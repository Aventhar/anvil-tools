/**
 * The samples: a few small notes in the Anvil folder's Samples/Anvil-Tools Examples,
 * each showing one tool (note styles, inline glyphs, base styles, folded properties,
 * note view), with the note style and glyphs they use. Installed from Settings →
 * Samples. Plain code, no Obsidian: what goes where; the plugin does the writing.
 */

import { NoteStyle, NoteStylesSettings, findStyle } from "./notestyles/model";
import { SymbolRule, newRule } from "./symbols/rules";

/** The samples' own folder, in the Anvil folder's Samples. */
export const SAMPLES_ROOT = "Anvil-Tools Examples";

/** The note the samples open on. */
export const SAMPLES_START = "Start here.md";

/** The note style the samples show, added when the vault has none of that name. */
export const SAMPLE_STYLE: NoteStyle = {
	name: "Parchment",
	values: {
		background: "#e9dfc8",
		"page-color": "#fbf5e6",
		"page-border-color": "#b89a6a",
		"page-border-width": "1",
		"page-radius": "6",
		"page-padding": "32",
		"page-shadow": "soft",
		font: "Georgia",
		"text-color": "#3b2f20",
		"link-color": "#8a4b14",
		highlight: "#f1d98a",
		"heading-color": "#7a4a1c",
		"heading-rule": "#c9ab7c",
		"quote-border": "#b89a6a",
		"quote-background": "#f3e9d2",
		"table-header-background": "#eadbbd",
		"table-alt-background": "#f6eedb",
	},
};

/** The glyphs the samples show, each added when no glyph matches its text yet. */
export const SAMPLE_GLYPHS: Array<Pick<SymbolRule, "match" | "source" | "show"> & Partial<SymbolRule>> = [
	{ match: ":sample-star:", source: "character", show: "★", color: "#c9a227", size: 120 },
	{ match: ":sample-done:", source: "emoji", show: "✅" },
	{ match: ":sample-forge:", source: "character", show: "⚒" },
];

/** What the notes' own properties are called now (Settings → Note properties). */
export interface SampleProperties {
	style: string;
	fold: string;
	view: string;
	lock: string;
}

/** A file to write: its path in the vault, and its text. */
export interface SampleFile {
	path: string;
	text: string;
}

/**
 * The folder as a vault path: trimmed, forward slashes, no slash at either end.
 * Returns "" for a name that can't be a folder.
 */
export function cleanFolder(folder: string): string {
	const parts = folder
		.trim()
		.replace(/\\/g, "/")
		.split("/")
		.map((part) => part.trim())
		.filter((part) => part !== "");
	if (parts.some((part) => part === "." || part === "..")) return "";
	return parts.join("/");
}

/** A property name as a YAML key: plain when it can be, quoted when it can't. */
function key(name: string): string {
	return /^[\p{L}\p{N}_][\p{L}\p{N}_ .-]*$/u.test(name) && !name.endsWith(" ") ? name : JSON.stringify(name);
}

/** Frontmatter from pairs, each value already YAML. */
function frontmatter(pairs: Array<[string, string]>): string {
	return ["---", ...pairs.map(([k, v]) => `${key(k)}: ${v}`), "---", ""].join("\n");
}

/** The sample files, for the folder given, naming the properties as they're called now. */
export function sampleFiles(folder: string, props: SampleProperties): SampleFile[] {
	const to = cleanFolder(folder);
	if (!to) return [];
	const link = (name: string, text = name): string => `[[${to}/${name}|${text}]]`;
	const about = (tool: string, shows: string): Array<[string, string]> => [
		["tool", tool],
		["shows", JSON.stringify(shows)],
	];
	const files: Array<[string, string]> = [
		[
			SAMPLES_START,
			frontmatter(about("All", "What each sample shows, and what to turn on")) +
				[
					"# Anvil-Tools samples",
					"",
					"A few small notes, each showing one tool. Turn a tool on in Settings → Anvil-Tools to see its note change. " +
						"Nothing here changes how your other notes look.",
					"",
					`- ${link("Note style")}: the note style Parchment, named by the note's own property. Needs **Note styles**.`,
					`- ${link("Inline glyphs")}: short text shown as glyphs. Needs **Inline glyphs**.`,
					`- ${link("Base styles")}: a base listing these notes, to try **Base styles** on.`,
					`- ${link("Folded properties")}: a note that opens with its properties folded. Needs **Fold properties**.`,
					`- ${link("Reading view")}: a note that opens in Reading view. Needs **Note view**.`,
					`- ${link("Locked note")}: a note locked in Reading view. Needs **Note view**.`,
					"",
					"Installing the samples added the note style Parchment and the glyphs for `:sample-star:`, `:sample-done:` and `:sample-forge:`, " +
						"unless you had them already. Delete them in Settings → Anvil-Tools when you're done; deleting this folder deletes the notes.",
					"",
				].join("\n"),
		],
		[
			"Note style.md",
			frontmatter([[props.style, SAMPLE_STYLE.name], ...about("Note styles", "A note style named by the note's own property")]) +
				[
					"# A note in Parchment",
					"",
					`This note names its style in its **${props.style}** property, so it's drawn in Parchment whatever your tag and folder rules say: ` +
						"warm paper, a page with a border, brown headings with a line under them. Change the style in Settings → Anvil-Tools → Note styles, " +
						"or with the command **Edit this note's style**.",
					"",
					"## Quotes, lists and tables",
					"",
					"> A quote, with the style's bar beside it.",
					"",
					`- A list, with *italic*, **bold** and ==highlighted== text, and a link back to ${link("Start here")}.`,
					"- A second item.",
					"",
					"| Table | Header |",
					"| --- | --- |",
					"| Rows | in the style's colors |",
					"| Every other row | a shade darker |",
					"",
				].join("\n"),
		],
		[
			"Inline glyphs.md",
			frontmatter(about("Inline glyphs", "Short text shown as glyphs")) +
				[
					"# Inline glyphs",
					"",
					"Each line starts with plain text; Inline glyphs shows it as a glyph. Open this note in Source mode to see what's really there.",
					"",
					"- :sample-star: `:sample-star:` is the character ★ in gold, a little larger than the text.",
					"- :sample-done: `:sample-done:` is the ✅ emoji.",
					"- :sample-forge: `:sample-forge:` is the hammer and pick, ⚒.",
					"",
					"Change or delete them in Settings → Anvil-Tools → Inline glyphs, or make your own with **New inline glyph**.",
					"",
				].join("\n"),
		],
		[
			"Base styles.md",
			frontmatter(about("Base styles", "A base table to try Base styles on")) +
				[
					"# Base styles",
					"",
					"The table below is a base listing these samples. Base styles styles the table view of every base: " +
						"in Settings → Anvil-Tools → Base styles, try a header background, then a background under Every other row for stripes.",
					"",
					`![[${to}/Sample notes.base]]`,
					"",
				].join("\n"),
		],
		[
			"Folded properties.md",
			frontmatter([
				[props.fold, "true"],
				...about("Fold properties", "A note that opens with its properties folded"),
				["status", "sample"],
				["author", "Anvil-Tools"],
			]) +
				[
					"# Folded properties",
					"",
					`This note opens with its properties folded, because its **${props.fold}** property is true. ` +
						"Click Properties above to unfold them; they stay open until you open the note again.",
					"",
					"Needs Fold properties on, with **Let a note decide with a property**.",
					"",
				].join("\n"),
		],
		[
			"Reading view.md",
			frontmatter([[props.view, "reading"], ...about("Note view", "A note that opens in Reading view")]) +
				[
					"# Reading view",
					"",
					`This note opens in Reading view, because its **${props.view}** property says reading. Switch to editing as usual; ` +
						"the next time it opens, it's in Reading view again. Editing, source and live preview work as values too.",
					"",
					"Needs Note view on, with **Let a note decide with a property**.",
					"",
				].join("\n"),
		],
		[
			"Locked note.md",
			frontmatter([[props.lock, "true"], ...about("Note view", "A note locked in Reading view")]) +
				[
					"# A locked note",
					"",
					`This note is locked: its **${props.lock}** property is true, so it opens in Reading view, and switching to editing switches it back. ` +
						"Run **Unlock this note until it's closed** to edit it for now, or **Delete this note's lock** to unlock it for good.",
					"",
					"Needs Note view on, with **Lock notes with a property**.",
					"",
				].join("\n"),
		],
		[
			"Sample notes.base",
			[
				"filters:",
				"  and:",
				"    - file.folder == this.file.folder",
				'    - file.ext == "md"',
				"views:",
				"  - type: table",
				"    name: Samples",
				"    order:",
				"      - file.name",
				"      - tool",
				"      - shows",
				"",
			].join("\n"),
		],
	];
	return files.map(([name, text]) => ({ path: `${to}/${name}`, text }));
}

/** What the samples add to the settings: the note style and the glyphs the vault doesn't have. */
export function samplesToAdd(
	styles: NoteStylesSettings,
	rules: SymbolRule[],
	newId: (index: number) => string
): { style: NoteStyle | null; glyphs: SymbolRule[] } {
	const style = findStyle(styles, SAMPLE_STYLE.name) ? null : { name: SAMPLE_STYLE.name, values: { ...SAMPLE_STYLE.values } };
	const used = new Set(rules.map((r) => r.match));
	const glyphs = SAMPLE_GLYPHS.filter((g) => !used.has(g.match)).map((g, i) => ({ ...newRule(newId(i)), ...g }));
	return { style, glyphs };
}
