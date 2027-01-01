import { describe, expect, it } from "vitest";
import {
	FoldSettings,
	NEW_NOTE_MS,
	NoteFacts,
	decide,
	foldReason,
	defaultFoldSettings,
	formatPropertyRules,
	parsePropertyRules,
	holdsLayout,
	parseFolders,
	parseTags,
	readOverride,
} from "../src/modules/fold-properties";
import { MODULES, TOOL_JOBS } from "../src/modules";
import { renameProperty } from "../src/property-names";
import { DATA_VERSION, defaultData, loadSettings } from "../src/settings";

const note = (facts: Partial<NoteFacts> = {}): NoteFacts => ({
	path: "Note.md",
	properties: { a: 1, b: 2 },
	tags: [],
	ageMs: 10 * NEW_NOTE_MS,
	hasLayout: false,
	view: "editing",
	...facts,
});
/** n plain properties: a0, a1, … */
const props = (n: number): Record<string, unknown> =>
	Object.fromEntries(Array.from({ length: n }, (_, i) => [`a${i}`, i]));
const settings = (changes: Partial<FoldSettings> = {}): FoldSettings => ({ ...defaultFoldSettings(), ...changes });

describe("which notes open folded", () => {
	it("folds any note with properties by default", () => {
		expect(decide(note(), settings())).toBe("fold");
		expect(decide(note({ properties: props(0) }), settings())).toBeUndefined();
	});

	it("waits for enough properties", () => {
		const many = settings({ minProperties: 4 });
		expect(decide(note({ properties: props(3) }), many)).toBeUndefined();
		expect(decide(note({ properties: props(4) }), many)).toBe("fold");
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
		expect(decide(note({ properties: { a: 1, "anv-fold-properties": true }, hasLayout: true }), strict)).toBe("fold");
		expect(decide(note({ properties: { a: 1, "anv-fold-properties": false } }), settings())).toBe("open");
		expect(decide(note({ properties: { a: 1, "anv-fold-properties": "no" }, ageMs: 0 }), settings())).toBe("open");
	});
});

describe("a note's own say", () => {
	it("can be switched off, and then is an ordinary property", () => {
		const own = note({ properties: { "anv-fold-properties": false } });
		expect(decide(own, settings())).toBe("open");
		expect(decide(own, settings({ overrideOn: false }))).toBe("fold");
	});

	it("goes by the name chosen, in any case", () => {
		const s = settings({ overrideProperty: "Collapse" });
		expect(decide(note({ properties: { a: 1, collapse: "false" } }), s)).toBe("open");
		expect(decide(note({ properties: { a: 1, "anv-fold-properties": false } }), s)).toBe("fold");
	});

	it("isn't counted among the properties", () => {
		const s = settings({ minProperties: 2 });
		expect(decide(note({ properties: { a: 1, "anv-fold-properties": "maybe" } }), s)).toBeUndefined();
		expect(decide(note({ properties: { a: 1, "anv-fold-properties": "maybe" } }), settings({ minProperties: 2, overrideOn: false }))).toBe("fold");
	});
});

describe("property filters", () => {
	const character = { type: "Character", tags: ["npc"], cover: null, status: ["Draft", "old"] };

	it("keep to notes with a property, whatever its value", () => {
		expect(decide(note({ properties: character }), settings({ properties: [{ name: "cover" }] }))).toBe("fold");
		expect(decide(note({ properties: character }), settings({ properties: [{ name: "Type" }] }))).toBe("fold");
		expect(decide(note({ properties: character }), settings({ properties: [{ name: "rating" }] }))).toBeUndefined();
	});

	it("match a value ignoring case, and any item of a list", () => {
		const s = (value: string) => settings({ properties: [{ name: "type", value }] });
		expect(decide(note({ properties: character }), s("character"))).toBe("fold");
		expect(decide(note({ properties: character }), s("place"))).toBeUndefined();
		expect(decide(note({ properties: character }), settings({ properties: [{ name: "status", value: "draft" }] }))).toBe("fold");
		expect(decide(note({ properties: { n: 3, done: true } }), settings({ properties: [{ name: "n", value: "3" }] }))).toBe("fold");
		expect(decide(note({ properties: { n: 3, done: true } }), settings({ properties: [{ name: "done", value: "true" }] }))).toBe("fold");
	});

	it("need only one rule of several to match", () => {
		const s = settings({ properties: [{ name: "rating" }, { name: "type", value: "character" }] });
		expect(decide(note({ properties: character }), s)).toBe("fold");
	});

	it("skip before keeping to", () => {
		const s = settings({ properties: [{ name: "type" }], skipProperties: [{ name: "status", value: "draft" }] });
		expect(decide(note({ properties: character }), s)).toBeUndefined();
		expect(decide(note({ properties: { ...character, status: "done" } }), s)).toBe("fold");
	});
});

describe("reading what was typed", () => {
	it("reads property rules by name, or name and value", () => {
		expect(parsePropertyRules(" type: Character , cover,\nstatus:draft, cover, :x, url: https://a.b ")).toEqual([
			{ name: "type", value: "Character" },
			{ name: "cover" },
			{ name: "status", value: "draft" },
			{ name: "url", value: "https://a.b" },
		]);
		expect(parsePropertyRules("type:")).toEqual([{ name: "type" }]);
		expect(formatPropertyRules(parsePropertyRules("type: character, cover"))).toBe("type: character, cover");
	});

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
		// Saved by version 1, before the anv- prefix: the old name its notes use is kept.
		expect(data.foldProperties).toEqual({ ...defaultFoldSettings(), folders: ["A"], overrideProperty: "fold-properties", formerOverrideProperties: [] });
		expect((data as unknown as { future: number }).future).toBe(1);
		expect(data.dataVersion).toBe(DATA_VERSION);
	});

	it("give a new vault the anv- property names, and keep an older vault's", () => {
		expect(loadSettings(null).foldProperties.overrideProperty).toBe("anv-fold-properties");
		expect(loadSettings(null).noteView).toMatchObject({ overrideProperty: "anv-default-view", lockProperty: "anv-locked" });
		const old = loadSettings({ dataVersion: 1, noteView: { lockProperty: "frozen" } as never });
		expect(old.noteView).toMatchObject({ overrideProperty: "default-view", lockProperty: "frozen" });
		expect(old.foldProperties.overrideProperty).toBe("fold-properties");
		expect(loadSettings({ dataVersion: 2 }).foldProperties.overrideProperty).toBe("anv-fold-properties");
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
		fold.controls["fold-properties.skipProperties"].set(data, "status: draft");
		fold.controls["fold-properties.overrideOn"].set(data, false);
		expect(renameProperty(data, "fold", " collapse ")).toBeNull();
		expect(data.foldProperties).toEqual({
			...defaultFoldSettings(),
			folders: ["Projects", "Notes"],
			skipTags: ["draft", "old"],
			minProperties: 3,
			leaveNewOpen: false,
			view: "reading",
			leaveLayoutsOpen: true,
			skipProperties: [{ name: "status", value: "draft" }],
			overrideOn: false,
			overrideProperty: "collapse",
			formerOverrideProperties: ["anv-fold-properties"],
		});
		expect(renameProperty(data, "fold", "fold: yes")).toMatch(/can't be a property name/);
		renameProperty(data, "fold", "  ");
		expect(data.foldProperties.overrideProperty).toBe("anv-fold-properties");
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

	it("are listed by what they're for, each job's tools together", () => {
		const jobs = MODULES.map((m) => m.job);
		expect(jobs).toEqual([...jobs].sort((a, b) => TOOL_JOBS.findIndex((j) => j.job === a) - TOOL_JOBS.findIndex((j) => j.job === b)));
		expect(MODULES.map((m) => m.name)).toEqual([
			"Note styles",
			"Base styles",
			"Inline glyphs",
			"Import fonts",
			"Export base views",
			"Fold properties",
			"Hidden properties",
			"Property links",
			"Note view",
			"Tab tidy",
			"Vault backup",
			"Trash manager",
			"Spelling list",
		]);
	});

	it("export and import under their old command ids", () => {
		const ids = (id: string): string[] => {
			const exchange = MODULES.find((m) => m.id === id)?.exchange;
			return exchange ? [exchange.export.id, exchange.import.id] : [];
		};
		expect(ids("styled-symbols")).toEqual(["export", "import"]);
		expect(ids("fonts")).toEqual(["export", "import-package"]);
		expect(MODULES.filter((m) => m.exchange).map((m) => m.id)).toEqual([
			"note-styles",
			"base-styles",
			"styled-symbols",
			"fonts",
			"fold-properties",
			"hidden-properties",
			"note-default-view",
			"spellcheck-dictionary",
		]);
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

describe("why a note folds, for the Anvil sidebar", () => {
	it("names the note's own property first, then a layout, then the rules", () => {
		expect(foldReason(note({ properties: { a: 1, "anv-fold-properties": true } }), settings())).toBe('Its own "anv-fold-properties" folds them as it opens.');
		expect(foldReason(note({ properties: { a: 1, "anv-fold-properties": "no" } }), settings())).toBe('Its own "anv-fold-properties" keeps them open.');
		expect(foldReason(note({ hasLayout: true }), settings({ leaveLayoutsOpen: true }))).toBe("Kept open as it opens, since it holds a layout.");
		expect(foldReason(note(), settings())).toBe("Your rules fold them as it opens.");
		expect(foldReason(note({ properties: props(0) }), settings())).toBe("Your rules leave them as they open.");
	});

	it("agrees with what decide does", () => {
		for (const facts of [note(), note({ hasLayout: true }), note({ properties: { a: 1, "anv-fold-properties": false } }), note({ path: "Skip/N.md" })]) {
			const s = settings({ leaveLayoutsOpen: true, skipFolders: ["Skip"] });
			const folds = /folds? them as it opens/.test(foldReason(facts, s));
			expect(folds).toBe(decide(facts, s) === "fold");
		}
	});
});
