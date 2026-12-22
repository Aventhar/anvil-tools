/**
 * What every module is given to work with.
 */

import type { Extension } from "@codemirror/state";
import { App, Component, normalizePath } from "obsidian";
import type { AnvilToolsData } from "../settings";
import type { PaletteStore } from "../kit/palette-store";
import { AnvilSubfolder, anvilSubfolderOf, cleanAnvilFolder } from "../kit/folders";

export interface ToolContext {
	app: App;
	/** The plugin's settings, as they are now. */
	data(): AnvilToolsData;
	/** Saves the settings. */
	save(): Promise<void>;
	/** Says the installed fonts changed, with any family renamed (old name → new). */
	fontsChanged(renamed: Record<string, string>): void;
	/** Adds, replaces or (with null) removes an editor extension, in every editor at once. */
	setEditorExtension(id: string, extension: Extension | null): void;
	/** Redraws the settings tab, if it's open, after a module changed what it lists. */
	settingsChanged(): void;
	/** Calls back, while `owner` is loaded, when any module is switched or any setting changes. */
	onSettingsChanged(owner: Component, callback: () => void): void;
	/** The suite's palette, offered by every color picker; listed under Colors in settings. */
	palette: PaletteStore;
}

/** Where the palette is kept, for the color picker's hint. */
export const PALETTE_HOME = "Settings → Anvil-Tools → Colors";

export { ANVIL_SUBFOLDERS, DEFAULT_ANVIL_FOLDER } from "../kit/folders";

/** A subfolder of the Anvil folder. */
export function anvilSubfolder(data: Pick<AnvilToolsData, "folder">, kind: AnvilSubfolder): string {
	return normalizePath(anvilSubfolderOf(anvilFolder(data), kind));
}

/**
 * The Anvil folder: where the files the plugin makes live, each kind in a subfolder
 * named for it (Anvil/Fonts, Anvil/Dictionary). Empty means the default.
 */
export function anvilFolder(data: Pick<AnvilToolsData, "folder">): string {
	return cleanAnvilFolder(data.folder);
}
