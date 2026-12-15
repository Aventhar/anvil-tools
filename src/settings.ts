/**
 * The shape of Anvil-Tools' settings, and bringing an older file up to date.
 */

import { FoldSettings, defaultFoldSettings } from "./modules/fold-properties";
import { DictionarySettings, defaultDictionarySettings } from "./modules/spellcheck-dictionary";
import { TrashSettings, defaultTrashSettings } from "./modules/obsidian-trash";

/**
 * Raise it, and add a step to migrateData, whenever a saved setting changes meaning
 * or moves. Adding a setting with a default needs neither.
 */
export const DATA_VERSION = 1;

export interface AnvilToolsData {
	/** Which modules are switched on, by id. A module missing here is off. */
	modules: Record<string, boolean>;
	foldProperties: FoldSettings;
	dictionary: DictionarySettings;
	trash: TrashSettings;
	dataVersion: number;
}

export type SavedData = Partial<AnvilToolsData>;

/** Fresh objects every time, so a save can never change the defaults themselves. */
export function defaultData(): AnvilToolsData {
	return {
		modules: {},
		foldProperties: defaultFoldSettings(),
		dictionary: defaultDictionarySettings(),
		trash: defaultTrashSettings(),
		dataVersion: DATA_VERSION,
	};
}

/**
 * Settings as saved, over the defaults. One level deep, so a module's settings saved
 * by an older version gain any setting added since. Each migration step runs for a
 * file older than it, as `if (from < 2) { … }`; there are none yet.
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
	const from = saved?.dataVersion ?? DATA_VERSION;
	// A file from a newer version keeps its number, so going back and forward again
	// does not run steps twice.
	data.dataVersion = Math.max(from, DATA_VERSION);
	return data;
}
