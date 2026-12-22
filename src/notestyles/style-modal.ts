/**
 * A note style's window: its name, then each group of its settings, folded but for
 * the first. Every change shows at once on the note in front and on the notes that
 * use the style; Save keeps it, Cancel puts them back as they were.
 */

import { App, ButtonComponent, FuzzySuggestModal, MarkdownView, Modal, Notice, Setting, TFile } from "obsidian";
import { ColorPickerModal, FontPickerModal } from "../kit";
import { isPicture } from "../kit/pictures";
import { sameValue } from "../kit/same";
import { guardUnsaved, UnsavedGuard } from "../kit/ui/unsaved";
import { familiesOf } from "../modules/fonts";
import type { NoteStylesModule } from "../modules/note-styles";
import { NoteStyle, STYLE_GROUPS, StyleField, StyleValues, cleanValues, findStyle, freeName, renameStyle } from "./model";

const COLOR_DESC = "Any CSS color, or pick one.";

export class NoteStyleModal extends Modal {
	private name: string;
	private draft: StyleValues;
	private saved = false;
	private guard: UnsavedGuard;
	/** Groups unfolded, kept while the window draws again. */
	private unfolded = new Set<string>([STYLE_GROUPS[0].id]);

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
		this.titleEl.setText(this.style ? `Note style: ${this.style.name}` : "New note style");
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
			text: "Changes show at once on the note in front, and on every note with this style. Anything left empty keeps the theme's look.",
		});
		new Setting(el)
			.setName("Name")
			.setDesc("What a note's property names to have this style.")
			.addText((text) => text.setValue(this.name).onChange((v) => (this.name = v)));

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
		new ButtonComponent(buttons).setButtonText("Clear all").onClick(() => {
			this.draft = {};
			this.show();
			this.draw();
		});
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
		setting.addText((text) => {
			text.setPlaceholder(field.placeholder ?? (field.kind === "image" ? "Pictures/parchment.jpg" : "Theme's"))
				.setValue(value)
				.onChange((v) => this.set(field.key, v));
			const pick = (picked: string): void => {
				text.setValue(picked);
				this.set(field.key, picked);
			};
			if (field.kind === "color") {
				setting.addExtraButton((b) =>
					b
						.setIcon("palette")
						.setTooltip("Pick a color")
						.onClick(() =>
							new ColorPickerModal(this.app, `${heading}: ${field.name.toLowerCase()}`, this.draft[field.key] || null, pick, {
								palette: this.module.palette,
								paletteHome: "the Anvil sidebar or Anvil-Layouts",
							}).open()
						)
				);
			}
			if (field.kind === "font") {
				setting.addExtraButton((b) =>
					b
						.setIcon("type")
						.setTooltip("Choose a font")
						.onClick(() =>
							new FontPickerModal(this.app, () => familiesOf(this.module.ctx.data().fonts.entries).map((f) => f.family), pick, this.draft[field.key] ?? "").open()
						)
				);
			}
			if (field.kind === "image") {
				setting.addExtraButton((b) =>
					b
						.setIcon("image")
						.setTooltip("Choose a picture")
						.onClick(() => new PicturePickerModal(this.app, (file) => pick(file.path)).open())
				);
			}
		});
	}

	private async save(): Promise<void> {
		const settings = this.module.settings();
		const name = this.name.trim();
		if (!name) {
			new Notice("A style needs a name.");
			return;
		}
		const taken = findStyle(settings, name);
		if (taken && taken !== this.style) {
			new Notice(`There's already a style named ${name}.`);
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
		if (files.length) new Notice(`${files.length === 1 ? "1 note now names" : `${files.length} notes now name`} the style ${to}.`);
	}
}

/** The vault's pictures, to choose one. */
export class PicturePickerModal extends FuzzySuggestModal<TFile> {
	constructor(
		app: App,
		private onPick: (file: TFile) => void
	) {
		super(app);
		this.setPlaceholder("Find a picture in this vault");
	}

	getItems(): TFile[] {
		return this.app.vault.getFiles().filter((f) => isPicture(f.path));
	}

	getItemText(file: TFile): string {
		return file.path;
	}

	onChooseItem(file: TFile): void {
		this.onPick(file);
	}
}
