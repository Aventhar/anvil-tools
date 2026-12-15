/**
 * The modules Anvil-Tools offers. Each is switched on by the user, and runs as a
 * Component of the plugin while it is: switching it off unloads it, and everything
 * it registered goes with it, so a module that is off costs nothing.
 *
 * Adding a module: a file in this folder, an entry in MODULES, its settings in
 * AnvilToolsData, and its id in anvil-kit's TOOLS_MODULES if other plugins may ask
 * about it.
 */

import { App, Component, Notice, SettingDefinition } from "obsidian";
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
	DEFAULT_DICTIONARY_NOTE,
	MAX_BACKUPS,
	SpellcheckDictionaryModule,
	backupCountFrom,
	joinNotePath,
	splitNotePath,
} from "./spellcheck-dictionary";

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
	create(app: App, data: () => AnvilToolsData): Component;
	/** Settings shown while the module is on. Keys are module-prefixed. */
	settings: SettingSection[];
	controls: Record<string, ModuleControl>;
	/** Commands, offered in the palette while the module is on. Ids are module-prefixed. */
	commands?: ModuleCommand[];
}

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
		"Everything in Obsidian's trash is deleted for good. It can't be restored afterwards.",
		"Empty trash",
		async () => {
			const count = await module.empty();
			new Notice(`Anvil-Tools: ${count} ${count === 1 ? "item" : "items"} deleted from the trash.`);
		}
	).open();
}

/** After the dictionary note's place changes: the module moves it there. */
const movesNote = (component: Component, before: AnvilToolsData): void => {
	if (component instanceof SpellcheckDictionaryModule) component.noteMoved(before.dictionary.notePath);
};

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

/** Every module, in alphabetical order by name: the order settings list them in. */
export const MODULES: ToolModule[] = sortedByName([
	{
		id: TOOLS_MODULES.foldProperties,
		name: "Fold properties on open",
		description:
			"A note opens with its properties folded, so the note is what you see first. " +
			"Click Properties to unfold them; they stay open until you open the note again.",
		create: (app, data) => new FoldPropertiesModule(app, () => data().foldProperties),
		settings: [
			{
				heading: "Where to fold",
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
				heading: "Which notes to fold",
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
			{
				heading: "When to fold",
				items: [
					{
						name: "Fold in",
						desc: "The view a note opens in. Switching views afterwards changes nothing.",
						control: { type: "dropdown", key: "fold-properties.view", options: VIEW_CHOICES },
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
				set: (data, value) => {
					// Empty falls back to the default name; switching it off is the toggle's job.
					const name = typeof value === "string" ? value.trim() : "";
					data.foldProperties.overrideProperty = name || "fold-properties";
				},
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
		id: "spellcheck-dictionary",
		name: "Spell-check dictionary",
		description:
			"Keeps the words you add to Obsidian's spell-check dictionary in a note in this " +
			"vault, so they go wherever the vault goes, Sync included, and can be edited there. " +
			"Desktop only: phones and tablets don't let plugins reach the dictionary.",
		create: (app, data) => new SpellcheckDictionaryModule(app, () => data().dictionary),
		settings: [
			{
				items: [
					{
						name: "Folder",
						desc: "The folder the dictionary note is kept in. Changing it moves the note and its backups.",
						control: {
							type: "folder",
							key: "spellcheck-dictionary.folder",
							placeholder: splitNotePath(DEFAULT_DICTIONARY_NOTE).folder,
							includeRoot: true,
						},
					},
					{
						name: "Note name",
						desc: "Changing it renames the note and its backups. Made when first needed.",
						control: {
							type: "text",
							key: "spellcheck-dictionary.noteName",
							placeholder: splitNotePath(DEFAULT_DICTIONARY_NOTE).name,
						},
					},
					{
						name: "Keep in step automatically",
						desc:
							"A word added in Obsidian is written to the note within half a minute, and a word " +
							"added to or deleted from the note, here or on another device, is added to or " +
							"removed from the dictionary. Off, use the commands instead.",
						control: { type: "toggle", key: "spellcheck-dictionary.auto" },
					},
					{
						name: "Backups to keep",
						desc:
							"Before the note changes, its old list is kept as a note named after it with -bak01 " +
							"added, the one before as -bak02, and so on; the oldest past this number goes to the trash. " +
							"0 keeps none.",
						control: { type: "number", key: "spellcheck-dictionary.backups", min: 0, max: MAX_BACKUPS },
					},
				],
			},
		],
		controls: {
			"spellcheck-dictionary.folder": {
				get: (data) => splitNotePath(data.dictionary.notePath).folder,
				set: (data, value) => {
					const { name } = splitNotePath(data.dictionary.notePath);
					data.dictionary.notePath = joinNotePath(typeof value === "string" ? value : "", name);
				},
				changed: movesNote,
			},
			"spellcheck-dictionary.noteName": {
				get: (data) => splitNotePath(data.dictionary.notePath).name,
				set: (data, value) => {
					const { folder } = splitNotePath(data.dictionary.notePath);
					data.dictionary.notePath = joinNotePath(folder, typeof value === "string" ? value : "");
				},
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
			onDictionary("sync", "Bring the spell-check dictionary and its note into step", (m) => m.sync(true)),
			onDictionary("save", "Save the spell-check dictionary to its note", (m) => m.saveToNote(), {
				name: "Export now",
				desc: "Writes the dictionary's words to the note, replacing its list. Works with the automatic setting on or off.",
			}),
			onDictionary("add", "Add the words in the dictionary note to the spell-check dictionary", (m) => m.addFromNote(), {
				name: "Import now",
				desc: "Adds the note's words to the dictionary. Removes nothing.",
			}),
			onDictionary("open", "Open the spell-check dictionary note", (m) => m.openNote()),
		],
	},
	{
		id: "obsidian-trash",
		name: "Obsidian trash",
		description:
			"Shows what's in the vault's .trash folder, where deleted files go when Settings → Files " +
			"and links → Deleted files is Move to Obsidian trash, and restores or deletes it, item by " +
			"item or all at once. Files deleted while this is on can be restored to the folder they came from.",
		create: (app, data) => new ObsidianTrashModule(app, () => data().trash),
		settings: [
			{
				items: [
					{
						name: "Empty automatically after",
						desc:
							"Days an item stays in the trash before it is deleted for good. 0 never empties it. " +
							"For items trashed before this module was on, days count from when it first saw them.",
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
]);
