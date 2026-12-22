import { describe, expect, it } from "vitest";
import { renameProperty } from "../src/property-names";
import { NEW_NOTE_MS } from "../src/modules/fold-properties";
import {
	NoteViewSettings,
	ViewFacts,
	decideView,
	defaultNoteViewSettings,
	isLocked,
	readView,
	showsView,
} from "../src/modules/note-default-view";
import { MODULES } from "../src/modules";
import { defaultData, loadSettings } from "../src/settings";

const note = (facts: Partial<ViewFacts> = {}): ViewFacts => ({
	path: "Note.md",
	properties: {},
	tags: [],
	ageMs: 10 * NEW_NOTE_MS,
	...facts,
});
const settings = (changes: Partial<NoteViewSettings> = {}): NoteViewSettings => ({
	...defaultNoteViewSettings(),
	...changes,
});

describe("decideView", () => {
	it("leaves a note alone when no rule matches", () => {
		expect(decideView(note(), settings())).toBeUndefined();
	});

	it("opens notes in Reading folders and with Reading tags in Reading view", () => {
		const s = settings({ readingFolders: ["Reference"], readingTags: ["recipe"] });
		expect(decideView(note({ path: "Reference/Deep/A.md" }), s)).toEqual({ view: "reading", locked: false });
		expect(decideView(note({ tags: ["recipe/dessert"] }), s)).toEqual({ view: "reading", locked: false });
		expect(decideView(note({ path: "ReferenceX/A.md" }), s)).toBeUndefined();
	});

	it("lets editing rules win over reading ones", () => {
		const s = settings({ readingFolders: ["Reference"], editingFolders: ["Reference/Drafts"], editingTags: ["draft"] });
		expect(decideView(note({ path: "Reference/Drafts/A.md" }), s)?.view).toBe("editing");
		expect(decideView(note({ path: "Reference/A.md", tags: ["draft"] }), s)?.view).toBe("editing");
	});

	it("follows the note's own property over folders and tags", () => {
		const s = settings({ readingFolders: ["Reference"] });
		expect(decideView(note({ path: "Reference/A.md", properties: { "Anv-Default-View": "Source" } }), s)?.view).toBe(
			"source"
		);
		expect(decideView(note({ properties: { "anv-default-view": "live preview" } }), s)?.view).toBe("live");
		// Not a view's name: the folder decides.
		expect(decideView(note({ path: "Reference/A.md", properties: { "anv-default-view": "maybe" } }), s)?.view).toBe(
			"reading"
		);
		// Switched off: ignored.
		expect(decideView(note({ properties: { "anv-default-view": "reading" } }), settings({ overrideOn: false }))).toBeUndefined();
	});

	it("leaves new notes alone unless asked not to, but still honors their own property", () => {
		const fresh = note({ path: "Reference/A.md", ageMs: 1000 });
		expect(decideView(fresh, settings({ readingFolders: ["Reference"] }))).toBeUndefined();
		expect(decideView(fresh, settings({ readingFolders: ["Reference"], leaveNewAlone: false }))?.view).toBe("reading");
		expect(decideView({ ...fresh, properties: { "anv-default-view": "reading" } }, settings())?.view).toBe("reading");
	});

	it("keeps a locked note in Reading view above everything else", () => {
		const locked = note({ path: "Drafts/A.md", ageMs: 0, properties: { "anv-locked": true, "anv-default-view": "editing" } });
		expect(decideView(locked, settings({ editingFolders: ["Drafts"] }))).toEqual({ view: "reading", locked: true });
		expect(decideView(note({ properties: { "Anv-Locked": "yes" } }), settings())?.locked).toBe(true);
		expect(decideView(note({ properties: { "anv-locked": false } }), settings())).toBeUndefined();
		expect(decideView(locked, settings({ lockOn: false }))?.view).toBe("editing");
	});
});

describe("helpers", () => {
	it("reads view names", () => {
		expect(readView(" Reading ")).toBe("reading");
		expect(readView("preview")).toBe("reading");
		expect(readView("edit")).toBe("editing");
		expect(readView("live-preview")).toBe("live");
		expect(readView(true)).toBeUndefined();
		expect(readView("")).toBeUndefined();
	});

	it("reads the lock under a renamed property", () => {
		const s = settings({ lockProperty: "frozen" });
		expect(isLocked({ frozen: true }, s)).toBe(true);
		expect(isLocked({ locked: true }, s)).toBe(false);
	});

	it("knows when a view already shows what is asked", () => {
		expect(showsView("preview", false, "reading")).toBe(true);
		expect(showsView("source", true, "editing")).toBe(true);
		expect(showsView("source", false, "editing")).toBe(true);
		expect(showsView("source", false, "source")).toBe(false);
		expect(showsView("source", true, "live")).toBe(false);
		expect(showsView("preview", false, "live")).toBe(false);
	});
});

describe("settings", () => {
	it("defaults and repairs saved settings", () => {
		expect(defaultData().noteView).toEqual(defaultNoteViewSettings());
		const loaded = loadSettings({ noteView: { readingFolders: "oops" } as unknown as NoteViewSettings });
		expect(loaded.noteView.readingFolders).toEqual([]);
		expect(loaded.noteView.lockProperty).toBe("locked");
	});

	it("parses and resets its controls", () => {
		const module = MODULES.find((m) => m.id === "note-default-view");
		expect(module).toBeDefined();
		const data = defaultData();
		module?.controls["note-default-view.readingFolders"].set(data, "/Reference/, Archive");
		expect(data.noteView.readingFolders).toEqual(["Reference", "Archive"]);
		module?.controls["note-default-view.readingTags"].set(data, "#Recipe draft");
		expect(data.noteView.readingTags).toEqual(["recipe", "draft"]);
		renameProperty(data, "lock", "  ");
		expect(data.noteView.lockProperty).toBe("anv-locked");
		// Every setting shown has a control behind it.
		for (const section of module?.settings ?? []) {
			for (const item of section.items) {
				const key = (item as { control?: { key?: string } }).control?.key;
				if (key) expect(module?.controls[key]).toBeDefined();
			}
		}
	});
});
