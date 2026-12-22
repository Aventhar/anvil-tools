/**
 * Choosing which font families go into a font package.
 */

import { Modal, Notice, Setting } from "obsidian";
import type { FontsModule } from "../modules/fonts";
import { familiesOf } from "../modules/fonts";
import { describeFace } from "./font-files";

/**
 * Every family, checked to go in, except those whose license restricts sharing: those
 * start unchecked, with a warning, so passing one on is a choice made knowingly.
 */
export class FontExportModal extends Modal {
	private chosen = new Set<string>();

	constructor(private fonts: FontsModule) {
		super(fonts.app);
	}

	onOpen(): void {
		const families = familiesOf(this.fonts.entries());
		this.titleEl.setText("Export fonts");
		const { contentEl } = this;
		contentEl.addClass("at-font-import");

		if (families.length === 0) {
			contentEl.createEl("p", { text: "There are no fonts to export yet. Import some first." });
			return;
		}

		contentEl.createEl("p", {
			text:
				"Every face of each family checked goes into one zip, with a fonts.json saying what " +
				`each file is, saved to ${this.fonts.exportFolder()}. Any zip tool can open it.`,
		});

		for (const { family, faces } of families) {
			const restricted = faces.some((f) => f.embedding === "restricted");
			if (!restricted) this.chosen.add(family);
			const row = new Setting(contentEl).setName(family).setDesc(faces.map(describeFace).join(", "));
			row.nameEl.addClass("at-font-family-name");
			row.nameEl.style.fontFamily = `"${family}"`;
			if (restricted) {
				row.descEl.createDiv({
					cls: "at-font-warning",
					text: "Its maker says it must not be passed on. Check its license before checking its box.",
				});
			}
			row.addToggle((toggle) =>
				toggle.setValue(!restricted).onChange((on) => {
					if (on) this.chosen.add(family);
					else this.chosen.delete(family);
				})
			);
		}

		new Setting(contentEl)
			.addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()))
			.addButton((b) =>
				b
					.setButtonText("Export")
					.setCta()
					.onClick(async () => {
						if (this.chosen.size === 0) {
							new Notice("Check at least one family to export.");
							return;
						}
						const path = await this.fonts.exportPackage([...this.chosen]);
						new Notice(`Exported the fonts to ${path}.`);
						this.close();
					})
			);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
