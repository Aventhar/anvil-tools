/**
 * Making or changing one inline glyph, with a preview that follows each change. What
 * stops it being saved is said in the window, once something has been changed.
 */

import { App, Modal, Setting } from "obsidian";
import {
	FontPickerModal,
	GlyphPick,
	GlyphPickerHost,
	GlyphPickerModal,
	PickerTab,
	emojiName,
	fontFamilyCss,
	fontLabel,
	iconName,
	isPicture,
	mayBeTransparent,
} from "../kit";
import { ResourceUrl, renderSymbol } from "./display";
import { sameValue } from "../kit/same";
import { guardUnsaved, UnsavedGuard } from "../kit/ui/unsaved";
import { addColorSwatch, addResetButton, colorName, descriptionsAsHelp, KEEP_DESCRIPTION } from "../kit/ui/fields";
import type { PaletteStore } from "../kit/palette-store";
import { PALETTE_HOME } from "../modules/context";
import {
	MAX_SIZE,
	MIN_SIZE,
	SymbolRule,
	SymbolSource,
	characterCode,
	isComplete,
	parseCharacter,
	showsCharacter,
} from "./rules";

export interface RuleModalHost extends GlyphPickerHost {
	app: App;
	rules(): SymbolRule[];
	saveRule(rule: SymbolRule): Promise<void>;
	resourceUrl: ResourceUrl;
	/** The suite's palette, for the color fields. */
	palette: PaletteStore | null;
}

const SOURCE_CHOICES: Record<SymbolSource, string> = {
	character: "A character",
	emoji: "An emoji",
	icon: "An icon",
	svg: "A picture",
	text: "The text itself, restyled",
};

export class SymbolRuleModal extends Modal {
	private draft: SymbolRule;
	private previewEl: HTMLElement | null = null;
	/** The name of the character last picked, if the font gave it one. */
	private pickedName = "";
	private guard: UnsavedGuard;
	/** Whether to say what stops it being saved: after the first change, or a press of Save. */
	private tellProblems = false;
	private problemEl: HTMLElement | null = null;

	constructor(
		private host: RuleModalHost,
		rule: SymbolRule,
		private isNew: boolean
	) {
		super(host.app);
		this.draft = structuredClone(rule);
		const start = structuredClone(rule);
		this.guard = guardUnsaved(this, {
			changed: () => !sameValue(this.draft, start),
			save: () => this.save(),
			message: isNew ? "This new glyph isn't saved." : "This glyph has changes that aren't saved.",
		});
	}

	onOpen(): void {
		// Explanations sit in a "?" beside each name; a chosen font, icon or picture stays in view.
		descriptionsAsHelp(this.contentEl);
		this.titleEl.setText(this.isNew ? "New inline glyph" : `Edit ${this.draft.match}`);
		this.modalEl.addClass("at-symbol-modal");
		this.draw();
		// Enter saves, from any of its fields; a button or a dropdown keeps its own Enter.
		this.scope.register([], "Enter", (evt) => {
			const target = evt.target;
			if (evt.isComposing || !(target instanceof HTMLInputElement) || target.type !== "text") return;
			evt.preventDefault();
			void this.save();
			return false;
		});
		this.modalEl.win.setTimeout(() => this.contentEl.querySelector<HTMLInputElement>("input[type=text]")?.focus(), 0);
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
						this.changed();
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

		// The font first: a character is chosen from it.
		if (rule.source === "character" || rule.source === "text") {
			const font = new Setting(contentEl)
				.setName("Font")
				.then((row) => row.settingEl.toggleClass(KEEP_DESCRIPTION, !!rule.font))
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

		if (rule.source === "character") {
			const character = new Setting(contentEl)
				.setName("Character")
				.then((row) => row.settingEl.toggleClass(KEEP_DESCRIPTION, !!rule.show))
				.setDesc(
					rule.show
						? `${characterCode(rule.show)}${this.pickedName ? ` · ${this.pickedName}` : ""}. Pick it from the font, or type or paste it or its code, such as U+E001.`
						: "Pick it from the font, or type or paste it or its code, such as U+E001."
				)
				.addText((text) => {
					// Drawn in the glyph's font, so a symbol shows as itself, not as a box.
					text.inputEl.addClass("at-glyph-input");
					const family = fontFamilyCss(rule.font);
					if (family) text.inputEl.setCssProps({ "--at-glyph-font": family });
					return text
						.setPlaceholder("U+E001")
						.setValue(rule.show)
						.onChange((value) => {
							rule.show = parseCharacter(value);
							this.pickedName = "";
							this.changed();
						});
				});
			character.addButton((btn) => btn.setButtonText("Pick…").setCta().onClick(() => this.openPicker("character")));
		}
		if (rule.source === "emoji") {
			const name = rule.show ? emojiName(rule.show) : "";
			const emoji = new Setting(contentEl)
				.setName("Emoji")
				.then((row) => row.settingEl.toggleClass(KEEP_DESCRIPTION, !!rule.show))
				.setDesc(
					rule.show
						? `${name ? `${name} · ` : ""}${characterCode(rule.show)}. Pick it, or paste it in.`
						: "Pick it, or paste it in. Shown in your device's own emoji."
				)
				.addText((text) => {
					text.inputEl.addClass("at-glyph-input", "at-glyph-emoji");
					return text
						.setPlaceholder("🔥")
						.setValue(rule.show)
						.onChange((value) => {
							rule.show = parseCharacter(value);
							this.changed();
						});
				});
			emoji.addButton((btn) => btn.setButtonText("Pick…").setCta().onClick(() => this.openPicker("emoji")));
		}
		if (rule.source === "icon") {
			new Setting(contentEl)
				.setName("Icon")
				.then((row) => row.settingEl.toggleClass(KEEP_DESCRIPTION, !!rule.show))
				.setDesc(rule.show ? iconName(rule.show) : "One of the icons Obsidian comes with.")
				.addButton((btn) =>
					btn.setButtonText(rule.show ? "Change…" : "Choose…").onClick(() => this.openPicker("icon"))
				);
		}
		if (rule.source === "svg") {
			new Setting(contentEl)
				.setName("Picture")
				.then((row) => row.settingEl.toggleClass(KEEP_DESCRIPTION, !!rule.show))
				.setDesc(
					rule.show ||
						`An SVG, PNG, JPEG, GIF, WebP, AVIF or BMP file in the vault. Keep SVG files in ` +
							`${this.host.vectorsFolder()}, and the others in ${this.host.rasterFolder()}.`
				)
				.addButton((btn) =>
					btn.setButtonText(rule.show ? "Change…" : "Choose…").onClick(() => this.openPicker("svg"))
				);
		}

		// An emoji keeps its own colors.
		if (rule.source !== "emoji") {
			this.colorSetting(
				"Color",
				rule.source !== "svg"
					? "Unset, it's the text's color."
					: rule.show && isPicture(rule.show) && !mayBeTransparent(rule.show)
						? "Paints the picture's shape in one color. A JPEG or BMP has no see-through parts, so it would be a solid square: leave this unset to keep its own colors."
						: "Paints the picture's shape in one color: the parts that aren't see-through. Unset, it keeps its own colors.",
				"color"
			);
		}
		this.colorSetting("Background", "Unset, there's none.", "background");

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

		if (showsCharacter(rule.source)) {
			const what = rule.source === "emoji" ? "emoji" : "character";
			new Setting(contentEl)
				.setName("Replace as you type")
				.setDesc(
					`Typing the match writes the ${what} into the note in its place. Off, the note ` +
						"keeps the text you typed and only shows the glyph, so it still reads well " +
						"without Anvil-Tools, in search, and in other apps."
				)
				.addToggle((t) =>
					t.setValue(rule.replace).onChange((v) => {
						rule.replace = v;
					})
				);
		}

		this.problemEl = contentEl.createDiv({ cls: "anvil-field-problem" });
		new Setting(contentEl)
			.addButton((b) =>
				b.setButtonText("Cancel").onClick(() => {
					this.guard.leave();
					this.close();
				})
			)
			.addButton((b) =>
				b
					.setButtonText(this.isNew ? "Add" : "Save")
					.setCta()
					.onClick(() => void this.save())
			);
		this.showProblem();
	}

	/** After a change: the preview follows, and what stops saving is said from now on. */
	private changed(): void {
		this.tellProblems = true;
		this.updatePreview();
		this.showProblem();
	}

	/** Why the glyph can't be saved as it is, or null. */
	private problem(): string | null {
		const rule = this.draft;
		if (!rule.match) return "Type the text to match.";
		if (!isComplete(rule)) {
			return rule.source === "character"
				? "Type or paste the character to show."
				: rule.source === "emoji"
					? "Pick or paste the emoji to show."
					: "Choose what to show.";
		}
		const clash = this.host.rules().find((r) => r.id !== rule.id && r.match === rule.match);
		return clash ? `Another glyph already matches ${rule.match}.` : null;
	}

	private showProblem(): void {
		const problem = this.tellProblems ? this.problem() : null;
		this.problemEl?.setText(problem ?? "");
		this.problemEl?.toggleClass("anvil-hidden", !problem);
	}

	/** The glyph picker, on a tab; what's picked can change the glyph's source too. */
	private openPicker(tab: PickerTab): void {
		const rule = this.draft;
		const current: GlyphPick = { source: tab, show: rule.source === tab ? rule.show : "", font: rule.font };
		new GlyphPickerModal(this.host, current, (pick, name) => {
			if (pick.source !== rule.source) rule.replace = false;
			rule.source = pick.source;
			rule.show = pick.show;
			if (pick.source === "character") rule.font = pick.font;
			this.pickedName = name;
			this.tellProblems = true;
			this.draw();
		}).open();
	}

	/** A color, picked with the suite's picker and its palette; unset, it says what shows instead. */
	private colorSetting(name: string, unset: string, field: "color" | "background"): void {
		const rule = this.draft;
		const setting = new Setting(this.contentEl).setName(name).setDesc(rule[field] ? colorName(rule[field], this.host.palette) : unset);
		addResetButton(setting, "Unset", !!rule[field], () => {
			rule[field] = "";
			this.tellProblems = true;
			this.draw();
		});
		addColorSwatch(setting, {
			app: this.app,
			title: name,
			value: rule[field],
			unset: "transparent",
			palette: this.host.palette,
			paletteHome: PALETTE_HOME,
			pick: (value) => {
				rule[field] = value;
				this.tellProblems = true;
				this.draw();
			},
		});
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
		if (isComplete({ ...rule, match })) line.append(renderSymbol(rule, match, this.host.resourceUrl));
		else line.createSpan({ cls: "at-symbol-preview-empty", text: "(nothing chosen yet)" });
		line.appendText(" after");
	}

	private async save(): Promise<void> {
		const rule = this.draft;
		if (this.problem()) {
			this.tellProblems = true;
			this.showProblem();
			return;
		}
		await this.host.saveRule(rule);
		this.guard.leave();
		this.close();
	}
}
