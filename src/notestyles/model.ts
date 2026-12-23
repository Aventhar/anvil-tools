/**
 * Note styles: named styles for notes, mostly those without an Anvil-Layouts layout.
 * A style is a set of values, each one CSS variable or rule: the page around the
 * note and the page itself, its text, headings, lists, tables and properties. Anything
 * a style leaves empty keeps the theme's look.
 *
 * Which style a note gets: its own property (anv-note-style, unless renamed), then
 * the first tag rule it matches, then the first folder rule, then the default style.
 *
 * Plain code, no Obsidian, so it's tested on its own.
 */

import { ExchangeKind, importedName, packExchange, readExchange } from "../kit/exchange";
import { fontFamilyCss } from "../kit/glyphs";
import { sameValue } from "../kit/same";

export type FieldKind = "color" | "font" | "size" | "number" | "image" | "choice" | "text";

export interface StyleField {
	key: string;
	name: string;
	kind: FieldKind;
	desc?: string;
	placeholder?: string;
	/** For a choice: its values and their names. */
	choices?: Array<[string, string]>;
	/** Obsidian's variables it sets, on the note's tab. */
	vars?: string[];
	/** This module's own variable, read by a rule in styles.css while its class is on the tab. */
	own?: boolean;
}

export interface StyleGroup {
	id: string;
	heading: string;
	fields: StyleField[];
}

const HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const;

export const STYLE_GROUPS: StyleGroup[] = [
	{
		id: "page",
		heading: "Background",
		fields: [
			{ key: "background", name: "Color", kind: "color", desc: "Behind the note, all around it.", vars: ["--background-primary"] },
			{ key: "image", name: "Picture", kind: "image", desc: "A picture from this vault behind the note. It stays put as the note scrolls.", own: true },
			{
				key: "image-fit",
				name: "Picture fit",
				kind: "choice",
				choices: [
					["", "Cover the tab"],
					["contain", "Whole picture"],
					["tile", "Tile"],
					["center", "Centered, as it is"],
				],
				own: true,
			},
			{ key: "image-fade", name: "Picture fade", kind: "number", desc: "From 0, the picture as it is, to 100, the background color alone: so text stays easy to read.", placeholder: "0", own: true },
		],
	},
	{
		id: "border",
		heading: "Page",
		fields: [
			{ key: "page-color", name: "Paper", kind: "color", desc: "The page the note is written on, inside its border: a color of its own over the background.", own: true },
			{ key: "page-border-color", name: "Border color", kind: "color", own: true },
			{ key: "page-border-width", name: "Border width", kind: "size", desc: "A number is pixels: 2.", own: true },
			{
				key: "page-border-style",
				name: "Border style",
				kind: "choice",
				choices: [
					["", "Solid"],
					["double", "Double"],
					["dashed", "Dashed"],
					["dotted", "Dotted"],
					["groove", "Groove"],
					["ridge", "Ridge"],
				],
				own: true,
			},
			{ key: "page-radius", name: "Corners", kind: "size", desc: "How round the page's corners are. A number is pixels.", own: true },
			{ key: "page-padding", name: "Padding", kind: "size", desc: "Room between the border and the text. A number is pixels.", own: true },
			{ key: "page-shadow", name: "Shadow", kind: "choice", choices: [["", "None"], ["soft", "Soft"], ["deep", "Deep"]], own: true },
			{ key: "line-width", name: "Page width", kind: "size", desc: "How wide the text runs, with Readable line length on. A number is pixels: 700.", vars: ["--file-line-width"] },
		],
	},
	{
		id: "text",
		heading: "Text",
		fields: [
			{ key: "font", name: "Font", kind: "font", vars: ["--font-text", "--font-editor"] },
			{ key: "text-size", name: "Size", kind: "size", desc: "A number is pixels: 16. Or any size: 1.1em.", vars: ["--font-text-size"] },
			{ key: "line-height", name: "Line height", kind: "text", desc: "A number is times the size: 1.6.", placeholder: "1.5", vars: ["--line-height-normal"] },
			{ key: "text-color", name: "Color", kind: "color", vars: ["--text-normal"] },
			{ key: "muted-color", name: "Faint text", kind: "color", desc: "Quieter text: the inline title's details, empty properties, list numbers.", vars: ["--text-muted"] },
			{ key: "link-color", name: "Links", kind: "color", vars: ["--link-color", "--link-color-hover", "--link-external-color", "--link-external-color-hover"] },
			{ key: "bold-color", name: "Bold", kind: "color", vars: ["--bold-color"] },
			{ key: "italic-color", name: "Italic", kind: "color", vars: ["--italic-color"] },
			{ key: "highlight", name: "Highlight", kind: "color", desc: "Behind ==highlighted== text.", vars: ["--text-highlight-bg"] },
			{ key: "tag-color", name: "Tags", kind: "color", vars: ["--tag-color", "--tag-color-hover"] },
			{ key: "tag-background", name: "Tag background", kind: "color", vars: ["--tag-background", "--tag-background-hover"] },
		],
	},
	{
		id: "headings",
		heading: "Headings",
		fields: [
			{ key: "heading-font", name: "Font", kind: "font", desc: "Every heading's.", vars: HEADING_LEVELS.map((n) => `--h${n}-font`) },
			{ key: "heading-color", name: "Color", kind: "color", desc: "Every heading's, unless a level below has its own.", vars: HEADING_LEVELS.map((n) => `--h${n}-color`) },
			{ key: "heading-weight", name: "Weight", kind: "text", desc: "400 is regular, 700 bold.", placeholder: "700", vars: HEADING_LEVELS.map((n) => `--h${n}-weight`) },
			{ key: "heading-rule", name: "Line under", kind: "color", desc: "A line under the first two levels of heading, in this color.", own: true },
			{ key: "inline-title-color", name: "Title", kind: "color", desc: "The note's name at the top, when shown.", vars: ["--inline-title-color"] },
			...HEADING_LEVELS.flatMap((n): StyleField[] => [
				{ key: `h${n}-size`, name: `Heading ${n} size`, kind: "size", desc: n === 1 ? "A number is pixels. Or relative: 1.6em." : undefined, vars: [`--h${n}-size`] },
				{ key: `h${n}-color`, name: `Heading ${n} color`, kind: "color", vars: [`--h${n}-color`] },
			]),
		],
	},
	{
		id: "blocks",
		heading: "Quotes, code and lines",
		fields: [
			{ key: "quote-border", name: "Quote bar", kind: "color", vars: ["--blockquote-border-color"] },
			{ key: "quote-background", name: "Quote background", kind: "color", vars: ["--blockquote-background-color"] },
			{ key: "quote-color", name: "Quote text", kind: "color", vars: ["--blockquote-color"] },
			{ key: "code-background", name: "Code background", kind: "color", vars: ["--code-background"] },
			{ key: "code-color", name: "Code text", kind: "color", vars: ["--code-normal"] },
			{ key: "rule-color", name: "Horizontal lines", kind: "color", desc: "The line a --- makes.", vars: ["--hr-color"] },
		],
	},
	{
		id: "lists",
		heading: "Lists",
		fields: [
			{ key: "marker-color", name: "Bullets and numbers", kind: "color", vars: ["--list-marker-color", "--list-marker-color-hover"] },
			{ key: "checkbox-color", name: "Checked boxes", kind: "color", vars: ["--checkbox-color", "--checkbox-color-hover"] },
			{ key: "list-spacing", name: "Space between items", kind: "size", desc: "A number is pixels: 4. Or relative: 0.3em.", vars: ["--list-spacing"] },
			{ key: "list-indent", name: "Indent", kind: "size", desc: "How far each level steps in. A number is pixels.", vars: ["--list-indent"] },
		],
	},
	{
		id: "tables",
		heading: "Tables",
		fields: [
			{ key: "table-header-background", name: "Header background", kind: "color", vars: ["--table-header-background", "--table-header-background-hover"] },
			{ key: "table-header-color", name: "Header text", kind: "color", vars: ["--table-header-color"] },
			{ key: "table-header-font", name: "Header font", kind: "font", vars: ["--table-header-font"] },
			{ key: "table-text-color", name: "Text", kind: "color", vars: ["--table-text-color"] },
			{ key: "table-text-size", name: "Text size", kind: "size", desc: "A number is pixels.", vars: ["--table-text-size", "--table-header-size"] },
			{ key: "table-background", name: "Rows", kind: "color", vars: ["--table-background"] },
			{ key: "table-alt-background", name: "Every other row", kind: "color", desc: "Stripes make wide tables easier to follow.", vars: ["--table-row-alt-background"] },
			{ key: "table-border-color", name: "Lines", kind: "color", vars: ["--table-border-color", "--table-header-border-color"] },
		],
	},
	{
		id: "properties",
		heading: "Properties",
		fields: [
			{ key: "props-background", name: "Background", kind: "color", vars: ["--metadata-background"] },
			{ key: "props-border-color", name: "Border", kind: "color", desc: "A box around them, in this color.", vars: ["--metadata-border-color"], own: true },
			{ key: "props-radius", name: "Corners", kind: "size", desc: "A number is pixels.", vars: ["--metadata-border-radius"] },
			{ key: "props-padding", name: "Padding", kind: "size", desc: "A number is pixels.", vars: ["--metadata-padding"] },
			{ key: "props-title-color", name: "Heading", kind: "color", desc: "The word Properties above them.", own: true },
			{ key: "props-name-color", name: "Names", kind: "color", vars: ["--metadata-label-text-color"] },
			{ key: "props-value-color", name: "Values", kind: "color", vars: ["--metadata-input-text-color"] },
			{ key: "props-font", name: "Font", kind: "font", vars: ["--metadata-label-font", "--metadata-input-font"] },
			{ key: "props-size", name: "Size", kind: "size", desc: "A number is pixels: 14. Or relative: 0.9em.", vars: ["--metadata-label-font-size", "--metadata-input-font-size"] },
			{ key: "props-divider-color", name: "Lines between", kind: "color", vars: ["--metadata-divider-color"] },
		],
	},
];

export const STYLE_FIELDS: StyleField[] = STYLE_GROUPS.flatMap((g) => g.fields);
const FIELD_BY_KEY = new Map(STYLE_FIELDS.map((f) => [f.key, f]));

/** A field by its key, or undefined for one this version doesn't know. */
export function styleField(key: string): StyleField | undefined {
	return FIELD_BY_KEY.get(key);
}

export type StyleValues = Record<string, string>;

export interface NoteStyle {
	/** Its name, unique among the styles: what a note's property names. */
	name: string;
	values: StyleValues;
}

/** A rule giving a style to notes in a folder, or with a tag. */
export interface StyleRule {
	/** A folder path, or a tag with its #. */
	match: string;
	style: string;
}

export interface NoteStylesSettings {
	styles: NoteStyle[];
	/** The style of a note no property or rule gives one. Empty: none. */
	defaultStyle: string;
	folderRules: StyleRule[];
	tagRules: StyleRule[];
	/** Leave notes that hold an Anvil-Layouts layout alone, unless their own property names a style. */
	leaveLayouts: boolean;
	/** The property a note names its style in. */
	property: string;
	/** Names it had: still read, until no note uses them. */
	formerProperties?: string[];
}

export function defaultNoteStylesSettings(): NoteStylesSettings {
	return { styles: [], defaultStyle: "", folderRules: [], tagRules: [], leaveLayouts: true, property: "anv-note-style", formerProperties: [] };
}

/** A style's values with only known fields and no empty ones, trimmed. */
export function cleanValues(values: unknown): StyleValues {
	const clean: StyleValues = {};
	if (typeof values !== "object" || values === null) return clean;
	for (const [key, value] of Object.entries(values as Record<string, unknown>)) {
		if (!FIELD_BY_KEY.has(key) || typeof value !== "string" || !value.trim()) continue;
		clean[key] = value.trim();
	}
	return clean;
}

/** Saved settings as this version reads them: anything unreadable left out. */
export function cleanNoteStyles(saved: unknown): NoteStylesSettings {
	const data = defaultNoteStylesSettings();
	if (typeof saved !== "object" || saved === null) return data;
	const s = saved as Record<string, unknown>;
	const seen = new Set<string>();
	if (Array.isArray(s.styles)) {
		for (const raw of s.styles) {
			const style = readStyle(raw);
			if (!style || seen.has(style.name.toLowerCase())) continue;
			seen.add(style.name.toLowerCase());
			data.styles.push(style);
		}
	}
	if (typeof s.defaultStyle === "string") data.defaultStyle = s.defaultStyle.trim();
	data.folderRules = readRules(s.folderRules);
	data.tagRules = readRules(s.tagRules);
	if (typeof s.leaveLayouts === "boolean") data.leaveLayouts = s.leaveLayouts;
	if (typeof s.property === "string" && s.property.trim()) data.property = s.property.trim();
	if (Array.isArray(s.formerProperties)) data.formerProperties = s.formerProperties.filter((n): n is string => typeof n === "string" && n.trim() !== "");
	// A style named "none" could never be chosen: a note's "none" means the theme's own.
	// Saved before that was refused, it takes a free name, and its rules follow it.
	for (const style of data.styles.filter((st) => isReservedName(st.name))) renameStyle(data, style.name, freeName(data, `${style.name} 2`));
	return data;
}

/** "none", which a note's property gives for the theme's own style, can't name a style. */
export function isReservedName(name: string): boolean {
	return name.trim().toLowerCase() === "none";
}

/** Why a style can't have this name, or null. `self` is the style being renamed, if any. */
export function styleNameProblem(settings: NoteStylesSettings, name: string, self?: NoteStyle | null): string | null {
	const clean = name.trim();
	if (!clean) return "A style needs a name.";
	if (isReservedName(clean)) return `"${clean}" is kept for the theme's own style: choose another name.`;
	const taken = findStyle(settings, clean);
	return taken && taken !== self ? `There's already a style named ${clean}.` : null;
}

function readStyle(raw: unknown): NoteStyle | null {
	if (typeof raw !== "object" || raw === null) return null;
	const r = raw as Record<string, unknown>;
	const name = typeof r.name === "string" ? r.name.trim() : "";
	return name ? { name, values: cleanValues(r.values) } : null;
}

function readRules(raw: unknown): StyleRule[] {
	if (!Array.isArray(raw)) return [];
	return raw
		.map((r) => (typeof r === "object" && r !== null ? (r as Record<string, unknown>) : {}))
		.map((r) => ({ match: typeof r.match === "string" ? r.match.trim() : "", style: typeof r.style === "string" ? r.style.trim() : "" }))
		.filter((r) => r.match && r.style);
}

/** Rules as lines, `match: style`, one per line. */
export function rulesText(rules: StyleRule[]): string {
	return rules.map((r) => `${r.match}: ${r.style}`).join("\n");
}

/** Lines of `match: style` read as rules; tags get their #. Lines without both are left out. */
export function parseRules(text: string, tags: boolean): StyleRule[] {
	const rules: StyleRule[] = [];
	for (const line of text.split("\n")) {
		const at = line.lastIndexOf(":");
		if (at < 1) continue;
		let match = line.slice(0, at).trim().replace(/^\/+|\/+$/g, "");
		const style = line.slice(at + 1).trim();
		if (!match || !style) continue;
		if (tags && !match.startsWith("#")) match = `#${match}`;
		rules.push({ match, style });
	}
	return rules;
}

/** Finds a style by name, case aside. */
export function findStyle(settings: NoteStylesSettings, name: string): NoteStyle | undefined {
	const wanted = name.trim().toLowerCase();
	return wanted ? settings.styles.find((s) => s.name.toLowerCase() === wanted) : undefined;
}

/** What's known about a note, to choose its style. */
export interface StyleFacts {
	path: string;
	tags: string[];
	/** Its own property's value: the style it names, if it names one. */
	own: string;
	hasLayout: boolean;
}

/** Where a note's style comes from, in words, for the sidebar. */
export interface StyleChoice {
	style: NoteStyle;
	why: string;
}

const inFolder = (path: string, folder: string): boolean => {
	const f = folder.replace(/^\/+|\/+$/g, "").toLowerCase();
	return f === "" || path.toLowerCase().startsWith(`${f}/`);
};

const hasTag = (tags: string[], tag: string): boolean => {
	const t = tag.replace(/^#/, "").toLowerCase();
	return tags.some((own) => {
		const o = own.replace(/^#/, "").toLowerCase();
		return o === t || o.startsWith(`${t}/`);
	});
};

/** The style a note gets, and why; null for none. Its own property first, then tags, folders, the default. */
export function chooseStyle(facts: StyleFacts, settings: NoteStylesSettings): StyleChoice | null {
	const own = facts.own.trim();
	if (own) {
		// "none" turns a rule off for one note.
		if (own.toLowerCase() === "none") return null;
		const style = findStyle(settings, own);
		if (style) return { style, why: "Its own property names it." };
	}
	if (facts.hasLayout && settings.leaveLayouts) return null;
	for (const rule of settings.tagRules) {
		const style = hasTag(facts.tags, rule.match) ? findStyle(settings, rule.style) : undefined;
		if (style) return { style, why: `It has the tag ${rule.match}.` };
	}
	for (const rule of settings.folderRules) {
		const style = inFolder(facts.path, rule.match) ? findStyle(settings, rule.style) : undefined;
		if (style) return { style, why: `It's in ${rule.match}.` };
	}
	const fallback = findStyle(settings, settings.defaultStyle);
	return fallback ? { style: fallback, why: "The default style." } : null;
}

/** A bare number is pixels: "14" → "14px". Anything else as written. */
export function lengthValue(value: string): string {
	const text = value.trim();
	return /^-?\d+(\.\d+)?$/.test(text) ? `${text}px` : text;
}

export interface StyleLook {
	/** Variables for the note's tab. */
	props: Record<string, string>;
	/** Classes for it, each saying one of this module's rules applies. */
	classes: string[];
}

const IMAGE_FITS: Record<string, { size: string; repeat: string }> = {
	contain: { size: "contain", repeat: "no-repeat" },
	tile: { size: "auto", repeat: "repeat" },
	center: { size: "auto", repeat: "no-repeat" },
};

const SHADOWS: Record<string, string> = {
	soft: "0 2px 10px rgba(0, 0, 0, 0.18)",
	deep: "0 8px 30px rgba(0, 0, 0, 0.35)",
};

/**
 * What a style sets on a note's tab: Obsidian's variables, and this module's own with
 * a class each. `image` turns a picture's vault path into a URL; null leaves it off.
 */
export function styleLook(values: StyleValues, image: (path: string) => string | null): StyleLook {
	const props: Record<string, string> = {};
	const classes = new Set<string>(["at-note-styled"]);
	const own = (name: string, value: string): void => {
		props[`--at-ns-${name}`] = value;
		classes.add(`at-ns-${name}`);
	};
	for (const field of STYLE_FIELDS) {
		const raw = values[field.key]?.trim();
		if (!raw) continue;
		let value = raw;
		if (field.kind === "size") value = lengthValue(raw);
		// The note's own font falls back to the theme's: as --font-text, it can't fall back to itself.
		if (field.kind === "font") value = field.key === "font" ? `"${raw.replace(/["\\]/g, "")}", var(--font-text-theme), sans-serif` : fontFamilyCss(raw);
		if (field.key === "image") {
			const url = image(raw);
			if (!url) continue;
			value = `url("${url.replace(/"/g, '\\"')}")`;
		}
		if (field.key === "image-fade") {
			const n = Math.min(100, Math.max(0, Number(raw)));
			if (!Number.isFinite(n)) continue;
			value = `${n}%`;
		}
		if (field.key === "image-fit") {
			const fit = IMAGE_FITS[raw];
			if (!fit) continue;
			props["--at-ns-image-size"] = fit.size;
			props["--at-ns-image-repeat"] = fit.repeat;
			continue;
		}
		if (field.key === "page-shadow") {
			const shadow = SHADOWS[raw];
			if (!shadow) continue;
			value = shadow;
		}
		for (const name of field.vars ?? []) props[name] = value;
		if (field.own) own(field.key, value);
	}
	// A page of its own whenever it has paper, a border or a shadow.
	if (["page-color", "page-border-color", "page-border-width", "page-shadow"].some((k) => values[k]?.trim())) classes.add("at-ns-page");
	if (values["props-border-color"]?.trim()) props["--metadata-border-width"] = "1px";
	return { props, classes: Array.from(classes) };
}

/** A name not yet taken: the one given, or it with a number after. */
export function freeName(settings: NoteStylesSettings, wanted: string): string {
	const base = wanted.trim() || "New style";
	const taken = (name: string): boolean => isReservedName(name) || findStyle(settings, name) !== undefined;
	if (!taken(base)) return base;
	for (let n = 2; ; n++) {
		const name = `${base} ${n}`;
		if (!taken(name)) return name;
	}
}

// ------------------------------------------------------------------ exchange

/** Note styles as an export, in the kit's shape. */
export const NOTE_STYLES_EXCHANGE: ExchangeKind = { kind: "anvil-tools/note-styles", format: 1, what: "note styles", plugin: "Anvil-Tools" };

/** What note style exports said they held before they took the kit's shape: still read. */
export const OLD_NOTE_STYLES_KIND = "anvil-note-styles";

/** Styles as a file's text. */
export function packStyles(styles: NoteStyle[]): string {
	return packExchange(NOTE_STYLES_EXCHANGE, { styles: styles.map((s) => ({ name: s.name, values: cleanValues(s.values) })) });
}

/** A file's styles, or why it can't be read. Older exports are read too. */
export function readStylesFile(text: string): { styles: NoteStyle[] } | { problem: string } {
	let read = readExchange(text, NOTE_STYLES_EXCHANGE);
	if ("problem" in read) {
		const old = readExchange(text, { ...NOTE_STYLES_EXCHANGE, kind: OLD_NOTE_STYLES_KIND });
		if ("problem" in old) return read;
		read = old;
	}
	const styles = (Array.isArray(read.body.styles) ? read.body.styles : []).map(readStyle).filter((s): s is NoteStyle => s !== null);
	return styles.length ? { styles } : { problem: "This file has no styles in it." };
}

/**
 * Adds imported styles. One you have already, the same, is skipped; one with a name
 * already taken comes in as "Name (imported)", so none of yours is replaced. Returns
 * the names they came in under, and how many were skipped.
 */
export function addImported(settings: NoteStylesSettings, styles: NoteStyle[]): { added: string[]; same: number } {
	const added: string[] = [];
	let same = 0;
	for (const style of styles) {
		const values = cleanValues(style.values);
		const mine = findStyle(settings, style.name);
		if (mine && sameValue(cleanValues(mine.values), values)) {
			same++;
			continue;
		}
		const name = importedName(style.name.trim(), (n) => isReservedName(n) || findStyle(settings, n) !== undefined);
		settings.styles.push({ name, values });
		added.push(name);
	}
	return { added, same };
}

/**
 * Renames a style, and the rules and default that name it. Notes' properties are left:
 * the caller offers to update them. Returns why it can't be, or null.
 */
export function renameStyle(settings: NoteStylesSettings, from: string, to: string): string | null {
	const style = findStyle(settings, from);
	const name = to.trim();
	if (!style) return `There's no style named ${from}.`;
	const problem = styleNameProblem(settings, name, style);
	if (problem) return problem;
	const same = (n: string): boolean => n.toLowerCase() === style.name.toLowerCase();
	for (const rule of [...settings.folderRules, ...settings.tagRules]) if (same(rule.style)) rule.style = name;
	if (same(settings.defaultStyle)) settings.defaultStyle = name;
	style.name = name;
	return null;
}
