import { OWNED_KEYS, formerOf, pruneFormer, setPropertyPrefix } from "./src/property-names";
import type { Extension } from "@codemirror/state";
import {
	App,
	Component,
	Events,
	Notice,
	Plugin,
	PluginSettingTab,
	Setting,
	SettingDefinitionItem,
} from "obsidian";
import { forgetGlyphLists, glyphsOfFont } from "./src/symbols/font-source";
import { AnvilToolsApi, TOOLS_API_VERSION, TOOLS_MODULES, TOOLS_PLUGIN_ID, publishApi } from "./src/kit";
import { GENERAL_CONTROLS, MODULES, ModuleControl, ToolModule, followsAnvilFolder } from "./src/modules";
import { ToolContext, anvilFolder } from "./src/modules/context";
import { FoldPropertiesModule } from "./src/modules/fold-properties";
import { toolsSections } from "./src/sidebar-sections";
import { addSidebarSection } from "./src/kit/sidebar";
import { setUpAnvilSidebar } from "./src/kit/ui/sidebar-view";
import { FontsModule } from "./src/modules/fonts";
import { AnvilToolsData, DATA_VERSION, SavedData, defaultData, loadSettings } from "./src/settings";

export default class AnvilToolsPlugin extends Plugin {
	data: AnvilToolsData = defaultData();

	/** Fires "changed" when a module is switched, or its settings change. */
	readonly moduleEvents = new Events();

	/** Fires "changed" with (folder, from, moved) when the Anvil folder changes. */
	readonly folderEvents = new Events();

	/** Fires "changed" with the renamed families when the installed fonts change. */
	readonly fontEvents = new Events();

	/** What each module is given. */
	private readonly context: ToolContext = {
		app: this.app,
		data: () => this.data,
		save: () => this.save(),
		fontsChanged: (renamed) => {
			forgetGlyphLists();
			this.fontEvents.trigger("changed", renamed);
			if (this.settingsTab.containerEl.isShown()) this.settingsTab.update();
		},
		setEditorExtension: (id, extension) => {
			if (extension) this.extensionsById.set(id, extension);
			else this.extensionsById.delete(id);
			// The array Obsidian was given, changed in place: updateOptions applies it.
			this.editorExtensions.splice(0, this.editorExtensions.length, ...this.extensionsById.values());
			this.app.workspace.updateOptions();
		},
		onSettingsChanged: (owner, callback) => {
			owner.registerEvent(this.moduleEvents.on("changed", () => callback()));
		},
		settingsChanged: () => {
			if (this.settingsTab.containerEl.isShown()) this.settingsTab.update();
		},
	};

	/** Every module's editor extensions, registered once as one array. */
	private readonly editorExtensions: Extension[] = [];
	private readonly extensionsById = new Map<string, Extension>();

	/** The modules switched on, each running as a child of the plugin. */
	private running = new Map<string, Component>();

	private readonly settingsTab = new AnvilToolsSettingTab(this.app, this);

	async onload(): Promise<void> {
		const saved = (await this.loadData()) as SavedData | null;
		this.data = loadSettings(saved);
		if (this.data.dataVersion > DATA_VERSION) {
			new Notice(
				"Anvil-Tools: these settings were saved by a newer version of the plugin. " +
					"Update it to be sure everything they hold is understood."
			);
		}

		this.registerEditorExtension(this.editorExtensions);
		this.addSettingTab(this.settingsTab);
		this.addModuleCommands();
		this.syncModules();

		// This note and Vault, in the Anvil sidebar the Anvil plugins share: whichever
		// loads first hosts it.
		setUpAnvilSidebar(this);
		for (const section of toolsSections({
			app: this.app,
			data: () => this.data,
			running: (id) => this.running.get(id),
			onModulesChanged: (callback) => {
				const ref = this.moduleEvents.on("changed", callback);
				return () => this.moduleEvents.offref(ref);
			},
		}))
			addSidebarSection(this, section);

		// Last, so another Anvil plugin told of it finds everything ready.
		publishApi(this, this.createApi());
	}

	/**
	 * Settings rewritten from outside, by Obsidian Sync most often. Taken in at once:
	 * otherwise the next save here would write this device's older copy over them.
	 */
	async onExternalSettingsChange(): Promise<void> {
		const before = anvilFolder(this.data);
		this.data = loadSettings((await this.loadData()) as SavedData | null);
		// The files came by Sync with the setting, or will: nothing is moved here.
		const folder = anvilFolder(this.data);
		if (folder !== before) this.folderEvents.trigger("changed", folder, before, false);
		this.syncModules();
		this.moduleEvents.trigger("changed");
		if (this.settingsTab.containerEl.isShown()) this.settingsTab.update();
	}

	async save(): Promise<void> {
		this.pruneFormerNames();
		await this.saveData(this.data);
	}

	/** Lets go of names owned properties had that no note uses any more. */
	private pruneFormerNames(): void {
		if (!OWNED_KEYS.some((which) => formerOf(this.data, which).length)) return;
		const used = new Set<string>();
		for (const file of this.app.vault.getMarkdownFiles()) {
			for (const key of Object.keys(this.app.metadataCache.getFileCache(file)?.frontmatter ?? {})) used.add(key.toLowerCase());
		}
		pruneFormer(this.data, used);
	}

	isOn(id: string): boolean {
		return this.data.modules[id] === true;
	}

	async setModule(id: string, on: boolean): Promise<void> {
		this.data.modules[id] = on;
		await this.save();
		this.syncModules();
		this.moduleEvents.trigger("changed");
		// Switched off, its fonts are gone; switched on, it says so once they're loaded.
		if (id === TOOLS_MODULES.fonts && !on) this.context.fontsChanged({});
	}

	/** A module's running component, while it is on. */
	runningModule(id: string): Component | undefined {
		return this.running.get(id);
	}

	/** Each module's commands, offered only while it is on. */
	private addModuleCommands(): void {
		for (const module of MODULES) {
			for (const command of module.commands ?? []) {
				this.addCommand({
					id: `${module.id}-${command.id}`,
					name: command.name,
					checkCallback: (checking) => {
						const running = this.running.get(module.id);
						if (!running) return false;
						if (!checking) command.run(running);
						return true;
					},
				});
			}
		}
	}

	/** Starts the modules switched on and stops the ones switched off. */
	private syncModules(): void {
		for (const module of MODULES) {
			const running = this.running.get(module.id);
			if (this.isOn(module.id) && !running) {
				this.running.set(module.id, this.addChild(module.create(this.context)));
			} else if (!this.isOn(module.id) && running) {
				this.removeChild(running);
				this.running.delete(module.id);
			}
		}
	}

	private createApi(): AnvilToolsApi {
		return {
			plugin: TOOLS_PLUGIN_ID,
			pluginVersion: this.manifest.version,
			apiVersion: TOOLS_API_VERSION,
			modules: () => MODULES.map(({ id, name }) => ({ id, name, on: this.isOn(id) })),
			isOn: (id) => this.isOn(id),
			propertiesOnOpen: async (path) => {
				const fold = this.running.get(TOOLS_MODULES.foldProperties);
				return fold instanceof FoldPropertiesModule ? fold.decisionFor(path) : undefined;
			},
			fonts: () => {
				const fonts = this.running.get(TOOLS_MODULES.fonts);
				return fonts instanceof FontsModule ? fonts.families() : [];
			},
			installFonts: async (fonts) => {
				const module = this.running.get(TOOLS_MODULES.fonts);
				return module instanceof FontsModule ? module.installFonts(fonts) : null;
			},
			onFontsChanged: (callback, owner) => {
				owner.registerEvent(
					this.fontEvents.on("changed", (renamed: Record<string, string>) => callback(renamed))
				);
			},
			anvilFolder: () => anvilFolder(this.data),
			setAnvilFolder: (folder) => this.setAnvilFolder(folder),
			onAnvilFolderChanged: (callback, owner) => {
				owner.registerEvent(
					this.folderEvents.on("changed", (folder: string, from: string, moved: boolean) =>
						callback(folder, from, moved)
					)
				);
			},
			onModulesChanged: (callback, owner) => {
				owner.registerEvent(this.moduleEvents.on("changed", () => callback()));
			},
			glyphsOf: (font, doc) => glyphsOfFont(this.app, font, this.data.fonts.entries, doc),
		};
	}

	/**
	 * Sets the Anvil folder, from these settings or another Anvil plugin's: Anvil-Tools'
	 * files move there, and every plugin following it hears.
	 */
	async setAnvilFolder(value: unknown): Promise<void> {
		const before = anvilFolder(this.data);
		GENERAL_CONTROLS["general.folder"].set(this.data, value);
		const folder = anvilFolder(this.data);
		if (folder === before) return;
		await this.save();
		this.anvilFolderMoved(before);
		this.folderEvents.trigger("changed", folder, before, true);
		this.moduleEvents.trigger("changed");
		if (this.settingsTab.containerEl.isShown()) this.settingsTab.update();
	}

	/**
	 * The Anvil folder was renamed from `fromRoot`: each running module moves what it
	 * keeps there.
	 */
	anvilFolderMoved(fromRoot: string): void {
		if (fromRoot === anvilFolder(this.data)) return;
		for (const running of this.running.values()) {
			if (followsAnvilFolder(running)) running.anvilFolderMoved(fromRoot);
		}
	}

	/** The control a namespaced setting key belongs to, as "fold-properties.folders". */
	controlFor(key: string): ModuleControl | undefined {
		if (key in GENERAL_CONTROLS) return GENERAL_CONTROLS[key];
		for (const module of MODULES) {
			const control = module.controls[key];
			if (control) return control;
		}
		return undefined;
	}
}

/** A module's description, marked "Desktop only" when it can't work on phones and tablets. */
function moduleDesc(module: ToolModule): string | DocumentFragment {
	if (!module.desktopOnly) return module.description;
	return createFragment((frag) => {
		frag.createSpan({ cls: "at-desktop-only", text: "Desktop only" });
		frag.appendText(module.description);
	});
}

/** The key a module's on/off switch is stored under in the settings tab. */
const switchKey = (id: string): string => `module:${id}`;

/**
 * Settings, described as definitions so that Obsidian draws them and finds them in
 * its settings search. One group per module: its switch first, and its own settings
 * beneath, shown while it is on.
 */
class AnvilToolsSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: AnvilToolsPlugin) {
		super(app, plugin);
	}

	getControlValue(key: string): unknown {
		if (key.startsWith("module:")) return this.plugin.isOn(key.slice("module:".length));
		if (key === "general.propertyPrefix") return this.plugin.data.propertyPrefix;
		return this.plugin.controlFor(key)?.get(this.plugin.data);
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key.startsWith("module:")) {
			await this.plugin.setModule(key.slice("module:".length), value === true);
			// The module's own settings appear or go with it.
			this.update();
			return;
		}
		if (key === "general.folder") {
			await this.plugin.setAnvilFolder(value);
			return;
		}
		if (key === "general.propertyPrefix") {
			setPropertyPrefix(this.plugin.data, value);
			await this.plugin.save();
			this.plugin.moduleEvents.trigger("changed");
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
		const general: SettingDefinitionItem = {
			type: "group",
			id: "general",
			heading: "Files",
			cls: "at-module",
			items: [
				{
					name: "Anvil folder",
					desc:
						"Where the files the tools make are kept, each kind in its own folder inside it: " +
						"Backups, Dictionary, Exports, Fonts, Raster, Vectors. Changing it moves them. Files you put elsewhere stay there. " +
						"Other Anvil plugins use this folder too, unless told not to in their settings, and can change it.",
					control: { type: "folder", key: "general.folder", placeholder: "Anvil" },
				},
				{
					name: "Property prefix",
					desc:
						"What the properties the tools own start with, as in every Anvil plugin: anv- unless you change it. " +
						"Blank for none. Each property's own name can be changed under its tool; notes that use a name it had still work.",
					control: { type: "text", key: "general.propertyPrefix", placeholder: "anv-" },
				},
			],
		};
		return [general, ...this.moduleGroups()];
	}

	private moduleGroups(): SettingDefinitionItem[] {
		return MODULES.map((module) => {
			const visible = (): boolean => this.plugin.isOn(module.id);
			const [first, ...rest] = module.settings;
			const headed = first?.heading ? module.settings : rest;
			return {
				type: "group" as const,
				id: module.id,
				heading: module.name,
				// One card per tool, its sections inside it, so tools are told apart at a glance.
				cls: "at-module",
				items: [
					{
						name: "Turn on",
						id: `${module.id}-on`,
						desc: moduleDesc(module),
						control: { type: "toggle" as const, key: switchKey(module.id) },
					},
					// Rows the module puts first, such as where its files go.
					...(() => {
						const running = this.plugin.runningModule(module.id);
						return running && module.leadRows ? module.leadRows(running).map((item) => ({ ...item, visible })) : [];
					})(),
					// A first section with no heading of its own sits under the switch.
					...(first && !first.heading ? first.items.map((item) => ({ ...item, visible })) : []),
					// Commands that are also buttons, run on the module while it is on.
					...(module.commands ?? [])
						.filter((command) => command.button)
						.map((command) => ({
							name: command.button?.name ?? command.name,
							id: `${module.id}-${command.id}`,
							desc: command.button?.desc,
							visible,
							action: () => {
								const running = this.plugin.runningModule(module.id);
								if (running) command.run(running);
							},
						})),
					// Rows that list what the module holds, while it is running.
					...(() => {
						const running = this.plugin.runningModule(module.id);
						return running && module.rows ? module.rows(running).map((item) => ({ ...item, visible })) : [];
					})(),
					// Each further section: a heading row inside the card, then its settings.
					...headed.flatMap((section) => [
						{
							name: section.heading ?? "",
							id: `${module.id}-${section.heading ?? ""}`,
							visible,
							searchable: false,
							render: (setting: Setting) => {
								setting.setHeading();
								setting.settingEl.addClass("at-module-section");
							},
						},
						...section.items.map((item) => ({ ...item, visible })),
					]),
				],
			};
		});
	}

}
