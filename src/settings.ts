/**
 * The shape of Anvil-Tools' settings, and bringing an older file up to date.
 */

import { NoteStylesSettings, cleanNoteStyles, defaultNoteStylesSettings } from "./notestyles/model";
import { SUITE_PREFIX, prefixProblem, setPropertyPrefix } from "./property-names";
import { FoldSettings, defaultFoldSettings } from "./modules/fold-properties";
import { DictionarySettings, defaultDictionarySettings } from "./modules/spellcheck-dictionary";
import { TrashSettings, defaultTrashSettings } from "./modules/obsidian-trash";
import { FontsData, defaultFontsData } from "./modules/fonts";
import { SymbolRule, SymbolsSettings, cleanRule, defaultSymbolsSettings } from "./symbols/rules";
import { DEFAULT_ANVIL_FOLDER } from "./modules/context";
import { NoteViewSettings, defaultNoteViewSettings } from "./modules/note-default-view";
import { HiddenPropertiesSettings, defaultHiddenPropertiesSettings } from "./modules/hidden-properties";
import { PropertyLinksSettings, defaultPropertyLinksSettings } from "./modules/property-links";
import { ExportBaseViewsSettings, defaultExportBaseViewsSettings } from "./modules/export-base-views";
import { TabTidySettings, defaultTabTidySettings } from "./modules/tab-tidy";
import { BaseStylesSettings, defaultBaseStylesSettings } from "./modules/base-styles";
import { VaultBackupSettings, defaultVaultBackupSettings, keepCountFrom } from "./backup/rules";

/**
 * Raise it, and add a step to migrateData, whenever a saved setting changes meaning
 * or moves. Adding a setting with a default needs neither.
 */
export const DATA_VERSION = 2;

export interface AnvilToolsData {
	/**
	 * The folder every file Anvil-Tools makes lives under, each kind in a subfolder of
	 * its own: Fonts, Dictionary, Exports. Shared in name with the other Anvil plugins.
	 */
	folder: string;
	/** Which modules are switched on, by id. A module missing here is off. */
	modules: Record<string, boolean>;
	foldProperties: FoldSettings;
	dictionary: DictionarySettings;
	trash: TrashSettings;
	fonts: FontsData;
	symbols: SymbolsSettings;
	noteView: NoteViewSettings;
	hiddenProperties: HiddenPropertiesSettings;
	propertyLinks: PropertyLinksSettings;
	exportBaseViews: ExportBaseViewsSettings;
	tabTidy: TabTidySettings;
	vaultBackup: VaultBackupSettings;
	baseStyles: BaseStylesSettings;
	noteStyles: NoteStylesSettings;
	/** What the properties Anvil-Tools owns start with, as in every Anvil plugin. */
	propertyPrefix: string;
	dataVersion: number;
}

export type SavedData = Partial<AnvilToolsData>;

/** Fresh objects every time, so a save can never change the defaults themselves. */
export function defaultData(): AnvilToolsData {
	return {
		folder: DEFAULT_ANVIL_FOLDER,
		modules: {},
		foldProperties: defaultFoldSettings(),
		dictionary: defaultDictionarySettings(),
		trash: defaultTrashSettings(),
		fonts: defaultFontsData(),
		symbols: defaultSymbolsSettings(),
		noteView: defaultNoteViewSettings(),
		hiddenProperties: defaultHiddenPropertiesSettings(),
		propertyLinks: defaultPropertyLinksSettings(),
		exportBaseViews: defaultExportBaseViewsSettings(),
		tabTidy: defaultTabTidySettings(),
		vaultBackup: defaultVaultBackupSettings(),
		baseStyles: defaultBaseStylesSettings(),
		noteStyles: defaultNoteStylesSettings(),
		propertyPrefix: SUITE_PREFIX,
		dataVersion: DATA_VERSION,
	};
}

/**
 * Settings as saved, over the defaults. One level deep, so a module's settings saved
 * by an older version gain any setting added since. Each migration step runs for a
 * file older than it, as `if (from < 2) { … }`.
 */
export function loadSettings(saved: SavedData | null): AnvilToolsData {
	// Settings a newer version wrote and this one doesn't know are kept, since the
	// saved object is what gets written back.
	const data: AnvilToolsData = Object.assign(defaultData(), saved);
	const fresh = defaultData();
	data.modules = { ...fresh.modules, ...saved?.modules };
	data.foldProperties = { ...fresh.foldProperties, ...saved?.foldProperties };
	data.dictionary = { ...fresh.dictionary, ...saved?.dictionary };
	data.trash = { ...fresh.trash, ...saved?.trash };
	data.fonts = { ...fresh.fonts, ...saved?.fonts };
	if (!Array.isArray(data.fonts.entries)) data.fonts.entries = [];
	data.symbols = { ...fresh.symbols, ...saved?.symbols };
	data.symbols.rules = Array.isArray(data.symbols.rules)
		? data.symbols.rules
				.filter((r): r is SymbolRule => typeof r === "object" && r !== null)
				.map((r, i) => cleanRule(r, typeof r.id === "string" && r.id ? r.id : `rule-${i + 1}`))
		: [];
	data.noteView = { ...fresh.noteView, ...saved?.noteView };
	for (const list of ["readingFolders", "readingTags", "editingFolders", "editingTags"] as const) {
		if (!Array.isArray(data.noteView[list])) data.noteView[list] = [];
	}
	data.hiddenProperties = { ...fresh.hiddenProperties, ...saved?.hiddenProperties };
	if (!Array.isArray(data.hiddenProperties.names)) data.hiddenProperties.names = [];
	data.propertyLinks = { ...fresh.propertyLinks, ...saved?.propertyLinks };
	data.exportBaseViews = { ...fresh.exportBaseViews, ...saved?.exportBaseViews };
	if (typeof data.exportBaseViews.folder !== "string") data.exportBaseViews.folder = "";
	data.tabTidy = { ...fresh.tabTidy, ...saved?.tabTidy };
	data.vaultBackup = { ...fresh.vaultBackup, ...saved?.vaultBackup };
	if (!Array.isArray(data.vaultBackup.skipFolders)) data.vaultBackup.skipFolders = [];
	data.vaultBackup.keep = keepCountFrom(data.vaultBackup.keep);
	data.baseStyles = { ...fresh.baseStyles, ...saved?.baseStyles };
	for (const [key, value] of Object.entries(data.baseStyles)) {
		if (typeof value !== "string") data.baseStyles[key as keyof BaseStylesSettings] = "";
	}
	if (typeof data.folder !== "string" || !data.folder.trim()) data.folder = DEFAULT_ANVIL_FOLDER;
	data.noteStyles = cleanNoteStyles(saved?.noteStyles);
	if (typeof data.propertyPrefix !== "string" || prefixProblem(data.propertyPrefix)) data.propertyPrefix = SUITE_PREFIX;
	const names = (list: unknown): string[] => (Array.isArray(list) ? list.filter((n): n is string => typeof n === "string" && n.trim() !== "") : []);
	data.foldProperties.formerOverrideProperties = names(data.foldProperties.formerOverrideProperties);
	data.noteView.formerOverrideProperties = names(data.noteView.formerOverrideProperties);
	data.noteView.formerLockProperties = names(data.noteView.formerLockProperties);
	// Settings with no number were saved by version 1.
	const from = saved ? (saved.dataVersion ?? 1) : DATA_VERSION;
	if (from < 2) {
		// 1.11.0 gave the property names the suite's anv- prefix. A vault that had Tools
		// before keeps the names its notes already use, unless it chose its own.
		const fold = (saved?.foldProperties ?? {}) as Partial<FoldSettings>;
		const view = (saved?.noteView ?? {}) as Partial<NoteViewSettings>;
		if (typeof fold.overrideProperty !== "string") data.foldProperties.overrideProperty = "fold-properties";
		if (typeof view.overrideProperty !== "string") data.noteView.overrideProperty = "default-view";
		if (typeof view.lockProperty !== "string") data.noteView.lockProperty = "locked";
	}
	// A blank prefix, which used to mean none, is anv-. The names it gave are still read;
	// if the new ones can't be had, they stay as the properties' own.
	if (!data.propertyPrefix && setPropertyPrefix(data, "")) data.propertyPrefix = SUITE_PREFIX;
	// A file from a newer version keeps its number, so going back and forward again
	// does not run steps twice.
	data.dataVersion = Math.max(from, DATA_VERSION);
	return data;
}
