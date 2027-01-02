import { describe, expect, it } from "vitest";
import { loadSettings } from "../src/settings";
import { oldPropertyNames, ownName, pruneFormer, renameProperty, setPropertyPrefix } from "../src/property-names";
import { decide } from "../src/modules/fold-properties";
import { isLocked } from "../src/modules/note-default-view";

describe("owned property names", () => {
	it("start with the prefix, anv- unless changed", () => {
		const data = loadSettings(null);
		expect(data.propertyPrefix).toBe("anv-");
		setPropertyPrefix(data, "anv.");
		expect(data.foldProperties.overrideProperty).toBe("anv.fold-properties");
		expect(data.noteView).toMatchObject({ overrideProperty: "anv.default-view", lockProperty: "anv.locked" });
		expect(data.noteView.formerLockProperties).toEqual(["anv-locked"]);
	});

	it("leave a name of the person's own alone when the prefix changes", () => {
		const data = loadSettings(null);
		renameProperty(data, "lock", "frozen");
		setPropertyPrefix(data, "x-");
		expect(data.noteView.lockProperty).toBe("frozen");
		expect(data.noteView.overrideProperty).toBe("x-default-view");
	});

	it("still read a name a property had, until no note uses it", () => {
		const data = loadSettings(null);
		data.noteView.lockOn = true;
		renameProperty(data, "lock", "frozen");
		expect(isLocked({ "anv-locked": true }, data.noteView)).toBe(true);
		expect(isLocked({ frozen: "yes" }, data.noteView)).toBe(true);
		const note = { path: "a.md", tags: [], properties: { "anv-fold-properties": false, x: 1 }, hasLayout: false, ageMs: 1e9, view: "editing" as const };
		renameProperty(data, "fold", "collapse");
		expect(decide(note, data.foldProperties)).toBe("open");
		pruneFormer(data, new Set(["anv-fold-properties"]));
		expect(data.noteView.formerLockProperties).toEqual([]);
		expect(data.foldProperties.formerOverrideProperties).toEqual(["anv-fold-properties"]);
	});

	it("keep their settings across saving and loading, and refuse a prefix YAML can't hold", () => {
		const data = loadSettings(null);
		setPropertyPrefix(data, "a b");
		expect(data.propertyPrefix).toBe("anv-");
		setPropertyPrefix(data, "x-");
		const again = loadSettings(JSON.parse(JSON.stringify(data)) as typeof data);
		expect(again.propertyPrefix).toBe("x-");
		expect(again.noteView.lockProperty).toBe("x-locked");
		expect(again.noteView.formerLockProperties).toEqual(["anv-locked"]);
	});

	it("take a blank prefix as anv-, entered or saved before", () => {
		const data = loadSettings(null);
		setPropertyPrefix(data, "x-");
		expect(setPropertyPrefix(data, " ")).toBeNull();
		expect(data.propertyPrefix).toBe("anv-");
		expect(data.noteView).toMatchObject({ lockProperty: "anv-locked", formerLockProperties: ["x-locked"] });

		const saved = loadSettings(null);
		saved.propertyPrefix = "";
		saved.noteView.lockProperty = "locked";
		saved.noteView.formerLockProperties = ["anv-locked"];
		saved.noteView.overrideProperty = "opens-in";
		const again = loadSettings(JSON.parse(JSON.stringify(saved)) as typeof saved);
		expect(again.propertyPrefix).toBe("anv-");
		expect(again.noteView).toMatchObject({ lockProperty: "anv-locked", formerLockProperties: ["locked"], overrideProperty: "opens-in" });

		saved.noteView.overrideProperty = "anv-locked";
		const clash = loadSettings(JSON.parse(JSON.stringify(saved)) as typeof saved);
		expect(clash.propertyPrefix).toBe("anv-");
		expect(clash.noteView).toMatchObject({ lockProperty: "locked", overrideProperty: "anv-locked" });
	});

	it("say why a name or prefix can't be one, and keep what they had (T5)", () => {
		const data = loadSettings(null);
		expect(setPropertyPrefix(data, "a b")).toMatch(/can't start a property name/);
		expect(data.propertyPrefix).toBe("anv-");
		expect(renameProperty(data, "style", "note: style")).toMatch(/can't be a property name/);
		expect(data.noteStyles.property).toBe("anv-note-style");
		expect(data.noteStyles.formerProperties).toEqual([]);
		expect(renameProperty(data, "style", "look")).toBeNull();
		expect(data.noteStyles.property).toBe("look");
	});

	it("have no name of their own until given one, and can't share one", () => {
		const data = loadSettings(null);
		expect(ownName(data, "view")).toBe("");
		expect(renameProperty(data, "view", "anv-locked")).toMatch(/another/);
		expect(renameProperty(data, "view", "opens-in")).toBeNull();
		expect(ownName(data, "view")).toBe("opens-in");
		expect(oldPropertyNames(data)["anv-default-view"]).toBe("opens-in");
		expect(renameProperty(data, "lock", "anv-default-view")).toBeNull();
		expect(data.noteView.formerOverrideProperties).not.toContain("anv-default-view");
		expect(oldPropertyNames(data)).not.toHaveProperty("anv-default-view");
	});
});
