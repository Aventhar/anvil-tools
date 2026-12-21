import { describe, expect, it } from "vitest";
import {
	addImported,
	chooseStyle,
	cleanNoteStyles,
	defaultNoteStylesSettings,
	packStyles,
	parseRules,
	readStylesFile,
	renameStyle,
	styleLook,
} from "../src/notestyles/model";
import { loadSettings } from "../src/settings";
import { setPropertyPrefix } from "../src/property-names";

const settings = () => {
	const s = defaultNoteStylesSettings();
	s.styles = [
		{ name: "Parchment", values: { background: "#f4e9d0" } },
		{ name: "Kitchen", values: { "text-color": "#333" } },
		{ name: "Plain", values: {} },
	];
	return s;
};
const facts = (over: Partial<{ path: string; tags: string[]; own: string; hasLayout: boolean }> = {}) => ({ path: "Notes/a.md", tags: [], own: "", hasLayout: false, ...over });

describe("which style a note gets", () => {
	it("goes by its own property, then tags, folders and the default", () => {
		const s = settings();
		s.tagRules = parseRules("recipe: Kitchen", true);
		s.folderRules = parseRules("History/: Parchment", false);
		s.defaultStyle = "Plain";
		expect(s.tagRules).toEqual([{ match: "#recipe", style: "Kitchen" }]);
		expect(chooseStyle(facts({ own: "parchment", tags: ["#recipe"] }), s)?.style.name).toBe("Parchment");
		expect(chooseStyle(facts({ tags: ["#recipe/soup"], path: "History/x.md" }), s)?.why).toBe("It has the tag #recipe.");
		expect(chooseStyle(facts({ path: "History/Wars/x.md" }), s)?.style.name).toBe("Parchment");
		expect(chooseStyle(facts({ path: "Historyx/a.md" }), s)?.style.name).toBe("Plain");
		expect(chooseStyle(facts({ own: "none" }), s)).toBeNull();
	});

	it("leaves notes with a layout alone, unless they name a style", () => {
		const s = settings();
		s.defaultStyle = "Plain";
		expect(chooseStyle(facts({ hasLayout: true }), s)).toBeNull();
		expect(chooseStyle(facts({ hasLayout: true, own: "Kitchen" }), s)?.style.name).toBe("Kitchen");
		s.leaveLayouts = false;
		expect(chooseStyle(facts({ hasLayout: true }), s)?.style.name).toBe("Plain");
	});
});

describe("a style's look", () => {
	it("sets Obsidian's variables and its own, with a class for each of its own", () => {
		const look = styleLook(
			{ background: "#111", "text-size": "17", font: "Georgia", "h2-color": "red", image: "a.png", "image-fade": "40", "image-fit": "tile", "page-border-color": "gold", "props-border-color": "#999" },
			(path) => `app://x/${path}`
		);
		expect(look.props).toMatchObject({
			"--background-primary": "#111",
			"--font-text-size": "17px",
			"--h2-color": "red",
			"--at-ns-image": 'url("app://x/a.png")',
			"--at-ns-image-fade": "40%",
			"--at-ns-image-repeat": "repeat",
			"--at-ns-page-border-color": "gold",
			"--metadata-border-width": "1px",
		});
		expect(look.props["--font-text"]).toContain("Georgia");
		expect(look.classes).toEqual(expect.arrayContaining(["at-note-styled", "at-ns-image", "at-ns-page", "at-ns-page-border-color"]));
	});

	it("leaves out a picture that isn't in the vault", () => {
		expect(styleLook({ image: "gone.png" }, () => null).classes).toEqual(["at-note-styled"]);
	});
});

describe("saving, importing and exporting styles", () => {
	it("reads back what it writes, and never replaces a style on import", () => {
		const s = settings();
		const read = readStylesFile(packStyles(s.styles));
		expect("styles" in read && read.styles.map((x) => x.name)).toEqual(["Parchment", "Kitchen", "Plain"]);
		const names = addImported(s, "styles" in read ? read.styles.slice(0, 1) : []);
		expect(names).toEqual(["Parchment (imported)"]);
		expect(readStylesFile("{}")).toEqual({ problem: "This file isn't a note styles file." });
		expect(readStylesFile("nope")).toHaveProperty("problem");
	});

	it("renames a style in the rules and the default", () => {
		const s = settings();
		s.defaultStyle = "Kitchen";
		s.tagRules = [{ match: "#x", style: "kitchen" }];
		expect(renameStyle(s, "Kitchen", "Parchment")).toMatch(/already/);
		expect(renameStyle(s, "Kitchen", "Galley")).toBeNull();
		expect(s.defaultStyle).toBe("Galley");
		expect(s.tagRules[0].style).toBe("Galley");
	});

	it("keeps styles across saving and loading, dropping what it can't read", () => {
		const s = cleanNoteStyles({ styles: [{ name: "A", values: { background: " red ", nonsense: "x", "text-color": "" } }, { name: "a" }, { values: {} }], leaveLayouts: false });
		expect(s.styles).toEqual([{ name: "A", values: { background: "red" } }]);
		expect(s.leaveLayouts).toBe(false);
	});

	it("names its property with the suite's prefix", () => {
		const data = loadSettings(null);
		expect(data.noteStyles.property).toBe("anv-note-style");
		setPropertyPrefix(data, "anv.");
		expect(data.noteStyles.property).toBe("anv.note-style");
	});
});
