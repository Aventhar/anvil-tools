import { describe, expect, it } from "vitest";
import { glyphListFrom, parseCmap, parseLigatureNames, parsePostNames, readGlyphList, usefulName } from "../src/fonts/glyph-list";
import { codeLabel, counted, foldersLabel, glyphRange, inPictureSet, inSet, matchesWords, pictureFilesUnder, pictureSets, picturesUnder, searchGlyphs, svgFilesUnder, svgSets } from "../src/kit";
import { download, familiesIn, regularFace } from "../src/symbols/font-source";
import { Table, ttc, ttf, woff, woff2 } from "./support/fonts";

// -------------------------------------------------------------- table builders --

/** Big-endian bytes from a list of [size, value] pairs: 1, 2 or 4 bytes each. */
function bytes(fields: Array<[1 | 2 | 4, number]>): Uint8Array {
	const out = new Uint8Array(fields.reduce((sum, [size]) => sum + size, 0));
	const view = new DataView(out.buffer);
	let at = 0;
	for (const [size, value] of fields) {
		if (size === 1) view.setUint8(at, value);
		if (size === 2) view.setUint16(at, value & 0xffff);
		if (size === 4) view.setUint32(at, value);
		at += size;
	}
	return out;
}

const u16 = (...values: number[]): Array<[2, number]> => values.map((v) => [2, v]);
const view = (data: Uint8Array): DataView => new DataView(data.buffer, data.byteOffset, data.byteLength);

/**
 * A format 4 cmap: one segment per code, mapped by delta, and one segment of
 * `ranged` codes mapped through the glyph array instead.
 */
function cmap4(map: Record<number, number>, ranged: Record<number, number> = {}, platform: [number, number] = [3, 1]): Uint8Array {
	const segments = Object.entries(map).map(([code, glyph]) => ({ start: +code, end: +code, delta: glyph - +code, glyphs: [] as number[] }));
	const rangedCodes = Object.keys(ranged).map(Number).sort((a, b) => a - b);
	if (rangedCodes.length) {
		const start = rangedCodes[0];
		const end = rangedCodes[rangedCodes.length - 1];
		const glyphs: number[] = [];
		for (let c = start; c <= end; c++) glyphs.push(ranged[c] ?? 0);
		segments.push({ start, end, delta: 0, glyphs });
	}
	segments.sort((a, b) => a.start - b.start);
	segments.push({ start: 0xffff, end: 0xffff, delta: 1, glyphs: [] });
	const n = segments.length;
	// Offsets into the glyph array count from each segment's own idRangeOffset entry.
	let arrayAt = 0;
	const rangeOffsets = segments.map((seg, i) => {
		if (!seg.glyphs.length) return 0;
		const offset = (n - i) * 2 + arrayAt * 2;
		arrayAt += seg.glyphs.length;
		return offset;
	});
	const sub = bytes([
		...u16(4, 0, 0, n * 2, 0, 0, 0),
		...u16(...segments.map((s) => s.end)),
		...u16(0),
		...u16(...segments.map((s) => s.start)),
		...u16(...segments.map((s) => s.delta)),
		...u16(...rangeOffsets),
		...u16(...segments.flatMap((s) => s.glyphs)),
	]);
	new DataView(sub.buffer).setUint16(2, sub.length);
	return join(bytes([...u16(0, 1, platform[0], platform[1]), [4, 12]]), sub);
}

/** A format 12 cmap from groups of [first code, last code, first glyph]. */
function cmap12(groups: Array<[number, number, number]>): Uint8Array {
	const sub = bytes([...u16(12, 0), [4, 16 + groups.length * 12], [4, 0], [4, groups.length], ...groups.flatMap(([s, e, g]) => [[4, s], [4, e], [4, g]] as Array<[4, number]>)]);
	return join(bytes([...u16(0, 1, 3, 10), [4, 12]]), sub);
}

function join(...parts: Uint8Array[]): Uint8Array {
	const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
	let at = 0;
	for (const part of parts) {
		out.set(part, at);
		at += part.length;
	}
	return out;
}

/** A post table, format 2, naming glyphs; 0 keeps a standard name (.notdef). */
function post(names: string[]): Uint8Array {
	const indexes = names.map((name, i) => (name ? 258 + names.slice(0, i).filter(Boolean).length : 0));
	const strings = names.filter(Boolean).flatMap((name) => [name.length, ...[...name].map((c) => c.charCodeAt(0))]);
	const header = new Uint8Array(32);
	new DataView(header.buffer).setUint32(0, 0x00020000);
	return join(header, bytes([...u16(names.length, ...indexes), ...strings.map((b) => [1, b] as [1, number])]));
}

/**
 * A GSUB table with one ligature feature: each ligature is [glyph made, ...glyphs
 * typed]. `extension` wraps the lookup in an extension subtable, as big fonts do.
 */
function gsub(ligatures: number[][], tag = "liga", extension = false): Uint8Array {
	// Group by first glyph, as the coverage table lists them.
	const firsts = [...new Set(ligatures.map((l) => l[1]))].sort((a, b) => a - b);
	const sets = firsts.map((first) => ligatures.filter((l) => l[1] === first));
	const setTables = sets.map((list) => {
		const ligs = list.map(([made, , ...rest]) => bytes(u16(made, rest.length + 1, ...rest)));
		let at = 2 + ligs.length * 2;
		const offsets = ligs.map((l) => {
			const o = at;
			at += l.length;
			return o;
		});
		return join(bytes(u16(ligs.length, ...offsets)), ...ligs);
	});
	const coverage = bytes(u16(1, firsts.length, ...firsts));
	const headerSize = 6 + firsts.length * 2;
	let at = headerSize + coverage.length;
	const setOffsets = setTables.map((t) => {
		const o = at;
		at += t.length;
		return o;
	});
	const ligSubst = join(bytes(u16(1, headerSize, firsts.length, ...setOffsets)), coverage, ...setTables);
	const subtable = extension ? join(bytes([...u16(1, 4), [4, 8]]), ligSubst) : ligSubst;
	const lookup = join(bytes(u16(extension ? 7 : 4, 0, 1, 8)), subtable);
	const lookupList = join(bytes(u16(1, 4)), lookup);
	const feature = bytes(u16(0, 1, 0));
	const featureList = join(bytes([...u16(1), ...[...tag].map((c) => [1, c.charCodeAt(0)] as [1, number]), ...u16(8)]), feature);
	const scriptList = bytes(u16(0));
	const header = 10;
	return join(
		bytes(u16(1, 0, header, header + scriptList.length, header + scriptList.length + featureList.length)),
		scriptList,
		featureList,
		lookupList
	);
}

// ------------------------------------------------------------------------ tests --

describe("parseCmap", () => {
	it("reads a format 4 table, by delta and through the glyph array", () => {
		const map = parseCmap(view(cmap4({ 0x41: 3, 0xe902: 7 }, { 0x61: 10, 0x63: 12 })));
		expect([...map].sort((a, b) => a[0] - b[0])).toEqual([
			[0x41, 3],
			[0x61, 10],
			[0x63, 12],
			[0xe902, 7],
		]);
	});

	it("reads a format 12 table, beyond the basic plane", () => {
		const map = parseCmap(view(cmap12([[0x1f600, 0x1f602, 20]])));
		expect([...map]).toEqual([
			[0x1f600, 20],
			[0x1f601, 21],
			[0x1f602, 22],
		]);
	});

	it("uses a symbol font's symbol table when it has nothing else", () => {
		expect([...parseCmap(view(cmap4({ 0xf041: 5 }, {}, [3, 0])))]).toEqual([[0xf041, 5]]);
	});

	it("finds nothing in a table it can't use", () => {
		expect(parseCmap(view(cmap4({ 0x41: 3 }, {}, [1, 0]))).size).toBe(0);
	});
});

describe("parsePostNames", () => {
	it("keeps the names the font spells out, and skips the standard ones", () => {
		const names = parsePostNames(view(post(["", "one-action", "", "reaction"])));
		expect([...names]).toEqual([
			[1, "one-action"],
			[3, "reaction"],
		]);
	});

	it("reads nothing from other formats", () => {
		const table = new Uint8Array(32);
		new DataView(table.buffer).setUint32(0, 0x00030000);
		expect(parsePostNames(view(table)).size).toBe(0);
	});
});

describe("parseLigatureNames", () => {
	const chars = new Map([...":home"].map((c, i) => [i + 1, c]));

	it("names a glyph after the text that makes it", () => {
		const names = parseLigatureNames(view(gsub([[50, 2, 3, 4, 5]])), chars);
		expect(names.get(50)).toBe("home");
	});

	it("unwraps extension lookups", () => {
		const names = parseLigatureNames(view(gsub([[50, 1, 2, 3, 1]], "liga", true)), chars);
		expect(names.get(50)).toBe(":ho:");
	});

	it("prefers the shortest text for a glyph made more than one way", () => {
		const names = parseLigatureNames(view(gsub([[50, 2, 3, 4, 5], [50, 2, 3]])), chars);
		expect(names.get(50)).toBe("ho");
	});

	it("skips ligatures of glyphs that have no character", () => {
		expect(parseLigatureNames(view(gsub([[50, 2, 99]])), chars).size).toBe(0);
	});

	it("ignores features that aren't ligatures", () => {
		expect(parseLigatureNames(view(gsub([[50, 2, 3]], "smcp")), chars).size).toBe(0);
	});
});

describe("glyphListFrom", () => {
	// [one-action] typed in this font makes glyph 40, which is also U+E902.
	const typed = "[one-action]";
	const letters = [...new Set(typed)];
	const cmapMap: Record<number, number> = { 0xe902: 40, 0x2192: 41, 0x20: 42, 0x09: 43 };
	letters.forEach((c, i) => (cmapMap[c.charCodeAt(0)] = i + 1));
	const ligature = [40, ...[...typed].map((c) => letters.indexOf(c) + 1)];
	const names = Array.from({ length: 44 }, () => "");
	names[41] = "arrowright";
	names[40] = "uniE902";

	it("lists private use first, then symbols, then letters, with names", () => {
		const list = glyphListFrom(view(cmap4(cmapMap)), view(post(names)), view(gsub([ligature])));
		expect(list[0]).toEqual({ code: 0xe902, name: "[one-action]" });
		expect(list[1]).toEqual({ code: 0x2192, name: "arrowright" });
		expect(list.slice(2).every((g) => glyphRange(g.code) === "letters")).toBe(true);
	});

	it("leaves out spaces and controls", () => {
		const codes = glyphListFrom(view(cmap4(cmapMap))).map((g) => g.code);
		expect(codes).not.toContain(0x20);
		expect(codes).not.toContain(0x09);
	});

	it("keeps the list when a names table is damaged", () => {
		const list = glyphListFrom(view(cmap4(cmapMap)), view(post(names)), view(new Uint8Array(12)));
		expect(list.length).toBeGreaterThan(0);
	});

	const extra: Table[] = [
		{ tag: "cmap", data: cmap4(cmapMap) },
		{ tag: "post", data: post(names) },
		{ tag: "GSUB", data: gsub([ligature]) },
	];
	const wrappers = { ttf, woff, woff2, ttc };
	for (const [kind, wrap] of Object.entries(wrappers)) {
		it(`reads a whole ${kind} file`, async () => {
			const list = await readGlyphList(wrap({ family: "Icons", extra }));
			expect(list?.[0]).toEqual({ code: 0xe902, name: "[one-action]" });
		});
	}

	it("returns null for a file that isn't a font, or has no character map", async () => {
		expect(await readGlyphList(new Uint8Array(64).buffer)).toBeNull();
		expect(await readGlyphList(ttf({ family: "Empty" }))).toBeNull();
	});
});

describe("glyphRange", () => {
	it("puts icon fonts' own symbols in private use", () => {
		expect(glyphRange(0xe902)).toBe("private");
		expect(glyphRange(0xf0001)).toBe("private");
	});

	it("counts arrows, shapes, currency and emoji as symbols", () => {
		for (const code of [0x2192, 0x25a0, 0x20ac, 0x2605, 0x1f600]) expect(glyphRange(code)).toBe("symbols");
	});

	it("keeps dashes and quotation marks with the letters", () => {
		for (const code of [0x2010, 0x2013, 0x2014, 0x2018, 0x201c, 0x2026, 0x41]) expect(glyphRange(code)).toBe("letters");
	});
});

describe("naming and finding", () => {
	it("drops names that only restate the code", () => {
		expect(usefulName("uniE902")).toBe("");
		expect(usefulName("u1F600")).toBe("");
		expect(usefulName("glyph12")).toBe("");
		expect(usefulName("reaction")).toBe("reaction");
	});

	it("writes codes as people do", () => {
		expect(codeLabel(0xe902)).toBe("U+E902");
		expect(codeLabel(0x41)).toBe("U+0041");
		expect(codeLabel(0x1f600)).toBe("U+1F600");
	});

	const glyphs = [
		{ code: 0xe902, name: "[one-action]" },
		{ code: 0xe904, name: "[reaction]" },
		{ code: 0x41, name: "" },
	];

	it("finds by name, by code in any spelling, and by the character", () => {
		expect(searchGlyphs(glyphs, "react").map((g) => g.code)).toEqual([0xe904]);
		expect(searchGlyphs(glyphs, "U+E902").map((g) => g.code)).toEqual([0xe902]);
		expect(searchGlyphs(glyphs, "0xe904").map((g) => g.code)).toEqual([0xe904]);
		expect(searchGlyphs(glyphs, "e90").length).toBe(2);
		expect(searchGlyphs(glyphs, "A").map((g) => g.code)).toEqual([0x41]);
		expect(searchGlyphs(glyphs, "  ")).toBe(glyphs);
	});
});

describe("font-source", () => {
	it("reads the families from a CSS list, without generic names", () => {
		expect(familiesIn(`??, "Inter", -apple-system, 'Pathfinder Icons', sans-serif`)).toEqual(["Inter", "Pathfinder Icons"]);
	});

	it("chooses the regular face to read", () => {
		const faces = [
			{ weight: "700", style: "normal", id: "bold" },
			{ weight: "400", style: "italic", id: "italic" },
			{ weight: "100 900", style: "normal", id: "variable" },
		];
		expect(regularFace(faces)?.id).toBe("variable");
		expect(regularFace([faces[0], faces[1]])?.id).toBe("bold");
		expect(regularFace([faces[1]])?.id).toBe("italic");
		expect(regularFace([])).toBeUndefined();
	});

	it("decodes fonts embedded in CSS", async () => {
		const base64 = await download("data:font/woff2;base64,AAEC/w==");
		expect([...new Uint8Array(base64 ?? new ArrayBuffer(0))]).toEqual([0, 1, 2, 255]);
		const escaped = await download("data:font/ttf,%00%01A%ff");
		expect([...new Uint8Array(escaped ?? new ArrayBuffer(0))]).toEqual([0, 1, 65, 255]);
	});

	it("doesn't read app files", async () => {
		expect(await download("app://obsidian.md/font.woff2")).toBeNull();
	});
});

describe("SVG sets", () => {
	const paths = [
		"Anvil/Vectors/game-icons/sword.svg",
		"Anvil/Vectors/game-icons/lorc/shield.svg",
		"Anvil/Vectors/game-icons/LICENSE.txt",
		"Anvil/Vectors/arrows/left.SVG",
		"Anvil/Vectors/loose.svg",
		"Elsewhere/other.svg",
		"Anvil/Vectors-old/x.svg",
	];
	const folder = "Anvil/Vectors";
	const files = svgFilesUnder(paths, folder);

	it("lists only the SVG files under the folder", () => {
		expect(files).toEqual([
			"Anvil/Vectors/arrows/left.SVG",
			"Anvil/Vectors/game-icons/lorc/shield.svg",
			"Anvil/Vectors/game-icons/sword.svg",
			"Anvil/Vectors/loose.svg",
		]);
		expect(svgFilesUnder(paths, "/")).toHaveLength(6);
	});

	it("makes each subfolder a set", () => {
		expect(svgSets(files, folder)).toEqual(["arrows", "game-icons"]);
	});

	it("filters by set, with the folder's own files in none", () => {
		expect(files.filter((p) => inSet(p, folder, "game-icons"))).toHaveLength(2);
		expect(files.filter((p) => inSet(p, folder, "/"))).toEqual(["Anvil/Vectors/loose.svg"]);
		expect(files.filter((p) => inSet(p, folder, ""))).toHaveLength(4);
	});

	it("searches every word typed", () => {
		expect(matchesWords("game-icons/lorc/shield.svg", "lorc shi")).toBe(true);
		expect(matchesWords("game-icons/lorc/shield.svg", "lorc sword")).toBe(false);
		expect(matchesWords("anything", "")).toBe(true);
	});

	it("counts what's shown", () => {
		expect(counted(117, 117, "character", "in Icons")).toBe("117 characters in Icons");
		expect(counted(1, 117, "character", "")).toBe("1 of 117 characters");
		expect(counted(1, 1, "icon", "")).toBe("1 icon");
	});
});

describe("pictures in the picker", () => {
	const paths = [
		"Anvil/Vectors/game-icons/sword.svg",
		"Anvil/Vectors/game-icons/LICENSE.txt",
		"Anvil/Vectors/loose.svg",
		"Anvil/Raster/game-icons/axe.png",
		"Anvil/Raster/pixel/coin.GIF",
		"Anvil/Raster/photo.jpg",
		"Anvil/Raster/clip.webm",
		"Anvil/Raster-old/x.png",
		"Elsewhere/y.webp",
	];
	const folders = ["Anvil/Vectors", "Anvil/Raster"];

	it("lists vector and raster pictures under a folder", () => {
		expect(pictureFilesUnder(paths, "Anvil/Raster")).toEqual(["Anvil/Raster/game-icons/axe.png", "Anvil/Raster/photo.jpg", "Anvil/Raster/pixel/coin.GIF"]);
		expect(pictureFilesUnder(paths, "/")).toHaveLength(7);
	});

	it("merges several folders, sorted by name, each file once", () => {
		const found = picturesUnder(paths, folders);
		expect(found.map((p) => p.name)).toEqual(["game-icons/axe.png", "game-icons/sword.svg", "loose.svg", "photo.jpg", "pixel/coin.GIF"]);
		expect(found[0]).toEqual({ path: "Anvil/Raster/game-icons/axe.png", folder: "Anvil/Raster", name: "game-icons/axe.png" });
		expect(picturesUnder(paths, ["Anvil", "Anvil/Raster"]).filter((p) => p.path === "Anvil/Raster/photo.jpg")).toHaveLength(1);
	});

	it("finds sets across folders", () => {
		const found = picturesUnder(paths, folders);
		expect(pictureSets(found)).toEqual(["game-icons", "pixel"]);
		expect(found.filter((p) => inPictureSet(p, "game-icons")).map((p) => p.name)).toEqual(["game-icons/axe.png", "game-icons/sword.svg"]);
		expect(found.filter((p) => inPictureSet(p, "/")).map((p) => p.name)).toEqual(["loose.svg", "photo.jpg"]);
		expect(found.filter((p) => inPictureSet(p, ""))).toHaveLength(5);
	});

	it("names the folders shown", () => {
		expect(foldersLabel(folders)).toBe("Anvil/Vectors and Anvil/Raster");
		expect(foldersLabel(["/"])).toBe("The whole vault");
		expect(foldersLabel(["/"], "the vault")).toBe("the vault");
		expect(foldersLabel(["A", "B", "C"])).toBe("A, B and C");
	});
});
