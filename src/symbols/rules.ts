/**
 * Styled symbols: rules, and finding where they apply. Nothing here touches the DOM
 * or the editor, so all of it can be tested directly.
 */

/** What a match shows: its own text restyled, a character, an icon, or an SVG picture. */
export type SymbolSource = "text" | "character" | "icon" | "svg";

export interface SymbolRule {
	id: string;
	/** The text typed in the note, such as [2] or :reaction:. */
	match: string;
	source: SymbolSource;
	/** The character, the icon's id, or the SVG file's path. Unused for text. */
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
	 * Characters only: typing the match writes the character into the note in its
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
	if (!["text", "character", "icon", "svg"].includes(rule.source)) rule.source = "text";
	const size = Math.round(Number(rule.size));
	rule.size = Number.isFinite(size) ? Math.min(Math.max(size, MIN_SIZE), MAX_SIZE) : 100;
	for (const key of ["match", "show", "font", "color", "background"] as const) {
		if (typeof rule[key] !== "string") rule[key] = "";
	}
	rule.bold = rule.bold === true;
	rule.italic = rule.italic === true;
	rule.replace = rule.replace === true && rule.source === "character";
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
	return rule.replace && rule.source === "character" ? rule.show : rule.match;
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
		if (!rule.replace || rule.source !== "character" || !isComplete(rule)) continue;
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
	// One character as people see it: a code point, perhaps with a variation selector.
	const chars = [...trimmed];
	if (chars.length === 1) return chars[0];
	if (chars.length === 2 && /[\uFE00-\uFE0F]/.test(chars[1])) return trimmed;
	return "";
}

/** "U+E001": a character's code, for showing beside it. */
export function characterCode(char: string): string {
	const point = char.codePointAt(0);
	return point === undefined ? "" : `U+${point.toString(16).toUpperCase().padStart(4, "0")}`;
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
	const family = rule.source === "icon" || rule.source === "svg" ? "" : fontFamilyCss(rule.font);
	if (family) props["--at-symbol-font"] = family;
	if (rule.color) props["--at-symbol-color"] = rule.color;
	if (rule.background) props["--at-symbol-background"] = rule.background;
	if (rule.bold) props["--at-symbol-weight"] = "bold";
	if (rule.italic) props["--at-symbol-style"] = "italic";
	if (rule.size !== 100) props["--at-symbol-size"] = `${rule.size / 100}em`;
	return props;
}
