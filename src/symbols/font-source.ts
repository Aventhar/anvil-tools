/**
 * Finding a font's file from the name a glyph uses, so the picker can list what the
 * font has. Looked for, in order: the Import fonts tool's files in the vault; fonts
 * that themes, snippets and plugins load with @font-face; and, on desktop, the
 * computer's own fonts.
 */

import { App, Platform, requestUrl } from "obsidian";
import { FontEntry } from "../fonts/font-files";
import { FontGlyph, readGlyphList } from "../fonts/glyph-list";

export type GlyphListResult = { glyphs: FontGlyph[]; family: string } | { problem: string };

/** Names CSS uses for a kind of font rather than a font. */
const GENERIC = new Set([
	"serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif",
	"ui-sans-serif", "ui-monospace", "ui-rounded", "emoji", "math", "fangsong", "inherit",
	"initial", "unset", "revert",
]);

/** The families in a CSS font-family list, without quotes or generic names. */
export function familiesIn(list: string): string[] {
	return list
		.split(",")
		.map((part) => part.trim().replace(/^["']|["']$/g, "").trim())
		.filter((name) => name && name !== "??" && !name.startsWith("-") && !GENERIC.has(name.toLowerCase()));
}

/**
 * The families a saved font stands for: the name itself, or for one of Obsidian's
 * settings, such as var(--font-text), the families it currently lists.
 */
export function familiesOf(font: string, doc: Document): string[] {
	const variable = /^var\((--[a-z0-9-]+)\)$/i.exec(font.trim())?.[1];
	if (!variable) return font.trim() ? [font.trim()] : familiesOf("var(--font-text)", doc);
	return familiesIn(doc.defaultView?.getComputedStyle(doc.body).getPropertyValue(variable) ?? "");
}

/** The face to read of several: the regular one, or failing that the first. */
export function regularFace<T extends { weight: string; style: string }>(faces: T[]): T | undefined {
	const covers400 = (w: string): boolean => {
		const [from, to] = w.split(" ").map(Number);
		return to === undefined ? from === 400 : from <= 400 && 400 <= to;
	};
	return faces.find((f) => f.style === "normal" && covers400(f.weight)) ?? faces.find((f) => f.style === "normal") ?? faces[0];
}

const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

async function fromImported(app: App, family: string, entries: FontEntry[]): Promise<ArrayBuffer | null> {
	const face = regularFace(entries.filter((e) => same(e.family, family)));
	const file = face ? app.vault.getFileByPath(face.path) : null;
	return file ? await app.vault.readBinary(file) : null;
}

/** A font loaded with @font-face somewhere in the window's style sheets. */
async function fromStyleSheets(family: string, doc: Document): Promise<ArrayBuffer | null> {
	const faces: Array<{ weight: string; style: string; url: string }> = [];
	for (const sheet of Array.from(doc.styleSheets)) {
		let rules: CSSRuleList;
		try {
			rules = sheet.cssRules;
		} catch {
			continue; // Another site's sheet: not ours to read.
		}
		for (const rule of Array.from(rules)) {
			if (rule.constructor.name !== "CSSFontFaceRule") continue;
			const style = (rule as CSSFontFaceRule).style;
			if (!familiesIn(style.getPropertyValue("font-family")).some((f) => same(f, family))) continue;
			const url = /url\(\s*(["']?)(.*?)\1\s*\)/.exec(style.getPropertyValue("src"))?.[2];
			if (!url) continue;
			faces.push({
				weight: (style.getPropertyValue("font-weight") || "400").replace("normal", "400"),
				style: style.getPropertyValue("font-style") === "italic" ? "italic" : "normal",
				url: new URL(url, sheet.href ?? doc.baseURI).href,
			});
		}
	}
	const face = regularFace(faces);
	return face ? await download(face.url) : null;
}

/**
 * A font's bytes from its URL: one embedded in the CSS (data:), as themes and
 * snippets mostly have, or on the web. Others, such as app:// files, aren't read.
 */
export async function download(url: string): Promise<ArrayBuffer | null> {
	try {
		const data = /^data:[^,]*?(;base64)?,(.*)$/s.exec(url);
		if (data) {
			// Percent-escapes are bytes here, not UTF-8, so they're undone one by one.
			const text = data[1] ? atob(data[2]) : data[2].replace(/%([0-9a-f]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
			const bytes = new Uint8Array(text.length);
			for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i) & 0xff;
			return bytes.buffer;
		}
		if (!/^https?:/i.test(url)) return null;
		const response = await requestUrl({ url, throw: false });
		return response.status === 200 ? response.arrayBuffer : null;
	} catch {
		return null;
	}
}

interface LocalFont {
	family: string;
	style: string;
	blob(): Promise<Blob>;
}

/** The computer's fonts, asked for once. Desktop only. */
let localFonts: LocalFont[] | null = null;

async function fromComputer(family: string, win: Window): Promise<ArrayBuffer | null> {
	const query = (win as unknown as { queryLocalFonts?: () => Promise<LocalFont[]> }).queryLocalFonts;
	if (!Platform.isDesktopApp || !query) return null;
	try {
		localFonts ??= await query.call(win);
	} catch {
		return null;
	}
	const faces = localFonts.filter((f) => same(f.family, family));
	const face = faces.find((f) => /^(regular|normal|roman|book|plain)$/i.test(f.style)) ?? faces[0];
	return face ? await (await face.blob()).arrayBuffer() : null;
}

/** Lists already read, by family, for as long as Obsidian is open. */
const cache = new Map<string, FontGlyph[]>();

/** Every character a saved font has, or why it couldn't be found. */
export async function glyphsOfFont(app: App, font: string, entries: FontEntry[], doc: Document): Promise<GlyphListResult> {
	const families = familiesOf(font, doc);
	if (families.length === 0) return { problem: "This font setting doesn't name a font that can be read." };
	for (const family of families) {
		const key = family.toLowerCase();
		const known = cache.get(key);
		if (known) return { glyphs: known, family };
		const bytes =
			(await fromImported(app, family, entries)) ??
			(await fromStyleSheets(family, doc)) ??
			(await fromComputer(family, doc.defaultView ?? activeWindow));
		if (!bytes) continue;
		const glyphs = await readGlyphList(bytes);
		if (!glyphs) return { problem: `${family}'s file couldn't be read as a font.` };
		cache.set(key, glyphs);
		return { glyphs, family };
	}
	const names = families.join(", ");
	return {
		problem: Platform.isDesktopApp
			? `Couldn't find the file for ${names}. Import it with the Import fonts tool to browse its characters here.`
			: `Couldn't find the file for ${names}. On mobile, only fonts imported with the Import fonts tool can be browsed.`,
	};
}

/** Forgets every list read, after the Import fonts tool's fonts change. */
export function forgetGlyphLists(): void {
	cache.clear();
}
