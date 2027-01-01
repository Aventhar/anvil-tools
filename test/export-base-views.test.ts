import { describe, expect, it } from "vitest";
import { MODULES } from "../src/modules";
import { baseBlocksIn, baseCodeBlock, singleView, viewNames } from "../src/modules/base-view-text";
import { defaultExportBaseViewsSettings } from "../src/modules/export-base-views";
import { defaultData, loadSettings } from "../src/settings";

const table = (name: string, more: Record<string, unknown> = {}): Record<string, unknown> => ({ type: "table", name, ...more });

describe("one view of a base", () => {
	it("keeps the shared filters and the view as it is", () => {
		const filters = { and: ['file.inFolder("Spells")'] };
		const view = table("Cantrips", { filters: 'subtype.contains("Cantrip")', order: ["file.name", "level"], sort: [{ property: "level", direction: "DESC" }], columnSize: { "note.level": 80 } });
		expect(singleView({ filters, views: [table("All"), view] }, "Cantrips")).toEqual({ filters, views: [view] });
	});

	it("keeps the formulas it uses, and those they use", () => {
		const formulas = { Price: "cost * 2", Total: "formula.Price + formula.Tax", Tax: 'formula["Rate of tax"] * cost', "Rate of tax": "0.1", Totals: "1", Other: "2" };
		const out = singleView({ formulas, views: [table("All", { order: ["formula.Total"] })] }, "All");
		expect(Object.keys(out?.formulas as object)).toEqual(["Price", "Total", "Tax", "Rate of tax"]);
	});

	it("finds formulas in the shared filters, a filter of its own, a sort and a custom summary", () => {
		const base = {
			filters: "formula.Shared > 1",
			formulas: { Shared: "1", Own: "2", Sorted: "3", Summed: "4", Unused: "5" },
			summaries: { Most: "values.max() + formula.Summed", Least: "values.min()" },
			views: [table("All", { filters: { or: ["formula.own == 2"] }, sort: [{ property: "formula.Sorted", direction: "ASC" }], summaries: { level: "Most" } })],
		};
		const out = singleView(base, "All");
		expect(Object.keys(out?.formulas as object)).toEqual(["Shared", "Own", "Sorted", "Summed"]);
		expect(out?.summaries).toEqual({ Most: "values.max() + formula.Summed" });
	});

	it("keeps every formula when a name is worked out", () => {
		const formulas = { A: "1", B: "2" };
		expect(singleView({ formulas, views: [table("All", { filters: "formula[note.which] > 1" })] }, "All")?.formulas).toEqual(formulas);
	});

	it("keeps the display names of what it shows, written either way", () => {
		const properties = { "note.level": { displayName: "Lvl" }, hp: { displayName: "Hit Points" }, "file.name": { displayName: "Spell" }, "note.range": { displayName: "Reach" } };
		const out = singleView({ properties, views: [table("All", { order: ["file.name", "level", "note.hp"] })] }, "All");
		expect(Object.keys(out?.properties as object)).toEqual(["note.level", "hp", "file.name"]);
	});

	it("leaves out what the view doesn't use, and keeps what it doesn't know", () => {
		const out = singleView({ formulas: { A: "1" }, properties: { x: {} }, summaries: { S: "1" }, later: 1, views: [table("All")] }, "All");
		expect(out).toEqual({ later: 1, views: [table("All")] });
	});

	it("is nothing for a view that isn't there", () => {
		expect(singleView({ views: [table("All")] }, "Some")).toBeNull();
		expect(singleView({}, "All")).toBeNull();
		expect(viewNames({})).toEqual([]);
		expect(viewNames({ views: [table("All"), { type: "cards" }] })).toEqual(["All", ""]);
	});
});

describe("a base in a note", () => {
	it("is a code block", () => {
		expect(baseCodeBlock("views:\n  - type: table\n")).toBe("```base\nviews:\n  - type: table\n```\n");
	});

	it("has a longer fence than any in its text", () => {
		expect(baseCodeBlock("formulas:\n  A: '\"```\"'")).toMatch(/^````base\n[^]*\n````\n$/);
	});

	it("is found again, in a callout and a list too, and no other code is", () => {
		const note = [
			"```base", "views:", "  - type: table", "```", "",
			"```js", "```base", "```", "",
			"> [!note]", "> ```base", "> views:", ">   - type: cards", "> ```", "",
			"- ~~~base", "  views: []", "  ~~~",
		].join("\n");
		expect(baseBlocksIn(note)).toEqual(["views:\n  - type: table", "views:\n  - type: cards", "views: []"]);
	});

	it("is found as it was copied", () => {
		const yaml = "formulas:\n  A: '\"```\"'\nviews: []";
		expect(baseBlocksIn(`Text.\n\n${baseCodeBlock(yaml)}`)).toEqual([yaml]);
	});
});

describe("export base views settings", () => {
	it("default, load and write through their controls", () => {
		expect(defaultData().exportBaseViews).toEqual(defaultExportBaseViewsSettings());
		expect(loadSettings({ exportBaseViews: { folder: "Bases", open: false } }).exportBaseViews).toEqual({ folder: "Bases", open: false });
		const module = MODULES.find((m) => m.id === "export-base-views");
		const data = defaultData();
		module?.controls["export-base-views.folder"].set(data, " /Lists/Bases/ ");
		module?.controls["export-base-views.open"].set(data, false);
		expect(data.exportBaseViews).toEqual({ folder: "Lists/Bases", open: false });
	});
});
