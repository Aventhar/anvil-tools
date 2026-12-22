/**
 * Installing the samples: where they go, chosen in a window like Anvil-Landmarks' and
 * Anvil-Chronicles', then written by the plugin. A file already there is kept.
 */

import { App, Modal, Notice, Setting } from "obsidian";
import { plural } from "./kit/text";
import { FolderSuggest } from "./kit/ui/pickers";
import { SAMPLES_START, cleanFolder } from "./samples";

export interface SampleReport {
	/** Files written. */
	written: number;
	/** Files left as they were, because something was already at that path. */
	kept: string[];
	/** The note style added, if the vault didn't have it. */
	styleAdded: string | null;
	/** The glyphs added, by the text they match. */
	glyphsAdded: string[];
}

export interface SampleInstaller {
	installSamples(folder: string): Promise<SampleReport>;
	/** Where the samples are offered to go: their own folder in the Anvil folder's Samples. */
	samplesFolder(): string;
}

export class SamplesModal extends Modal {
	private folder: string;
	private busy = false;

	constructor(
		app: App,
		private installer: SampleInstaller
	) {
		super(app);
		this.folder = installer.samplesFolder();
	}

	onOpen(): void {
		this.titleEl.setText("Install samples");
		this.contentEl.createEl("p", {
			text:
				"Seven small notes and a base, each showing one tool: a note style, inline glyphs, a base to try base styles on, " +
				"folded properties, a note that opens in Reading view and a locked note.",
		});
		this.contentEl.createEl("p", {
			text:
				"The note style Parchment and three glyphs are added to your settings, unless you have them already. " +
				"The notes go in the folder you choose; a file already there by the same name is kept, not replaced.",
		});

		let install: HTMLButtonElement | null = null;
		new Setting(this.contentEl)
			.setName("Folder")
			.setDesc("A new folder is created if needed.")
			.addText((text) => {
				text.setValue(this.folder).onChange((value) => {
					this.folder = value;
					if (install) install.disabled = this.busy || !cleanFolder(value);
				});
				new FolderSuggest(this.app, text.inputEl);
				text.inputEl.addEventListener("keydown", (evt) => {
					if (evt.key !== "Enter" || evt.isComposing) return;
					evt.preventDefault();
					install?.click();
				});
				this.modalEl.win.setTimeout(() => text.inputEl.focus(), 0);
			});

		new Setting(this.contentEl)
			.addButton((btn) => btn.setButtonText("Cancel").onClick(() => this.close()))
			.addButton((btn) => {
				install = btn.buttonEl;
				btn
					.setButtonText("Install")
					.setCta()
					.onClick(async () => {
						if (this.busy || !cleanFolder(this.folder)) return;
						this.busy = true;
						btn.setDisabled(true).setButtonText("Installing…");
						try {
							const folder = cleanFolder(this.folder);
							const report = await this.installer.installSamples(folder);
							new Notice(describe(report, folder), 10000);
							this.close();
							void this.app.workspace.openLinkText(`${folder}/${SAMPLES_START}`, "", true);
						} catch (err) {
							new Notice(`Couldn't install the samples: ${err instanceof Error ? err.message : String(err)}`);
							this.busy = false;
							btn.setDisabled(false).setButtonText("Install");
						}
					});
			});
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

function describe(report: SampleReport, folder: string): string {
	const parts = [`Installed the samples in ${folder}: ${plural(report.written, "file")} written`];
	if (report.kept.length) parts.push(`${report.kept.length} already there and kept`);
	if (report.styleAdded) parts.push(`the note style ${report.styleAdded} added`);
	if (report.glyphsAdded.length) parts.push(`${plural(report.glyphsAdded.length, "glyph")} added: ${report.glyphsAdded.join(", ")}`);
	return `${parts.join("; ")}.`;
}
