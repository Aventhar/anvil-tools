import { describe, expect, it } from "vitest";
import { parseFolders, shouldFold } from "../src/modules/fold-properties";
import { MODULES } from "../src/modules";
import { DATA_VERSION, defaultData, loadSettings } from "../src/settings";

describe("which notes open folded", () => {
	const everywhere = { folders: [], minProperties: 1 };

	it("folds any note with properties by default", () => {
		expect(shouldFold("Note.md", 1, everywhere)).toBe(true);
		expect(shouldFold("Note.md", 0, everywhere)).toBe(false);
	});

	it("waits for enough properties", () => {
		const many = { folders: [], minProperties: 4 };
		expect(shouldFold("Note.md", 3, many)).toBe(false);
		expect(shouldFold("Note.md", 4, many)).toBe(true);
	});

	it("keeps to the folders given, subfolders included", () => {
		const some = { folders: ["Projects", "Journal/2026"], minProperties: 1 };
		expect(shouldFold("Projects/a.md", 2, some)).toBe(true);
		expect(shouldFold("Projects/Deep/a.md", 2, some)).toBe(true);
		expect(shouldFold("Journal/2026/a.md", 2, some)).toBe(true);
		expect(shouldFold("Journal/2025/a.md", 2, some)).toBe(false);
		expect(shouldFold("Projects-old/a.md", 2, some)).toBe(false);
		expect(shouldFold("a.md", 2, some)).toBe(false);
	});

	it("reads folders typed with commas, lines and stray slashes", () => {
		expect(parseFolders(" Projects/, /Journal/2026 ,\nProjects,, ")).toEqual(["Projects", "Journal/2026"]);
	});
});

describe("settings", () => {
	it("start with every module off", () => {
		expect(defaultData().modules).toEqual({});
	});

	it("gain settings added since they were saved, and keep ones they don't know", () => {
		const data = loadSettings({
			modules: { "fold-properties": true },
			foldProperties: { folders: ["A"] } as never,
			future: 1,
		} as never);
		expect(data.modules["fold-properties"]).toBe(true);
		expect(data.foldProperties).toEqual({ folders: ["A"], minProperties: 1 });
		expect((data as unknown as { future: number }).future).toBe(1);
		expect(data.dataVersion).toBe(DATA_VERSION);
	});

	it("keep a newer version's number", () => {
		expect(loadSettings({ dataVersion: DATA_VERSION + 1 }).dataVersion).toBe(DATA_VERSION + 1);
	});

	it("are never shared between loads", () => {
		const one = loadSettings(null);
		one.foldProperties.folders.push("X");
		expect(loadSettings(null).foldProperties.folders).toEqual([]);
	});
});

describe("module settings", () => {
	const fold = MODULES.find((m) => m.id === "fold-properties")!;

	it("write what was typed into the settings", () => {
		const data = defaultData();
		fold.controls["fold-properties.folders"].set(data, "Projects/, Notes");
		fold.controls["fold-properties.minProperties"].set(data, "3");
		expect(data.foldProperties).toEqual({ folders: ["Projects", "Notes"], minProperties: 3 });
		expect(fold.controls["fold-properties.folders"].get(data)).toBe("Projects, Notes");
	});

	it("refuse a count below one", () => {
		const data = defaultData();
		fold.controls["fold-properties.minProperties"].set(data, "-2");
		expect(data.foldProperties.minProperties).toBe(1);
	});

	it("have a control for every setting shown", () => {
		for (const module of MODULES) {
			for (const setting of module.settings) {
				const key = (setting as { control?: { key: string } }).control?.key;
				expect(key && module.controls[key]).toBeTruthy();
			}
		}
	});
});
