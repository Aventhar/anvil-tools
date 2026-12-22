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
		const files = sampleFiles("Anvil/Samples/Anvil-Tools Examples/", props);
		expect(files.every((f) => f.path.startsWith("Anvil/Samples/Anvil-Tools Examples/"))).toBe(true);
		expect(files.map((f) => f.path)).toContain(`Anvil/Samples/Anvil-Tools Examples/${SAMPLES_START}`);
	});

	it("name the properties as they're called now", () => {
		const files = sampleFiles("S", { style: "my style", fold: "fold", view: "view: odd", lock: "lock" });
		const text = (name: string): string => files.find((f) => f.path === `S/${name}`)?.text ?? "";
		expect(text("Note style.md")).toMatch(/^---\nmy style: Parchment\n/);
		expect(text("Reading view.md")).toMatch(/^---\n"view: odd": reading\n/);
		expect(text("Locked note.md")).toContain("lock: true");
	});

	it("link and embed by full path, and list their own folder in the base", () => {
		const files = sampleFiles("A/B", props);
		expect(files.find((f) => f.path === "A/B/Base styles.md")?.text).toContain("![[A/B/Sample notes.base]]");
		expect(files.find((f) => f.path === "A/B/Sample notes.base")?.text).toContain("file.folder == this.file.folder");
	});

	it("add the style and glyphs only where the vault lacks them", () => {
		const styles = defaultNoteStylesSettings();
		const fresh = samplesToAdd(styles, [], (i) => `id-${i}`);
		expect(fresh.style?.name).toBe(SAMPLE_STYLE.name);
		expect(fresh.glyphs.map((g) => g.match)).toEqual(SAMPLE_GLYPHS.map((g) => g.match));
		expect(fresh.glyphs[0].id).toBe("id-0");

		styles.styles.push({ name: "parchment", values: {} });
		const rule = { ...newRule("mine"), match: ":sample-star:" };
		const again = samplesToAdd(styles, [rule], (i) => `id-${i}`);
		expect(again.style).toBeNull();
		expect(again.glyphs.map((g) => g.match)).toEqual([":sample-done:", ":sample-forge:"]);
	});
});
