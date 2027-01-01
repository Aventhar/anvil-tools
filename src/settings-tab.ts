/**
 * Anvil-Tools' settings tab, described as definitions so that Obsidian draws them and
 * finds them in its settings search. The tools come first, under a heading for each
 * job, each in a card of its own: its switch, then its buttons, its settings and
 * lists, and its Export and import last. Then, under a heading of their own, Colors,
 * Note properties, Samples and Files, as in every Anvil plugin. Every card is folded to
 * its heading until it's opened (settings-folds.ts).
 */

import { App, PluginSettingTab, Setting, SettingDefinition, SettingDefinitionItem } from "obsidian";
import type AnvilToolsPlugin from "../main";
import { addCommitText, addDesktopOnlyBadge } from "./kit/ui/fields";
import { asCards, paletteListDefinition } from "./kit/ui/settings";
import { anvilSubfolder } from "./modules/context";
import { MODULES, TOOL_JOBS, ToolModule, sectionRow } from "./modules";
import { OwnedProperty, byPrefix, nameOf, renameProperty, setPropertyPrefix } from "./property-names";
import { SamplesModal } from "./samples-modal";
import { foldable, markOn } from "./settings-folds";

/** The properties Anvil-Tools owns, as listed under Note properties: the tool reading each, and what it's for. */
const OWNED_ROWS: Array<{ which: OwnedProperty; module: string; name: string; desc: string }> = [
	{
		which: "style",
		module: "note-styles",
		name: "Note style",
		desc: "Names a note's style, whatever the rules say, or none for the theme's own.",
	},
	{
		which: "fold",
		module: "fold-properties",
		name: "Fold",
		desc: "True or yes always folds a note's properties; false or no always opens them. Read while Fold properties lets a note decide.",
	},
	{
		which: "view",
		module: "note-default-view",
		name: "View",
		desc: "Reading, editing, source or live preview: the view a note opens in. Read while Note view lets a note decide.",
	},
	{
		which: "lock",
		module: "note-default-view",
		name: "Lock",
		desc: "True or yes keeps a note in Reading view. Read while Note view locks notes.",
	},
];

/** A job's heading: a group with no rows, drawn as a section heading above its tools' cards. */
const jobHeading = (id: string, heading: string): SettingDefinitionItem => ({ type: "group", id: `job-${id}`, heading, cls: "at-job", items: [] });

export class AnvilToolsSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private plugin: AnvilToolsPlugin
	) {
		super(app, plugin);
	}

	getControlValue(key: string): unknown {
		return this.plugin.controlFor(key)?.get(this.plugin.data);
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key === "general.folder") {
			await this.plugin.setAnvilFolder(value);
			return;
		}
		const control = this.plugin.controlFor(key);
		if (!control) return;
		const before = structuredClone(this.plugin.data);
		control.set(this.plugin.data, value);
		await this.plugin.save();
		const module = MODULES.find((m) => key in m.controls);
		const running = module && this.plugin.runningModule(module.id);
		if (running) control.changed?.(running, before);
		this.plugin.moduleEvents.trigger("changed");
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const { plugin } = this;
		const colors = paletteListDefinition({
			app: this.app,
			palette: plugin.palette,
			pluginName: "Anvil-Tools",
			exportsFolder: () => anvilSubfolder(plugin.data, "exports"),
			changed: () => this.update(),
			desc: "The named colors every Anvil plugin's color pickers offer. Changing one here changes it everywhere it's used.",
		});
		const cards = asCards([...MODULES.map((module) => this.moduleGroup(module)), colors, this.propertiesGroup(), this.samplesGroup(), this.filesGroup()]).map(foldable);
		// A heading above each job's tools, and one above the settings every tool shares.
		return TOOL_JOBS.flatMap(({ job, heading }): SettingDefinitionItem[] => [
			jobHeading(job, heading),
			...cards.filter((_, index) => MODULES[index]?.job === job),
		]).concat(jobHeading("shared", "Shared settings"), cards.slice(MODULES.length));
	}

	/** One tool's card: its switch, then what it does, what it holds, how it's set, and Export and import. */
	private moduleGroup(module: ToolModule): SettingDefinitionItem {
		const { plugin } = this;
		const visible = (): boolean => plugin.isOn(module.id);
		const running = plugin.runningModule(module.id);
		const shown = (item: SettingDefinition): SettingDefinition => ({ ...this.takenOnLeave(item), visible });
		const [first, ...rest] = module.settings;
		const headed = first?.heading ? module.settings : rest;
		const exchange = module.exchange;
		return {
			type: "group" as const,
			id: module.id,
			heading: module.name,
			cls: "at-module",
			items: [
				{
					name: "Turn on",
					id: `${module.id}-on`,
					desc: module.description,
					aliases: [module.name],
					render: (setting: Setting) => {
						markOn(setting.settingEl, plugin.isOn(module.id));
						if (module.desktopOnly) addDesktopOnlyBadge(setting.nameEl);
						setting.addToggle((toggle) =>
							toggle.setValue(plugin.isOn(module.id)).onChange(async (on) => {
								await plugin.setModule(module.id, on);
								// The tool's own settings appear or go with it.
								this.update();
							})
						);
					},
				},
				// Rows the module puts first, such as where its files go.
				...(running && module.leadRows ? module.leadRows(running).map(shown) : []),
				// What it does at a press: commands that are also buttons.
				...(module.commands ?? [])
					.filter((command) => command.button)
					.map((command) => ({
						name: command.button?.name ?? command.name,
						id: `${module.id}-${command.id}`,
						desc: command.button?.desc,
						visible,
						action: () => plugin.runCommand(module.id, command),
					})),
				// A first section with no heading of its own sits under the switch.
				...(first && !first.heading ? first.items.map(shown) : []),
				// Rows that list what the module holds, while it is running.
				...(running && module.rows ? module.rows(running).map(shown) : []),
				// Each further section: a heading row inside the card, then its settings.
				...headed.flatMap((section) => [
					sectionRow(`${module.id}-${section.heading ?? ""}`, section.heading ?? "", visible),
					...section.items.map(shown),
				]),
				// Export and import, last.
				...(exchange
					? [
							{
								name: `Export and import ${exchange.what}`,
								id: `${module.id}-exchange`,
								desc: exchange.desc,
								visible,
								render: (setting: Setting) => {
									setting.addButton((b) =>
										b.setButtonText(exchange.exportAsks ? "Export…" : "Export").onClick(() => plugin.runCommand(module.id, exchange.export))
									);
									setting.addButton((b) => b.setButtonText("Import…").onClick(() => plugin.runCommand(module.id, exchange.import)));
								},
							},
						]
					: []),
			],
		};
	}

	/**
	 * A text setting that renames or moves something, drawn as a field taken when it's
	 * left or Enter is pressed. Obsidian's own text control saves at every letter typed.
	 */
	private takenOnLeave(item: SettingDefinition): SettingDefinition {
		if (!("control" in item) || item.control?.type !== "text") return item;
		const { key, placeholder } = item.control;
		if (!this.plugin.controlFor(key)?.takenOnLeave) return item;
		return {
			name: item.name,
			id: item.id ?? key,
			desc: item.desc,
			aliases: item.aliases,
			render: (setting: Setting) => {
				const current = this.getControlValue(key);
				addCommitText(setting, {
					value: typeof current === "string" ? current : "",
					placeholder,
					commit: (value) => this.setControlValue(key, value),
				});
			},
		};
	}

	/**
	 * What the properties the tools read from notes are called: a prefix, and each one's
	 * name, shown while the tool reading it is on. Each is taken when its field is left.
	 */
	private propertiesGroup(): SettingDefinitionItem {
		const { plugin } = this;
		const { data } = plugin;
		const changed = async (redraw: boolean): Promise<void> => {
			await plugin.save();
			plugin.moduleEvents.trigger("changed");
			if (redraw) this.update();
		};
		return {
			type: "group",
			id: "note-properties",
			heading: "Note properties",
			items: [
				{
					name: "Prefix",
					id: "property-prefix",
					desc:
						"What the properties the tools own start with, as in every Anvil plugin: anv- unless you change it. " +
						"Blank for none. Notes that use a name a property had still work.",
					aliases: ["property prefix"],
					render: (setting: Setting) =>
						addCommitText(setting, {
							value: data.propertyPrefix,
							placeholder: "anv-",
							commit: async (value) => {
								const problem = setPropertyPrefix(data, value);
								if (problem) return problem;
								// The names that followed the prefix change with it.
								await changed(true);
								return null;
							},
						}),
				},
				...OWNED_ROWS.map(
					({ which, module, name, desc }): SettingDefinition => ({
						name,
						id: `property-${which}`,
						desc,
						aliases: [`${name} property`],
						visible: () => plugin.isOn(module),
						render: (setting: Setting) =>
							addCommitText(setting, {
								value: nameOf(data, which),
								placeholder: byPrefix(data, which),
								commit: async (value) => {
									const problem = renameProperty(data, which, value);
									if (problem) return problem;
									// Left blank, it's back to the prefix and its name: show that.
									await changed(!value.trim());
									return null;
								},
							}),
					})
				),
			],
		};
	}

	/** Sample notes showing the tools, written into a folder of their own. */
	private samplesGroup(): SettingDefinitionItem {
		return {
			type: "group",
			id: "samples",
			heading: "Samples",
			items: [
				{
					name: "Install samples",
					id: "samples-install",
					desc:
						"A few small notes, each showing a tool: a note style, inline glyphs, a base for base styles, folded properties, " +
						"a note that opens in Reading view and a locked note. They show best with those tools on.",
					aliases: ["sample notes", "examples"],
					render: (setting: Setting) => {
						setting.addButton((b) => b.setButtonText("Install…").onClick(() => new SamplesModal(this.app, this.plugin).open()));
					},
				},
			],
		};
	}

	/** Where the files the tools make are kept. */
	private filesGroup(): SettingDefinitionItem {
		return {
			type: "group",
			id: "general",
			heading: "Files",
			items: [
				{
					name: "Anvil folder",
					desc:
						"Where the files the tools make are kept, each kind in its own folder inside it: " +
						"Backups, Dictionary, Exports, Fonts, Palettes, Raster, Samples, Vectors. Changing it moves them, the colors " +
						"and Anvil-Tools' samples too. Files you put elsewhere stay there. Other Anvil plugins use this folder too, " +
						"unless told not to in their settings, and can change it.",
					// Taken when a folder is chosen from its list, not as it's typed.
					control: { type: "folder", key: "general.folder", placeholder: "Anvil" },
				},
			],
		};
	}
}
