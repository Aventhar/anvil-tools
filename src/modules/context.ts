/**
 * What every module is given to work with.
 */

import type { Extension } from "@codemirror/state";
import { App, normalizePath } from "obsidian";
import type { AnvilToolsData } from "../settings";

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
}

export const DEFAULT_ANVIL_FOLDER = "Anvil";

/** The suite's subfolders of the Anvil folder, one per kind of file (see anvil-kit's SUITE.md). */
export const ANVIL_SUBFOLDERS = {
	fonts: "Fonts",
	dictionary: "Dictionary",
	exports: "Exports",
	vectors: "Vectors",
} as const;

/** A subfolder of the Anvil folder. */
export function anvilSubfolder(data: Pick<AnvilToolsData, "folder">, kind: keyof typeof ANVIL_SUBFOLDERS): string {
	return normalizePath(`${anvilFolder(data)}/${ANVIL_SUBFOLDERS[kind]}`);
}

/**
 * The Anvil folder: where the files the plugin makes live, each kind in a subfolder
 * named for it (Anvil/Fonts, Anvil/Dictionary). Empty means the default.
 */
export function anvilFolder(data: Pick<AnvilToolsData, "folder">): string {
	const folder = normalizePath((data.folder ?? "").trim()).replace(/^\/+|\/+$/g, "");
	return folder && folder !== "/" ? folder : DEFAULT_ANVIL_FOLDER;
}
