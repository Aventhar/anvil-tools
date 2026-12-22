import { describe, expect, it } from "vitest";
import {
	TrashEntry,
	baseName,
	dayCountFrom,
	deletedPathFor,
	expired,
	formatAge,
	formatSize,
	freePath,
	parentOf,
	unnumbered,
} from "../src/modules/obsidian-trash";
import { MODULES } from "../src/modules";
import { defaultData, loadSettings } from "../src/settings";

const DAY = 24 * 60 * 60 * 1000;

describe("matching what's in the trash to where it came from", () => {
	it("splits paths", () => {
		expect(baseName("a/b/Note.md")).toBe("Note.md");
		expect(parentOf("a/b/Note.md")).toBe("a/b");
		expect(parentOf("Note.md")).toBe("");
	});

	it("knows the name Obsidian numbered", () => {
		expect(unnumbered("Note 2.md")).toBe("Note.md");
		expect(unnumbered("Folder 3")).toBe("Folder");
		expect(unnumbered("Note.md")).toBe("Note.md");
		expect(unnumbered("v1.2 notes.md")).toBe("v1.2 notes.md");
	});

	it("finds a file by its name", () => {
		expect(deletedPathFor("Note.md", ["Other.md", "Projects/Note.md"])).toBe("Projects/Note.md");
	});

	it("finds a numbered file by the name it had", () => {
		expect(deletedPathFor("Note 2.md", ["Projects/Note.md"])).toBe("Projects/Note.md");
	});

	it("prefers an exact name to a numbered one", () => {
		expect(deletedPathFor("Chapter 2.md", ["Book/Chapter.md", "Book/Chapter 2.md"])).toBe("Book/Chapter 2.md");
	});

	it("finds a folder rather than something inside it of the same name", () => {
		expect(deletedPathFor("Drafts", ["Drafts/Drafts", "Drafts/a.md", "Drafts"])).toBe("Drafts");
	});

	it("finds nothing for an entry it didn't see deleted", () => {
		expect(deletedPathFor("Note.md", ["Other.md"])).toBeUndefined();
		expect(deletedPathFor("Note.md", [])).toBeUndefined();
	});
});

describe("restoring", () => {
	it("never lands on another file", () => {
		const taken = new Set(["F/Note.md", "F/Note 2.md"]);
		expect(freePath("F/Note.md", (p) => taken.has(p))).toBe("F/Note 3.md");
		expect(freePath("F/Free.md", (p) => taken.has(p))).toBe("F/Free.md");
		expect(freePath("Folder", (p) => p === "Folder")).toBe("Folder 2");
		expect(freePath("Note.md", (p) => p === "Note.md")).toBe("Note 2.md");
	});
});

describe("emptying by age", () => {
	const entry = (daysAgo: number): TrashEntry => ({
		path: `.trash/${daysAgo}.md`,
		name: `${daysAgo}.md`,
		isFolder: false,
		size: 1,
		at: 100 * DAY - daysAgo * DAY,
	});
	const entries = [entry(1), entry(29), entry(30), entry(90)];

	it("empties what has been there the days given", () => {
		expect(expired(entries, 100 * DAY, 30).map((e) => e.name)).toEqual(["30.md", "90.md"]);
	});

	it("empties nothing when set to 0", () => {
		expect(expired(entries, 100 * DAY, 0)).toEqual([]);
	});

	it("takes the days typed, within reason", () => {
		expect(dayCountFrom("30")).toBe(30);
		expect(dayCountFrom(-3)).toBe(0);
		expect(dayCountFrom("soon")).toBe(0);
		expect(dayCountFrom(99999)).toBe(3650);
	});
});

describe("showing the trash", () => {
	it("gives sizes and ages in words", () => {
		expect(formatSize(512)).toBe("512 B");
		expect(formatSize(2048)).toBe("2.0 KB");
		expect(formatSize(50 * 1024)).toBe("50 KB");
		expect(formatSize(3 * 1024 * 1024)).toBe("3.0 MB");
		expect(formatAge(10 * DAY, 10 * DAY + 1000)).toBe("today");
		expect(formatAge(10 * DAY, 11 * DAY + 1000)).toBe("yesterday");
		expect(formatAge(10 * DAY, 15 * DAY)).toBe("5 days ago");
	});
});

describe("trash settings", () => {
	const trash = MODULES.find((m) => m.id === "obsidian-trash")!;

	it("never empty by themselves unless asked", () => {
		expect(defaultData().trash).toEqual({ emptyAfterDays: 0 });
		expect(loadSettings({}).trash).toEqual({ emptyAfterDays: 0 });
	});

	it("write what was typed", () => {
		const data = defaultData();
		trash.controls["obsidian-trash.emptyAfterDays"].set(data, "14");
		expect(data.trash.emptyAfterDays).toBe(14);
	});

	it("offer open and empty, as commands and buttons", () => {
		expect(trash.commands?.map((c) => [c.id, c.button?.name])).toEqual([
			["open", "Open trash…"],
			["empty", "Empty trash…"],
		]);
	});
});
