import type { SettingDefinitionGroup, SettingDefinitionItem } from "obsidian";
import { describe, expect, it } from "vitest";
import { foldable } from "../src/settings-folds";

describe("settings cards that fold", () => {
	it("start folded, and keep their own classes and buttons", () => {
		const own = (): void => {};
		const card = foldable({ type: "group", heading: "Tab tidy", cls: "at-module", extraButtons: [own], items: [] }) as SettingDefinitionGroup;
		expect(card.cls).toBe("at-module at-foldable at-folded");
		expect(card.extraButtons).toHaveLength(2);
		expect(card.extraButtons?.[1]).toBe(own);
	});

	it("are only the ones with a heading", () => {
		const bare: SettingDefinitionItem = { type: "group", items: [] };
		const row: SettingDefinitionItem = { name: "A setting" };
		expect(foldable(bare)).toBe(bare);
		expect(foldable(row)).toBe(row);
	});
});
