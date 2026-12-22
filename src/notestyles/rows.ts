/**
 * Note styles' settings: the styles, each to edit, duplicate, export or delete, then
 * which notes get which style: the default, rules by tag and folder, notes with a
 * layout. Making one is the tool's New note style button; exporting and importing them
 * all is the row at the end of its card. The property a note names its own in is
 * under Note properties.
 */

import { Component, Setting, SettingDefinition } from "obsidian";
import { plural } from "../kit/text";
import { addRowActions } from "../kit/ui/fields";
import { NoteStylesModule } from "../modules/note-styles";
import { emptyRow, sectionRow } from "../modules/types";
import { NoteStyle, freeName, parseRules, rulesText } from "./model";
import { NoteStyleModal } from "./style-modal";

const heading = (name: string): SettingDefinition => sectionRow(`note-styles-${name}`, name);

export function noteStyleRows(component: Component): SettingDefinition[] {
	if (!(component instanceof NoteStylesModule)) return [];
	const module = component;
	const { app } = module.ctx;
	const settings = (): ReturnType<NoteStylesModule["settings"]> => module.settings();
	const changed = async (): Promise<void> => {
		await module.ctx.save();
		module.refresh();
		module.ctx.settingsChanged();
	};

	const styleRow = (style: NoteStyle): SettingDefinition => ({
		name: style.name,
		id: `note-styles-style-${style.name}`,
		desc: summary(style),
		aliases: ["note style"],
		render: (setting: Setting) =>
			addRowActions(setting, {
				edit: () => new NoteStyleModal(module, style).open(),
				duplicate: () => {
					settings().styles.push({ name: freeName(settings(), `${style.name} copy`), values: { ...style.values } });
					void changed();
				},
				export: () => void module.exportStyles([style], style.name),
				delete: {
					app,
					name: style.name,
					detail: "Notes that name it keep their property, and show the theme's style until you make a style of that name again.",
					run: () => {
						const all = settings();
						all.styles = all.styles.filter((s) => s !== style);
						void changed();
					},
				},
			}),
	});

	return [
		...(settings().styles.length
			? settings().styles.map(styleRow)
			: [emptyRow("note-styles-empty", "No note styles yet.")]),

		heading("Which notes"),
		{
			name: "Default style",
			id: "note-styles-default",
			desc: "For every note no property or rule gives a style to.",
			render: (setting: Setting) => {
				setting.addDropdown((dropdown) => {
					dropdown.addOption("", "None: the theme's style");
					for (const style of settings().styles) dropdown.addOption(style.name, style.name);
					dropdown.setValue(settings().defaultStyle).onChange((v) => {
						settings().defaultStyle = v;
						void changed();
					});
				});
			},
		},
		{
			name: "By tag",
			id: "note-styles-tags",
			desc: "One line each: a tag, a colon, a style. #recipe: Kitchen. The first that matches wins, and a tag covers its nested tags.",
			render: (setting: Setting) => rulesArea(setting, "tags", "#recipe: Kitchen"),
		},
		{
			name: "By folder",
			id: "note-styles-folders",
			desc: "One line each: a folder, a colon, a style. History/Wars: Old map. Tag rules come first.",
			render: (setting: Setting) => rulesArea(setting, "folders", "History: Parchment"),
		},
		{
			name: "Leave notes with a layout alone",
			id: "note-styles-layouts",
			desc: "A note holding an Anvil-Layouts layout keeps its layout's style, unless its own property names a style.",
			render: (setting: Setting) => {
				setting.addToggle((toggle) =>
					toggle.setValue(settings().leaveLayouts).onChange((on) => {
						settings().leaveLayouts = on;
						void changed();
					})
				);
			},
		},
	];

	function rulesArea(setting: Setting, kind: "tags" | "folders", placeholder: string): void {
		const key = kind === "tags" ? "tagRules" : "folderRules";
		setting.addTextArea((area) => {
			area.setPlaceholder(placeholder).setValue(rulesText(settings()[key]));
			area.inputEl.rows = 3;
			area.onChange((v) => {
				settings()[key] = parseRules(v, kind === "tags");
				void module.ctx.save().then(() => module.refresh());
			});
		});
	}
}

/** What a style sets, in a few words. */
function summary(style: NoteStyle): string {
	const n = Object.keys(style.values).length;
	return n === 0 ? "Sets nothing yet." : `Sets ${plural(n, "thing")}.`;
}
