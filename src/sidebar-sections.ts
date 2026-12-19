/**
 * Anvil-Tools' sections of the Anvil sidebar (src/kit/sidebar.ts):
 *
 * - This note: the tools that act on the note in front. Hidden properties shown or
 *   not, Note view's lock, and the inline glyphs the note uses.
 * - Vault: the tools for the whole vault. The last backup and Back up now, the
 *   trash, and the spelling list. Folded at first.
 *
 * Each row shows only while its tool is on, and a section with no row is hidden.
 */

import { App, Component, MarkdownView, Setting, TFile, moment } from "obsidian";
import { SIDEBAR_ORDER, SidebarNote, SidebarSection } from "./kit/sidebar";
import { AnvilToolsData } from "./settings";
import { HiddenPropertiesModule } from "./modules/hidden-properties";
import { NoteDefaultViewModule, isLocked, viewFacts } from "./modules/note-default-view";
import { StyledSymbolsModule } from "./modules/styled-symbols";
import { VaultBackupModule } from "./modules/vault-backup";
import { ObsidianTrashModule, TrashModal } from "./modules/obsidian-trash";
import { SpellcheckDictionaryModule } from "./modules/spellcheck-dictionary";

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

export function toolsSections(host: ToolsSectionHost): SidebarSection[] {
	return [noteSection(host), vaultSection(host)];
}

function noteSection(host: ToolsSectionHost): SidebarSection {
	return {
		id: NOTE_SECTION_ID,
		plugin: "anvil-tools",
		title: "This note",
		order: SIDEBAR_ORDER.note,
		open(el, panel) {
			const { app } = host;
			const hidden = (): HiddenPropertiesModule | null => as(host.running("hidden-properties"), HiddenPropertiesModule);
			const noteView = (): NoteDefaultViewModule | null => {
				const module = as(host.running("note-default-view"), NoteDefaultViewModule);
				return module && host.data().noteView.lockOn ? module : null;
			};
			const glyphs = (): StyledSymbolsModule | null => as(host.running("styled-symbols"), StyledSymbolsModule);
			let shown: TFile | null = null;

			const draw = (note: SidebarNote): void => {
				el.empty();
				const file = note.file;
				if (!file) return;
				const view = note.leaf?.view instanceof MarkdownView ? note.leaf.view : undefined;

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
						setting.addButton((b) => b.setButtonText("Unlock for now").onClick(() => viewModule.unlockActive(view)));
						setting.addButton((b) => b.setButtonText("Remove the lock").onClick(() => void viewModule.removeLockActive(view)));
					} else {
						setting.addButton((b) => b.setButtonText("Lock").onClick(() => void viewModule.lockActive(view)));
					}
				}

				const glyphModule = glyphs();
				if (glyphModule) {
					const setting = new Setting(el).setName("Inline glyphs").setDesc("Looking…");
					void app.vault.cachedRead(file).then((text) => {
						if (file !== shown) return;
						const found = glyphsIn(
							text,
							glyphModule.rules().map((r) => r.match)
						);
						setting.setDesc(found.length ? found.map((g) => `${g.match} ×${g.count}`).join(", ") : "None of your glyphs is in this note.");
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

			return {
				shows: (note) => note.file?.extension === "md" && (hidden() !== null || noteView() !== null || glyphs() !== null),
				update(note) {
					shown = note.file;
					draw(note);
				},
				close() {
					stopModules();
					app.metadataCache.offref(onMetadata);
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
		title: "Vault",
		order: SIDEBAR_ORDER.vault,
		foldedAtFirst: true,
		open(el, panel) {
			const backup = (): VaultBackupModule | null => as(host.running("vault-backup"), VaultBackupModule);
			const trash = (): ObsidianTrashModule | null => as(host.running("obsidian-trash"), ObsidianTrashModule);
			const spelling = (): SpellcheckDictionaryModule | null => as(host.running("spellcheck-dictionary"), SpellcheckDictionaryModule);

			const draw = (): void => {
				el.empty();
				const backupModule = backup();
				if (backupModule) {
					const at = backupModule.lastBackupAt();
					new Setting(el)
						.setName("Vault backup")
						.setDesc(at ? `Last backup ${moment(at).fromNow()}.` : "No backup yet.")
						.addButton((b) =>
							b.setButtonText("Back up now").onClick(async () => {
								b.setDisabled(true);
								await backupModule.backUp();
								draw();
							})
						)
						.addButton((b) => b.setButtonText("Show backups").onClick(() => void backupModule.showBackups()));
				}
				const trashModule = trash();
				if (trashModule) {
					const setting = new Setting(el)
						.setName("Trash")
						.setDesc("")
						.addButton((b) => b.setButtonText("Open trash").onClick(() => new TrashModal(trashModule).open()));
					void trashModule.entries().then((entries) => {
						setting.setDesc(entries.length === 0 ? "Empty." : entries.length === 1 ? "1 item." : `${entries.length} items.`);
					});
				}
				const spellingModule = spelling();
				if (spellingModule) {
					new Setting(el)
						.setName("Spelling list")
						.addButton((b) => b.setButtonText("Open list").onClick(() => void spellingModule.openNote()));
				}
			};

			const redraw = (): void => {
				draw();
				panel.refresh();
			};
			const stopModules = host.onModulesChanged(redraw);

			return {
				shows: () => backup() !== null || trash() !== null || spelling() !== null,
				// Not about the note: drawn again when shown for another, for fresh times and counts.
				update: () => draw(),
				close() {
					stopModules();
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
