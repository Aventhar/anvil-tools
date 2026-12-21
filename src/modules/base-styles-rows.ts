/**
 * Base styles' settings: a group each for the header row, the rows, and every other
 * row. Colors and fonts have a picker beside their box; any CSS value can be typed.
 */

import { Component, Setting, SettingDefinition } from "obsidian";
import { ColorPickerModal, FontPickerModal } from "../kit";
import { BaseStylesModule, BaseStylesSettings } from "./base-styles";
import { familiesOf } from "./fonts";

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
			setting.addText((text) => {
				text.setPlaceholder(field.placeholder)
					.setValue(value(field.key))
					.onChange((next) => void set(field.key, next));
				if (field.kind === "color") {
					setting.addExtraButton((btn) =>
						btn
							.setIcon("palette")
							.setTooltip("Pick a color")
							.onClick(() =>
								new ColorPickerModal(
									app,
									`${heading}: ${field.name.toLowerCase()}`,
									value(field.key) || null,
									(picked) => {
										text.setValue(picked);
										void set(field.key, picked);
									},
									{ palette: module.palette, paletteHome: "the Anvil sidebar or Anvil-Layouts" }
								).open()
							)
					);
				}
				if (field.kind === "font") {
					setting.addExtraButton((btn) =>
						btn
							.setIcon("type")
							.setTooltip("Choose a font")
							.onClick(() =>
								new FontPickerModal(
									app,
									() => familiesOf(module.ctx.data().fonts.entries).map((f) => f.family),
									(picked) => {
										text.setValue(picked);
										void set(field.key, picked);
									},
									value(field.key)
								).open()
							)
					);
				}
			});
		},
	});

	return SECTIONS.flatMap(({ heading, fields }) => [
		{
			name: heading,
			id: `base-styles-${heading}`,
			searchable: false,
			render: (setting: Setting) => {
				setting.setHeading();
				setting.settingEl.addClass("at-module-section");
			},
		},
		...fields.map((field) => row(field, heading)),
	]);
}
