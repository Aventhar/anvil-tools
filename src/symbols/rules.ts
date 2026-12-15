/**
 * Inline glyphs: rules, and finding where they apply. Nothing here touches the DOM
 * or the editor, so all of it can be tested directly.
 */

/** What a match shows: its own text restyled, a character, an emoji, an icon, or an SVG picture. */
export type SymbolSource = "text" | "character" | "emoji" | "icon" | "svg";

export const SYMBOL_SOURCES: SymbolSource[] = ["text", "character", "emoji", "icon", "svg"];

/** Sources that show characters of their own, which can be written into the note as you type. */
export function showsCharacter(source: SymbolSource): boolean {
	return source === "character" || source === "emoji";
}

export interface SymbolRule {
	id: string;
	/** The text typed in the note, such as [2] or :reaction:. */
	match: string;
	source: SymbolSource;
	/** The character, the emoji, the icon's id, or the SVG file's path. Unused for text. */
	show: string;
	/**
	 * A font family by name, or one of Obsidian's font settings as var(--font-text).
	 * Empty: the surrounding text's font.
	 */
	font: string;
	/** Any CSS colour. Empty: the surrounding text's. */
	color: string;
	/** Any CSS colour. Empty: none. */
	background: string;
	bold: boolean;
	italic: boolean;
	/** Percent of the surrounding text's size. */
	size: number;
	/**
	 * Characters and emoji only: typing the match writes it into the note in its
	 * place. Otherwise the note keeps the typed text, and the symbol is only shown.
	 */
	replace: boolean;
}

export interface SymbolsSettings {
	rules: SymbolRule[];
}

export function defaultSymbolsSettings(): SymbolsSettings {
	return { rules: [] };
}

export function newRule(id: string): SymbolRule {
	return {
		id,
		match: "",
		source: "character",
		show: "",
		font: "",
		color: "",
		background: "",
		bold: false,
		italic: false,
		size: 100,
		replace: false,
	};
}

export const MIN_SIZE = 50;
export const MAX_SIZE = 300;

/** A rule as saved, with anything missing or out of range put right. */
export function cleanRule(saved: Partial<SymbolRule>, id: string): SymbolRule {
	const rule = { ...newRule(id), ...saved };
	if (!SYMBOL_SOURCES.includes(rule.source)) rule.source = "text";
	const size = Math.round(Number(rule.size));
	rule.size = Number.isFinite(size) ? Math.min(Math.max(size, MIN_SIZE), MAX_SIZE) : 100;
	for (const key of ["match", "show", "font", "color", "background"] as const) {
		if (typeof rule[key] !== "string") rule[key] = "";
	}
	rule.bold = rule.bold === true;
	rule.italic = rule.italic === true;
	rule.replace = rule.replace === true && showsCharacter(rule.source);
	return rule;
}

/** Whether the rule can do anything: something to match, and something to show. */
export function isComplete(rule: SymbolRule): boolean {
	if (!rule.match) return false;
	return rule.source === "text" || rule.show !== "";
}

/**
 * The text a rule looks for when drawing. A rule that replaces as you type has
 * already written its character into the note, so it's the character that is
 * styled; any other looks for the text typed.
 */
export function displayKey(rule: SymbolRule): string {
	return rule.replace && showsCharacter(rule.source) ? rule.show : rule.match;
}

export interface SymbolMatch {
	from: number;
	to: number;
	rule: SymbolRule;
}

/**
 * Where the rules apply in a piece of text, from the start, never overlapping. Where
 * two could start at the same place, the longer wins: [2a] before [2].
 */
export function findMatches(text: string, rules: SymbolRule[]): SymbolMatch[] {
	const byFirst = new Map<string, Array<{ key: string; rule: SymbolRule }>>();
	for (const rule of rules) {
		if (!isComplete(rule)) continue;
		const key = displayKey(rule);
		if (!key) continue;
		const first = key[0];
		const list = byFirst.get(first) ?? [];
		list.push({ key, rule });
		byFirst.set(first, list);
	}
	if (byFirst.size === 0) return [];
	for (const list of byFirst.values()) list.sort((a, b) => b.key.length - a.key.length);

	const matches: SymbolMatch[] = [];
	for (let i = 0; i < text.length; ) {
		const found = byFirst.get(text[i])?.find(({ key }) => text.startsWith(key, i));
		if (found) {
			matches.push({ from: i, to: i + found.key.length, rule: found.rule });
			i += found.key.length;
		} else {
			i++;
		}
	}
	return matches;
}

/**
 * After typing, with `before` the text up to the cursor: the rule whose match was
 * just completed and should be replaced, if any. The longest such match wins.
 */
export function replacementFor(before: string, rules: SymbolRule[]): { length: number; insert: string } | null {
	let best: SymbolRule | null = null;
	for (const rule of rules) {
		if (!rule.replace || !showsCharacter(rule.source) || !isComplete(rule)) continue;
		if (before.endsWith(rule.match) && (!best || rule.match.length > best.match.length)) best = rule;
	}
	return best ? { length: best.match.length, insert: best.show } : null;
}

/**
 * A character as typed: the character itself, or its code as U+E001, \ue001 or
 * 0xE001. Returns "" for anything else, or for more than one character.
 */
export function parseCharacter(text: string): string {
	const trimmed = text.trim();
	const code = /^(?:u\+|\\u\{?|0x|&#x)([0-9a-f]{1,6})\}?;?$/i.exec(trimmed);
	if (code) {
		const point = parseInt(code[1], 16);
		return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
	}
	return isOneCharacter(trimmed) ? trimmed : "";
}

/**
 * Whether text is one character as people see it: a code point, perhaps with a
 * variation selector, or one emoji however it's built: a flag (two regional
 * indicators), a keycap, a skin tone, tag letters, or emoji joined with a zero-width
 * joiner (👨‍👩‍👧).
 */
export function isOneCharacter(text: string): boolean {
	const points = [...text].map((c) => c.codePointAt(0) ?? 0);
	if (points.length === 0 || points.length > 16) return false;
	const regional = (p: number): boolean => p >= 0x1f1e6 && p <= 0x1f1ff;
	if (points.length === 2 && regional(points[0]) && regional(points[1])) return true;
	for (let i = 1; i < points.length; i++) {
		const p = points[i];
		const joins = (p >= 0xfe00 && p <= 0xfe0f) || (p >= 0x1f3fb && p <= 0x1f3ff) || p === 0x20e3 || (p >= 0xe0020 && p <= 0xe007f);
		if (joins) continue;
		// A joiner takes the next character with it.
		if (p === 0x200d && i + 1 < points.length) {
			i++;
			continue;
		}
		return false;
	}
	return true;
}

/** "U+E001", or "U+1F44D U+1F3FD" for an emoji made of several: a character's codes, for showing beside it. */
export function characterCode(char: string): string {
	return [...char].map((c) => `U+${(c.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`).join(" ");
}

/** The CSS font-family for a rule's font, falling back to the note's text font. */
export function fontFamilyCss(font: string): string {
	const name = font.trim();
	if (!name) return "";
	if (/^var\(--[a-z0-9-]+\)$/i.test(name)) return name;
	return `"${name.replace(/["\\]/g, "")}", var(--font-text)`;
}

/** The CSS custom properties that style a rule's symbol. */
export function symbolCssProps(rule: SymbolRule): Record<string, string> {
	const props: Record<string, string> = {};
	const family = rule.source === "character" || rule.source === "text" ? fontFamilyCss(rule.font) : "";
	if (family) props["--at-symbol-font"] = family;
	// An emoji keeps its own colours and shape: only its background and size apply.
	const emoji = rule.source === "emoji";
	if (rule.color && !emoji) props["--at-symbol-color"] = rule.color;
	if (rule.background) props["--at-symbol-background"] = rule.background;
	if (rule.bold && !emoji) props["--at-symbol-weight"] = "bold";
	if (rule.italic && !emoji) props["--at-symbol-style"] = "italic";
	if (rule.size !== 100) props["--at-symbol-size"] = `${rule.size / 100}em`;
	return props;
}
