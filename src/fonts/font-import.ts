/**
 * Choosing font files and importing them, and correcting fonts already imported.
 * Moved here from Anvil-Layouts with the rest of font import.
 */

import { sameValue } from "../kit/same";
import { guardUnsaved, UnsavedGuard } from "../kit/ui/unsaved";
import { App, Modal, Notice, Setting } from "obsidian";
import { plural } from "../kit/text";
import type { FontsModule } from "../modules/fonts";
import {
	FONT_EXTENSIONS,
	FontEntry,
	FontInfo,
	WEIGHT_NAMES,
	cleanFamily,
	describeFace,
	guessFromFileName,
	isUsableFont,
	readFontInfo,
} from "./font-files";

/**
 * Opens the system's file picker. Resolves with nothing if it is canceled.
 *
 * The one place the plugin reads from outside the vault, and only what the person
 * picks themselves.
 */
export function chooseFiles(doc: Document, accept: string, multiple: boolean): Promise<File[]> {
	return new Promise((resolve) => {
		// Made in the window the person is working in, which in a popout is not the main
		// one, and removed again once they have picked or canceled.
		const input = doc.body.createEl("input", { type: "file", attr: { accept, hidden: "" } });
		input.multiple = multiple;
		const done = (files: File[]): void => {
			input.remove();
			resolve(files);
		};
		input.addEventListener("change", () => done(Array.from(input.files ?? [])));
		input.addEventListener("cancel", () => done([]));
		input.click();
	});
}

export interface Candidate {
	name: string;
	bytes: ArrayBuffer;
	info: FontInfo;
	usable: boolean;
}

/** Picks font files, reads what they say about themselves, and asks to confirm. */
export async function importFontFiles(fonts: FontsModule, doc: Document, onDone: () => void): Promise<void> {
	const accept = FONT_EXTENSIONS.map((ext) => `.${ext}`).join(",");
	const files = await chooseFiles(doc, accept, true);
	if (files.length === 0) return;

	const candidates: Candidate[] = [];
	for (const file of files) {
		const bytes = await file.arrayBuffer();
		candidates.push({
			name: file.name,
			bytes,
			info: await readFontInfo(bytes, file.name),
			usable: await isUsableFont(bytes),
		});
	}

	new FontImportModal(fonts.app, fonts, candidates, onDone).open();
}

/**
 * The fields for one font file: a sample in the file's own shapes, then family, weight
 * and style. Shared by importing and editing, so the two cannot drift apart.
 *
 * The sample is registered under a private name, so it shows this file whatever the
 * family is called — and cannot be mistaken for a font already in the vault. The face
 * is added to `previews` for the dialog to remove when it closes.
 */
function renderFaceFields(
	container: HTMLElement,
	title: string,
	bytes: ArrayBuffer | null,
	info: FontInfo,
	previews: FontFace[]
): void {
	new Setting(container).setName(title).setHeading();

	const family = new Setting(container).setName("Family");
	const showSample = (() => {
		if (!bytes) {
			family.setDesc("The file is missing, so there is no sample to show.");
			return () => undefined;
		}
		const previewName = `anvil-tools-preview-${previews.length}`;
		const fonts = container.doc.fonts;
		const Face = (container.win as unknown as { FontFace?: typeof FontFace }).FontFace ?? FontFace;
		let face: FontFace;
		try {
			face = new Face(previewName, bytes.slice(0), {
				weight: info.weight,
				style: info.style,
			});
		} catch {
			// A weight the browser refuses. The font can still be imported; it just
			// can't be shown here, and one odd file mustn't close the whole dialog.
			family.setDesc("This font can't be shown here, but it can still be imported.");
			return () => undefined;
		}
		fonts.add(face);
		previews.push(face);

		const sample = family.descEl.createSpan({
			cls: "at-font-sample",
			text: "The quick brown fox jumps over the lazy dog",
		});
		return () => {
			sample.style.fontFamily = `"${previewName}"`;
			sample.style.fontWeight = info.weight.split(" ")[0];
			sample.style.fontStyle = info.style;
		};
	})();
	showSample();

	family.addText((t) =>
		t.setValue(info.family).onChange((v) => {
			info.family = cleanFamily(v);
		})
	);

	new Setting(container).setName("Weight").addDropdown((dd) => {
		if (info.weight.includes(" ")) {
			dd.addOption(info.weight, describeFace({ ...info, style: "normal" }));
		}
		for (const [value, name] of Object.entries(WEIGHT_NAMES)) {
			dd.addOption(value, `${value} — ${name}`);
		}
		dd.setValue(info.weight).onChange((v) => {
			info.weight = v;
			showSample();
		});
	});

	new Setting(container).setName("Style").addDropdown((dd) =>
		dd
			.addOption("normal", "Upright")
			.addOption("italic", "Italic")
			.setValue(info.style)
			.onChange((v) => {
				info.style = v === "italic" ? "italic" : "normal";
				showSample();
			})
	);

	const license = container.createDiv({ cls: "setting-item-description at-font-license" });
	license.setText(LICENSE_NOTES[info.embedding]);
	if (info.embedding === "restricted") license.addClass("mod-warning");
}

function removePreviews(container: HTMLElement, previews: FontFace[]): void {
	const fonts = container.doc.fonts;
	for (const face of previews) fonts.delete(face);
	previews.length = 0;
}

/**
 * One row per file, prefilled from the font itself.
 *
 * Shown even when everything was read cleanly: the family name is what CSS will
 * be written against, so it is worth a look before it is settled — and a web font
 * stripped of its names can only be guessed from its file name.
 */
export class FontImportModal extends Modal {
	/** Registered for the samples while the dialog is open. */
	private previews: FontFace[] = [];
	/** What stops the import, said above the buttons once Import is pressed. */
	private problemEl: HTMLElement | null = null;

	constructor(
		app: App,
		private fonts: FontsModule,
		private candidates: Candidate[],
		private onDone: () => void
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		this.titleEl.setText(
			this.candidates.length === 1 ? "Import a font" : `Import ${this.candidates.length} fonts`
		);
		contentEl.addClass("at-font-import");

		contentEl.createEl("p", {
			text:
				"Check what each font is called. Files of one family should share a name, " +
				`so bold and italic text finds them. They are saved to ${this.fonts.folder()}.`,
		});

		for (const candidate of this.candidates) {
			if (!candidate.usable) {
				new Setting(contentEl)
					.setName(candidate.name)
					.setHeading()
					.setDesc("Not a font file Obsidian can read. It will be skipped.");
				continue;
			}
			renderFaceFields(contentEl, candidate.name, candidate.bytes, candidate.info, this.previews);
		}

		const usable = this.candidates.filter((c) => c.usable);
		this.problemEl = contentEl.createDiv({ cls: "anvil-field-problem anvil-hidden" });
		new Setting(contentEl)
			.addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()))
			.addButton((b) =>
				b
					.setButtonText(usable.length === 1 ? "Import" : `Import ${usable.length}`)
					.setCta()
					.setDisabled(usable.length === 0)
					.onClick(() => void this.importAll(usable))
			);
	}

	private async importAll(candidates: Candidate[]): Promise<void> {
		const unnamed = candidates.find((c) => !c.info.family);
		this.problemEl?.setText(unnamed ? `Give ${unnamed.name} a family name first.` : "");
		this.problemEl?.toggleClass("anvil-hidden", !unnamed);
		if (unnamed) return;

		const families = new Set<string>();
		let replaced = 0;
		try {
			for (const candidate of candidates) {
				const result = await this.fonts.addFont(candidate.name, candidate.bytes, candidate.info);
				families.add(candidate.info.family);
				if (result.replaced) replaced++;
			}
		} catch (err) {
			new Notice(`Couldn't import the fonts: ${err instanceof Error ? err.message : String(err)}`);
			return;
		}
		await this.fonts.afterChange();

		const names = Array.from(families).join(", ");
		new Notice(
			`Imported ${names}.` +
				(replaced > 0
					? ` ${plural(replaced, "file")} replaced a style you already had; the old ${replaced === 1 ? "file is" : "files are"} still in the Fonts folder.`
					: "")
		);
		this.close();
		this.onDone();
	}

	onClose(): void {
		removePreviews(this.contentEl, this.previews);
		this.contentEl.empty();
	}
}

/**
 * Corrects fonts already imported — most often a family whose files came in under a
 * name each, because their names had to be guessed.
 *
 * Giving several files the same family name merges them into one family, so bold and
 * italic text finds the right file.
 */
export class FontEditModal extends Modal {
	private previews: FontFace[] = [];
	private edits: Array<{ path: string; info: FontInfo }>;
	/** What stops saving, said above the buttons once Save is pressed. */
	private problemEl: HTMLElement | null = null;
	private guard: UnsavedGuard;

	constructor(
		app: App,
		private fonts: FontsModule,
		faces: FontEntry[],
		private onDone: () => void
	) {
		super(app);
		this.edits = faces.map((face) => ({
			path: face.path,
			info: {
				family: face.family,
				weight: face.weight,
				style: face.style,
				embedding: face.embedding,
			},
		}));
		const start = structuredClone(this.edits);
		this.guard = guardUnsaved(this, {
			changed: () => !sameValue(this.edits, start),
			save: () => this.save(),
			message: `${this.edits[0]?.info.family ?? "This font"} has changes that aren't saved.`,
		});
	}

	onOpen(): void {
		this.render();
	}

	private render(): void {
		const { contentEl } = this;
		removePreviews(contentEl, this.previews);
		contentEl.empty();
		contentEl.addClass("at-font-import");
		this.titleEl.setText(`Edit ${this.edits[0]?.info.family ?? "font"}`);

		contentEl.createEl("p", {
			text:
				"Files of one family should share a family name, so bold and italic text " +
				"finds them. Other Anvil plugins naming a renamed family are told its new name.",
		});

		new Setting(contentEl)
			.setName("Guess again from the file names")
			.setDesc(
				"Fills in family, weight and style from each file's name, as an import " +
					"does now. Nothing is saved until you press Save."
			)
			.addButton((b) =>
				b.setButtonText("Guess again").onClick(() => {
					for (const edit of this.edits) {
						const guess = guessFromFileName(fileName(edit.path));
						edit.info = { ...guess, embedding: edit.info.embedding };
					}
					this.render();
				})
			);

		for (const edit of this.edits) {
			renderFaceFields(
				contentEl,
				fileName(edit.path),
				this.fonts.library.read(edit.path),
				edit.info,
				this.previews
			);
		}

		this.problemEl = contentEl.createDiv({ cls: "anvil-field-problem anvil-hidden" });
		new Setting(contentEl)
			.addButton((b) =>
				b.setButtonText("Cancel").onClick(() => {
					this.guard.leave();
					this.close();
				})
			)
			.addButton((b) =>
				b
					.setButtonText("Save")
					.setCta()
					.onClick(() => void this.save())
			);
	}

	private async save(): Promise<void> {
		const unnamed = this.edits.find((e) => !e.info.family);
		this.problemEl?.setText(unnamed ? `Give ${fileName(unnamed.path)} a family name first.` : "");
		this.problemEl?.toggleClass("anvil-hidden", !unnamed);
		if (unnamed) return;
		const renamed = Object.entries(await this.fonts.updateFonts(this.edits));
		new Notice(
			renamed.length > 0
				? `Saved. ${renamed.map(([from, to]) => `${from} is now ${to}`).join("; ")}.`
				: "Saved."
		);
		this.guard.leave();
		this.close();
		this.onDone();
	}

	onClose(): void {
		removePreviews(this.contentEl, this.previews);
		this.contentEl.empty();
	}
}

function fileName(path: string): string {
	return path.split("/").pop() ?? path;
}

const LICENSE_NOTES: Record<FontInfo["embedding"], string> = {
	installable:
		"The font allows embedding, so putting it in a font package is fine as far as the file " +
		"itself says. Its license has the final word.",
	editable:
		"The font allows embedding in documents. Its license has the final word on sharing it.",
	preview:
		"The font allows embedding for viewing only. Check its license before sharing it.",
	restricted:
		"This font's maker says it must not be embedded or passed on. It can be used in " +
		"this vault, but it starts unchecked when you export fonts, with a warning.",
	unknown:
		"The file does not say what its maker allows. Check the font's license before " +
		"sharing it: free fonts such as those under the SIL Open Font License are fine.",
};
