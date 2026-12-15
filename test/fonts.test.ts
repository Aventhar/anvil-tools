import { describe, expect, it } from "vitest";
import { crc32, readZip, writeZip } from "../src/fonts/zip";
import { PACKAGE_MANIFEST, familiesOf, packageFiles, readManifest, sameFace } from "../src/modules/fonts";
import { anvilFolder, anvilSubfolder } from "../src/modules/context";
import { defaultData, loadSettings } from "../src/settings";
import type { FontEntry } from "../src/fonts/font-files";

const face = (family: string, path: string, weight = "400", style: FontEntry["style"] = "normal"): FontEntry => ({
	family,
	weight,
	style,
	path,
	embedding: "installable",
});

const bytes = (text: string): ArrayBuffer => new TextEncoder().encode(text).buffer;

describe("zip files", () => {
	it("check their contents with the standard CRC-32", () => {
		expect(crc32(new TextEncoder().encode("123456789")).toString(16)).toBe("cbf43926");
	});

	it("read back what was written, names in any script included", async () => {
		const zip = writeZip([
			{ path: "fonts.json", data: new TextEncoder().encode("{}") },
			{ path: "Fonts/Bouwsma Ünïcode-Bold.woff2", data: new Uint8Array([1, 2, 3]) },
		]);
		const entries = await readZip(zip.slice().buffer);
		expect(entries.map((e) => e.path)).toEqual(["fonts.json", "Fonts/Bouwsma Ünïcode-Bold.woff2"]);
		expect([...entries[1].data]).toEqual([1, 2, 3]);
	});
});

describe("font packages", () => {
	const files: Record<string, ArrayBuffer> = {
		"A/Serif.woff2": bytes("one"),
		"B/Serif.woff2": bytes("two"),
		"A/Serif-Italic.woff2": bytes("three"),
	};
	const read = (path: string): ArrayBuffer | null => files[path] ?? null;

	it("hold a manifest and each face's file, numbering a clashing name", () => {
		const out = packageFiles(
			[face("Serif", "A/Serif.woff2"), face("Serif", "A/Serif-Italic.woff2", "400", "italic"), face("Other", "B/Serif.woff2")],
			read
		);
		expect(out.map((f) => f.path)).toEqual([PACKAGE_MANIFEST, "Fonts/Serif.woff2", "Fonts/Serif-Italic.woff2", "Fonts/Serif 2.woff2"]);
		const manifest = readManifest(out);
		expect(manifest?.fonts.map((f) => [f.file, f.family, f.style])).toEqual([
			["Fonts/Serif.woff2", "Serif", "normal"],
			["Fonts/Serif-Italic.woff2", "Serif", "italic"],
			["Fonts/Serif 2.woff2", "Other", "normal"],
		]);
	});

	it("leave out a face whose file can't be read", () => {
		const out = packageFiles([face("Gone", "Nowhere.woff2")], read);
		expect(out.map((f) => f.path)).toEqual([PACKAGE_MANIFEST]);
	});

	it("are read without a manifest, or with a broken one, as plain font zips", () => {
		expect(readManifest([])).toBeNull();
		expect(readManifest([{ path: PACKAGE_MANIFEST, data: new TextEncoder().encode("not json") }])).toBeNull();
		expect(readManifest([{ path: PACKAGE_MANIFEST, data: new TextEncoder().encode('{"format":"other"}') }])).toBeNull();
	});

	it("from a newer version are refused, not misread", () => {
		const newer = JSON.stringify({ format: "anvil-fonts", version: 2, fonts: [] });
		expect(() => readManifest([{ path: PACKAGE_MANIFEST, data: new TextEncoder().encode(newer) }])).toThrow(/newer version/);
	});
});

describe("the font list", () => {
	it("groups faces by family, in name order", () => {
		const families = familiesOf([face("Zeta", "z"), face("Alpha", "a1"), face("Alpha", "a2", "700")]);
		expect(families.map((f) => [f.family, f.faces.length])).toEqual([
			["Alpha", 2],
			["Zeta", 1],
		]);
	});

	it("knows a face by family, in any case, weight and style", () => {
		expect(sameFace(face("Serif", "a"), face("serif", "b"))).toBe(true);
		expect(sameFace(face("Serif", "a"), face("Serif", "a", "700"))).toBe(false);
		expect(sameFace(face("Serif", "a"), face("Serif", "a", "400", "italic"))).toBe(false);
	});
});

describe("the Anvil folder", () => {
	it("is Anvil unless set, typed loosely", () => {
		expect(anvilFolder({ folder: "" })).toBe("Anvil");
		expect(anvilFolder({ folder: " /Assets/Anvil/ " })).toBe("Assets/Anvil");
		expect(anvilFolder({ folder: "/" })).toBe("Anvil");
		expect(anvilSubfolder({ folder: "Assets/Anvil" }, "fonts")).toBe("Assets/Anvil/Fonts");
	});

	it("and the font list are kept through loading settings", () => {
		expect(defaultData().folder).toBe("Anvil");
		expect(defaultData().fonts).toEqual({ entries: [] });
		expect(loadSettings({ folder: "  " }).folder).toBe("Anvil");
		const entries = [face("Serif", "Anvil/Fonts/Serif.woff2")];
		expect(loadSettings({ folder: "Assets/Anvil", fonts: { entries } })).toMatchObject({
			folder: "Assets/Anvil",
			fonts: { entries },
		});
		expect(loadSettings({ fonts: { entries: "broken" } } as never).fonts.entries).toEqual([]);
	});
});
