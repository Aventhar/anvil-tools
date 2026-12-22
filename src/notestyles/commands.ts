/**
 * Note styles' commands on the note in front: choose its style, or edit the one it has.
 */

import { FuzzySuggestModal, Notice, TFile } from "obsidian";
import type { NoteStylesModule } from "../modules/note-styles";
import { NoteStyleModal } from "./style-modal";

interface Pick {
	label: string;
	/** The style to name; null takes the property off; "none" turns rules off for the note. */
	value: string | null;
}

class StylePickModal extends FuzzySuggestModal<Pick> {
	constructor(
		private module: NoteStylesModule,
		private picks: Pick[],
		private onPick: (pick: Pick) => void
	) {
		super(module.ctx.app);
		this.setPlaceholder("Choose a style for this note");
	}

	getItems(): Pick[] {
		return this.picks;
	}

	getItemText(pick: Pick): string {
		return pick.label;
	}

	onChooseItem(pick: Pick): void {
		this.onPick(pick);
	}
}

/** Asks which style the note in front has, and names it in its property. */
export function chooseNoteStyle(module: NoteStylesModule, given?: TFile): void {
	const file = given ?? module.ctx.app.workspace.getActiveFile();
	if (!file || file.extension !== "md") {
		new Notice("Open a note first.");
		return;
	}
	const picks: Pick[] = [
		...module.settings().styles.map((s) => ({ label: s.name, value: s.name })),
		{ label: "None: the theme's style, whatever the rules say", value: "none" },
		{ label: "As the rules say: take its property off", value: null },
	];
	new StylePickModal(module, picks, (pick) => void module.setNoteStyle(file, pick.value)).open();
}

/** Opens the style of the note in front, to change it. */
export async function editNoteStyle(module: NoteStylesModule): Promise<void> {
	const file = module.ctx.app.workspace.getActiveFile();
	const choice = await module.choiceFor(file);
	if (!choice) {
		new Notice("This note has no style. Choose one with Choose this note's style.");
		return;
	}
	new NoteStyleModal(module, choice.style).open();
}
