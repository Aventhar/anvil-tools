import { describe, expect, it } from "vitest";
import { SAMPLES_START, SAMPLE_GLYPHS, SAMPLE_STYLE, cleanFolder, sampleFiles, samplesToAdd } from "../src/samples";
import { defaultNoteStylesSettings } from "../src/notestyles/model";
import { newRule } from "../src/symbols/rules";

const props = { style: "anv-note-style", fold: "anv-fold-properties", view: "anv-default-view", lock: "anv-locked" };

describe("samples", () => {
	it("go in the folder given, cleaned", () => {
		expect(cleanFolder(" /Anvil//Samples/ ")).toBe("Anvil/Samples");
		expect(cleanFolder("../x")).toBe("");
		expect(sampleFiles("..", props)).toEqual([]);
		const files = sampleFiles("Anvil/Samples/Tools/", props);
		expect(files.every((f) => f.path.startsWith("Anvil/Samples/Tools/"))).toBe(true);
		expect(files.map((f) => f.path)).toContain(`Anvil/Samples/Tools/${SAMPLES_START}`);
	});

	it("name the properties as they're called now", () => {
		const files = sampleFiles("S", { style: "my style", fold: "fold", view: "view: odd", lock: "lock" });
		const text = (name: string): string => files.find((f) => f.path === `S/${name}`)?.text ?? "";
		expect(text("The Harbor Ledger.md")).toMatch(/^---\nmy style: Parchment\n/);
		expect(text("Rumors at the Gull and Lantern.md")).toMatch(/^---\n"view: odd": reading\n/);
		expect(text("The Harbor Charter.md")).toContain("lock: true");
		expect(text("Edda Voss.md")).toMatch(/^---\nfold: true\n/);
	});

	it("link and embed by full path, and list their own folder in the base", () => {
		const files = sampleFiles("A/B", props);
		expect(files.find((f) => f.path === "A/B/Who's who in the Reach.md")?.text).toContain("![[A/B/The Reach.base]]");
		expect(files.find((f) => f.path === "A/B/The Reach.base")?.text).toContain("file.folder == this.file.folder");
	});

	it("add the style and glyphs only where the vault lacks them", () => {
		const styles = defaultNoteStylesSettings();
		const fresh = samplesToAdd(styles, [], (i) => `id-${i}`);
		expect(fresh.style?.name).toBe(SAMPLE_STYLE.name);
		expect(fresh.glyphs.map((g) => g.match)).toEqual(SAMPLE_GLYPHS.map((g) => g.match));
		expect(fresh.glyphs[0].id).toBe("id-0");

		styles.styles.push({ name: "parchment", values: {} });
		const rule = { ...newRule("mine"), match: ":one-action:" };
		const again = samplesToAdd(styles, [rule], (i) => `id-${i}`);
		expect(again.style).toBeNull();
		expect(again.glyphs.map((g) => g.match)).toEqual(SAMPLE_GLYPHS.slice(1).map((g) => g.match));
	});

	it("type every glyph between colons, so none turns up by chance", () => {
		for (const g of SAMPLE_GLYPHS) expect(g.match).toMatch(/^:[a-z-]+:$/);
	});

	it("show every glyph somewhere in the notes", () => {
		const all = sampleFiles("S", props).map((f) => f.text).join("\n");
		for (const g of SAMPLE_GLYPHS) expect(all).toContain(g.match);
	});
});
