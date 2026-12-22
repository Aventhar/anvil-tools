import { describe, expect, it } from "vitest";
import { bakeColorIn, bakeDeleted } from "../src/palette-colors";
import { defaultBaseStylesSettings } from "../src/modules/base-styles";
import { defaultNoteStylesSettings } from "../src/notestyles/model";
import { newRule } from "../src/symbols/rules";

const ink = { id: "deep-ink", name: "Deep ink", value: "#223344" };
const ref = "var(--anvil-color-deep-ink, #112233)";

function data() {
	const baseStyles = defaultBaseStylesSettings();
	baseStyles.headerColor = ref;
	const noteStyles = defaultNoteStylesSettings();
	noteStyles.styles.push({ name: "Parchment", values: { "text-color": ref, font: "Georgia" } });
	const rule = { ...newRule("r"), match: ":x:", background: `linear-gradient(${ref}, red)` };
	return { baseStyles, noteStyles, symbols: { rules: [rule] } };
}

describe("deleting a palette color", () => {
	it("writes its value in place of every reference", () => {
		const d = data();
		expect(bakeColorIn(d, ink)).toEqual({ baseStyles: true, noteStyles: true, glyphs: true });
		expect(d.baseStyles.headerColor).toBe("#223344");
		expect(d.noteStyles.styles[0].values).toEqual({ "text-color": "#223344", font: "Georgia" });
		expect(d.symbols.rules[0].background).toBe("linear-gradient(#223344, red)");
	});

	it("leaves other colors alone, and says nothing changed", () => {
		const d = data();
		expect(bakeColorIn(d, { id: "other", value: "#000" })).toEqual({ baseStyles: false, noteStyles: false, glyphs: false });
		expect(d.baseStyles.headerColor).toBe(ref);
	});

	it("bakes only the colors gone from the palette", () => {
		const d = data();
		expect(bakeDeleted(d, [ink], [ink]).baseStyles).toBe(false);
		expect(bakeDeleted(d, [ink], []).baseStyles).toBe(true);
	});
});
