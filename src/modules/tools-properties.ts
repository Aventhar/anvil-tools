/**
 * The tools for properties and the bases that list them: Export base views, Fold
 * properties, Hidden properties and Property links, as the settings tab and the
 * commands know them.
 */

import { Notice } from "obsidian";
import { TOOLS_MODULES } from "../kit";
import { AnvilToolsData } from "../settings";
import { ExportBaseViewsModule } from "./export-base-views";
import { foldRulesExchange, hiddenExchange } from "./exchange-commands";
import { FoldPropertiesModule, FoldView, formatPropertyRules, parseFolders, parsePropertyRules, parseTags } from "./fold-properties";
import { HiddenPropertiesModule, parsePropertyNames } from "./hidden-properties";
import { PropertyLinksModule } from "./property-links";
import { ModuleControl, ToolModule, choiceControl, listControl, onModule, toggleControl } from "./types";

const fold = (data: AnvilToolsData): AnvilToolsData["foldProperties"] => data.foldProperties;
const hidden = (data: AnvilToolsData): AnvilToolsData["hiddenProperties"] => data.hiddenProperties;
const baseViews = (data: AnvilToolsData): AnvilToolsData["exportBaseViews"] => data.exportBaseViews;
const links = (data: AnvilToolsData): AnvilToolsData["propertyLinks"] => data.propertyLinks;

/** A text setting holding property rules, typed as "name" or "name: value". */
function ruleControl(field: "properties" | "skipProperties"): ModuleControl {
	return {
		get: (data) => formatPropertyRules(data.foldProperties[field]),
		set: (data, value) => {
			data.foldProperties[field] = parsePropertyRules(typeof value === "string" ? value : "");
		},
	};
}

const VIEW_CHOICES: Record<FoldView, string> = {
	both: "Reading and editing",
	reading: "Reading view only",
	editing: "Editing view only",
};

export const PROPERTY_TOOLS: ToolModule[] = [
	{
		id: "export-base-views",
		name: "Export base views",
		job: "properties",
		description:
			"Takes one view out of a base: saves it as a base of its own, or copies it as a code block to paste " +
			"into a note. Use the commands, or a base's menu. The base it's from isn't changed.",
		create: (ctx) => new ExportBaseViewsModule(ctx),
		settings: [
			{
				items: [
					{
						name: "Folder for new bases",
						desc: "Empty saves each one beside the base it's from, or the note that base is in.",
						control: { type: "folder", key: "export-base-views.folder", placeholder: "Bases" },
					},
					{
						name: "Open a new base once it's saved",
						desc: "In a new tab.",
						control: { type: "toggle", key: "export-base-views.open" },
					},
				],
			},
		],
		controls: {
			"export-base-views.folder": {
				get: (data) => baseViews(data).folder,
				set: (data, value) => {
					baseViews(data).folder = typeof value === "string" ? value.trim().replace(/^\/+|\/+$/g, "") : "";
				},
			},
			"export-base-views.open": toggleControl(baseViews, "open"),
		},
		commands: [
			onModule(ExportBaseViewsModule, "save", "Save this base view as a new base", (m) => m.saveActive()),
			onModule(ExportBaseViewsModule, "copy", "Copy this base view as a code block", (m) => m.copyActive()),
		],
	},
	{
		id: TOOLS_MODULES.foldProperties,
		name: "Fold properties",
		job: "properties",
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
							"A note whose fold property is true or yes always folds, and one whose property is " +
							"false or no always opens unfolded, whatever the other settings say. Its name is under Note properties.",
						control: { type: "toggle", key: "fold-properties.overrideOn" },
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
			"fold-properties.folders": listControl(fold, "folders", parseFolders),
			"fold-properties.skipFolders": listControl(fold, "skipFolders", parseFolders),
			"fold-properties.tags": listControl(fold, "tags", parseTags),
			"fold-properties.skipTags": listControl(fold, "skipTags", parseTags),
			"fold-properties.properties": ruleControl("properties"),
			"fold-properties.skipProperties": ruleControl("skipProperties"),
			"fold-properties.overrideOn": toggleControl(fold, "overrideOn"),
			"fold-properties.minProperties": {
				get: (data) => data.foldProperties.minProperties,
				set: (data, value) => {
					const n = Math.floor(Number(value));
					data.foldProperties.minProperties = Number.isFinite(n) && n >= 1 ? n : 1;
				},
			},
			"fold-properties.leaveNewOpen": toggleControl(fold, "leaveNewOpen"),
			"fold-properties.leaveLayoutsOpen": toggleControl(fold, "leaveLayoutsOpen"),
			"fold-properties.view": choiceControl(fold, "view", VIEW_CHOICES),
		},
		exchange: foldRulesExchange(),
	},
	{
		id: "hidden-properties",
		name: "Hidden properties",
		job: "properties",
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
							"(named under Note properties) are hidden too.",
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
			"hidden-properties.names": listControl(hidden, "names", parsePropertyNames),
			"hidden-properties.hideToolProperties": toggleControl(hidden, "hideToolProperties"),
			"hidden-properties.showInSidebar": toggleControl(hidden, "showInSidebar"),
			"hidden-properties.hideEmptyPanel": toggleControl(hidden, "hideEmptyPanel"),
		},
		commands: [
			onModule(
				HiddenPropertiesModule,
				"toggle",
				"Show or hide hidden properties",
				(module) => {
					module.toggleShowing();
					new Notice(module.isShowing ? "Hidden properties are showing, faded." : "Hidden properties are hidden again.");
				},
				{
					name: "Show or hide hidden properties",
					desc: "Shows them, faded, until you press it or run the command again. Handy for editing one.",
				}
			),
		],
		exchange: hiddenExchange(),
	},
	{
		id: "property-links",
		name: "Property links",
		job: "properties",
		description:
			"Shows links, bold and italics in properties, where Obsidian shows their code when a value has other " +
			"text too. Select a value to edit it as it's typed. Your notes and bases aren't changed.",
		create: (ctx) => new PropertyLinksModule(ctx),
		settings: [
			{
				items: [
					{
						name: "In bases",
						desc: "In every base's table, cards and list, formulas included.",
						control: { type: "toggle", key: "property-links.inBases" },
					},
					{
						name: "In notes' properties",
						desc: "In the properties at the top of a note, and in the Properties sidebar.",
						control: { type: "toggle", key: "property-links.inPanel" },
					},
				],
			},
		],
		controls: {
			"property-links.inBases": toggleControl(links, "inBases"),
			"property-links.inPanel": toggleControl(links, "inPanel"),
		},
	},
];
