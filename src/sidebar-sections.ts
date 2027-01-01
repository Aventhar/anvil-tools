/**
 * Anvil-Tools' sections of the Anvil sidebar (src/kit/sidebar.ts):
 *
 * - Tools (note): the tools that act on the note in front. Its properties folded or not
 *   (and why, as it opens; told again however they're folded), hidden properties shown
 *   or not, Note view's lock, and the inline glyphs the note uses, each opening its own
 *   settings. For a base, or a note with one in it, Export base views' two buttons.
 * - Tools (vault): the tools for the whole vault. The last backup and Back up now, the
 *   trash, and the spelling list. Folded at first. The backup's time is told again
 *   each minute, and the trash counted again when files are deleted or come back.
 *
 * Each row shows only while its tool is on, and a section with no row is hidden.
 */

import { App, Component, MarkdownView, Setting, TFile } from "obsidian";
import { SIDEBAR_ORDER, SidebarNote, SidebarSection } from "./kit/sidebar";
import { AnvilToolsData } from "./settings";
import { watchSwitcher } from "./modules/base-view-menu";
import { ExportBaseViewsModule } from "./modules/export-base-views";
import { HiddenPropertiesModule } from "./modules/hidden-properties";
import { NoteDefaultViewModule, isLocked, viewFacts } from "./modules/note-default-view";
import { StyledSymbolsModule } from "./modules/styled-symbols";
import { SymbolRuleModal } from "./symbols/rule-modal";
import { renderSymbol } from "./symbols/display";
import { FoldPropertiesModule } from "./modules/fold-properties";
import { TOOLS_MODULES } from "./kit";
import { plural } from "./kit/text";
import { VaultBackupModule } from "./modules/vault-backup";
import { ObsidianTrashModule, TrashModal } from "./modules/obsidian-trash";
import { SpellcheckDictionaryModule } from "./modules/spellcheck-dictionary";
import { NoteStylesModule } from "./modules/note-styles";
import { NoteStyleModal } from "./notestyles/style-modal";
import { chooseNoteStyle } from "./notestyles/commands";

export const NOTE_SECTION_ID = "anvil-tools.note";
export const VAULT_SECTION_ID = "anvil-tools.vault";

/** What the sections need from the plugin. */
export interface ToolsSectionHost {
	app: App;
	data(): AnvilToolsData;
	/** A tool's running component, while it's on. */
	running(id: string): Component | undefined;
	/** Calls back when a tool is turned on or off, until the returned function is called. */
	onModulesChanged(callback: () => void): () => void;
}

/** How often each glyph's text appears in a note: only those that do, most first. */
export function glyphsIn(text: string, matches: string[]): Array<{ match: string; count: number }> {
	const found: Array<{ match: string; count: number }> = [];
	for (const match of new Set(matches)) {
		if (!match) continue;
		const count = text.split(match).length - 1;
		if (count > 0) found.push({ match, count });
	}
	return found.sort((a, b) => b.count - a.count || a.match.localeCompare(b.match));
}

/** How long ago `at` was, in words: "just now", "5 minutes ago", "yesterday". */
export function sinceText(at: number, now: number): string {
	const minutes = Math.floor((now - at) / 60_000);
	if (minutes < 1) return "just now";
	if (minutes < 60) return minutes === 1 ? "a minute ago" : `${minutes} minutes ago`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return hours === 1 ? "an hour ago" : `${hours} hours ago`;
	const days = Math.floor(hours / 24);
	return days === 1 ? "yesterday" : `${days} days ago`;
}

/** The trash's size in words. */
export function trashText(count: number): string {
	return count === 0 ? "Empty." : `${plural(count, "item")}.`;
}

export function toolsSections(host: ToolsSectionHost): SidebarSection[] {
	return [noteSection(host), vaultSection(host)];
}

function noteSection(host: ToolsSectionHost): SidebarSection {
	return {
		id: NOTE_SECTION_ID,
		plugin: "anvil-tools",
		title: "Tools (note)",
		order: SIDEBAR_ORDER.note,
		open(el, panel) {
			const { app } = host;
			const hidden = (): HiddenPropertiesModule | null => as(host.running("hidden-properties"), HiddenPropertiesModule);
			const noteView = (): NoteDefaultViewModule | null => {
				const module = as(host.running("note-default-view"), NoteDefaultViewModule);
				return module && host.data().noteView.lockOn ? module : null;
			};
			const glyphs = (): StyledSymbolsModule | null => as(host.running("styled-symbols"), StyledSymbolsModule);
			const fold = (): FoldPropertiesModule | null => as(host.running(TOOLS_MODULES.foldProperties), FoldPropertiesModule);
			const styles = (): NoteStylesModule | null => as(host.running("note-styles"), NoteStylesModule);
			const baseViews = (): ExportBaseViewsModule | null => as(host.running("export-base-views"), ExportBaseViewsModule);
			let shown: TFile | null = null;
			/** Stops watching the shown note's properties fold, for the row drawn last. */
			let stopWatching = (): void => {};

			/** Save and copy, for a view of the base in front or of one in the note. `asks`: they let the user choose which. */
			const addExport = (setting: Setting, module: ExportBaseViewsModule, asks: boolean): void => {
				const more = asks ? "…" : "";
				setting
					.addButton((b) => b.setButtonText(`Save as a new base${more}`).onClick(() => void module.saveActive()))
					.addButton((b) => b.setButtonText(`Copy as a code block${more}`).onClick(() => void module.copyActive()));
			};

			/** A base in front: the view it shows, told again as it's switched. */
			const drawBase = (note: SidebarNote, file: TFile): void => {
				const module = baseViews();
				if (!module || !note.leaf) return;
				const { leaf } = note;
				const setting = new Setting(el).setName("Base view");
				const tell = (): void => void setting.setDesc(module.shownIn(leaf, file) ?? "");
				tell();
				addExport(setting, module, false);
				stopWatching = watchSwitcher(leaf.view.containerEl, tell);
			};

			const draw = (note: SidebarNote): void => {
				el.empty();
				stopWatching();
				stopWatching = () => {};
				const file = note.file;
				if (!file) return;
				if (file.extension === "base") return drawBase(note, file);
				const view = note.leaf?.view instanceof MarkdownView ? note.leaf.view : undefined;

				const foldModule = fold();
				const folded = foldModule && view ? foldModule.isFolded(view) : null;
				if (foldModule && view && folded !== null) {
					const setting = new Setting(el)
						.setName("Properties")
						.setDesc(folded ? "Folded." : "Open.")
						.addButton((b) => {
							b.setButtonText(folded ? "Unfold" : "Fold").onClick(() => foldModule.toggle(view));
						});
					// However they're folded, from here or their own heading, the row follows.
					stopWatching = foldModule.watchFold(view, () => draw(note));
					void foldModule.reasonFor(view).then((reason) => {
						if (file === shown && reason) setting.setDesc(`${folded ? "Folded" : "Open"}. ${reason}`);
					});
				}

				const hiddenModule = hidden();
				if (hiddenModule) {
					new Setting(el)
						.setName("Hidden properties")
						.setDesc(hiddenModule.isShowing ? "Shown, faded, for now." : "Hidden.")
						.addButton((b) =>
							b.setButtonText(hiddenModule.isShowing ? "Hide them again" : "Show hidden properties").onClick(() => {
								hiddenModule.toggleShowing();
								draw(note);
							})
						);
				}

				const viewModule = noteView();
				if (viewModule) {
					const locked = isLocked(viewFacts(app, file).properties, host.data().noteView);
					const setting = new Setting(el)
						.setName("Note view")
						.setDesc(locked ? "Locked: it opens in Reading view." : "Not locked.");
					if (locked) {
						setting.addButton((b) => b.setButtonText("Unlock until closed").onClick(() => viewModule.unlockActive(view)));
						setting.addButton((b) => b.setButtonText("Delete lock").onClick(() => void viewModule.removeLockActive(view)));
					} else {
						setting.addButton((b) => b.setButtonText("Lock").onClick(() => void viewModule.lockActive(view)));
					}
				}

				const styleModule = styles();
				if (styleModule) {
					const setting = new Setting(el).setName("Note style").setDesc("Looking…");
					void styleModule.choiceFor(file).then((choice) => {
						if (file !== shown) return;
						setting.setDesc(choice ? `${choice.style.name}. ${choice.why}` : "None: the theme's style.");
						setting.addButton((b) =>
							b.setButtonText("Choose…").onClick(() => chooseNoteStyle(styleModule, file))
						);
						if (choice) setting.addButton((b) => b.setButtonText("Edit").onClick(() => new NoteStyleModal(styleModule, choice.style).open()));
					});
				}

				const baseModule = baseViews();
				if (baseModule) {
					// Its place is kept, and filled once the note is known to have a base.
					const place = el.createDiv();
					void baseModule.hasBase(file).then((has) => {
						if (!has || file !== shown || !place.isConnected) return;
						addExport(new Setting(place).setName("Bases in this note").setDesc("Take out one of their views."), baseModule, true);
					});
				}

				const glyphModule = glyphs();
				if (glyphModule) {
					const setting = new Setting(el).setName("Inline glyphs").setDesc("Looking…");
					void app.vault.cachedRead(file).then((text) => {
						if (file !== shown) return;
						const rules = glyphModule.rules();
						const found = glyphsIn(
							text,
							rules.map((r) => r.match)
						);
						if (found.length === 0) {
							setting.setDesc("None of your glyphs is in this note.");
							return;
						}
						setting.setDesc("Select one to change it.");
						const list = setting.controlEl.createDiv({ cls: "at-sidebar-glyphs" });
						for (const { match, count } of found) {
							const rule = rules.find((r) => r.match === match);
							if (!rule) continue;
							const button = list.createEl("button", { cls: "at-sidebar-glyph", attr: { "aria-label": `Change the glyph for ${match}` } });
							button.createSpan({ cls: "at-sidebar-glyph-shown" }).append(renderSymbol(rule, rule.replace ? rule.show : rule.match, glyphModule.resourceUrl));
							button.createSpan({ cls: "at-sidebar-glyph-count", text: `×${count}` });
							button.addEventListener("click", () => {
								// Drawn again on close, so a glyph changed shows changed.
								new SymbolRuleModal(glyphModule, rule, false)
									.setCloseCallback(() => {
										if (file === shown) draw(note);
									})
									.open();
							});
						}
					});
				}
			};

			const redraw = (): void => {
				const note = panel.note();
				if (note.file === shown) draw(note);
				panel.refresh();
			};
			const stopModules = host.onModulesChanged(redraw);
			const onMetadata = app.metadataCache.on("changed", (file) => {
				if (file === shown) redraw();
			});
			// Switching between Reading and editing draws the note's properties anew.
			const onLayout = app.workspace.on("layout-change", () => {
				const note = panel.note();
				if (note.file && note.file === shown) draw(note);
			});

			return {
				shows: (note) => {
					const kind = note.file?.extension;
					if (baseViews() !== null && (kind === "base" || kind === "md")) return true;
					return kind === "md" && [fold(), hidden(), noteView(), glyphs(), styles()].some((module) => module !== null);
				},
				update(note) {
					shown = note.file;
					draw(note);
				},
				close() {
					stopModules();
					stopWatching();
					app.metadataCache.offref(onMetadata);
					app.workspace.offref(onLayout);
					el.empty();
				},
			};
		},
	};
}

function vaultSection(host: ToolsSectionHost): SidebarSection {
	return {
		id: VAULT_SECTION_ID,
		plugin: "anvil-tools",
		title: "Tools (vault)",
		order: SIDEBAR_ORDER.vault,
		foldedAtFirst: true,
		open(el, panel) {
			const backup = (): VaultBackupModule | null => as(host.running("vault-backup"), VaultBackupModule);
			const trash = (): ObsidianTrashModule | null => as(host.running("obsidian-trash"), ObsidianTrashModule);
			const spelling = (): SpellcheckDictionaryModule | null => as(host.running("spellcheck-dictionary"), SpellcheckDictionaryModule);

			let backupSetting: Setting | null = null;
			let trashSetting: Setting | null = null;

			const tellBackup = (module: VaultBackupModule): void => {
				const at = module.lastBackupAt();
				backupSetting?.setDesc(at ? `Last backup ${sinceText(at, Date.now())}.` : "No backup yet.");
			};
			const countTrash = (module: ObsidianTrashModule): void => {
				const setting = trashSetting;
				void module.count().then((count) => {
					if (setting && setting === trashSetting) setting.setDesc(trashText(count));
				});
			};

			const draw = (): void => {
				el.empty();
				backupSetting = null;
				trashSetting = null;
				const backupModule = backup();
				if (backupModule) {
					backupSetting = new Setting(el)
						.setName("Vault backup")
						.addButton((b) => {
							b.setButtonText("Back up now").onClick(async () => {
								b.setDisabled(true);
								await backupModule.backUp();
								draw();
							});
						})
						.addButton((b) => {
							b.setButtonText("Show backups").onClick(() => void backupModule.showBackups());
						});
					tellBackup(backupModule);
				}
				const trashModule = trash();
				if (trashModule) {
					trashSetting = new Setting(el)
						.setName("Trash")
						.setDesc("")
						.addButton((b) => {
							b.setButtonText("Open…").onClick(() => new TrashModal(trashModule, () => countTrash(trashModule)).open());
						});
					countTrash(trashModule);
				}
				const spellingModule = spelling();
				if (spellingModule) {
					new Setting(el).setName("Spelling list").addButton((b) => {
						b.setButtonText("Open").onClick(() => void spellingModule.openNote());
					});
				}
			};

			const redraw = (): void => {
				draw();
				panel.refresh();
			};
			const stopModules = host.onModulesChanged(redraw);

			// The backup's time, told again each minute: a scheduled backup shows within one.
			const ticking = window.setInterval(() => {
				const module = backup();
				if (module) tellBackup(module);
			}, 60_000);

			// The trash, counted again a moment after files are deleted or come back.
			let counting = 0;
			const recount = (): void => {
				window.clearTimeout(counting);
				counting = window.setTimeout(() => {
					const module = trash();
					if (module) countTrash(module);
				}, 500);
			};
			const vaultEvents = [host.app.vault.on("delete", recount), host.app.vault.on("create", recount)];

			return {
				shows: () => backup() !== null || trash() !== null || spelling() !== null,
				// Not about the note: drawn again when shown for another, for fresh times and counts.
				update: () => draw(),
				close() {
					stopModules();
					window.clearInterval(ticking);
					window.clearTimeout(counting);
					for (const ref of vaultEvents) host.app.vault.offref(ref);
					el.empty();
				},
			};
		},
	};
}

/** A running tool as its class, or null when it's off or isn't one. */
function as<T>(component: Component | undefined, type: abstract new (...args: never[]) => T): T | null {
	return component instanceof type ? component : null;
}
