import type { Extension } from "@codemirror/state";
import { Component, Events, Plugin, normalizePath } from "obsidian";
import { AnvilToolsApi, TOOLS_API_VERSION, TOOLS_MODULES, TOOLS_PLUGIN_ID, publishApi } from "./src/kit";
import type { PaletteColor } from "./src/kit/palette";
import { PaletteStore } from "./src/kit/palette-store";
import { addSidebarSection } from "./src/kit/sidebar";
import { warnIfNewer } from "./src/kit/ui/settings";
import { setUpAnvilSidebar } from "./src/kit/ui/sidebar-view";
import { ensureFolder } from "./src/kit/vault-files";
import { GENERAL_CONTROLS, MODULES, ModuleCommand, ModuleControl, followsAnvilFolder } from "./src/modules";
import { ANVIL_SUBFOLDERS, ToolContext, anvilFolder, anvilSubfolder } from "./src/modules/context";
import { FoldPropertiesModule } from "./src/modules/fold-properties";
import { FontsModule } from "./src/modules/fonts";
import { StyledSymbolsModule } from "./src/modules/styled-symbols";
import { Baked, bakeDeleted } from "./src/palette-colors";
import { RENAME_OLD_COMMAND, offerRenameOldProperties } from "./src/old-properties";
import { OWNED_KEYS, formerOf, nameOf, pruneFormer } from "./src/property-names";
import { SAMPLES_FOLDER, SAMPLES_ROOT, cleanFolder, sampleFiles, samplesToAdd } from "./src/samples";
import { SampleInstaller, SampleReport } from "./src/samples-modal";
import { AnvilToolsData, DATA_VERSION, SavedData, defaultData, loadSettings } from "./src/settings";
import { AnvilToolsSettingTab } from "./src/settings-tab";
import { toolsSections } from "./src/sidebar-sections";
import { forgetGlyphLists, glyphsOfFont } from "./src/symbols/font-source";

export default class AnvilToolsPlugin extends Plugin implements SampleInstaller {
	data: AnvilToolsData = defaultData();

	/** Fires "changed" when a module is switched, or its settings change. */
	readonly moduleEvents = new Events();

	/** Fires "changed" with (folder, from, moved) when the Anvil folder changes. */
	readonly folderEvents = new Events();

	/** Fires "changed" with the renamed families when the installed fonts change. */
	readonly fontEvents = new Events();

	/**
	 * The suite's palette: named colors every color picker offers, kept in the Anvil
	 * folder and shared with every Anvil plugin (anvil-kit's PaletteStore). Listed under
	 * Colors in settings, and moved with the Anvil folder.
	 */
	readonly palette = new PaletteStore(this.app, { folder: () => anvilFolder(this.data) });

	/** What each module is given. */
	readonly context: ToolContext = {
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
		palette: this.palette,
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
		warnIfNewer("Anvil-Tools", this.data.dataVersion, DATA_VERSION);

		// Before the tools and the settings tab, which use it from the start.
		this.addChild(this.palette);
		this.register(this.palette.onChange((colors) => this.paletteChanged(colors)));

		this.registerEditorExtension(this.editorExtensions);
		this.addSettingTab(this.settingsTab);
		this.addModuleCommands();
		this.addCommand({
			id: "rename-old-tool-properties",
			name: RENAME_OLD_COMMAND,
			callback: () => void offerRenameOldProperties(this.app, this.data),
		});
		this.syncModules();

		// Tools (note) and Tools (vault), in the Anvil sidebar the Anvil plugins share: whichever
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
		if (folder !== before) {
			// The palette came by Sync with the setting, or will: it's read from there.
			void this.palette.reload();
			this.folderEvents.trigger("changed", folder, before, false);
		}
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

	/** Each module's commands, its Export and Import included, offered only while it is on. */
	private addModuleCommands(): void {
		for (const module of MODULES) {
			const exchange = module.exchange ? [module.exchange.export, module.exchange.import] : [];
			for (const command of [...(module.commands ?? []), ...exchange]) {
				this.addCommand({
					id: `${module.id}-${command.id}`,
					name: command.name,
					checkCallback: (checking) => {
						const running = this.running.get(module.id);
						if (!running) return false;
						if (!checking) command.run(running, this.context);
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
		const to = anvilFolder(this.data);
		if (fromRoot === to) return;
		// The palette is every Anvil plugin's: whichever notices first moves it, and the
		// others find it there. With Anvil-Tools alone, it's Anvil-Tools.
		this.palette.moveFolder(fromRoot, to).catch((error: unknown) => console.error("Anvil-Tools: moving the palette failed", error));
		for (const running of this.running.values()) {
			if (followsAnvilFolder(running)) running.anvilFolderMoved(fromRoot);
		}
		this.moveSamples(fromRoot).catch((error: unknown) => console.error("Anvil-Tools: moving the samples failed", error));
	}

	/** The palette as last seen, to tell what a change changed. Null until it's first read. */
	private knownColors: PaletteColor[] | null = null;

	/**
	 * The palette changed, here, in another plugin or on another device. A color
	 * deleted is written into the tools' own data wherever it was used, so nothing
	 * changes how it looks (SUITE.md, Data). Settings redraw when the list itself
	 * changed, not at every step of a color being picked.
	 */
	private paletteChanged(colors: PaletteColor[]): void {
		const before = this.knownColors;
		this.knownColors = colors;
		// No file is a palette not there yet (Sync, a folder moving), not one emptied.
		if (before && this.app.vault.getFileByPath(this.palette.path)) {
			const baked = bakeDeleted(this.data, before, colors);
			if (baked.baseStyles || baked.noteStyles || baked.glyphs) void this.toolDataChanged(baked);
		}
		const list = (cs: PaletteColor[]): string => JSON.stringify(cs.map((c) => [c.id, c.name]));
		if (list(before ?? []) !== list(colors) && this.settingsTab.containerEl.isShown()) this.settingsTab.update();
	}

	/** After the tools' styles or glyphs changed from outside their own settings: saved, and drawn again. */
	private async toolDataChanged(what: Pick<Baked, "glyphs">): Promise<void> {
		await this.save();
		// Note styles and base styles draw again when they hear this.
		this.moduleEvents.trigger("changed");
		const glyphs = this.running.get("styled-symbols");
		if (what.glyphs && glyphs instanceof StyledSymbolsModule) glyphs.redraw();
		if (this.settingsTab.containerEl.isShown()) this.settingsTab.update();
	}

	/** Where the samples are offered to go: a folder of their own in the Anvil folder's Samples. */
	samplesFolder(): string {
		return normalizePath(`${anvilSubfolder(this.data, "samples")}/${SAMPLES_FOLDER}`);
	}

	/**
	 * Writes the samples into a folder, keeping any file already there, after adding the
	 * note style and glyphs they show where the vault doesn't have them.
	 */
	async installSamples(folder: string): Promise<SampleReport> {
		const to = cleanFolder(folder);
		const files = sampleFiles(to, {
			style: nameOf(this.data, "style"),
			fold: nameOf(this.data, "fold"),
			view: nameOf(this.data, "view"),
			lock: nameOf(this.data, "lock"),
		});
		if (!files.length) throw new Error("that isn't a folder name.");
		const report: SampleReport = { written: 0, kept: [], styleAdded: null, glyphsAdded: [] };
		const stamp = Date.now().toString(36);
		const { style, glyphs } = samplesToAdd(this.data.noteStyles, this.data.symbols.rules, (i) => `rule-${stamp}-sample-${i}`);
		if (style) {
			this.data.noteStyles.styles.push(style);
			report.styleAdded = style.name;
		}
		if (glyphs.length) {
			this.data.symbols.rules.push(...glyphs);
			report.glyphsAdded = glyphs.map((g) => g.match);
		}
		if (style || glyphs.length) await this.toolDataChanged({ glyphs: glyphs.length > 0 });
		const { vault } = this.app;
		for (const file of files) {
			const path = normalizePath(file.path);
			if (vault.getAbstractFileByPath(path)) {
				report.kept.push(path);
				continue;
			}
			await ensureFolder(this.app, path.slice(0, path.lastIndexOf("/")));
			await vault.create(path, file.text);
			report.written++;
		}
		return report;
	}

	/**
	 * The Anvil folder moved: Anvil-Tools' samples go with it, and only they, unless
	 * something is already in their place. Other plugins move their own.
	 */
	private async moveSamples(fromRoot: string): Promise<void> {
		// Samples/Tools, and Samples/Anvil-Tools Examples from before 1.16.
		for (const name of [SAMPLES_FOLDER, SAMPLES_ROOT]) {
			const from = normalizePath(`${fromRoot}/${ANVIL_SUBFOLDERS.samples}/${name}`);
			const to = normalizePath(`${anvilSubfolder(this.data, "samples")}/${name}`);
			const folder = this.app.vault.getFolderByPath(from);
			if (!folder || from === to || this.app.vault.getAbstractFileByPath(to)) continue;
			await ensureFolder(this.app, to.slice(0, to.lastIndexOf("/")));
			await this.app.fileManager.renameFile(folder, to);
			// The old Samples folder goes, if that left it empty.
			const old = this.app.vault.getFolderByPath(from.slice(0, from.lastIndexOf("/")));
			if (old && old.children.length === 0) await this.app.fileManager.trashFile(old);
		}
	}

	/** Runs one of a module's commands on it, while it's on. */
	runCommand(id: string, command: ModuleCommand): void {
		const running = this.running.get(id);
		if (running) command.run(running, this.context);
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
