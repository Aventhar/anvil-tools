/**
 * What deleting a palette color does to Anvil-Tools' own data: every reference to it
 * in base styles, note styles and inline glyphs is replaced by the color's value, so
 * nothing changes how it looks (SUITE.md, Data: "Deleting a color never changes a
 * look"). Plain code, no Obsidian, so it's tested on its own.
 */

import { PaletteColor, bakeReferences } from "./kit/palette";
import type { AnvilToolsData } from "./settings";

/** What baking a color changed, by tool, so each can be drawn again. */
export interface Baked {
	baseStyles: boolean;
	noteStyles: boolean;
	glyphs: boolean;
}

/** Writes a deleted palette color's value in place of its references. Says what changed. */
export function bakeColorIn(data: Pick<AnvilToolsData, "baseStyles" | "noteStyles" | "symbols">, color: Pick<PaletteColor, "id" | "value">): Baked {
	const baked: Baked = { baseStyles: false, noteStyles: false, glyphs: false };
	const bake = (value: string, tool: keyof Baked): string => {
		const next = bakeReferences(value, color);
		if (next !== value) baked[tool] = true;
		return next;
	};
	const base = data.baseStyles;
	for (const key of Object.keys(base) as Array<keyof typeof base>) base[key] = bake(base[key], "baseStyles");
	for (const style of data.noteStyles.styles) {
		for (const key of Object.keys(style.values)) style.values[key] = bake(style.values[key], "noteStyles");
	}
	for (const rule of data.symbols.rules) {
		rule.color = bake(rule.color, "glyphs");
		rule.background = bake(rule.background, "glyphs");
	}
	return baked;
}

/** Bakes each color the palette no longer has. Says what changed. */
export function bakeDeleted(
	data: Pick<AnvilToolsData, "baseStyles" | "noteStyles" | "symbols">,
	before: PaletteColor[],
	now: PaletteColor[]
): Baked {
	const ids = new Set(now.map((c) => c.id));
	const all: Baked = { baseStyles: false, noteStyles: false, glyphs: false };
	for (const gone of before.filter((c) => !ids.has(c.id))) {
		const baked = bakeColorIn(data, gone);
		all.baseStyles ||= baked.baseStyles;
		all.noteStyles ||= baked.noteStyles;
		all.glyphs ||= baked.glyphs;
	}
	return all;
}
