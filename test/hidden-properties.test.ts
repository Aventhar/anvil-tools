import { describe, expect, it } from "vitest";
import {
	HiddenPropertiesSettings,
	defaultHiddenPropertiesSettings,
	hiddenNames,
	parsePropertyNames,
	toolPropertyNames,
} from "../src/modules/hidden-properties";
import { MODULES } from "../src/modules";
import { defaultData, loadSettings } from "../src/settings";

describe("hidden property names", () => {
	it("are parsed from commas or lines, any case, each once", () => {
		expect(parsePropertyNames(" cssclasses, Aliases\nALIASES,, ")).toEqual(["cssclasses", "aliases"]);
		expect(parsePropertyNames("")).toEqual([]);
	});

	it("include other tools' properties only while those tools read them", () => {
		const data = defaultData();
		expect(toolPropertyNames(data)).toEqual([]);
		data.modules["fold-properties"] = true;
		data.modules["note-default-view"] = true;
		expect(toolPropertyNames(data)).toEqual(["anv-fold-properties", "anv-default-view", "anv-locked"]);
		data.noteView.lockOn = false;
		data.noteView.overrideProperty = "Open-In";
		expect(toolPropertyNames(data)).toEqual(["anv-fold-properties", "open-in"]);
	});

	it("combine the list with the tools' properties when asked", () => {
		const data = defaultData();
		data.modules["note-default-view"] = true;
		data.hiddenProperties.names = ["cssclasses"];
		expect([...hiddenNames(data)]).toEqual(["cssclasses", "anv-default-view", "anv-locked"]);
		data.hiddenProperties.hideToolProperties = false;
		expect([...hiddenNames(data)]).toEqual(["cssclasses"]);
	});
});

describe("hidden properties settings", () => {
	it("default, and repair what was saved", () => {
		expect(defaultData().hiddenProperties).toEqual(defaultHiddenPropertiesSettings());
		const loaded = loadSettings({
			hiddenProperties: { names: "oops", showInSidebar: false } as unknown as HiddenPropertiesSettings,
		});
		expect(loaded.hiddenProperties.names).toEqual([]);
		expect(loaded.hiddenProperties.showInSidebar).toBe(false);
		expect(loaded.hiddenProperties.hideEmptyPanel).toBe(true);
	});

	it("are written through their controls", () => {
		const module = MODULES.find((m) => m.id === "hidden-properties");
		const data = defaultData();
		module?.controls["hidden-properties.names"].set(data, "Status, cover");
		expect(data.hiddenProperties.names).toEqual(["status", "cover"]);
		expect(module?.controls["hidden-properties.names"].get(data)).toBe("status, cover");
		module?.controls["hidden-properties.hideEmptyPanel"].set(data, false);
		expect(data.hiddenProperties.hideEmptyPanel).toBe(false);
	});
});
