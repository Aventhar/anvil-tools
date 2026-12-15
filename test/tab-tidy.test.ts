import { describe, expect, it } from "vitest";
import {
	TabFacts,
	defaultTabTidySettings,
	duplicatesToClose,
	onDuplicate,
	sameTab,
} from "../src/modules/tab-tidy";
import { MODULES } from "../src/modules";
import { defaultData, loadSettings } from "../src/settings";

const tab = (id: string, path: string | null, group = "g1", type = "markdown"): TabFacts => ({ id, path, type, group });
const splits = { allowSplits: true };
const anywhere = { allowSplits: false };

describe("sameTab", () => {
	it("matches the same file in the same view", () => {
		expect(sameTab(tab("a", "N.md"), tab("b", "N.md"), splits)).toBe(true);
		expect(sameTab(tab("a", "N.md"), tab("a", "N.md"), splits)).toBe(false);
		expect(sameTab(tab("a", "N.md"), tab("b", "M.md"), splits)).toBe(false);
		expect(sameTab(tab("a", null), tab("b", null), splits)).toBe(false);
		expect(sameTab(tab("a", "N.canvas", "g1", "canvas"), tab("b", "N.canvas", "g1", "markdown"), splits)).toBe(false);
	});

	it("lets a note sit beside itself in a split, unless that's off", () => {
		expect(sameTab(tab("a", "N.md", "g1"), tab("b", "N.md", "g2"), splits)).toBe(false);
		expect(sameTab(tab("a", "N.md", "g1"), tab("b", "N.md", "g2"), anywhere)).toBe(true);
	});
});

describe("onDuplicate", () => {
	it("closes a new or empty tab, restores one that showed another note, and leaves a switch alone", () => {
		expect(onDuplicate(undefined, "N.md")).toBe("close");
		expect(onDuplicate(null, "N.md")).toBe("close");
		expect(onDuplicate("M.md", "N.md")).toBe("restore");
		expect(onDuplicate("N.md", "N.md")).toBe("none");
	});
});

describe("duplicatesToClose", () => {
	const tabs = [tab("a", "N.md"), tab("b", "M.md"), tab("c", "N.md"), tab("d", "N.md", "g2"), tab("e", null), tab("f", null)];

	it("keeps one tab per note in each group, the active one if it's a duplicate", () => {
		expect(duplicatesToClose(tabs, splits)).toEqual(["c"]);
		expect(duplicatesToClose(tabs, splits, "c")).toEqual(["a"]);
	});

	it("keeps one tab per note in all when splits aren't allowed", () => {
		expect(duplicatesToClose(tabs, anywhere)).toEqual(["c", "d"]);
		expect(duplicatesToClose(tabs, anywhere, "d")).toEqual(["a", "c"]);
	});
});

describe("tab tidy settings", () => {
	it("default, load and write through their control", () => {
		expect(defaultData().tabTidy).toEqual(defaultTabTidySettings());
		expect(loadSettings({ tabTidy: { allowSplits: false } }).tabTidy.allowSplits).toBe(false);
		const module = MODULES.find((m) => m.id === "tab-tidy");
		const data = defaultData();
		module?.controls["tab-tidy.allowSplits"].set(data, false);
		expect(data.tabTidy.allowSplits).toBe(false);
	});
});
