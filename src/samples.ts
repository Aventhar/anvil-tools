/**
 * The samples: a few notes from the Reach, a made-up campaign setting, in the Anvil
 * folder's Samples/Tools, each showing one tool (note styles, inline glyphs, base
 * styles, folded properties, note view), with the note style and glyphs they use.
 * Installed from Settings → Samples. Plain code, no Obsidian: what goes where; the
 * plugin does the writing.
 */

import { NoteStyle, NoteStylesSettings, findStyle } from "./notestyles/model";
import { SymbolRule, newRule } from "./symbols/rules";

/** The samples' own folder, in the Anvil folder's Samples. */
export const SAMPLES_FOLDER = "Tools";

/** Where the samples went before 1.16, moved with the Anvil folder too. */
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
		"table-header-color": "#5a3a14",
		"table-text-color": "#3b2f20",
		"table-background": "#fbf5e6",
		"table-alt-background": "#f6eedb",
		"table-border-color": "#d6c09a",
	},
};

/**
 * The glyphs the samples show, each added when no glyph matches its text yet. Each is
 * typed between colons, so none of them turns up in a note by chance.
 */
export const SAMPLE_GLYPHS: Array<Pick<SymbolRule, "match" | "source" | "show"> & Partial<SymbolRule>> = [
	{ match: ":one-action:", source: "character", show: "◆", size: 110 },
	{ match: ":two-actions:", source: "character", show: "◆◆", size: 110 },
	{ match: ":three-actions:", source: "character", show: "◆◆◆", size: 110 },
	{ match: ":reaction:", source: "character", show: "↺", size: 120, bold: true },
	{ match: ":free-action:", source: "character", show: "◇", size: 110 },
	{ match: ":sword:", source: "icon", show: "sword", color: "#c9a227", size: 115 },
	{ match: ":shield:", source: "icon", show: "shield", color: "#5b8bd6", size: 115 },
	{ match: ":heart:", source: "icon", show: "heart", color: "#d9534f", size: 115 },
	{ match: ":coins:", source: "icon", show: "coins", color: "#d4a72c", size: 115 },
	{ match: ":ready:", source: "character", show: "READY", color: "#ffffff", background: "#3f9d5a", bold: true, size: 80 },
	{ match: ":todo:", source: "character", show: "TO DO", color: "#2b2118", background: "#e0b43c", bold: true, size: 80 },
	{ match: ":done:", source: "character", show: "DONE", color: "#ffffff", background: "#4f7fd1", bold: true, size: 80 },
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
	const about = (tool: string, kind: string, place: string): Array<[string, string]> => [
		["tool", tool],
		["kind", kind],
		["place", place],
	];
	const files: Array<[string, string]> = [
		[
			SAMPLES_START,
			frontmatter(about("All", "Index", "The Reach")) +
				[
					"A few notes from the Reach, a made-up stretch of coast for a tabletop campaign: a port, a ruined keep, a marsh and a lighthouse. Each note shows one tool. Turn a tool on in Settings → Anvil-Tools to see its note change. Nothing here changes how your other notes look.",
					"",
					`- ${link("The Harbor Ledger")}: the harbormaster's ledger, in the note style Parchment, named by the note's own property. Needs **Note styles**.`,
					`- ${link("Corin of Greyford")}: a character's actions, with action symbols, colored icons and status badges typed as short text. Needs **Inline glyphs**.`,
					`- ${link("Who's who in the Reach")}: a base listing these notes, to try **Base styles** on.`,
					`- ${link("Edda Voss")}: a harbormaster with a lot of properties, folded away until you want them. Needs **Fold properties**.`,
					`- ${link("Rumors at the Gull and Lantern")}: a note that opens in Reading view. Needs **Note view**.`,
					`- ${link("The Harbor Charter")}: a finished note, locked in Reading view. Needs **Note view**.`,
					"",
					"Installing the samples added the note style Parchment and twelve glyphs, from `:one-action:` to `:done:`, unless you had them already. Delete them in Settings → Anvil-Tools when you're done; deleting this folder deletes the notes.",
					"",
				].join("\n"),
		],
		[
			"The Harbor Ledger.md",
			frontmatter([[props.style, SAMPLE_STYLE.name], ...about("Note styles", "Document", "Port Halloway")]) +
				[
					`Kept by the harbormaster of Port Halloway, in the Harbor Hall, for the autumn of 1041 AF. This note names its style in its **${props.style}** property, so it's drawn in Parchment whatever your tag and folder rules say: warm paper, a page with a border, brown headings with a rule under them. Change the style in Settings → Anvil-Tools → Note styles, or with the command **Edit this note's style**.`,
					"",
					"> No boat leaves after the lamp on Lantern Rock is lit. No boat comes in without my say. *Edda Voss, harbormaster*",
					"",
					"## In the harbor",
					"",
					"| Boat | Master | Cargo | Berth |",
					"| --- | --- | --- | --- |",
					"| *Merrow's Daughter* | Jory Penhale | Salt cod | North quay |",
					"| *Grey Gull* | Anwen Hale | Timber from Greyford | River steps |",
					"| *Second Chance* | unknown | none declared | ==held at anchor== |",
					"| *Lantern* | the keeper | oil and bread | Lantern Rock |",
					"",
					"## To see to",
					"",
					`- Ask the *Second Chance*'s crew why they came in on the night tide. See ${link("Rumors at the Gull and Lantern")}.`,
					"- The north quay's piles are rotten past the third berth.",
					`- Rebuild the Harbor Hall's roof in slate before winter, as ${link("The Harbor Charter")} says.`,
					"",
				].join("\n"),
		],
		[
			"Corin of Greyford.md",
			frontmatter(about("Inline glyphs", "Character", "Greyford")) +
				[
					"A ferryman's son who took up his father's shield when the river lord's men came. Status: :ready:",
					"",
					"Each symbol here is short text that Inline glyphs shows as a glyph: `:two-actions:` is two diamonds, `:shield:` a blue shield, `:ready:` a green badge. Open the note in Source mode to see what's really there.",
					"",
					"## Actions",
					"",
					"**Strike** :one-action: Swing your :sword: longsword at a foe within reach.",
					"",
					"**Raise a Shield** :one-action: Lift your :shield: shield and gain +2 to your defense until your next turn.",
					"",
					"**Second Wind** :two-actions: Catch your breath and recover :heart: 2d8 hit points.",
					"",
					"**Ferryman's Step** :reaction: When an ally next to you is hit, step in and take the blow instead.",
					"",
					"**Rally** :free-action: Shout the old river song. Allies within 30 feet gain +1 to their next roll.",
					"",
					"**Breach the Line** :three-actions: Charge up to twice your speed and strike every foe beside you.",
					"",
					"## To do",
					"",
					"- Pay the smith in Greyford :coins: 4 silver for the shield's new rim. :todo:",
					"- Take the twins across the river on market day. :done:",
					"",
					"Change or delete these glyphs in Settings → Anvil-Tools → Inline glyphs, or make your own with **New inline glyph**.",
					"",
				].join("\n"),
		],
		[
			"Who's who in the Reach.md",
			frontmatter(about("Base styles", "Index", "The Reach")) +
				[
					"The table below is a base listing these notes, by what each is and where it's from. Base styles styles the table view of every base: in Settings → Anvil-Tools → Base styles, try a header background, then a background under **Every other row** for stripes.",
					"",
					`![[${to}/The Reach.base]]`,
					"",
				].join("\n"),
		],
		[
			"Edda Voss.md",
			frontmatter([
				[props.fold, "true"],
				...about("Fold properties", "Character", "Port Halloway"),
				["role", "Harbormaster"],
				["faction", "The Harbor Hall"],
				["first-met", "1041-09-14"],
				["attitude", "Wary"],
				["knows", JSON.stringify(["who goes out at night", "the keeper's debts"])],
				["status", "Alive"],
			]) +
				[
					"Harbormaster of Port Halloway. She knows which boats go out at night and doesn't ask, and she keeps the ledger herself.",
					"",
					`Her note opens with its properties folded, because its **${props.fold}** property is true: the role, faction and the rest are there when you want them, out of the way when you don't. Click Properties above to unfold them; they stay open until you open the note again.`,
					"",
					"Needs Fold properties on, with **Let a note decide with a property**.",
					"",
				].join("\n"),
		],
		[
			"Rumors at the Gull and Lantern.md",
			frontmatter([[props.view, "reading"], ...about("Note view", "Rumors", "Port Halloway")]) +
				[
					"What the taproom says this week. Roll a d6, or read them all.",
					"",
					"1. A light burns on Lantern Rock on nights the keeper swears he's ashore.",
					"2. The *Second Chance* came in on the night tide with nothing in her hold and four men too many.",
					"3. Something walks the edge of Cinder Marsh, and the reeds don't move when it passes.",
					"4. The captain of Hollow Keep still stands his watch on the walls.",
					"5. Edda Voss pays in old crowns, the kind with the broken crown on them.",
					"6. The bridge at Greyford will go in the spring floods. The ferryman's boy says so.",
					"",
					`This note opens in Reading view, because its **${props.view}** property says reading. Switch to editing as usual; the next time it opens, it's in Reading view again. Editing, source and live preview work as values too.`,
					"",
					"Needs Note view on, with **Let a note decide with a property**.",
					"",
				].join("\n"),
		],
		[
			"The Harbor Charter.md",
			frontmatter([[props.lock, "true"], ...about("Note view", "Document", "Port Halloway")]) +
				[
					"*Set down by the Harbor Hall of Port Halloway after the Ashen Fire, 1039 AF.*",
					"",
					"1. The new town is built in brick, on straight streets, and nothing is built within twenty yards of the river.",
					"2. A second bridge is built in stone, so the old town can still be reached if one burns.",
					"3. A cistern stands at every other corner.",
					"4. The rope walks, where the fire started, go outside the town.",
					"5. The Harbor Hall's roof is slated before the winter of 1041.",
					"",
					`This note is finished, so it's locked: its **${props.lock}** property is true, so it opens in Reading view, and switching to editing switches it back. Run **Unlock this note until it's closed** to edit it for now, or **Delete this note's lock** to unlock it for good.`,
					"",
					"Needs Note view on, with **Lock notes with a property**.",
					"",
				].join("\n"),
		],
		[
			"The Reach.base",
			[
				"filters:",
				"  and:",
				"    - file.folder == this.file.folder",
				'    - file.ext == "md"',
				"views:",
				"  - type: table",
				"    name: Who's who",
				"    order:",
				"      - file.name",
				"      - kind",
				"      - place",
				"      - tool",
				"    columnSize:",
				"      file.name: 250",
				"      note.kind: 130",
				"      note.place: 150",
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
