import { describe, expect, it } from "vitest";
import { baseStylesLook, defaultBaseStylesSettings, isAltRow, lengthValue, marksRows } from "../src/modules/base-styles";
import { MODULES } from "../src/modules";
import { defaultData, loadSettings } from "../src/settings";

describe("base styles", () => {
	it("set nothing while every setting is empty", () => {
		expect(baseStylesLook(defaultBaseStylesSettings())).toEqual({ props: {}, classes: [] });
		expect(marksRows(defaultBaseStylesSettings())).toBe(false);
	});

	it("set Obsidian's own Bases variables where it has them", () => {
		const look = baseStylesLook({
			...defaultBaseStylesSettings(),
			headerBackground: "#223344",
			headerColor: "white",
			rowSize: "15",
			rowHeight: "2.5em",
		});
		expect(look.props).toEqual({
			"--bases-table-header-background": "#223344",
			"--bases-table-header-background-hover": "#223344",
			"--bases-table-header-color": "white",
			"--bases-table-font-size": "15px",
			"--bases-table-row-height": "2.5em",
		});
		expect(look.classes).toEqual([]);
	});

	it("set their own variables, each with its class, for the rest", () => {
		const look = baseStylesLook({
			...defaultBaseStylesSettings(),
			headerFont: "Cinzel",
			headerSize: " 16 ",
			rowFont: "var(--font-monospace)",
			rowColor: "red",
			rowBackground: "rgba(0,0,0,0.1)",
			altColor: "blue",
			altBackground: "#eee",
		});
		expect(look.props).toEqual({
			"--at-base-header-font": '"Cinzel", var(--font-text)',
			"--at-base-header-size": "16px",
			"--at-base-row-font": "var(--font-monospace)",
			"--at-base-row-color": "red",
			"--at-base-row-background": "rgba(0,0,0,0.1)",
			"--at-base-alt-color": "blue",
			"--at-base-alt-background": "#eee",
		});
		expect(look.classes).toEqual([
			"at-base-header-font",
			"at-base-header-size",
			"at-base-row-font",
			"at-base-row-color",
			"at-base-row-background",
			"at-base-alt-color",
			"at-base-alt-background",
		]);
	});

	it("mark rows only while every other row has a look", () => {
		expect(marksRows({ ...defaultBaseStylesSettings(), altBackground: "#eee" })).toBe(true);
		expect(marksRows({ ...defaultBaseStylesSettings(), altColor: " " })).toBe(false);
	});

	it("read bare numbers as pixels", () => {
		expect(lengthValue("14")).toBe("14px");
		expect(lengthValue("1.5")).toBe("1.5px");
		expect(lengthValue("1.1em")).toBe("1.1em");
		expect(lengthValue("var(--font-ui-small)")).toBe("var(--font-ui-small)");
	});

	it("tell every other row from its place", () => {
		expect(isAltRow("0px", "30px")).toBe(false);
		expect(isAltRow("30px", "30px")).toBe(true);
		expect(isAltRow("60px", "30px")).toBe(false);
		expect(isAltRow("89.9px", "30px")).toBe(true);
		expect(isAltRow("", "30px")).toBe(false);
		expect(isAltRow("30px", "")).toBe(false);
	});

	it("keep saved settings, and empty anything that isn't text", () => {
		const data = loadSettings({ baseStyles: { ...defaultBaseStylesSettings(), rowColor: "red", altBackground: 3 as unknown as string } });
		expect(data.baseStyles.rowColor).toBe("red");
		expect(data.baseStyles.altBackground).toBe("");
		expect(defaultData().baseStyles).toEqual(defaultBaseStylesSettings());
	});

	it("are a tool of their own", () => {
		expect(MODULES.some((m) => m.id === "base-styles" && m.name === "Base styles")).toBe(true);
	});
});
