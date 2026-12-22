/**
 * Base styles' settings: a group each for the header row, the rows, and every other
 * row. Colors have a swatch beside their box, fonts a picker; any CSS value can be typed.
 */

import { Component, Setting, SettingDefinition } from "obsidian";
import { addColorField } from "../color-field";
import { addFontButton } from "../kit/ui/fields";
import { BaseStylesModule, BaseStylesSettings } from "./base-styles";
import { familiesOf } from "./fonts";
import { sectionRow } from "./types";

type Kind = "color" | "font" | "size";

interface Field {
	key: keyof BaseStylesSettings;
	name: string;
	desc: string;
	kind: Kind;
	placeholder: string;
}

const SECTIONS: Array<{ heading: string; fields: Field[] }> = [
	{
		heading: "Header row",
		fields: [
			{ key: "headerFont", name: "Font", desc: "The column names' font.", kind: "font", placeholder: "Theme's" },
			{ key: "headerSize", name: "Size", desc: "A number is pixels: 14. Or any size: 1.1em.", kind: "size", placeholder: "Theme's" },
			{ key: "headerColor", name: "Text color", desc: "", kind: "color", placeholder: "Theme's" },
			{ key: "headerBackground", name: "Background", desc: "", kind: "color", placeholder: "Theme's" },
		],
	},
	{
		heading: "Rows",
		fields: [
			{ key: "rowFont", name: "Font", desc: "", kind: "font", placeholder: "Theme's" },
			{ key: "rowSize", name: "Size", desc: "A number is pixels: 14. Or any size: 1.1em.", kind: "size", placeholder: "Theme's" },
			{ key: "rowHeight", name: "Row height", desc: "Taller rows suit a larger size. A number is pixels.", kind: "size", placeholder: "30" },
			{ key: "rowColor", name: "Text color", desc: "", kind: "color", placeholder: "Theme's" },
			{ key: "rowBackground", name: "Background", desc: "", kind: "color", placeholder: "Theme's" },
		],
	},
	{
		heading: "Every other row",
		fields: [
			{ key: "altColor", name: "Text color", desc: "The second row, the fourth, and so on.", kind: "color", placeholder: "Same as rows" },
			{ key: "altBackground", name: "Background", desc: "Stripes make wide tables easier to follow.", kind: "color", placeholder: "Same as rows" },
		],
	},
];

const COLOR_DESC = "Any CSS color, or pick one. Empty keeps the theme's.";

export function baseStyleRows(component: Component): SettingDefinition[] {
	if (!(component instanceof BaseStylesModule)) return [];
	const module = component;
	const { app } = module.ctx;
	const value = (key: keyof BaseStylesSettings): string => module.ctx.data().baseStyles[key];
	const set = async (key: keyof BaseStylesSettings, next: string): Promise<void> => {
		module.ctx.data().baseStyles[key] = next.trim();
		await module.ctx.save();
		module.refresh();
	};

	const row = (field: Field, heading: string): SettingDefinition => ({
		name: field.name,
		id: `base-styles-${field.key}`,
		desc: field.desc || (field.kind === "color" ? COLOR_DESC : ""),
		aliases: [`${heading} ${field.name}`, "bases", "table"],
		render: (setting: Setting) => {
			if (field.kind === "color") {
				addColorField(setting, {
					app,
					title: `${heading}: ${field.name.toLowerCase()}`,
					value: value(field.key),
					placeholder: field.placeholder,
					palette: module.palette,
					set: (next) => void set(field.key, next),
				});
				return;
			}
			setting.addText((text) => {
				text.setPlaceholder(field.placeholder)
					.setValue(value(field.key))
					.onChange((next) => void set(field.key, next));
				if (field.kind === "font") {
					const families = (): string[] => familiesOf(module.ctx.data().fonts.entries).map((f) => f.family);
					addFontButton(setting, app, families, value(field.key), (picked) => {
						text.setValue(picked);
						void set(field.key, picked);
					});
				}
			});
		},
	});

	return SECTIONS.flatMap(({ heading, fields }) => [sectionRow(`base-styles-${heading}`, heading), ...fields.map((field) => row(field, heading))]);
}
