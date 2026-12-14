/**
 * The modules Anvil-Tools offers. Each is switched on by the user, and runs as a
 * Component of the plugin while it is: switching it off unloads it, and everything
 * it registered goes with it, so a module that is off costs nothing.
 *
 * Adding a module: a file in this folder, an entry in MODULES, its settings in
 * AnvilToolsData, and its id in anvil-kit's TOOLS_MODULES if other plugins may ask
 * about it.
 */

import { App, Component, SettingDefinition } from "obsidian";
import { TOOLS_MODULES } from "../kit";
import { AnvilToolsData } from "../settings";
import { FoldPropertiesModule, parseFolders } from "./fold-properties";

/** One setting a module adds under its switch, read from and written to the data. */
export interface ModuleControl {
	get(data: AnvilToolsData): unknown;
	set(data: AnvilToolsData, value: unknown): void;
}

export interface ToolModule {
	id: string;
	name: string;
	/** What it does, for the settings tab: one or two sentences. */
	description: string;
	create(app: App, data: () => AnvilToolsData): Component;
	/** Settings shown under the module's switch while it is on. Keys are module-prefixed. */
	settings: SettingDefinition[];
	controls: Record<string, ModuleControl>;
}

export const MODULES: ToolModule[] = [
	{
		id: TOOLS_MODULES.foldProperties,
		name: "Fold properties on open",
		description:
			"A note opens with its properties folded, so the note is what you see first. " +
			"Click Properties to unfold them; they stay open until you open the note again.",
		create: (app, data) => new FoldPropertiesModule(app, () => data().foldProperties),
		settings: [
			{
				name: "Only in these folders",
				desc: "Folder paths, separated by commas. Subfolders count too. Empty folds everywhere.",
				control: { type: "text", key: "fold-properties.folders", placeholder: "Projects, Journal/2026" },
			},
			{
				name: "Only with at least this many properties",
				desc: "A note with only a property or two can show them; one with many is folded.",
				control: { type: "number", key: "fold-properties.minProperties", min: 1 },
			},
		],
		controls: {
			"fold-properties.folders": {
				get: (data) => data.foldProperties.folders.join(", "),
				set: (data, value) => {
					data.foldProperties.folders = parseFolders(typeof value === "string" ? value : "");
				},
			},
			"fold-properties.minProperties": {
				get: (data) => data.foldProperties.minProperties,
				set: (data, value) => {
					const n = Math.floor(Number(value));
					data.foldProperties.minProperties = Number.isFinite(n) && n >= 1 ? n : 1;
				},
			},
		},
	},
];
