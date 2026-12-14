import { describe, expect, it } from "vitest";
import {
	FoldSettings,
	NEW_NOTE_MS,
	NoteFacts,
	decide,
	defaultFoldSettings,
	holdsLayout,
	parseFolders,
	parseTags,
	readOverride,
} from "../src/modules/fold-properties";
import { MODULES } from "../src/modules";
import { DATA_VERSION, defaultData, loadSettings } from "../src/settings";

const note = (facts: Partial<NoteFacts> = {}): NoteFacts => ({
	path: "Note.md",
	propertyCount: 2,
	tags: [],
	override: undefined,
	ageMs: 10 * NEW_NOTE_MS,
	hasLayout: false,
	view: "editing",
	...facts,
});
const settings = (changes: Partial<FoldSettings> = {}): FoldSettings => ({ ...defaultFoldSettings(), ...changes });

describe("which notes open folded", () => {
	it("folds any note with properties by default", () => {
		expect(decide(note(), settings())).toBe("fold");
		expect(decide(note({ propertyCount: 0 }), settings())).toBeUndefined();
	});

	it("waits for enough properties", () => {
		const many = settings({ minProperties: 4 });
		expect(decide(note({ propertyCount: 3 }), many)).toBeUndefined();
		expect(decide(note({ propertyCount: 4 }), many)).toBe("fold");
	});

	it("keeps to the folders given, subfolders included", () => {
		const some = settings({ folders: ["Projects", "Journal/2026"] });
		const at = (path: string) => decide(note({ path }), some);
		expect(at("Projects/a.md")).toBe("fold");
		expect(at("Projects/Deep/a.md")).toBe("fold");
		expect(at("Journal/2026/a.md")).toBe("fold");
		expect(at("Journal/2025/a.md")).toBeUndefined();
		expect(at("Projects-old/a.md")).toBeUndefined();
		expect(at("a.md")).toBeUndefined();
	});

	it("skips the folders given, even inside the ones it keeps to", () => {
		const s = settings({ folders: ["Projects"], skipFolders: ["Projects/Archive", "Templates"] });
		expect(decide(note({ path: "Projects/a.md" }), s)).toBe("fold");
		expect(decide(note({ path: "Projects/Archive/a.md" }), s)).toBeUndefined();
		expect(decide(note({ path: "Templates/a.md" }), settings({ skipFolders: ["Templates"] }))).toBeUndefined();
	});

	it("keeps to the tags given, nested tags included", () => {
		const s = settings({ tags: ["recipe", "project"] });
		expect(decide(note({ tags: ["recipe"] }), s)).toBe("fold");
		expect(decide(note({ tags: ["project/active"] }), s)).toBe("fold");
		expect(decide(note({ tags: ["projects"] }), s)).toBeUndefined();
		expect(decide(note(), s)).toBeUndefined();
	});

	it("skips the tags given, nested tags included, before the ones it keeps to", () => {
		const s = settings({ tags: ["recipe"], skipTags: ["draft"] });
		expect(decide(note({ tags: ["recipe", "draft/old"] }), s)).toBeUndefined();
	});

	it("leaves new notes open unless told not to", () => {
		const fresh = note({ ageMs: NEW_NOTE_MS - 1 });
		expect(decide(fresh, settings())).toBeUndefined();
		expect(decide(note({ ageMs: NEW_NOTE_MS }), settings())).toBe("fold");
		expect(decide(fresh, settings({ leaveNewOpen: false }))).toBe("fold");
	});

	it("folds only in the view chosen", () => {
		expect(decide(note({ view: "reading" }), settings({ view: "reading" }))).toBe("fold");
		expect(decide(note({ view: "editing" }), settings({ view: "reading" }))).toBeUndefined();
		expect(decide(note({ view: "editing" }), settings({ view: "editing" }))).toBe("fold");
		expect(decide(note({ view: "reading" }), settings({ view: "both" }))).toBe("fold");
	});

	it("folds notes with a layout like any other, unless told to leave them open", () => {
		const layout = note({ hasLayout: true });
		expect(decide(layout, settings())).toBe("fold");
		// Kept open, which also tells Anvil-Layouts to leave them be.
		expect(decide(layout, settings({ leaveLayoutsOpen: true }))).toBe("open");
		expect(decide(note(), settings({ leaveLayoutsOpen: true }))).toBe("fold");
		// Other filters still apply to them.
		expect(decide(layout, settings({ folders: ["Elsewhere"] }))).toBeUndefined();
	});

	it("lets a note's own fold-properties overrule everything", () => {
		const strict = settings({ folders: ["X"], minProperties: 9, view: "reading", leaveLayoutsOpen: true });
		expect(decide(note({ override: true, hasLayout: true }), strict)).toBe("fold");
		expect(decide(note({ override: false }), settings())).toBe("open");
		expect(decide(note({ override: false, ageMs: 0 }), settings())).toBe("open");
	});
});

describe("reading what was typed", () => {
	it("reads folders typed with commas, lines and stray slashes", () => {
		expect(parseFolders(" Projects/, /Journal/2026 ,\nProjects,, ")).toEqual(["Projects", "Journal/2026"]);
	});

	it("reads tags with or without #, in any case, by commas or spaces", () => {
		expect(parseTags("#Recipe, project/Active  draft/,#recipe")).toEqual(["recipe", "project/active", "draft"]);
	});

	it("reads a note's fold-properties", () => {
		expect(readOverride(true)).toBe(true);
		expect(readOverride(false)).toBe(false);
		expect(readOverride(" Yes ")).toBe(true);
		expect(readOverride("false")).toBe(false);
		expect(readOverride("maybe")).toBeUndefined();
		expect(readOverride(1)).toBeUndefined();
		expect(readOverride(null)).toBeUndefined();
	});

	it("finds a layout block as Anvil-Layouts does", () => {
		expect(holdsLayout("text\n```anvil-layouts\nlayout: x\n```")).toBe(true);
		expect(holdsLayout("~~~~ anvil-layouts \n")).toBe(true);
		expect(holdsLayout("```anvil-layouts-old\n")).toBe(false);
		expect(holdsLayout("    ```anvil-layouts\n")).toBe(false);
		expect(holdsLayout("mentions anvil-layouts in text")).toBe(false);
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
		expect(data.foldProperties).toEqual({ ...defaultFoldSettings(), folders: ["A"] });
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
		fold.controls["fold-properties.skipTags"].set(data, "#Draft, old");
		fold.controls["fold-properties.leaveNewOpen"].set(data, false);
		fold.controls["fold-properties.view"].set(data, "reading");
		fold.controls["fold-properties.leaveLayoutsOpen"].set(data, true);
		expect(data.foldProperties).toEqual({
			...defaultFoldSettings(),
			folders: ["Projects", "Notes"],
			skipTags: ["draft", "old"],
			minProperties: 3,
			leaveNewOpen: false,
			view: "reading",
			leaveLayoutsOpen: true,
		});
		expect(fold.controls["fold-properties.folders"].get(data)).toBe("Projects, Notes");
	});

	it("refuse a choice that isn't offered", () => {
		const data = defaultData();
		fold.controls["fold-properties.view"].set(data, "sideways");
		expect(data.foldProperties.view).toBe("both");
	});

	it("refuse a count below one", () => {
		const data = defaultData();
		fold.controls["fold-properties.minProperties"].set(data, "-2");
		expect(data.foldProperties.minProperties).toBe(1);
	});

	it("have a control for every setting shown", () => {
		for (const module of MODULES) {
			for (const setting of module.settings.flatMap((section) => section.items)) {
				const key = (setting as { control?: { key: string } }).control?.key;
				expect(key && module.controls[key]).toBeTruthy();
			}
		}
	});
});
