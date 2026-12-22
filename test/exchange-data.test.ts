import { describe, expect, it } from "vitest";
import {
	exportedRule,
	foldRulesOf,
	glyphsToImport,
	hasRules,
	importFoldRules,
	importViewRules,
	namesToImport,
	readBaseStyles,
	setsAnything,
	viewRulesOf,
	wordsFrom,
} from "../src/exchange-data";
import { defaultFoldSettings } from "../src/modules/fold-properties";
import { defaultNoteViewSettings } from "../src/modules/note-default-view";
import { newRule } from "../src/symbols/rules";

const rule = (id: string, match: string, show: string) => ({ ...newRule(id), match, show });

describe("glyphsToImport", () => {
	it("adds new rules, skips the same ones and leaves out clashing ones", () => {
		const have = [rule("a", "[1]", "①"), rule("b", "[2]", "②")];
		const incoming = [exportedRule(rule("x", "[1]", "①")), exportedRule(rule("y", "[2]", "two")), exportedRule(rule("z", "[3]", "③")), { match: "" }, "junk"];
		const result = glyphsToImport(have, incoming, (i) => `new-${i}`);
		expect(result.add.map((r) => [r.id, r.match, r.show])).toEqual([["new-2", "[3]", "③"]]);
		expect(result.same).toBe(1);
		expect(result.clashing).toEqual(["[2]"]);
	});

	it("doesn't add two rules for the same text from one file", () => {
		const result = glyphsToImport([], [exportedRule(rule("x", "[1]", "①")), exportedRule(rule("y", "[1]", "one"))], (i) => `n${i}`);
		expect(result.add).toHaveLength(1);
		expect(result.clashing).toEqual(["[1]"]);
	});

	it("reads nothing from what isn't a list", () => {
		expect(glyphsToImport([], { a: 1 }, () => "x")).toEqual({ add: [], same: 0, clashing: [] });
	});
});

describe("readBaseStyles", () => {
	it("keeps known string settings and drops the rest", () => {
		const styles = readBaseStyles({ headerColor: " red ", rowSize: 14, other: "x" });
		expect(styles?.headerColor).toBe("red");
		expect(styles?.rowSize).toBe("");
		expect(styles && "other" in styles).toBe(false);
		expect(styles && setsAnything(styles)).toBe(true);
		expect(readBaseStyles([])).toBeNull();
	});
});

describe("namesToImport and wordsFrom", () => {
	it("adds only names not hidden yet, capitals ignored", () => {
		expect(namesToImport(["cssclasses"], ["CSSClasses", "aliases", "aliases", " "])).toEqual(["aliases"]);
	});

	it("keeps single words", () => {
		expect(wordsFrom(["Eldoria", "two words", "Eldoria", 7])).toEqual(["Eldoria"]);
	});
});

describe("fold and note view rules", () => {
	it("travel as lists of text, and come back as rules", () => {
		const from = defaultFoldSettings();
		from.folders = ["Projects"];
		from.skipTags = ["draft"];
		from.properties = [{ name: "type", value: "character" }, { name: "cover" }];
		const rules = foldRulesOf(from);
		expect(rules.properties).toEqual(["type: character", "cover"]);
		const to = defaultFoldSettings();
		expect(importFoldRules(to, JSON.parse(JSON.stringify(rules)) as Record<string, unknown>)).toBe(4);
		expect(to).toMatchObject({ folders: ["Projects"], skipTags: ["draft"], properties: from.properties });
	});

	it("add only what's missing, taking nothing away", () => {
		const to = defaultFoldSettings();
		to.folders = ["Projects", "Notes"];
		to.properties = [{ name: "Type", value: "character" }];
		const added = importFoldRules(to, { folders: ["projects", "Journal", 7], properties: ["type: character", "status: draft"], tags: "junk" });
		expect(added).toBe(2);
		expect(to.folders).toEqual(["Projects", "Notes", "Journal"]);
		expect(to.properties).toEqual([{ name: "Type", value: "character" }, { name: "status", value: "draft" }]);
		expect(importFoldRules(to, {})).toBe(0);
	});

	it("do the same for note view's folders and tags", () => {
		const from = defaultNoteViewSettings();
		expect(hasRules(viewRulesOf(from))).toBe(false);
		from.readingTags = ["recipe"];
		from.editingFolders = ["Drafts"];
		const to = defaultNoteViewSettings();
		to.readingTags = ["Recipe"];
		expect(importViewRules(to, viewRulesOf(from))).toBe(1);
		expect(to.editingFolders).toEqual(["Drafts"]);
		expect(to.readingTags).toEqual(["Recipe"]);
	});
});
