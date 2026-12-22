/**
 * What a tool is, for the settings tab, the commands and the plugin: its switch, its
 * settings and how they're read and written, its commands and buttons, and its Export
 * and Import. The tools themselves are described by job in tools-*.ts.
 */

import { Component, SettingDefinition } from "obsidian";
import { AnvilToolsData } from "../settings";
import { DEFAULT_ANVIL_FOLDER, ToolContext } from "./context";

/** One setting a module adds under its switch, read from and written to the data. */
export interface ModuleControl {
	get(data: AnvilToolsData): unknown;
	set(data: AnvilToolsData, value: unknown): void;
	/** Called after a change, with the module's running component and the data as it was. */
	changed?(component: Component, before: AnvilToolsData): void;
	/**
	 * A text field taken when it's left or Enter is pressed, not at each letter typed:
	 * for one that renames or moves something (SUITE.md, Voice).
	 */
	takenOnLeave?: boolean;
}

/** What a tool is for: the settings list the tools in these groups, in this order. */
export type ToolJob = "notes" | "properties" | "opening" | "vault";

export const TOOL_JOBS: Array<{ job: ToolJob; heading: string }> = [
	{ job: "notes", heading: "Styling notes" },
	{ job: "properties", heading: "Properties" },
	{ job: "opening", heading: "Opening notes" },
	{ job: "vault", heading: "Vault care" },
];

export interface ModuleCommand {
	id: string;
	name: string;
	/** Given the module's running component, and the plugin's context. */
	run(component: Component, ctx: ToolContext): void;
	/**
	 * Also shown as a button in the module's settings, under this name and description.
	 * A button that opens a window ends in an ellipsis; the command's name never does.
	 */
	button?: { name: string; desc: string };
}

/**
 * A tool's Export and Import: two commands, and one "Export and import …" row at the
 * end of its settings with an Export and an Import… button.
 */
export interface ModuleExchange {
	/** What goes, as in "Export and import inline glyphs". */
	what: string;
	desc: string;
	/** Export opens a window to choose what goes, so its button reads "Export…". */
	exportAsks?: boolean;
	export: ModuleCommand;
	import: ModuleCommand;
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
	/** The group the settings list it in. */
	job: ToolJob;
	/** What it does, for the settings tab: one or two sentences. */
	description: string;
	/** Can't work on phones and tablets: its settings say "Desktop only". */
	desktopOnly?: boolean;
	create(ctx: ToolContext): Component;
	/** Settings shown while the module is on. Keys are module-prefixed. */
	settings: SettingSection[];
	controls: Record<string, ModuleControl>;
	/** Commands, offered in the command palette while the module is on. Ids are module-prefixed. */
	commands?: ModuleCommand[];
	/**
	 * Rows that change with what the module holds, drawn after its buttons, such as a
	 * list of fonts. Given the module's running component.
	 */
	rows?(component: Component): SettingDefinition[];
	/** Rows drawn first, above the module's settings, such as where its files go. */
	leadRows?(component: Component): SettingDefinition[];
	/** Its Export and Import, last in its settings. */
	exchange?: ModuleExchange;
}

/** A running module that keeps files in the Anvil folder, and moves them when it moves. */
export interface FollowsAnvilFolder {
	anvilFolderMoved(fromRoot: string): void;
}

export function followsAnvilFolder(component: Component): component is Component & FollowsAnvilFolder {
	return typeof (component as Partial<FollowsAnvilFolder>).anvilFolderMoved === "function";
}

/** Settings for the whole plugin, shown after the tools. */
export const GENERAL_CONTROLS: Record<string, ModuleControl> = {
	"general.folder": {
		get: (data) => data.folder,
		set: (data, value) => {
			const folder = typeof value === "string" ? value.trim().replace(/^\/+|\/+$/g, "") : "";
			data.folder = folder || DEFAULT_ANVIL_FOLDER;
		},
	},
};

/** A command that runs on one kind of module, when that's what is running. */
export function onModule<T extends Component>(
	kind: abstract new (...args: never[]) => T,
	id: string,
	name: string,
	run: (module: T) => unknown,
	button?: ModuleCommand["button"]
): ModuleCommand {
	return {
		id,
		name,
		button,
		run: (component) => {
			if (component instanceof kind) void run(component);
		},
	};
}

/** An on/off setting in one tool's settings. */
export function toggleControl<K extends string>(settings: (data: AnvilToolsData) => Record<K, boolean>, field: K): ModuleControl {
	return {
		get: (data) => settings(data)[field],
		set: (data, value) => {
			settings(data)[field] = value === true;
		},
	};
}

/** A text setting holding a list, read and written through a parser. */
export function listControl<K extends string>(
	settings: (data: AnvilToolsData) => Record<K, string[]>,
	field: K,
	parse: (text: string) => string[]
): ModuleControl {
	return {
		get: (data) => settings(data)[field].join(", "),
		set: (data, value) => {
			settings(data)[field] = parse(typeof value === "string" ? value : "");
		},
	};
}

/** A dropdown setting, which keeps the saved value only if it is one of the choices. */
export function choiceControl<V extends string, K extends string>(
	settings: (data: AnvilToolsData) => Record<K, V>,
	field: K,
	choices: Record<V, string>
): ModuleControl {
	return {
		get: (data) => settings(data)[field],
		set: (data, value) => {
			if (typeof value === "string" && Object.prototype.hasOwnProperty.call(choices, value)) {
				settings(data)[field] = value as V;
			}
		},
	};
}

/** A row saying a list is empty, quietly. */
export function emptyRow(id: string, name: string): SettingDefinition {
	return {
		name,
		id,
		searchable: false,
		render: (setting) => setting.settingEl.addClass("at-list-empty"),
	};
}

/** A heading inside a tool's card, above a few of its settings: quieter than the card's own. */
export function sectionRow(id: string, name: string, visible?: () => boolean): SettingDefinition {
	return {
		name,
		id,
		visible,
		searchable: false,
		render: (setting) => {
			setting.setHeading();
			setting.settingEl.addClass("at-module-section");
		},
	};
}
