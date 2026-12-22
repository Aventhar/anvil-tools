/**
 * A note style's window: its name, then each group of its settings, folded but for
 * the first. Every change shows at once on the note in front and on the notes that
 * use the style; Save keeps it, Cancel puts them back as they were. A name that can't
 * be used is said under it, once it's been changed or Save pressed.
 */

import { ButtonComponent, MarkdownView, Modal, Notice, Setting } from "obsidian";
import { addColorField } from "../color-field";
import { plural } from "../kit/text";
import { sameValue } from "../kit/same";
import { addFontButton, addPictureButton, descriptionsAsHelp } from "../kit/ui/fields";
import { guardUnsaved, UnsavedGuard } from "../kit/ui/unsaved";
import { familiesOf } from "../modules/fonts";
import type { NoteStylesModule } from "../modules/note-styles";
import { NoteStyle, STYLE_GROUPS, StyleField, StyleValues, cleanValues, freeName, renameStyle, styleNameProblem } from "./model";

const COLOR_DESC = "Any CSS color, or pick one with the swatch.";

export class NoteStyleModal extends Modal {
	private name: string;
	private draft: StyleValues;
	private saved = false;
	private guard: UnsavedGuard;
	/** Groups unfolded, kept while the window draws again. */
	private unfolded = new Set<string>([STYLE_GROUPS[0].id]);
	/** Whether to say what's wrong with the name: after it's changed, or Save pressed. */
	private tellProblems = false;
	private problemEl: HTMLElement | null = null;
	/** Focus starts on the name the first time the window draws, not when it draws again. */
	private focused = false;

	/** `style` null: a new one. */
	constructor(
		private module: NoteStylesModule,
		private style: NoteStyle | null,
		private done: () => void = () => {}
	) {
		super(module.ctx.app);
		this.name = style?.name ?? freeName(module.settings(), "New style");
		this.draft = { ...(style?.values ?? {}) };
		const startName = this.name;
		const startValues = cleanValues(this.draft);
		this.guard = guardUnsaved(this, {
			changed: () => this.name !== startName || !sameValue(cleanValues(this.draft), startValues),
			save: () => this.save(),
			message: style ? `The note style ${style.name} has changes that aren't saved.` : "This new note style isn't saved.",
		});
	}

	onOpen(): void {
		this.modalEl.addClass("at-note-style-modal");
		// Explanations sit in a "?" beside each name, so the window reads as a list of names.
		descriptionsAsHelp(this.contentEl);
		this.titleEl.setText(this.style ? `Edit ${this.style.name}` : "New note style");
		this.draw();
		this.show();
	}

	onClose(): void {
		this.contentEl.empty();
		if (!this.saved) this.module.preview(this.previewName(), null);
		this.done();
	}

	/** The name the notes using it know it by: the saved one, while it's being changed. */
	private previewName(): string {
		return this.style?.name ?? this.name;
	}

	/** Shows the draft on the notes using the style and on the note in front. */
	private show(): void {
		const leaf = this.app.workspace.getMostRecentLeaf();
		this.module.preview(this.previewName(), cleanValues(this.draft), leaf?.view instanceof MarkdownView ? leaf : null);
	}

	private set(key: string, value: string): void {
		if (value.trim()) this.draft[key] = value.trim();
		else delete this.draft[key];
		this.show();
	}

	private draw(): void {
		const el = this.contentEl;
		const scroll = el.scrollTop;
		el.empty();
		el.createDiv({
			cls: "setting-item-description at-note-style-intro",
			text: "Changes show at once on the note in front, and on every note with this style. Anything left empty keeps the theme's style.",
		});
		const name = new Setting(el)
			.setName("Name")
			.setDesc("What a note's property names to have this style.")
			.addText((text) => {
				text.setValue(this.name).onChange((v) => {
					this.name = v;
					this.tellProblems = true;
					this.showProblem();
				});
				// Enter saves, from the name; the fields below keep theirs for what they hold.
				text.inputEl.addEventListener("keydown", (evt) => {
					if (evt.key !== "Enter" || evt.isComposing) return;
					evt.preventDefault();
					void this.save();
				});
				if (!this.focused) {
					this.focused = true;
					this.modalEl.win.setTimeout(() => text.inputEl.focus(), 0);
				}
			});
		this.problemEl = name.descEl.createDiv({ cls: "anvil-field-problem" });
		this.showProblem();
		new Setting(el)
			.setName("Clear all")
			.setDesc("Empties every field below, so the theme's style shows through. Nothing is kept until you save.")
			.addButton((b) =>
				b.setButtonText("Clear all").onClick(() => {
					this.draft = {};
					this.show();
					this.draw();
				})
			);

		for (const group of STYLE_GROUPS) {
			const details = el.createEl("details", { cls: "at-note-style-group" });
			details.open = this.unfolded.has(group.id);
			const summary = details.createEl("summary", { text: group.heading });
			const count = group.fields.filter((f) => this.draft[f.key]).length;
			if (count) summary.createSpan({ cls: "at-note-style-count", text: ` ${count} set` });
			details.addEventListener("toggle", () => {
				if (details.open) this.unfolded.add(group.id);
				else this.unfolded.delete(group.id);
			});
			for (const field of group.fields) this.row(details, field, group.heading);
		}

		const buttons = el.createDiv({ cls: "modal-button-container" });
		new ButtonComponent(buttons).setButtonText("Cancel").onClick(() => {
			this.guard.leave();
			this.close();
		});
		new ButtonComponent(buttons)
			.setButtonText("Save")
			.setCta()
			.onClick(() => void this.save());
		el.scrollTop = scroll;
	}

	private row(parent: HTMLElement, field: StyleField, heading: string): void {
		const setting = new Setting(parent).setName(field.name);
		const desc = field.desc ?? (field.kind === "color" ? COLOR_DESC : "");
		if (desc) setting.setDesc(desc);
		const value = this.draft[field.key] ?? "";
		if (field.kind === "choice") {
			setting.addDropdown((dropdown) => {
				for (const [v, label] of field.choices ?? []) dropdown.addOption(v, label);
				dropdown.setValue(value).onChange((v) => this.set(field.key, v));
			});
			return;
		}
		if (field.kind === "color") {
			addColorField(setting, {
				app: this.app,
				title: `${heading}: ${field.name.toLowerCase()}`,
				value,
				placeholder: field.placeholder ?? "Theme's",
				palette: this.module.palette,
				set: (v) => this.set(field.key, v),
			});
			return;
		}
		setting.addText((text) => {
			text.setPlaceholder(field.placeholder ?? (field.kind === "image" ? "Pictures/parchment.jpg" : "Theme's"))
				.setValue(value)
				.onChange((v) => this.set(field.key, v));
			const pick = (picked: string): void => {
				text.setValue(picked);
				this.set(field.key, picked);
			};
			if (field.kind === "font") {
				const families = (): string[] => familiesOf(this.module.ctx.data().fonts.entries).map((f) => f.family);
				addFontButton(setting, this.app, families, this.draft[field.key] ?? "", pick);
			}
			if (field.kind === "image") addPictureButton(setting, this.app, (file) => pick(file.path));
		});
	}

	/** Says what's wrong with the name, once there's reason to. */
	private showProblem(): void {
		const problem = this.tellProblems ? styleNameProblem(this.module.settings(), this.name, this.style) : null;
		this.problemEl?.setText(problem ?? "");
		this.problemEl?.toggleClass("anvil-hidden", !problem);
	}

	private async save(): Promise<void> {
		const settings = this.module.settings();
		const name = this.name.trim();
		if (styleNameProblem(settings, name, this.style)) {
			this.tellProblems = true;
			this.showProblem();
			return;
		}
		const values = cleanValues(this.draft);
		const from = this.style?.name;
		if (this.style) {
			if (from && from !== name) renameStyle(settings, from, name);
			this.style.values = values;
		} else {
			settings.styles.push({ name, values });
		}
		this.saved = true;
		this.module.preview(from ?? name, null);
		await this.module.ctx.save();
		this.module.ctx.settingsChanged();
		this.guard.leave();
		this.close();
		if (from && from !== name) await this.renameInNotes(from, name);
	}

	/** Notes whose property names the style by its old name get the new one. */
	private async renameInNotes(from: string, to: string): Promise<void> {
		const settings = this.module.settings();
		const names = [settings.property, ...(settings.formerProperties ?? [])].map((n) => n.toLowerCase());
		const files = this.app.vault.getMarkdownFiles().filter((file) => {
			const fm = (this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) as Record<string, unknown>;
			return Object.entries(fm).some(([k, v]) => names.includes(k.toLowerCase()) && typeof v === "string" && v.trim().toLowerCase() === from.toLowerCase());
		});
		for (const file of files) await this.module.setNoteStyle(file, to);
		if (files.length) new Notice(`${plural(files.length, "note")} now ${files.length === 1 ? "names" : "name"} the style ${to}.`);
	}
}
