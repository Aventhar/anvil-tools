/**
 * Choosing an icon from Obsidian's own set, or an SVG picture from the vault.
 */

import { App, FuzzyMatch, FuzzySuggestModal, TFile, getIconIds, setIcon } from "obsidian";

/** "lucide-sword" → "sword": the name without the set's prefix. */
export function iconName(id: string): string {
	return id.replace(/^lucide-/, "");
}

export class IconPickerModal extends FuzzySuggestModal<string> {
	constructor(
		app: App,
		private onPick: (id: string) => void
	) {
		super(app);
		this.setPlaceholder("Find an icon");
		this.modalEl.addClass("at-icon-picker");
	}

	getItems(): string[] {
		return getIconIds();
	}

	getItemText(id: string): string {
		return iconName(id);
	}

	renderSuggestion(match: FuzzyMatch<string>, el: HTMLElement): void {
		el.addClass("at-icon-choice");
		setIcon(el.createSpan({ cls: "at-icon-choice-icon" }), match.item);
		el.createSpan({ text: iconName(match.item) });
	}

	onChooseItem(id: string): void {
		this.onPick(id);
	}
}

export class SvgPickerModal extends FuzzySuggestModal<TFile> {
	constructor(
		app: App,
		/** Listed first: the Vectors folder under the Anvil folder. */
		private preferredFolder: string,
		private onPick: (path: string) => void
	) {
		super(app);
		this.setPlaceholder(`Find an SVG file. Keep them in ${preferredFolder} to find them first.`);
		this.emptyStateText = `No SVG files in the vault yet. Put some in ${preferredFolder}.`;
	}

	getItems(): TFile[] {
		const inPreferred = (f: TFile): boolean => f.path.startsWith(`${this.preferredFolder}/`);
		return this.app.vault
			.getFiles()
			.filter((f) => f.extension.toLowerCase() === "svg")
			.sort((a, b) => Number(inPreferred(b)) - Number(inPreferred(a)) || a.path.localeCompare(b.path));
	}

	/** Inside Vectors, the path from there, which starts with the library's name. */
	getItemText(file: TFile): string {
		const prefix = `${this.preferredFolder}/`;
		return file.path.startsWith(prefix) ? file.path.slice(prefix.length) : file.path;
	}

	renderSuggestion(match: FuzzyMatch<TFile>, el: HTMLElement): void {
		el.addClass("at-icon-choice");
		el.createEl("img", { cls: "at-svg-choice-image", attr: { src: this.app.vault.getResourcePath(match.item), alt: "" } });
		el.createSpan({ text: this.getItemText(match.item) });
	}

	onChooseItem(file: TFile): void {
		this.onPick(file.path);
	}
}
