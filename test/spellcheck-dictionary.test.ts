import { describe, expect, it } from "vitest";
import {
	defaultDictionaryNote,
	dictionaryNotePath,
	MAX_REMOVED_BY_NOTE,
	backupCountFrom,
	backupFolderOfOld,
	backupNumber,
	backupPath,
	formatNote,
	joinNotePath,
	mergeWords,
	splitNotePath,
	notePathFrom,
	parseNoteWords,
} from "../src/modules/spellcheck-dictionary";
import { MODULES } from "../src/modules";
import { defaultData, loadSettings } from "../src/settings";

describe("keeping the dictionary and the note in step", () => {
	it("adds every word both ways the first time, and removes nothing", () => {
		const merge = mergeWords(["alpha", "beta"], ["beta", "gamma"], null);
		expect(merge.words).toEqual(["alpha", "beta", "gamma"]);
		expect(merge.addToApp).toEqual(["gamma"]);
		expect(merge.removeFromApp).toEqual([]);
		expect(merge.noteChanged).toBe(true);
	});

	it("changes nothing when both agree", () => {
		const merge = mergeWords(["b", "a"], ["a", "b"], ["a", "b"]);
		expect(merge).toEqual({ words: ["a", "b"], addToApp: [], removeFromApp: [], noteChanged: false, kept: [] });
	});

	it("writes a word added in Obsidian to the note", () => {
		const merge = mergeWords(["a", "b", "new"], ["a", "b"], ["a", "b"]);
		expect(merge.words).toEqual(["a", "b", "new"]);
		expect(merge.noteChanged).toBe(true);
		expect(merge.addToApp).toEqual([]);
	});

	it("adds a word added to the note to the dictionary", () => {
		const merge = mergeWords(["a", "b"], ["a", "b", "new"], ["a", "b"]);
		expect(merge.addToApp).toEqual(["new"]);
		expect(merge.noteChanged).toBe(false);
	});

	it("removes a word deleted from the note from the dictionary", () => {
		const merge = mergeWords(["a", "b"], ["a"], ["a", "b"]);
		expect(merge.words).toEqual(["a"]);
		expect(merge.removeFromApp).toEqual(["b"]);
		expect(merge.noteChanged).toBe(false);
	});

	it("removes a word removed in Obsidian from the note, instead of bringing it back", () => {
		const merge = mergeWords(["a"], ["a", "b"], ["a", "b"]);
		expect(merge.words).toEqual(["a"]);
		expect(merge.addToApp).toEqual([]);
		expect(merge.noteChanged).toBe(true);
	});

	it("handles changes on both sides at once", () => {
		const merge = mergeWords(["a", "c", "fromApp"], ["a", "b", "fromNote"], ["a", "b", "c"]);
		expect(merge.words).toEqual(["a", "fromApp", "fromNote"]);
		expect(merge.addToApp).toEqual(["fromNote"]);
		expect(merge.removeFromApp).toEqual(["c"]);
	});

	it("keeps words when the note loses too many at once", () => {
		const many = Array.from({ length: MAX_REMOVED_BY_NOTE + 1 }, (_, i) => `w${i}`);
		const merge = mergeWords(many, [], many);
		expect(merge.removeFromApp).toEqual([]);
		expect(merge.kept).toHaveLength(many.length);
		expect(merge.words).toHaveLength(many.length);
		expect(merge.noteChanged).toBe(true);
	});

	it("still removes up to the limit at once", () => {
		const many = Array.from({ length: MAX_REMOVED_BY_NOTE }, (_, i) => `w${i}`);
		const merge = mergeWords(many, [], many);
		expect(merge.removeFromApp).toHaveLength(MAX_REMOVED_BY_NOTE);
		expect(merge.kept).toEqual([]);
	});

	it("keeps words that differ only in case apart", () => {
		const merge = mergeWords(["Anvil"], ["anvil"], null);
		expect(merge.words).toEqual(["Anvil", "anvil"]);
	});
});

describe("the note", () => {
	it("reads list items, one word each, and ignores everything else", () => {
		const text = "Some words:\n\n- alpha\n* `beta`\n+ gamma  \n- two words\n-\n- alpha\nplain line\n  - nested";
		expect(parseNoteWords(text)).toEqual(["alpha", "beta", "gamma", "nested"]);
	});

	it("is written sorted, ignoring case, and reads back the same", () => {
		const text = formatNote(["zeta", "Alpha", "beta"]);
		expect(text).toContain("- Alpha\n- beta\n- zeta\n");
		expect(parseNoteWords(text)).toEqual(["Alpha", "beta", "zeta"]);
		expect(parseNoteWords(formatNote([]))).toEqual([]);
	});

	it("is placed by folder and name", () => {
		expect(splitNotePath("Words/Deep/Dictionary.md")).toEqual({ folder: "Words/Deep", name: "Dictionary" });
		expect(splitNotePath("Dictionary.md")).toEqual({ folder: "", name: "Dictionary" });
		expect(joinNotePath("Words", "Dictionary")).toBe("Words/Dictionary.md");
		expect(joinNotePath(" /Words/ ", "Dictionary.md")).toBe("Words/Dictionary.md");
		expect(joinNotePath("", "Dictionary")).toBe("Dictionary.md");
		expect(joinNotePath("/", "Dictionary")).toBe("Dictionary.md");
		expect(joinNotePath("Words", "a/b")).toBe("Words/a-b.md");
		expect(joinNotePath("Words", "  ")).toBe("Words/word-list.md");
	});

	it("lives at a path typed loosely", () => {
		expect(notePathFrom(" Words/My dictionary ", "x.md")).toBe("Words/My dictionary.md");
		expect(notePathFrom("/Words.md", "x.md")).toBe("Words.md");
		expect(notePathFrom("", "x.md")).toBe("x.md");
	});

	it("is word-list in the Dictionary folder under the Anvil folder, unless placed elsewhere", () => {
		expect(defaultDictionaryNote("Anvil")).toBe("Anvil/Dictionary/word-list.md");
		expect(dictionaryNotePath({ notePath: "" }, "Assets/Anvil")).toBe("Assets/Anvil/Dictionary/word-list.md");
		expect(dictionaryNotePath({ notePath: "Words/dict.md" }, "Assets/Anvil")).toBe("Words/dict.md");
	});
});

describe("backups", () => {
	const note = "Anvil/Dictionary/word-list.md";
	const folder = "Anvil/Backups";

	it("are kept in the Backups folder, named after the note, with a two-digit number", () => {
		expect(backupPath(folder, note, 1)).toBe("Anvil/Backups/word-list-bak01.md");
		expect(backupPath(folder, note, 12)).toBe("Anvil/Backups/word-list-bak12.md");
		expect(backupPath("", "word-list.md", 1)).toBe("word-list-bak01.md");
	});

	it("are recognized by that name only", () => {
		expect(backupNumber(folder, note, "Anvil/Backups/word-list-bak07.md")).toBe(7);
		expect(backupNumber(folder, note, "Anvil/Backups/word-list-bak7.md")).toBeNull();
		expect(backupNumber(folder, note, "Anvil/Backups/word-list-bak07 copy.md")).toBeNull();
		expect(backupNumber(folder, note, "Anvil/Backups/word-list.md")).toBeNull();
		expect(backupNumber(folder, note, "Anvil/Backups/Other-bak01.md")).toBeNull();
		expect(backupNumber(folder, note, "Anvil/Dictionary/word-list-bak01.md")).toBeNull();
	});

	it("were kept beside the note before 1.0", () => {
		expect(backupFolderOfOld(note)).toBe("Anvil/Dictionary");
		expect(backupPath(backupFolderOfOld(note), note, 1)).toBe("Anvil/Dictionary/word-list-bak01.md");
		expect(backupFolderOfOld("word-list.md")).toBe("");
	});

	it("are kept in a number from 0 to 99", () => {
		expect(backupCountFrom("3")).toBe(3);
		expect(backupCountFrom(-1)).toBe(0);
		expect(backupCountFrom(250)).toBe(99);
		expect(backupCountFrom("lots")).toBe(5);
	});
});

describe("dictionary settings", () => {
	const dictionary = MODULES.find((m) => m.id === "spellcheck-dictionary")!;

	it("start with the default note, kept in step automatically", () => {
		expect(defaultData().dictionary).toEqual({ notePath: "", auto: true, backups: 5 });
		expect(loadSettings({ dictionary: { auto: false } } as never).dictionary).toEqual({
			notePath: "",
			auto: false,
			backups: 5,
		});
	});

	it("write what was typed", () => {
		const data = defaultData();
		dictionary.controls["spellcheck-dictionary.folder"].set(data, "Words/");
		dictionary.controls["spellcheck-dictionary.noteName"].set(data, "dict");
		dictionary.controls["spellcheck-dictionary.auto"].set(data, false);
		dictionary.controls["spellcheck-dictionary.backups"].set(data, "12");
		expect(data.dictionary).toEqual({ notePath: "Words/dict.md", auto: false, backups: 12 });
	});

	it("save the default place as empty, so the note follows the Anvil folder", () => {
		const data = defaultData();
		expect(dictionary.controls["spellcheck-dictionary.folder"].get(data)).toBe("Anvil/Dictionary");
		expect(dictionary.controls["spellcheck-dictionary.noteName"].get(data)).toBe("word-list");
		dictionary.controls["spellcheck-dictionary.noteName"].set(data, "dict");
		expect(data.dictionary.notePath).toBe("Anvil/Dictionary/dict.md");
		dictionary.controls["spellcheck-dictionary.noteName"].set(data, "word-list");
		expect(data.dictionary.notePath).toBe("");
		data.folder = "Assets/Anvil";
		expect(dictionary.controls["spellcheck-dictionary.folder"].get(data)).toBe("Assets/Anvil/Dictionary");
	});

	it("offer their commands under module-prefixed ids", () => {
		expect(dictionary.commands?.map((c) => c.id)).toEqual(["sync", "save", "add", "open"]);
		expect([dictionary.exchange?.export.id, dictionary.exchange?.import.id]).toEqual(["export", "import"]);
	});
});
