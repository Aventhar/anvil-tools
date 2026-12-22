/**
 * The tools for caring for the vault: Vault backup, Trash manager and Spelling list,
 * as the settings tab and the commands know them.
 */

import { Component, Notice, Setting, SettingDefinition } from "obsidian";
import { plural } from "../kit/text";
import { AnvilToolsData } from "../settings";
import { BackupSchedule, MAX_KEPT, keepCountFrom, parseSkipFolders } from "../backup/rules";
import { ANVIL_SUBFOLDERS, DEFAULT_ANVIL_FOLDER, anvilFolder, anvilSubfolder } from "./context";
import { wordsExchange } from "./exchange-commands";
import { ObsidianTrashModule, TrashModal, askEmpty, dayCountFrom } from "./obsidian-trash";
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
import { VaultBackupModule } from "./vault-backup";
import { ToolModule, choiceControl, listControl, onModule, toggleControl } from "./types";

/** Asks, then empties the trash and says how much went. */
async function emptyTrash(module: ObsidianTrashModule): Promise<void> {
	if (!(await askEmpty(module.app, "Everything in Obsidian's trash is deleted for good."))) return;
	const count = await module.empty();
	new Notice(`${plural(count, "item")} deleted from the trash for good.`);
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

const backup = (data: AnvilToolsData): AnvilToolsData["vaultBackup"] => data.vaultBackup;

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
				setting.addButton((btn) => btn.setButtonText("Show backups").onClick(() => void module.showBackups()));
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

export const VAULT_TOOLS: ToolModule[] = [
	{
		id: "vault-backup",
		name: "Vault backup",
		job: "vault",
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
			"vault-backup.schedule": choiceControl(backup, "schedule", SCHEDULE_CHOICES),
			"vault-backup.keep": {
				get: (data) => data.vaultBackup.keep,
				set: (data, value) => {
					data.vaultBackup.keep = keepCountFrom(value);
				},
			},
			"vault-backup.includeConfig": toggleControl(backup, "includeConfig"),
			"vault-backup.skipTrash": toggleControl(backup, "skipTrash"),
			"vault-backup.skipFolders": listControl(backup, "skipFolders", parseSkipFolders),
		},
		commands: [
			onModule(VaultBackupModule, "now", "Back up the vault now", (m) => m.backUp(), {
				name: "Back up now",
				desc: "Makes a backup at once, whatever the schedule.",
			}),
			onModule(VaultBackupModule, "show", "Show vault backups", (m) => m.showBackups()),
		],
		leadRows: (component) => [...backupFolderRows(component), ...backupRows(component)],
	},
	{
		id: "obsidian-trash",
		name: "Trash manager",
		job: "vault",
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
			onModule(ObsidianTrashModule, "open", "Open Obsidian's trash", (m) => new TrashModal(m).open(), {
				name: "Open trash…",
				desc: "See what's in the trash, and restore or delete it.",
			}),
			onModule(ObsidianTrashModule, "empty", "Empty Obsidian's trash", emptyTrash, {
				name: "Empty trash…",
				desc: "Deletes everything in the trash for good, after asking.",
			}),
		],
	},
	{
		id: "spellcheck-dictionary",
		name: "Spelling list",
		job: "vault",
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
							"deleted from the dictionary. Off, use the commands instead.",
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
				// Renaming the note at every letter typed would leave a trail of renames.
				takenOnLeave: true,
			},
			"spellcheck-dictionary.backups": {
				get: (data) => data.dictionary.backups,
				set: (data, value) => {
					data.dictionary.backups = backupCountFrom(value);
				},
			},
			"spellcheck-dictionary.auto": toggleControl((data) => data.dictionary, "auto"),
		},
		commands: [
			onModule(SpellcheckDictionaryModule, "sync", "Sync the spelling list and the dictionary", (m) => m.sync(true)),
			onModule(SpellcheckDictionaryModule, "save", "Save the dictionary to the spelling list", (m) => m.saveToNote(), {
				name: "Save the dictionary to the spelling list",
				desc: "Writes the dictionary's words to the spelling list, replacing what it held. Works with the automatic setting on or off.",
			}),
			onModule(SpellcheckDictionaryModule, "add", "Add the spelling list's words to the dictionary", (m) => m.addFromNote(), {
				name: "Add the spelling list's words to the dictionary",
				desc: "Adds the spelling list's words to the dictionary. Deletes nothing.",
			}),
			onModule(SpellcheckDictionaryModule, "open", "Open the spelling list", (m) => m.openNote()),
		],
		exchange: wordsExchange(),
	},
];
