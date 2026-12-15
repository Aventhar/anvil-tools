/**
 * Making or changing one styled-symbol rule, with a preview that follows each change.
 */

import { App, Modal, Notice, Setting } from "obsidian";
import { FontPickerModal, fontLabel } from "../fonts/font-picker";
import { ResourceUrl, renderSymbol } from "./display";
import { IconPickerModal, SvgPickerModal, iconName } from "./pickers";
import { MAX_SIZE, MIN_SIZE, SymbolRule, SymbolSource, characterCode, isComplete, parseCharacter } from "./rules";

export interface RuleModalHost {
	app: App;
	rules(): SymbolRule[];
	saveRule(rule: SymbolRule): Promise<void>;
	resourceUrl: ResourceUrl;
	/** The Fonts tool's families, for the font picker. */
	anvilFamilies(): string[];
	/** Where SVG files are kept: the Vectors folder under the Anvil folder. */
	vectorsFolder(): string;
}

const SOURCE_CHOICES: Record<SymbolSource, string> = {
	character: "A character",
	icon: "An icon",
	svg: "An SVG picture",
	text: "The text itself, restyled",
};

export class SymbolRuleModal extends Modal {
	private draft: SymbolRule;
	private previewEl: HTMLElement | null = null;

	constructor(
		private host: RuleModalHost,
		rule: SymbolRule,
		private isNew: boolean
	) {
		super(host.app);
		this.draft = structuredClone(rule);
	}

	onOpen(): void {
		this.titleEl.setText(this.isNew ? "New symbol" : "Edit symbol");
		this.modalEl.addClass("at-symbol-modal");
		this.draw();
	}

	onClose(): void {
		this.contentEl.empty();
	}

	/** Redraws the form, for changes that add or take away fields. */
	private draw(): void {
		const { contentEl } = this;
		const rule = this.draft;
		contentEl.empty();

		this.previewEl = contentEl.createDiv({ cls: "at-symbol-preview" });
		this.updatePreview();

		new Setting(contentEl)
			.setName("Text to match")
			.setDesc("Typed in a note exactly like this, capitals included, such as [2] or :react:.")
			.addText((text) =>
				text
					.setPlaceholder("[2]")
					.setValue(rule.match)
					.onChange((value) => {
						rule.match = value;
						this.updatePreview();
					})
			);

		new Setting(contentEl).setName("Show").addDropdown((dropdown) =>
			dropdown
				.addOptions(SOURCE_CHOICES)
				.setValue(rule.source)
				.onChange((value) => {
					if (value === rule.source) return;
					rule.source = value as SymbolSource;
					rule.show = "";
					rule.replace = false;
					this.draw();
				})
		);

		if (rule.source === "character") {
			new Setting(contentEl)
				.setName("Character")
				.setDesc(
					rule.show
						? `${characterCode(rule.show)}. Type or paste the character, or its code, such as U+E001.`
						: "Type or paste the character, or its code, such as U+E001. A symbol font's own documentation lists them."
				)
				.addText((text) =>
					text
						.setPlaceholder("U+E001")
						.setValue(rule.show)
						.onChange((value) => {
							rule.show = parseCharacter(value);
							this.updatePreview();
						})
				);
		}
		if (rule.source === "icon") {
			new Setting(contentEl)
				.setName("Icon")
				.setDesc(rule.show ? iconName(rule.show) : "One of the icons Obsidian comes with.")
				.addButton((btn) =>
					btn.setButtonText(rule.show ? "Change…" : "Choose…").onClick(() =>
						new IconPickerModal(this.app, (id) => {
							rule.show = id;
							this.draw();
						}).open()
					)
				);
		}
		if (rule.source === "svg") {
			new Setting(contentEl)
				.setName("SVG picture")
				.setDesc(rule.show || `An .svg file in the vault. Keep them in ${this.host.vectorsFolder()}.`)
				.addButton((btn) =>
					btn.setButtonText(rule.show ? "Change…" : "Choose…").onClick(() =>
						new SvgPickerModal(this.app, this.host.vectorsFolder(), (path) => {
							rule.show = path;
							this.draw();
						}).open()
					)
				);
		}

		if (rule.source === "character" || rule.source === "text") {
			const font = new Setting(contentEl)
				.setName("Font")
				.setDesc(rule.font ? fontLabel(rule.font) : "The note's own font.")
				.addButton((btn) =>
					btn.setButtonText("Choose…").onClick(() =>
						new FontPickerModal(this.app, () => this.host.anvilFamilies(), (value) => {
							rule.font = value;
							this.draw();
						}).open()
					)
				);
			if (rule.font) {
				font.addExtraButton((btn) =>
					btn
						.setIcon("rotate-ccw")
						.setTooltip("Use the note's font")
						.onClick(() => {
							rule.font = "";
							this.draw();
						})
				);
			}
		}

		this.colourSetting(
			"Colour",
			rule.source === "svg" ? "Paints the picture in one colour. Unset, it keeps its own." : "Unset, it's the text's colour.",
			"color"
		);
		this.colourSetting("Background", "Unset, there's none.", "background");

		if (rule.source === "character" || rule.source === "text") {
			new Setting(contentEl).setName("Bold").addToggle((t) =>
				t.setValue(rule.bold).onChange((v) => {
					rule.bold = v;
					this.updatePreview();
				})
			);
			new Setting(contentEl).setName("Italic").addToggle((t) =>
				t.setValue(rule.italic).onChange((v) => {
					rule.italic = v;
					this.updatePreview();
				})
			);
		}

		new Setting(contentEl)
			.setName("Size")
			.setDesc("Compared with the text around it.")
			.addSlider((slider) =>
				slider
					.setLimits(MIN_SIZE, MAX_SIZE, 5)
					.setValue(rule.size)
					.onChange((v) => {
						rule.size = v;
						this.updatePreview();
					})
			);

		if (rule.source === "character") {
			new Setting(contentEl)
				.setName("Replace as you type")
				.setDesc(
					"Typing the match writes the character into the note in its place. Off, the note " +
						"keeps the text you typed and only shows the symbol, so it still reads well " +
						"without Anvil-Tools, in search, and in other apps."
				)
				.addToggle((t) =>
					t.setValue(rule.replace).onChange((v) => {
						rule.replace = v;
					})
				);
		}

		new Setting(contentEl)
			.addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()))
			.addButton((b) =>
				b
					.setButtonText(this.isNew ? "Add" : "Save")
					.setCta()
					.onClick(() => void this.save())
			);
	}

	private colourSetting(name: string, unset: string, field: "color" | "background"): void {
		const rule = this.draft;
		const setting = new Setting(this.contentEl)
			.setName(name)
			.setDesc(rule[field] ? rule[field] : unset)
			.addColorPicker((picker) =>
				picker.setValue(rule[field] || "#000000").onChange((value) => {
					rule[field] = value;
					setting.setDesc(value);
					this.updatePreview();
				})
			);
		setting.addExtraButton((btn) =>
			btn
				.setIcon("rotate-ccw")
				.setTooltip("Unset")
				.onClick(() => {
					rule[field] = "";
					this.draw();
				})
		);
	}

	private updatePreview(): void {
		const el = this.previewEl;
		if (!el) return;
		el.empty();
		const rule = this.draft;
		const match = rule.match || "…";
		el.createSpan({ cls: "at-symbol-preview-typed", text: match });
		el.createSpan({ cls: "at-symbol-preview-arrow", text: "→" });
		const line = el.createSpan({ cls: "at-symbol-preview-line" });
		line.appendText("Before ");
		if (isComplete({ ...rule, match })) line.append(renderSymbol(el.doc, rule, match, this.host.resourceUrl));
		else line.createSpan({ cls: "at-symbol-preview-empty", text: "(nothing chosen yet)" });
		line.appendText(" after");
	}

	private async save(): Promise<void> {
		const rule = this.draft;
		if (!rule.match) {
			new Notice("Type the text to match.");
			return;
		}
		if (!isComplete(rule)) {
			new Notice(rule.source === "character" ? "Type or paste the character to show." : "Choose what to show.");
			return;
		}
		const clash = this.host.rules().find((r) => r.id !== rule.id && r.match === rule.match);
		if (clash) {
			new Notice(`Another symbol already matches ${rule.match}.`);
			return;
		}
		await this.host.saveRule(rule);
		this.close();
	}
}
