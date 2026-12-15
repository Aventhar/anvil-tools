/**
 * The characters a font has, for the glyph picker: every code its character map
 * (cmap) gives a glyph, with a name where the font offers one. Names come from the
 * font's own glyph names (post) and from its ligatures (GSUB): an icon font that
 * draws "[one-action]" as a symbol names that symbol "[one-action]".
 *
 * Reading only: nothing here touches the DOM, so all of it can be tested directly.
 */

import { readTables } from "./font-files";

export interface FontGlyph {
	/** The Unicode code point. */
	code: number;
	/** What the font calls it, or "" if nothing useful. */
	name: string;
}

/** Where a character sits, for the picker's ranges. */
export type GlyphRange = "private" | "symbols" | "letters";

export const GLYPH_RANGES: Record<GlyphRange, string> = {
	private: "Private use",
	symbols: "Symbols",
	letters: "Letters and more",
};

/** Private use is where icon fonts put their pictures, so it's listed first. */
export function glyphRange(code: number): GlyphRange {
	if ((code >= 0xe000 && code <= 0xf8ff) || code >= 0xf0000) return "private";
	// From superscripts and currency on: General Punctuation (dashes, quotes) before
	// it goes with the letters it's typed among.
	if ((code >= 0x2070 && code <= 0x2bff) || (code >= 0x1f000 && code <= 0x1fbff)) return "symbols";
	return "letters";
}

const RANGE_ORDER: Record<GlyphRange, number> = { private: 0, symbols: 1, letters: 2 };

/** Characters that draw nothing worth picking: controls, spaces, and joiners. */
function isBlank(code: number): boolean {
	if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) return true;
	if ((code >= 0xfe00 && code <= 0xfe0f) || (code >= 0xe0100 && code <= 0xe01ef)) return true;
	if (code >= 0xd800 && code <= 0xdfff) return true;
	if (code === 0xfeff || code === 0xfffe || code === 0xffff) return true;
	if ((code >= 0x200b && code <= 0x200f) || (code >= 0x2028 && code <= 0x202f) || (code >= 0x2060 && code <= 0x206f)) return true;
	return /^\s$/u.test(String.fromCodePoint(code));
}

/**
 * Glyph names that only restate the code or the glyph's number ("uniE902", "u1F600",
 * "glyph12", "cid00042"): no help in a search.
 */
export function usefulName(name: string): string {
	const trimmed = name.trim();
	if (/^(uni[0-9a-f]{4,}|u[0-9a-f]{4,6}|glyph\d+|gid\d+|cid\d+|index\d+|\.notdef|\.null|nonmarkingreturn)$/i.test(trimmed)) return "";
	return trimmed;
}

// ------------------------------------------------------------------------ cmap --

/**
 * Code point → glyph number, from the best Unicode subtable: a full one (format 12)
 * if there is one, else the basic one (format 4). A symbol font's Windows symbol
 * subtable is used when it has nothing else.
 */
export function parseCmap(view: DataView): Map<number, number> {
	const count = view.getUint16(2);
	const subtables: Array<{ platform: number; encoding: number; offset: number; format: number }> = [];
	for (let i = 0; i < count; i++) {
		const at = 4 + i * 8;
		const offset = view.getUint32(at + 4);
		if (offset + 2 > view.byteLength) continue;
		subtables.push({ platform: view.getUint16(at), encoding: view.getUint16(at + 2), offset, format: view.getUint16(offset) });
	}
	const score = (t: (typeof subtables)[number]): number => {
		const unicode = t.platform === 0 || (t.platform === 3 && (t.encoding === 1 || t.encoding === 10));
		const symbol = t.platform === 3 && t.encoding === 0;
		if (t.format === 12 && unicode) return 4;
		if (t.format === 4 && unicode) return 3;
		if (t.format === 4 && symbol) return 2;
		return 0;
	};
	const best = subtables.filter((t) => score(t) > 0).sort((a, b) => score(b) - score(a))[0];
	if (!best) return new Map();
	return best.format === 12 ? cmapFormat12(view, best.offset) : cmapFormat4(view, best.offset);
}

function cmapFormat4(view: DataView, at: number): Map<number, number> {
	const map = new Map<number, number>();
	const segments = view.getUint16(at + 6) / 2;
	const ends = at + 14;
	const starts = ends + segments * 2 + 2;
	const deltas = starts + segments * 2;
	const rangeOffsets = deltas + segments * 2;
	for (let s = 0; s < segments; s++) {
		const end = view.getUint16(ends + s * 2);
		const start = view.getUint16(starts + s * 2);
		const delta = view.getInt16(deltas + s * 2);
		const rangeAt = rangeOffsets + s * 2;
		const rangeOffset = view.getUint16(rangeAt);
		if (start > end) continue;
		for (let code = start; code <= end && code !== 0xffff; code++) {
			let glyph: number;
			if (rangeOffset === 0) {
				glyph = (code + delta) & 0xffff;
			} else {
				const glyphAt = rangeAt + rangeOffset + (code - start) * 2;
				if (glyphAt + 2 > view.byteLength) break;
				glyph = view.getUint16(glyphAt);
				if (glyph !== 0) glyph = (glyph + delta) & 0xffff;
			}
			if (glyph !== 0) map.set(code, glyph);
		}
	}
	return map;
}

/** Sequential groups; capped, so a damaged table can't run away. */
function cmapFormat12(view: DataView, at: number): Map<number, number> {
	const map = new Map<number, number>();
	const groups = view.getUint32(at + 12);
	for (let g = 0; g < groups; g++) {
		const group = at + 16 + g * 12;
		if (group + 12 > view.byteLength) break;
		const start = view.getUint32(group);
		const end = Math.min(view.getUint32(group + 4), 0x10ffff, start + 0x10000);
		const first = view.getUint32(group + 8);
		for (let code = start; code <= end; code++) {
			const glyph = first + (code - start);
			if (glyph !== 0) map.set(code, glyph);
		}
	}
	return map;
}

// ------------------------------------------------------------------------ post --

/**
 * Glyph number → name, for the names a font spells out itself (post format 2). The
 * 258 standard Macintosh names ("A", "space"…) are skipped: they only restate the
 * character, which the picker already shows.
 */
export function parsePostNames(view: DataView): Map<number, string> {
	const names = new Map<number, string>();
	if (view.byteLength < 34 || view.getUint32(0) !== 0x00020000) return names;
	const glyphs = view.getUint16(32);
	const indexes: number[] = [];
	for (let i = 0; i < glyphs; i++) indexes.push(view.getUint16(34 + i * 2));
	const custom: string[] = [];
	let at = 34 + glyphs * 2;
	while (at < view.byteLength) {
		const length = view.getUint8(at);
		let name = "";
		for (let i = 1; i <= length && at + i < view.byteLength; i++) name += String.fromCharCode(view.getUint8(at + i));
		custom.push(name);
		at += length + 1;
	}
	indexes.forEach((index, glyph) => {
		if (index >= 258 && custom[index - 258]) names.set(glyph, custom[index - 258]);
	});
	return names;
}

// ------------------------------------------------------------------------ GSUB --

/** Features whose ligatures are worth naming a glyph after. */
const LIGATURE_FEATURES = new Set(["liga", "dlig", "rlig", "clig", "hlig"]);

/**
 * Glyph number → the text that makes it, from the font's ligatures: "[one-action]"
 * for the glyph the font draws when that's typed. Only ligatures made of characters
 * the font maps are named; the shortest text wins.
 */
export function parseLigatureNames(view: DataView, glyphChars: Map<number, string>): Map<number, string> {
	const names = new Map<number, string>();
	if (view.byteLength < 10) return names;
	const featureList = view.getUint16(6);
	const lookupList = view.getUint16(8);

	const lookups = new Set<number>();
	const features = view.getUint16(featureList);
	for (let i = 0; i < features; i++) {
		const record = featureList + 2 + i * 6;
		const tag = String.fromCharCode(view.getUint8(record), view.getUint8(record + 1), view.getUint8(record + 2), view.getUint8(record + 3));
		if (!LIGATURE_FEATURES.has(tag)) continue;
		const feature = featureList + view.getUint16(record + 4);
		const count = view.getUint16(feature + 2);
		for (let j = 0; j < count; j++) lookups.add(view.getUint16(feature + 4 + j * 2));
	}

	const lookupCount = view.getUint16(lookupList);
	for (const index of lookups) {
		if (index >= lookupCount) continue;
		const lookup = lookupList + view.getUint16(lookupList + 2 + index * 2);
		const lookupType = view.getUint16(lookup);
		const subtables = view.getUint16(lookup + 4);
		for (let s = 0; s < subtables; s++) {
			let type = lookupType;
			let subtable = lookup + view.getUint16(lookup + 6 + s * 2);
			// An extension wraps the real subtable, further away than 16 bits reach.
			if (type === 7) {
				type = view.getUint16(subtable + 2);
				subtable += view.getUint32(subtable + 4);
			}
			if (type === 4) readLigatureSubtable(view, subtable, glyphChars, names);
		}
	}
	return names;
}

function readCoverage(view: DataView, at: number): number[] {
	const format = view.getUint16(at);
	const glyphs: number[] = [];
	if (format === 1) {
		const count = view.getUint16(at + 2);
		for (let i = 0; i < count; i++) glyphs.push(view.getUint16(at + 4 + i * 2));
	} else if (format === 2) {
		const ranges = view.getUint16(at + 2);
		for (let r = 0; r < ranges; r++) {
			const range = at + 4 + r * 6;
			const start = view.getUint16(range);
			const end = view.getUint16(range + 2);
			const index = view.getUint16(range + 4);
			for (let g = start; g <= end; g++) glyphs[index + g - start] = g;
		}
	}
	return glyphs;
}

function readLigatureSubtable(view: DataView, at: number, glyphChars: Map<number, string>, names: Map<number, string>): void {
	if (view.getUint16(at) !== 1) return;
	const coverage = readCoverage(view, at + view.getUint16(at + 2));
	const sets = view.getUint16(at + 4);
	for (let i = 0; i < sets && i < coverage.length; i++) {
		const first = glyphChars.get(coverage[i]);
		if (first === undefined) continue;
		const set = at + view.getUint16(at + 6 + i * 2);
		const ligatures = view.getUint16(set);
		for (let l = 0; l < ligatures; l++) {
			const ligature = set + view.getUint16(set + 2 + l * 2);
			const glyph = view.getUint16(ligature);
			const components = view.getUint16(ligature + 2);
			let text = first;
			for (let c = 1; c < components; c++) {
				const char = glyphChars.get(view.getUint16(ligature + 4 + (c - 1) * 2));
				if (char === undefined) {
					text = "";
					break;
				}
				text += char;
			}
			if (text.length < 2) continue;
			const known = names.get(glyph);
			if (known === undefined || text.length < known.length) names.set(glyph, text);
		}
	}
}

// ---------------------------------------------------------------------- the list --

/**
 * Every character the font draws, named where it can be, private use first, then
 * symbols, then letters and the rest, each in code order. Null if the bytes aren't a
 * font that can be read.
 */
export async function readGlyphList(bytes: ArrayBuffer): Promise<FontGlyph[] | null> {
	let tables;
	try {
		tables = await readTables(bytes, ["cmap", "post", "GSUB"], true);
	} catch {
		return null;
	}
	if (!tables?.cmap) return null;
	try {
		return glyphListFrom(tables.cmap, tables.post, tables.GSUB);
	} catch {
		return null;
	}
}

/** The list from the tables themselves. */
export function glyphListFrom(cmap: DataView, post?: DataView, gsub?: DataView): FontGlyph[] {
	const codes = parseCmap(cmap);
	const glyphChars = new Map<number, string>();
	for (const [code, glyph] of codes) {
		if (!glyphChars.has(glyph)) glyphChars.set(glyph, String.fromCodePoint(code));
	}
	const postNames = post ? safely(() => parsePostNames(post)) : new Map<number, string>();
	const ligatureNames = gsub ? safely(() => parseLigatureNames(gsub, glyphChars)) : new Map<number, string>();

	const list: FontGlyph[] = [];
	for (const [code, glyph] of codes) {
		if (isBlank(code)) continue;
		const name = ligatureNames.get(glyph) ?? usefulName(postNames.get(glyph) ?? "");
		list.push({ code, name });
	}
	return list.sort((a, b) => RANGE_ORDER[glyphRange(a.code)] - RANGE_ORDER[glyphRange(b.code)] || a.code - b.code);
}

/** A damaged optional table costs its names, not the whole list. */
function safely(read: () => Map<number, string>): Map<number, string> {
	try {
		return read();
	} catch {
		return new Map();
	}
}

/** "U+E902": a code as people write it. */
export function codeLabel(code: number): string {
	return `U+${code.toString(16).toUpperCase().padStart(4, "0")}`;
}

/**
 * The glyphs a search finds: by name, or by code ("e902", "U+E902", "0xE902"). One
 * character typed or pasted finds just that character.
 */
export function searchGlyphs(glyphs: FontGlyph[], query: string): FontGlyph[] {
	const typed = query.trim();
	if (!typed) return glyphs;
	if ([...typed].length === 1) return glyphs.filter((g) => g.code === typed.codePointAt(0));
	const q = typed.toLowerCase();
	const hex = /^(?:u\+|0x|\\u)?([0-9a-f]{2,6})$/.exec(q)?.[1];
	return glyphs.filter((g) => g.name.toLowerCase().includes(q) || (hex !== undefined && g.code.toString(16).includes(hex)));
}
