/**
 * Note styles' settings: the styles, each to edit, copy, export or delete; making,
 * importing and exporting them; then which notes get which style: the default, rules
 * by tag and folder, notes with a layout, and the property a note names its own in.
 */

import { App, Component, FuzzySuggestModal, Modal, Notice, Setting, SettingDefinition, TFile } from "obsidian";
import { NoteStylesModule } from "../modules/note-styles";
import { renameProperty } from "../property-names";
import { NoteStyle, addImported, freeName, parseRules, readStylesFile, rulesText } from "./model";
import { NoteStyleModal } from "./style-modal";

const heading = (name: string): SettingDefinition => ({
	name,
	id: `note-styles-${name}`,
	searchable: false,
	render: (setting: Setting) => {
		setting.setHeading();
		setting.settingEl.addClass("at-module-section");
	},
});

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
		render: (setting: Setting) => {
			setting.addExtraButton((b) => b.setIcon("pencil").setTooltip("Edit").onClick(() => new NoteStyleModal(module, style).open()));
			setting.addExtraButton((b) =>
				b
					.setIcon("copy")
					.setTooltip("Make a copy")
					.onClick(() => {
						settings().styles.push({ name: freeName(settings(), `${style.name} copy`), values: { ...style.values } });
						void changed();
					})
			);
			setting.addExtraButton((b) =>
				b
					.setIcon("download")
					.setTooltip("Export")
					.onClick(() => void module.exportStyles([style], style.name))
			);
			setting.addExtraButton((b) =>
				b
					.setIcon("trash-2")
					.setTooltip("Delete")
					.onClick(() =>
						new ConfirmModal(app, `Delete ${style.name}?`, "Notes that name it keep their property, and look as the theme does until you make a style of that name again.", () => {
							const all = settings();
							all.styles = all.styles.filter((s) => s !== style);
							void changed();
						}).open()
					)
			);
		},
	});

	return [
		heading("Styles"),
		...settings().styles.map(styleRow),
		{
			name: settings().styles.length ? "More styles" : "No styles yet",
			id: "note-styles-add",
			desc: `Make one, or import styles exported from this vault or another. Exports go to the Anvil folder's Exports folder.`,
			searchable: false,
			render: (setting: Setting) => {
				setting.addButton((b) =>
					b
						.setButtonText("New style…")
						.setCta()
						.onClick(() => new NoteStyleModal(module, null).open())
				);
				setting.addButton((b) =>
					b.setButtonText("Import…").onClick(() =>
						new StylesFileModal(app, async (file) => {
							const read = readStylesFile(await app.vault.read(file));
							if ("problem" in read) {
								new Notice(read.problem);
								return;
							}
							const names = addImported(settings(), read.styles);
							await changed();
							new Notice(`Imported ${names.length === 1 ? `the style ${names[0]}` : `${names.length} styles: ${names.join(", ")}`}.`);
						}).open()
					)
				);
				if (settings().styles.length > 1) setting.addButton((b) => b.setButtonText("Export all").onClick(() => void module.exportStyles(settings().styles, "Note styles")));
			},
		},

		heading("Which notes"),
		{
			name: "Default style",
			id: "note-styles-default",
			desc: "For every note no property or rule gives a style to.",
			render: (setting: Setting) => {
				setting.addDropdown((dropdown) => {
					dropdown.addOption("", "None: the theme's look");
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
			desc: "A note holding an Anvil-Layouts layout keeps its layout's look, unless its own property names a style.",
			render: (setting: Setting) => {
				setting.addToggle((toggle) =>
					toggle.setValue(settings().leaveLayouts).onChange((on) => {
						settings().leaveLayouts = on;
						void changed();
					})
				);
			},
		},
		{
			name: "Property that names it",
			id: "note-styles-property",
			desc: "A note's own style, whatever the rules say: its name, or none for the theme's look. Notes that use a name this property had still work.",
			render: (setting: Setting) => {
				setting.addText((text) => {
					text.setPlaceholder(`${module.ctx.data().propertyPrefix}note-style`).setValue(settings().property);
					text.inputEl.addEventListener("blur", () => {
						renameProperty(module.ctx.data(), "style", text.getValue());
						void changed();
					});
				});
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
	return n === 0 ? "Sets nothing yet." : n === 1 ? "Sets 1 thing." : `Sets ${n} things.`;
}

/** Asks before something that can't be undone here. */
class ConfirmModal extends Modal {
	constructor(
		app: App,
		private question: string,
		private detail: string,
		private yes: () => void
	) {
		super(app);
	}

	onOpen(): void {
		this.titleEl.setText(this.question);
		this.contentEl.createEl("p", { text: this.detail });
		new Setting(this.contentEl)
			.addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()))
			.addButton((b) =>
				b
					.setButtonText("Delete")
					.setDestructive()
					.onClick(() => {
						this.close();
						this.yes();
					})
			);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

/** The vault's JSON files, to import styles from one. */
class StylesFileModal extends FuzzySuggestModal<TFile> {
	constructor(
		app: App,
		private onPick: (file: TFile) => void | Promise<void>
	) {
		super(app);
		this.setPlaceholder("Find a note styles file (.json)");
	}

	getItems(): TFile[] {
		return this.app.vault.getFiles().filter((f) => f.extension === "json" && !f.path.startsWith(this.app.vault.configDir));
	}

	getItemText(file: TFile): string {
		return file.path;
	}

	onChooseItem(file: TFile): void {
		void this.onPick(file);
	}
}
