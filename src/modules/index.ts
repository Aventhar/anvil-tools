/**
 * The modules Anvil-Tools offers. Each is switched on by the user, and runs as a
 * Component of the plugin while it is: switching it off unloads it, and everything
 * it registered goes with it, so a module that is off costs nothing.
 *
 * Adding a module: a file in this folder, an entry in MODULES, its settings in
 * AnvilToolsData, and its id in anvil-kit's TOOLS_MODULES if other plugins may ask
 * about it.
 */

import { renameProperty } from "../property-names";
import { Component, Notice, Setting, SettingDefinition } from "obsidian";
import { TOOLS_MODULES } from "../kit";
import { AnvilToolsData } from "../settings";
import {
	FoldPropertiesModule,
	FoldSettings,
	FoldView,
	formatPropertyRules,
	parseFolders,
	parsePropertyRules,
	parseTags,
} from "./fold-properties";
import { ConfirmModal, ObsidianTrashModule, TrashModal, dayCountFrom } from "./obsidian-trash";
import {
	DEFAULT_DICTIONARY_NAME,
	MAX_BACKUPS,
	SpellcheckDictionaryModule,
	backupCountFrom,
	defaultDictionaryNote,
	dictionaryNotePath,
	joinNotePath,
	splitNotePath,
} from "./spellcheck-dictionary";
import { ANVIL_SUBFOLDERS, DEFAULT_ANVIL_FOLDER, ToolContext, anvilFolder, anvilSubfolder } from "./context";
import { FontsModule, familiesOf } from "./fonts";
import { FontEditModal, chooseFiles, importFontFiles } from "../fonts/font-import";
import { FontExportModal } from "../fonts/export-modal";
import { describeFace } from "../fonts/font-files";
import { fontLabel } from "../kit";
import { StyledSymbolsModule } from "./styled-symbols";
import { NoteDefaultViewModule } from "./note-default-view";
import { TabTidyModule } from "./tab-tidy";
import { VaultBackupModule } from "./vault-backup";
import { BackupSchedule, MAX_KEPT, VaultBackupSettings, keepCountFrom, parseSkipFolders } from "../backup/rules";
import { HiddenPropertiesModule, HiddenPropertiesSettings, parsePropertyNames } from "./hidden-properties";
import { BaseStylesModule } from "./base-styles";
import { baseStyleRows } from "./base-styles-rows";
import { NoteStylesModule } from "./note-styles";
import { noteStyleRows } from "../notestyles/rows";
import { NoteStyleModal } from "../notestyles/style-modal";
import { chooseNoteStyle, editNoteStyle } from "../notestyles/commands";
import { renderSymbol } from "../symbols/display";
import { emojiName, iconName } from "../kit";
import { SymbolRuleModal } from "../symbols/rule-modal";
import { SymbolRule, characterCode, newRule } from "../symbols/rules";

/** One setting a module adds under its switch, read from and written to the data. */
export interface ModuleControl {
	get(data: AnvilToolsData): unknown;
	set(data: AnvilToolsData, value: unknown): void;
	/** Called after a change, with the module's running component and the data as it was. */
	changed?(component: Component, before: AnvilToolsData): void;
}

/**
 * Settings shown together. A module's first section sits under its switch; the rest
 * follow as groups of their own, with their heading. All are shown while it is on.
 */
export interface SettingSection {
	heading?: string;
	items: SettingDefinition[];
}

export interface ToolModule {
	id: string;
	name: string;
	/** What it does, for the settings tab: one or two sentences. */
	description: string;
	/** Can't work on phones and tablets: its settings say "Desktop only". */
	desktopOnly?: boolean;
	create(ctx: ToolContext): Component;
	/** Settings shown while the module is on. Keys are module-prefixed. */
	settings: SettingSection[];
	controls: Record<string, ModuleControl>;
	/** Commands, offered in the palette while the module is on. Ids are module-prefixed. */
	commands?: ModuleCommand[];
	/**
	 * Rows that change with what the module holds, drawn after its buttons, such as a
	 * list of fonts. Given the module's running component.
	 */
	rows?(component: Component): SettingDefinition[];
	/** Rows drawn first, above the module's settings, such as where its files go. */
	leadRows?(component: Component): SettingDefinition[];
}

/** A running module that keeps files in the Anvil folder, and moves them when it moves. */
export interface FollowsAnvilFolder {
	anvilFolderMoved(fromRoot: string): void;
}

export function followsAnvilFolder(component: Component): component is Component & FollowsAnvilFolder {
	return typeof (component as Partial<FollowsAnvilFolder>).anvilFolderMoved === "function";
}

/** Settings for the whole plugin, shown above the modules. */
export const GENERAL_CONTROLS: Record<string, ModuleControl> = {
	"general.folder": {
		get: (data) => data.folder,
		set: (data, value) => {
			const folder = typeof value === "string" ? value.trim().replace(/^\/+|\/+$/g, "") : "";
			data.folder = folder || DEFAULT_ANVIL_FOLDER;
		},
	},
};

export interface ModuleCommand {
	id: string;
	name: string;
	/** Given the module's running component. */
	run(component: Component): void;
	/** Also shown as a button in the module's settings, under this name and description. */
	button?: { name: string; desc: string };
}

function sortedByName(modules: ToolModule[]): ToolModule[] {
	return [...modules].sort((a, b) => a.name.localeCompare(b.name));
}

/** A command that runs on the dictionary module, when that's what is running. */
const onDictionary = (
	id: string,
	name: string,
	run: (module: SpellcheckDictionaryModule) => unknown,
	button?: ModuleCommand["button"]
): ModuleCommand => ({
	id,
	name,
	button,
	run: (component) => {
		if (component instanceof SpellcheckDictionaryModule) void run(component);
	},
});

/** A text setting holding a list, read and written through a parser. */
function listControl(field: "folders" | "skipFolders" | "tags" | "skipTags", parse: (text: string) => string[]): ModuleControl {
	return {
		get: (data) => data.foldProperties[field].join(", "),
		set: (data, value) => {
			data.foldProperties[field] = parse(typeof value === "string" ? value : "");
		},
	};
}

/** A text setting holding property rules, typed as "name" or "name: value". */
function ruleControl(field: "properties" | "skipProperties"): ModuleControl {
	return {
		get: (data) => formatPropertyRules(data.foldProperties[field]),
		set: (data, value) => {
			data.foldProperties[field] = parsePropertyRules(typeof value === "string" ? value : "");
		},
	};
}

/** A command that runs on the trash module, when that's what is running. */
const onTrash = (
	id: string,
	name: string,
	run: (module: ObsidianTrashModule) => unknown,
	button?: ModuleCommand["button"]
): ModuleCommand => ({
	id,
	name,
	button,
	run: (component) => {
		if (component instanceof ObsidianTrashModule) void run(component);
	},
});

/** Asks, then empties the trash and says how much went. */
function emptyTrash(module: ObsidianTrashModule): void {
	new ConfirmModal(
		module.app,
		"Empty the trash?",
		"Everything in Obsidian's trash is deleted for good. It can't be restored afterward.",
		"Empty trash",
		async () => {
			const count = await module.empty();
			new Notice(`Anvil-Tools: ${count} ${count === 1 ? "item" : "items"} deleted from the trash.`);
		}
	).open();
}

/** After the dictionary note's place changes: the module moves it there. */
const movesNote = (component: Component, before: AnvilToolsData): void => {
	if (component instanceof SpellcheckDictionaryModule) {
		component.noteMoved(dictionaryNotePath(before.dictionary, anvilFolder(before)));
	}
};

/**
 * Saves the note's path from a folder and name. The default place is saved as empty,
 * so the note keeps following the Anvil folder.
 */
function setNotePath(data: AnvilToolsData, folder: string, name: string): void {
	const path = joinNotePath(folder, name);
	data.dictionary.notePath = path === defaultDictionaryNote(anvilFolder(data)) ? "" : path;
}

const currentNote = (data: AnvilToolsData): { folder: string; name: string } =>
	splitNotePath(dictionaryNotePath(data.dictionary, anvilFolder(data)));

/** A command that runs on the fonts module, when that's what is running. */
const onFonts = (
	id: string,
	name: string,
	run: (module: FontsModule) => unknown,
	button?: ModuleCommand["button"]
): ModuleCommand => ({
	id,
	name,
	button,
	run: (component) => {
		if (component instanceof FontsModule) void run(component);
	},
});

/** Picks a font package and imports it, saying what came in and what didn't. */
async function importPackage(fonts: FontsModule): Promise<void> {
	const [file] = await chooseFiles(activeDocument, ".zip", false);
	if (!file) return;
	try {
		const result = await fonts.importPackage(await file.arrayBuffer());
		const parts: string[] = [];
		parts.push(result.added.length ? `Added ${result.added.join(", ")}.` : "No new fonts.");
		if (result.alreadyHad) parts.push(`${result.alreadyHad} already installed.`);
		if (result.conflicts.length) {
			parts.push(`Not imported, since a different font has the same name here: ${result.conflicts.join(", ")}.`);
		}
		if (result.unusable.length) parts.push(`Not fonts Obsidian can use: ${result.unusable.join(", ")}.`);
		new Notice(`Anvil-Tools: ${parts.join(" ")}`, 10000);
	} catch (error) {
		new Notice(`Anvil-Tools: ${error instanceof Error ? error.message : String(error)}`);
	}
}

/** One row per family, drawn in its own font, with Edit and Delete. */
function fontRows(component: Component): SettingDefinition[] {
	if (!(component instanceof FontsModule)) return [];
	const fonts = component;
	const families = familiesOf(fonts.entries());
	if (families.length === 0) {
		return [
			{
				name: "No fonts imported yet.",
				id: "fonts-empty",
				searchable: false,
				render: (setting: Setting) => setting.settingEl.addClass("at-font-empty"),
			},
		];
	}
	return families.map(({ family, faces }) => {
		const missing = faces.filter((f) => fonts.library.isMissing(f.path));
		const restricted = faces.some((f) => f.embedding === "restricted");
		return {
			name: family,
			id: `fonts-family-${family}`,
			desc: createFragment((frag) => {
				frag.appendText(
					faces
						.slice()
						.sort((a, b) => a.weight.localeCompare(b.weight) || a.style.localeCompare(b.style))
						.map(describeFace)
						.join(", ")
				);
				if (restricted) {
					frag.createDiv({ cls: "at-font-warning", text: "Its license restricts sharing: it starts unchecked when exporting." });
				}
				if (missing.length > 0) {
					frag.createDiv({ cls: "at-font-warning", text: `File not found: ${missing.map((f) => f.path).join(", ")}` });
				}
			}),
			render: (setting: Setting) => {
				setting.nameEl.addClass("at-font-family-name");
				setting.nameEl.style.fontFamily = `"${family}"`;
				setting.addButton((btn) =>
					btn
						.setButtonText("Edit…")
						.setTooltip("Correct the name, weight or style of this family's files")
						.onClick(() => new FontEditModal(fonts.app, fonts, faces, () => {}).open())
				);
				setting.addButton((btn) =>
					btn
						.setButtonText("Delete")
						.setDestructive()
						.onClick(() =>
							new ConfirmModal(
								fonts.app,
								`Delete ${family}?`,
								`Its ${faces.length === 1 ? "file goes" : `${faces.length} files go`} the way of any deleted file, ` +
									"and anything using it falls back to another font.",
								"Delete",
								() => fonts.removeFamily(family)
							).open()
						)
				);
			},
		};
	});
}

/** A dropdown setting, which keeps the saved value only if it is one of the choices. */
function choiceControl<F extends "view">(field: F, choices: Record<FoldSettings[F], string>): ModuleControl {
	return {
		get: (data) => data.foldProperties[field],
		set: (data, value) => {
			if (typeof value === "string" && Object.prototype.hasOwnProperty.call(choices, value)) {
				data.foldProperties[field] = value as FoldSettings[F];
			}
		},
	};
}

const VIEW_CHOICES: Record<FoldView, string> = {
	both: "Reading and editing",
	reading: "Reading view only",
	editing: "Editing view only",
};

/** Opens the form for a new symbol rule. */
function addSymbol(module: StyledSymbolsModule): void {
	new SymbolRuleModal(module, newRule(`rule-${Date.now().toString(36)}`), true).open();
}

/** Picks a zip of pictures and unpacks it under Vectors, or Raster for raster pictures. */
async function importIconLibrary(module: StyledSymbolsModule): Promise<void> {
	const [file] = await chooseFiles(activeDocument, ".zip", false);
	if (!file) return;
	const working = new Notice(`Anvil-Tools: unpacking ${file.name}…`, 0);
	try {
		const { folder, pictures, skipped } = await module.importIconLibrary(file.name, await file.arrayBuffer());
		const already = skipped ? ` ${skipped} were there already.` : "";
		new Notice(
			pictures + skipped === 0
				? `Anvil-Tools: ${file.name} has no pictures in it: SVG, PNG, JPEG, GIF, WebP, AVIF or BMP files.`
				: `Anvil-Tools: ${pictures} ${pictures === 1 ? "picture" : "pictures"} saved to ${folder}.${already}`
		);
	} catch (error) {
		new Notice(`Anvil-Tools: ${error instanceof Error ? error.message : String(error)}`);
	} finally {
		working.hide();
	}
}

/** What a rule shows, in words, for its row in settings. */
function describeRule(rule: SymbolRule): string {
	const parts: string[] = [];
	if (rule.source === "character") parts.push(`Character ${characterCode(rule.show)}`);
	if (rule.source === "emoji") parts.push(`Emoji: ${emojiName(rule.show) || characterCode(rule.show)}`);
	if (rule.source === "icon") parts.push(`Icon: ${iconName(rule.show)}`);
	if (rule.source === "svg") parts.push(`Picture: ${rule.show}`);
	if (rule.source === "text") parts.push("The text, restyled");
	if (rule.font && (rule.source === "character" || rule.source === "text")) parts.push(fontLabel(rule.font));
	if (rule.replace) parts.push("replaced as you type");
	return parts.join(" · ");
}

/** One row per rule: what it matches, what it shows, with Edit and Delete. */
function symbolRows(component: Component): SettingDefinition[] {
	if (!(component instanceof StyledSymbolsModule)) return [];
	const module = component;
	const rules = [...module.rules()].sort((a, b) => a.match.localeCompare(b.match));
	if (rules.length === 0) {
		return [
			{
				name: "No glyphs yet.",
				id: "symbols-empty",
				searchable: false,
				render: (setting: Setting) => setting.settingEl.addClass("at-font-empty"),
			},
		];
	}
	return rules.map((rule) => ({
		name: rule.match,
		id: `symbols-rule-${rule.id}`,
		desc: describeRule(rule),
		render: (setting: Setting) => {
			setting.nameEl.addClass("at-symbol-rule-match");
			setting.controlEl.createSpan({ cls: "at-symbol-rule-preview" }).append(
				renderSymbol(rule, rule.replace ? rule.show : rule.match, module.resourceUrl)
			);
			setting.addButton((btn) =>
				btn.setButtonText("Edit…").onClick(() => new SymbolRuleModal(module, rule, false).open())
			);
			setting.addButton((btn) =>
				btn
					.setButtonText("Delete")
					.setDestructive()
					.onClick(() =>
						new ConfirmModal(
							module.app,
							`Delete the glyph for ${rule.match}?`,
							rule.replace
								? "Characters it already wrote into notes stay there, unstyled."
								: "Notes keep the text as typed; it's just no longer shown as a glyph.",
							"Delete",
							() => module.deleteRule(rule.id)
						).open()
					)
			);
		},
	}));
}

/** A hidden properties on/off setting. */
function hiddenToggle(field: keyof Omit<HiddenPropertiesSettings, "names">): ModuleControl {
	return {
		get: (data) => data.hiddenProperties[field],
		set: (data, value) => {
			data.hiddenProperties[field] = value === true;
		},
	};
}

/** A command that runs on the note view module, when that's what is running. */
const onNoteView = (id: string, name: string, run: (module: NoteDefaultViewModule) => unknown): ModuleCommand => ({
	id,
	name,
	run: (component) => {
		if (component instanceof NoteDefaultViewModule) void run(component);
	},
});

/** A note view setting holding a list of folders or tags. */
function viewListControl(
	field: "readingFolders" | "readingTags" | "editingFolders" | "editingTags",
	parse: (text: string) => string[]
): ModuleControl {
	return {
		get: (data) => data.noteView[field].join(", "),
		set: (data, value) => {
			data.noteView[field] = parse(typeof value === "string" ? value : "");
		},
	};
}

/** A note view on/off setting. */
function viewToggle(field: "overrideOn" | "leaveNewAlone" | "lockOn"): ModuleControl {
	return {
		get: (data) => data.noteView[field],
		set: (data, value) => {
			data.noteView[field] = value === true;
		},
	};
}

/** A note view property name, back to its default when cleared. */
function viewPropertyName(field: "overrideProperty" | "lockProperty"): ModuleControl {
	const which = field === "lockProperty" ? "lock" : "view";
	return {
		get: (data) => data.noteView[field],
		// The name it had is kept and still read: notes that use it aren't left behind.
		set: (data, value) => renameProperty(data, which, value),
	};
}

/** A vault backup on/off setting. */
function backupToggle(field: keyof Pick<VaultBackupSettings, "includeConfig" | "skipTrash">): ModuleControl {
	return {
		get: (data) => data.vaultBackup[field],
		set: (data, value) => {
			data.vaultBackup[field] = value === true;
		},
	};
}

const SCHEDULE_CHOICES: Record<BackupSchedule, string> = {
	manual: "On demand",
	startup: "When Obsidian starts",
	daily: "Once a day",
	"6h": "Every 6 hours",
};

/** The backup folder, on this device: first, as everything else is about what goes in it. */
function backupFolderRows(component: Component): SettingDefinition[] {
	if (!(component instanceof VaultBackupModule)) return [];
	const module = component;
	if (!module.available) {
		return [{ name: "Not available here", id: "vault-backup-unavailable", desc: "Vault backup works on desktop only.", searchable: false }];
	}
	return [
		{
			name: "Backup folder",
			id: "vault-backup-folder",
			desc: createFragment((frag) => {
				frag.createEl("code", { text: module.folder() ?? "" });
				frag.appendText(
					module.usesDefaultFolder()
						? " (the folder this vault is in). Set for this device only."
						: " Set for this device only."
				);
			}),
			render: (setting: Setting) => {
				setting.addButton((btn) =>
					btn.setButtonText("Choose…").onClick(async () => {
						if (await module.chooseFolder()) module.settingsChanged();
					})
				);
				if (!module.usesDefaultFolder()) {
					setting.addButton((btn) =>
						btn.setButtonText("Use the vault's folder").onClick(() => {
							module.useDefaultFolder();
							module.settingsChanged();
						})
					);
				}
				setting.addButton((btn) => btn.setButtonText("Show").onClick(() => void module.showBackups()));
			},
		},
	];
}

/** When the last backup was made, under Back up now. */
function backupRows(component: Component): SettingDefinition[] {
	if (!(component instanceof VaultBackupModule) || !component.available) return [];
	const last = component.lastBackupAt();
	return [
		{
			name: "Last backup",
			id: "vault-backup-last",
			desc: last ? new Date(last).toLocaleString() : "None yet on this device.",
			searchable: false,
		},
	];
}

/** Every module, in alphabetical order by name: the order settings list them in. */
export const MODULES: ToolModule[] = sortedByName([
	{
		id: TOOLS_MODULES.foldProperties,
		name: "Fold properties",
		description:
			"A note opens with its properties folded, so the note is what you see first. " +
			"Click Properties to unfold them; they stay open until you open the note again.",
		create: (ctx) => new FoldPropertiesModule(ctx.app, () => ctx.data().foldProperties),
		settings: [
			{
				items: [
					{
						name: "Fold in",
						desc: "The view a note opens in. Switching views afterward changes nothing.",
						control: { type: "dropdown", key: "fold-properties.view", options: VIEW_CHOICES },
					},
				],
			},
			{
				heading: "By folder and tag",
				items: [
					{
						name: "Only in these folders",
						desc: "Folder paths, separated by commas. Subfolders count too. Empty folds everywhere.",
						control: { type: "text", key: "fold-properties.folders", placeholder: "Projects, Journal/2026" },
					},
					{
						name: "Never in these folders",
						desc: "Folders, and their subfolders, whose notes always open unfolded.",
						control: { type: "text", key: "fold-properties.skipFolders", placeholder: "Templates, Daily" },
					},
					{
						name: "Only with these tags",
						desc: "Tags, separated by commas. Nested tags count too: project covers project/active. Empty folds any note.",
						control: { type: "text", key: "fold-properties.tags", placeholder: "recipe, character" },
					},
					{
						name: "Never with these tags",
						desc: "Notes with one of these tags, or one nested under it, always open unfolded.",
						control: { type: "text", key: "fold-properties.skipTags", placeholder: "draft" },
					},
				],
			},
			{
				heading: "By property",
				items: [
					{
						name: "Only with these properties",
						desc:
							"Property names, separated by commas. Add a value to match it too: type: character. " +
							"A list matches if any of its items does. Empty folds any note.",
						control: { type: "text", key: "fold-properties.properties", placeholder: "type: character, cover" },
					},
					{
						name: "Never with these properties",
						desc: "Notes with one of these, by name or name: value, always open unfolded.",
						control: { type: "text", key: "fold-properties.skipProperties", placeholder: "status: draft" },
					},
					{
						name: "Only with at least this many properties",
						desc: "A note with only a property or two can show them; one with many is folded.",
						control: { type: "number", key: "fold-properties.minProperties", min: 1 },
					},
				],
			},
			{
				heading: "By the note itself",
				items: [
					{
						name: "Let a note decide with a property",
						desc:
							"A note whose property below is true always folds, and one whose property is " +
							"false always opens unfolded, whatever the other settings say.",
						control: { type: "toggle", key: "fold-properties.overrideOn" },
					},
					{
						name: "Property that decides",
						desc: "Its name. The value can also be yes or no.",
						control: { type: "text", key: "fold-properties.overrideProperty", placeholder: "fold-properties" },
					},
					{
						name: "Leave new notes open",
						desc: "A note made in the last minute opens with its properties showing, ready to fill in.",
						control: { type: "toggle", key: "fold-properties.leaveNewOpen" },
					},
					{
						name: "Leave notes with a layout open",
						desc: "Notes with an Anvil-Layouts layout block open with their properties showing.",
						control: { type: "toggle", key: "fold-properties.leaveLayoutsOpen" },
					},
				],
			},
		],
		controls: {
			"fold-properties.folders": listControl("folders", parseFolders),
			"fold-properties.skipFolders": listControl("skipFolders", parseFolders),
			"fold-properties.tags": listControl("tags", parseTags),
			"fold-properties.skipTags": listControl("skipTags", parseTags),
			"fold-properties.properties": ruleControl("properties"),
			"fold-properties.skipProperties": ruleControl("skipProperties"),
			"fold-properties.overrideOn": {
				get: (data) => data.foldProperties.overrideOn,
				set: (data, value) => {
					data.foldProperties.overrideOn = value === true;
				},
			},
			"fold-properties.overrideProperty": {
				get: (data) => data.foldProperties.overrideProperty,
				// Empty falls back to the prefix and its name; switching it off is the toggle's job.
				set: (data, value) => renameProperty(data, "fold", value),
			},
			"fold-properties.minProperties": {
				get: (data) => data.foldProperties.minProperties,
				set: (data, value) => {
					const n = Math.floor(Number(value));
					data.foldProperties.minProperties = Number.isFinite(n) && n >= 1 ? n : 1;
				},
			},
			"fold-properties.leaveNewOpen": {
				get: (data) => data.foldProperties.leaveNewOpen,
				set: (data, value) => {
					data.foldProperties.leaveNewOpen = value === true;
				},
			},
			"fold-properties.leaveLayoutsOpen": {
				get: (data) => data.foldProperties.leaveLayoutsOpen,
				set: (data, value) => {
					data.foldProperties.leaveLayoutsOpen = value === true;
				},
			},
			"fold-properties.view": choiceControl("view", VIEW_CHOICES),
		},
	},
	{
		id: "hidden-properties",
		name: "Hidden properties",
		description:
			"Hides properties you choose from the properties panel. They stay in the note and work as " +
			"before; only their rows are out of sight. Source mode still shows them, as typed.",
		create: (ctx) => new HiddenPropertiesModule(ctx),
		settings: [
			{
				items: [
					{
						name: "Properties to hide",
						desc: "Property names, separated by commas. Capitals don't matter.",
						control: { type: "text", key: "hidden-properties.names", placeholder: "cssclasses, aliases" },
					},
					{
						name: "Hide the properties other tools read",
						desc:
							"While Fold properties and Note view are on, the properties they read from a note " +
							"(fold-properties, default-view, locked, unless renamed) are hidden too.",
						control: { type: "toggle", key: "hidden-properties.hideToolProperties" },
					},
					{
						name: "Still show them in the Properties sidebar",
						desc: "The sidebar view of the note's properties shows every one, so hidden ones can still be edited there.",
						control: { type: "toggle", key: "hidden-properties.showInSidebar" },
					},
					{
						name: "Hide the panel when all its properties are hidden",
						desc: "A note whose every property is hidden shows no properties panel at all.",
						control: { type: "toggle", key: "hidden-properties.hideEmptyPanel" },
					},
				],
			},
		],
		controls: {
			"hidden-properties.names": {
				get: (data) => data.hiddenProperties.names.join(", "),
				set: (data, value) => {
					data.hiddenProperties.names = parsePropertyNames(typeof value === "string" ? value : "");
				},
			},
			"hidden-properties.hideToolProperties": hiddenToggle("hideToolProperties"),
			"hidden-properties.showInSidebar": hiddenToggle("showInSidebar"),
			"hidden-properties.hideEmptyPanel": hiddenToggle("hideEmptyPanel"),
		},
		commands: [
			{
				id: "toggle",
				name: "Show or hide hidden properties",
				button: {
					name: "Show hidden properties",
					desc: "Shows them, faded, until you press it or run the command again. Handy for editing one.",
				},
				run: (component) => {
					if (!(component instanceof HiddenPropertiesModule)) return;
					component.toggleShowing();
					new Notice(component.isShowing ? "Hidden properties are showing." : "Hidden properties are hidden again.");
				},
			},
		],
	},
	{
		id: "base-styles",
		name: "Base styles",
		description:
			"Styles the table view of every base: the header row, the rows, and every other row, each " +
			"with its own font, size and colors. Anything left empty keeps the theme's look.",
		create: (ctx) => new BaseStylesModule(ctx),
		settings: [],
		controls: {},
		rows: baseStyleRows,
	},
	{
		id: "note-styles",
		name: "Note styles",
		description:
			"Styles you make and name, for notes without a layout: the background, a picture behind the note or a page with a border, " +
			"the text, headings, quotes, lists, tables and properties. A note gets one by its property, its tags, its folder or the default.",
		create: (ctx) => new NoteStylesModule(ctx),
		settings: [],
		controls: {},
		rows: noteStyleRows,
		commands: [
			{
				id: "choose",
				name: "Choose this note's style",
				run: (component) => {
					if (component instanceof NoteStylesModule) chooseNoteStyle(component);
				},
			},
			{
				id: "edit",
				name: "Edit this note's style",
				run: (component) => {
					if (component instanceof NoteStylesModule) void editNoteStyle(component);
				},
			},
			{
				id: "new",
				name: "New note style",
				run: (component) => {
					if (component instanceof NoteStylesModule) new NoteStyleModal(component, null).open();
				},
			},
		],
	},
	{
		id: "spellcheck-dictionary",
		name: "Spelling list",
		desktopOnly: true,
		description:
			"Keeps the words you add to Obsidian's spell-check dictionary in a note in this vault, " +
			"the spelling list, so they go wherever the vault goes, Sync included, and can be edited there. " +
			"Phones and tablets don't let plugins reach the dictionary.",
		create: (ctx) =>
			new SpellcheckDictionaryModule(
				ctx.app,
				() => ctx.data().dictionary,
				() => defaultDictionaryNote(anvilFolder(ctx.data())),
				() => anvilSubfolder(ctx.data(), "backups")
			),
		settings: [
			{
				items: [
					{
						name: "Keep in step automatically",
						desc:
							"A word added in Obsidian is written to the note within half a minute, and a word " +
							"added to or deleted from the note, here or on another device, is added to or " +
							"removed from the dictionary. Off, use the commands instead.",
						control: { type: "toggle", key: "spellcheck-dictionary.auto" },
					},
				],
			},
			{
				heading: "The note",
				items: [
					{
						name: "Folder",
						desc:
							"The folder the spelling list is kept in. Changing it moves the note; its backups stay in Backups. " +
							"Left as it is, it follows the Anvil folder.",
						control: {
							type: "folder",
							key: "spellcheck-dictionary.folder",
							placeholder: `${DEFAULT_ANVIL_FOLDER}/${ANVIL_SUBFOLDERS.dictionary}`,
							includeRoot: true,
						},
					},
					{
						name: "Note name",
						desc: "Changing it renames the note and its backups. Made when first needed.",
						control: {
							type: "text",
							key: "spellcheck-dictionary.noteName",
							placeholder: DEFAULT_DICTIONARY_NAME,
						},
					},
					{
						name: "Backups to keep",
						desc:
							"Before the note changes, its old list is kept in the Backups folder under the Anvil folder, " +
							"named after it with -bak01 added, the one before as -bak02, and so on; the oldest past " +
							"this number goes to the trash. 0 keeps none.",
						control: { type: "number", key: "spellcheck-dictionary.backups", min: 0, max: MAX_BACKUPS },
					},
				],
			},
		],
		controls: {
			"spellcheck-dictionary.folder": {
				get: (data) => currentNote(data).folder,
				set: (data, value) => setNotePath(data, typeof value === "string" ? value : "", currentNote(data).name),
				changed: movesNote,
			},
			"spellcheck-dictionary.noteName": {
				get: (data) => currentNote(data).name,
				set: (data, value) => setNotePath(data, currentNote(data).folder, typeof value === "string" ? value : ""),
				changed: movesNote,
			},
			"spellcheck-dictionary.backups": {
				get: (data) => data.dictionary.backups,
				set: (data, value) => {
					data.dictionary.backups = backupCountFrom(value);
				},
			},
			"spellcheck-dictionary.auto": {
				get: (data) => data.dictionary.auto,
				set: (data, value) => {
					data.dictionary.auto = value === true;
				},
			},
		},
		commands: [
			onDictionary("sync", "Bring the spell-check dictionary and the spelling list into step", (m) => m.sync(true)),
			onDictionary("save", "Save the spell-check dictionary to the spelling list", (m) => m.saveToNote(), {
				name: "Save to the spelling list",
				desc: "Writes the dictionary's words to the spelling list, replacing what it held. Works with the automatic setting on or off.",
			}),
			onDictionary("add", "Add the words in the spelling list to the spell-check dictionary", (m) => m.addFromNote(), {
				name: "Add from the spelling list",
				desc: "Adds the spelling list's words to the dictionary. Removes nothing.",
			}),
			onDictionary("open", "Open the spelling list", (m) => m.openNote()),
		],
	},
	{
		id: "note-default-view",
		name: "Note view",
		description:
			"Opens each note in the view that suits it: Reading view for notes you read, editing for " +
			"notes you write, chosen by folder, tag or the note's own property. A locked note opens in " +
			"Reading view and stays there until you unlock it.",
		create: (ctx) => new NoteDefaultViewModule(ctx.app, () => ctx.data().noteView),
		settings: [
			{
				heading: "By folder and tag",
				items: [
					{
						name: "Reading view in these folders",
						desc: "Folder paths, separated by commas. Subfolders count too.",
						control: { type: "text", key: "note-default-view.readingFolders", placeholder: "Reference, Archive" },
					},
					{
						name: "Reading view with these tags",
						desc: "Tags, separated by commas. Nested tags count too: recipe covers recipe/dessert.",
						control: { type: "text", key: "note-default-view.readingTags", placeholder: "recipe, reference" },
					},
					{
						name: "Editing view in these folders",
						desc: "These win over the Reading ones, so a Drafts folder inside a Reading folder still opens for editing.",
						control: { type: "text", key: "note-default-view.editingFolders", placeholder: "Reference/Drafts" },
					},
					{
						name: "Editing view with these tags",
						desc: "Notes with one of these tags, or one nested under it, open for editing.",
						control: { type: "text", key: "note-default-view.editingTags", placeholder: "draft" },
					},
				],
			},
			{
				heading: "By the note itself",
				items: [
					{
						name: "Let a note decide with a property",
						desc:
							"A note whose property below is reading, editing, source or live preview opens " +
							"that way, whatever the folder and tag settings say.",
						control: { type: "toggle", key: "note-default-view.overrideOn" },
					},
					{
						name: "Property that decides",
						desc: "Its name.",
						control: { type: "text", key: "note-default-view.overrideProperty", placeholder: "anv-default-view" },
					},
					{
						name: "Lock notes with a property",
						desc:
							"A note whose property below is true opens in Reading view, and switching it to " +
							"editing switches it back. The command Unlock this note until it's closed lets you edit " +
							"it until its tab shows another note. A guard against slips, not a protection: the file itself can still change.",
						control: { type: "toggle", key: "note-default-view.lockOn" },
					},
					{
						name: "Property that locks",
						desc: "Its name. The value can also be yes.",
						control: { type: "text", key: "note-default-view.lockProperty", placeholder: "anv-locked" },
					},
					{
						name: "Leave new notes alone",
						desc: "A note made in the last minute stays in the view it opened in, ready to write in.",
						control: { type: "toggle", key: "note-default-view.leaveNewAlone" },
					},
				],
			},
		],
		controls: {
			"note-default-view.readingFolders": viewListControl("readingFolders", parseFolders),
			"note-default-view.readingTags": viewListControl("readingTags", parseTags),
			"note-default-view.editingFolders": viewListControl("editingFolders", parseFolders),
			"note-default-view.editingTags": viewListControl("editingTags", parseTags),
			"note-default-view.leaveNewAlone": viewToggle("leaveNewAlone"),
			"note-default-view.overrideOn": viewToggle("overrideOn"),
			"note-default-view.overrideProperty": viewPropertyName("overrideProperty"),
			"note-default-view.lockOn": viewToggle("lockOn"),
			"note-default-view.lockProperty": viewPropertyName("lockProperty"),
		},
		commands: [
			onNoteView("lock", "Lock this note", (m) => m.lockActive()),
			onNoteView("unlock", "Unlock this note until it's closed", (m) => m.unlockActive()),
			onNoteView("remove-lock", "Remove this note's lock", (m) => m.removeLockActive()),
		],
	},
	{
		id: "tab-tidy",
		name: "Tab tidy",
		description:
			"One tab per note. Opening a note that's already open in another tab takes you to that tab " +
			"instead: the new tab closes, or goes back to the note it showed before.",
		create: (ctx) => new TabTidyModule(ctx.app, () => ctx.data().tabTidy),
		settings: [
			{
				items: [
					{
						name: "Allow the same note in a split",
						desc:
							"On, a note can be open once in each tab group, so it can sit beside itself in a split. " +
							"Off, it's open in one tab in all.",
						control: { type: "toggle", key: "tab-tidy.allowSplits" },
					},
				],
			},
		],
		controls: {
			"tab-tidy.allowSplits": {
				get: (data) => data.tabTidy.allowSplits,
				set: (data, value) => {
					data.tabTidy.allowSplits = value === true;
				},
			},
		},
		commands: [
			{
				id: "close-duplicates",
				name: "Close duplicate tabs",
				button: {
					name: "Close duplicate tabs",
					desc: "Closes every tab showing a note another tab already shows, keeping the one you're in.",
				},
				run: (component) => {
					if (component instanceof TabTidyModule) component.closeDuplicates();
				},
			},
		],
	},
	{
		id: "obsidian-trash",
		name: "Trash manager",
		description:
			"Shows what's in the vault's .trash folder, where deleted files go when Settings → Files " +
			"and links → Deleted files is Move to Obsidian trash, and restores or deletes it, item by " +
			"item or all at once. Files deleted while this is on can be restored to the folder they came from.",
		create: (ctx) => new ObsidianTrashModule(ctx.app, () => ctx.data().trash),
		settings: [
			{
				items: [
					{
						name: "Empty automatically after",
						desc:
							"Days an item stays in the trash before it is deleted for good. 0 never empties it. " +
							"For items trashed before this tool was on, days count from when it first saw them.",
						control: { type: "number", key: "obsidian-trash.emptyAfterDays", min: 0, max: 3650 },
					},
				],
			},
		],
		controls: {
			"obsidian-trash.emptyAfterDays": {
				get: (data) => data.trash.emptyAfterDays,
				set: (data, value) => {
					data.trash.emptyAfterDays = dayCountFrom(value);
				},
			},
		},
		commands: [
			onTrash("open", "Open Obsidian's trash", (m) => new TrashModal(m).open(), {
				name: "Open trash",
				desc: "See what's in the trash, and restore or delete it.",
			}),
			onTrash("empty", "Empty Obsidian's trash", emptyTrash, {
				name: "Empty now",
				desc: "Deletes everything in the trash for good, after asking.",
			}),
		],
	},
	{
		id: TOOLS_MODULES.fonts,
		name: "Import fonts",
		description:
			"Imports font files into the vault, so layouts, CSS snippets and themes can use them " +
			"on every device the vault goes to, and packs them into font packages to take to " +
			"another vault. Fonts are kept in the Fonts folder under the Anvil folder.",
		create: (ctx) => new FontsModule(ctx),
		settings: [],
		controls: {},
		commands: [
			onFonts("import", "Import fonts", (m) => importFontFiles(m, activeDocument, () => {}), {
				name: "Import fonts",
				desc: "Choose .woff2, .woff, .ttf or .otf files. You can check each one's name, weight and style before it is saved.",
			}),
			onFonts("import-package", "Import a font package", importPackage, {
				name: "Import a font package",
				desc: "A zip made by Export fonts, or any zip of font files. Fonts already here are skipped.",
			}),
			onFonts("export", "Export fonts", (m) => new FontExportModal(m).open(), {
				name: "Export fonts",
				desc: "Packs the families you choose into a zip, for another vault or another person.",
			}),
		],
		rows: fontRows,
	},
	{
		id: "styled-symbols",
		name: "Inline glyphs",
		description:
			"Shows short text you type, such as [2] or :react:, as a glyph: a character in a font " +
			"you choose, an emoji, an icon, a picture (SVG, PNG and more), or the text itself restyled. Notes keep the text " +
			"as typed unless a glyph is set to replace it as you type.",
		create: (ctx) => new StyledSymbolsModule(ctx),
		settings: [],
		controls: {},
		commands: [
			{
				id: "add",
				name: "Add an inline glyph",
				button: { name: "Add a glyph", desc: "Choose the text to match, and what it shows as." },
				run: (component) => {
					if (component instanceof StyledSymbolsModule) addSymbol(component);
				},
			},
			{
				id: "import-icons",
				name: "Import an icon library",
				button: {
					name: "Import an icon library",
					desc:
						"A zip of pictures, such as an icon set downloaded from its site. It's unpacked into a " +
						"folder of its own under the Anvil folder, its license beside it: in Vectors for SVG files, " +
						"in Raster for PNG, JPEG, GIF, WebP, AVIF or BMP files. Its pictures can then be chosen " +
						"on the glyph picker's Picture tab.",
				},
				run: (component) => {
					if (component instanceof StyledSymbolsModule) void importIconLibrary(component);
				},
			},
		],
		rows: symbolRows,
	},
	{
		id: "vault-backup",
		name: "Vault backup",
		desktopOnly: true,
		description:
			"Saves the whole vault as a zip in a folder outside it, by default the folder the vault " +
			"is in: notes, attachments and, if you like, Obsidian's settings and plugins. Unzip one " +
			"to get the vault back as it was. Phones and tablets don't let plugins write outside the vault.",
		create: (ctx) => new VaultBackupModule(ctx.app, () => ctx.data().vaultBackup, () => ctx.settingsChanged()),
		settings: [
			{
				items: [
					{
						name: "Back up automatically",
						desc:
							"On demand makes one only when you ask. Otherwise one is made on schedule, " +
							"and skipped when nothing in the vault has changed since the last.",
						control: { type: "dropdown", key: "vault-backup.schedule", options: SCHEDULE_CHOICES },
					},
					{
						name: "Backups to keep",
						desc: "Older backups of this vault in the folder go to the system trash. Other files there are never touched.",
						control: { type: "number", key: "vault-backup.keep", min: 1, max: MAX_KEPT },
					},
					{
						name: "Include Obsidian's settings",
						desc: "The settings folder: settings, hotkeys, plugins, themes and snippets, so a restored vault is set up as it was.",
						control: { type: "toggle", key: "vault-backup.includeConfig" },
					},
					{
						name: "Leave out Obsidian's trash",
						desc: "The .trash folder, where deleted files wait.",
						control: { type: "toggle", key: "vault-backup.skipTrash" },
					},
					{
						name: "Leave out these folders",
						desc: "Folder paths, separated by commas. Their subfolders are left out too.",
						control: { type: "text", key: "vault-backup.skipFolders", placeholder: "Archive/Videos" },
					},
				],
			},
		],
		controls: {
			"vault-backup.schedule": {
				get: (data) => data.vaultBackup.schedule,
				set: (data, value) => {
					if (typeof value === "string" && Object.prototype.hasOwnProperty.call(SCHEDULE_CHOICES, value)) {
						data.vaultBackup.schedule = value as BackupSchedule;
					}
				},
			},
			"vault-backup.keep": {
				get: (data) => data.vaultBackup.keep,
				set: (data, value) => {
					data.vaultBackup.keep = keepCountFrom(value);
				},
			},
			"vault-backup.includeConfig": backupToggle("includeConfig"),
			"vault-backup.skipTrash": backupToggle("skipTrash"),
			"vault-backup.skipFolders": {
				get: (data) => data.vaultBackup.skipFolders.join(", "),
				set: (data, value) => {
					data.vaultBackup.skipFolders = parseSkipFolders(typeof value === "string" ? value : "");
				},
			},
		},
		commands: [
			{
				id: "now",
				name: "Back up the vault now",
				button: { name: "Back up now", desc: "Makes a backup at once, whatever the schedule." },
				run: (component) => {
					if (component instanceof VaultBackupModule) void component.backUp();
				},
			},
			{
				id: "show",
				name: "Show vault backups",
				run: (component) => {
					if (component instanceof VaultBackupModule) void component.showBackups();
				},
			},
		],
		rows: backupRows,
		leadRows: backupFolderRows,
	},
]);
