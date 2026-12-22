/**
 * Spelling list: keeps the words added to Obsidian's spell-check dictionary
 * in a note in the vault, so they travel with it (by Sync or any other way) and can be
 * read and edited there.
 *
 * Obsidian's dictionary belongs to the app, not to a vault, and lives in Electron's
 * session: `listWordsInSpellCheckerDictionary` and friends. Desktop only; on a phone or
 * tablet the module does nothing.
 *
 * Keeping the two in step is a three-way merge against the words they last agreed on
 * (`mergeWords`), so a word removed on one side is removed on the other, rather than
 * brought back by the side that still has it.
 */

import { App, Component, Notice, Platform, TFile, normalizePath } from "obsidian";
import { plural } from "../kit/text";
import { ANVIL_SUBFOLDERS } from "./context";
import { processNote } from "../kit";
import { ensureFolder } from "../kit/vault-files";

export interface DictionarySettings {
	/**
	 * The note the words are kept in, from the vault's root. Empty: the default, in the
	 * Dictionary folder under the Anvil folder, following that folder when it moves.
	 */
	notePath: string;
	/** Keep the note and the dictionary in step without being asked. */
	auto: boolean;
	/** How many earlier versions of the note to keep, as "<name>-bak01.md" and on, in Backups. */
	backups: number;
}

export const DEFAULT_DICTIONARY_NAME = "word-list";

/** Where the note is kept unless the user puts it elsewhere. */
export function defaultDictionaryNote(anvilFolder: string): string {
	return normalizePath(`${anvilFolder}/${ANVIL_SUBFOLDERS.dictionary}/${DEFAULT_DICTIONARY_NAME}.md`);
}

/** The note's path: the one saved, or the default under this Anvil folder. */
export function dictionaryNotePath(settings: Pick<DictionarySettings, "notePath">, anvilFolder: string): string {
	return notePathFrom(settings.notePath, defaultDictionaryNote(anvilFolder));
}

export function defaultDictionarySettings(): DictionarySettings {
	return { notePath: "", auto: true, backups: 5 };
}

/** The most backups kept: two digits' worth. */
export const MAX_BACKUPS = 99;

/** A backup count as typed: a whole number from 0 to MAX_BACKUPS. */
export function backupCountFrom(value: unknown): number {
	const n = Math.floor(Number(value));
	return Number.isFinite(n) ? Math.min(Math.max(n, 0), MAX_BACKUPS) : 5;
}

/**
 * A backup of the note, in the backups folder and named after it:
 * "Anvil/Backups", "Words/word-list.md", 3 → "Anvil/Backups/word-list-bak03.md".
 * 1 is the newest.
 */
export function backupPath(backupsFolder: string, notePath: string, n: number): string {
	const { name } = splitNotePath(notePath);
	const folder = backupsFolder ? `${backupsFolder}/` : "";
	return `${folder}${name}-bak${String(n).padStart(2, "0")}.md`;
}

/** Which backup of the note a path in the backups folder is, or null if it isn't one. */
export function backupNumber(backupsFolder: string, notePath: string, path: string): number | null {
	const stem = backupPath(backupsFolder, notePath, 0).slice(0, -"00.md".length);
	if (!path.startsWith(stem)) return null;
	const match = /^(\d{2})\.md$/i.exec(path.slice(stem.length));
	return match ? Number(match[1]) : null;
}

/** Where backups were kept before 1.0: beside the note. */
export function backupFolderOfOld(notePath: string): string {
	return splitNotePath(notePath).folder;
}

/** "Words/Dictionary.md" → { folder: "Words", name: "Dictionary" }. The root folder is "". */
export function splitNotePath(path: string): { folder: string; name: string } {
	const slash = path.lastIndexOf("/");
	return {
		folder: slash < 0 ? "" : path.slice(0, slash),
		name: path.slice(slash + 1).replace(/\.md$/i, ""),
	};
}

/** The note's path from a folder and a name, each typed loosely. */
export function joinNotePath(folder: string, name: string): string {
	const cleanFolder = normalizePath(folder.trim()).replace(/^\/+|\/+$/g, "");
	// A name is a name: slashes would put the note in another folder.
	const cleanName = name.trim().replace(/\.md$/i, "").replace(/[\\/]/g, "-").trim();
	const finalName = cleanName || DEFAULT_DICTIONARY_NAME;
	return notePathFrom(cleanFolder && cleanFolder !== "/" ? `${cleanFolder}/${finalName}` : finalName, "");
}

/** "Words/dict" → "Words/dict.md": the path as typed, made a Markdown note's. Empty is `fallback`. */
export function notePathFrom(text: string, fallback: string): string {
	const path = normalizePath(text.trim()).replace(/^\/+/, "");
	if (!path || path === "/") return fallback;
	return path.toLowerCase().endsWith(".md") ? path : `${path}.md`;
}

/** Obsidian's dictionary, as the module uses it. A stand-in in the tests. */
export interface Dictionary {
	list(): Promise<string[]>;
	add(word: string): void;
	remove(word: string): void;
}

interface ElectronSession {
	listWordsInSpellCheckerDictionary(): Promise<string[]>;
	addWordToSpellCheckerDictionary(word: string): boolean;
	removeWordFromSpellCheckerDictionary(word: string): boolean;
}

interface ElectronModule {
	remote?: { getCurrentWebContents(): { session: ElectronSession } };
}

/** The app's dictionary, or null where there is none to reach: not on desktop. */
export function appDictionary(): Dictionary | null {
	if (!Platform.isDesktopApp) return null;
	try {
		const load = (window as unknown as { require?: (id: string) => unknown }).require;
		const electron = load?.("electron") as ElectronModule | undefined;
		const session = electron?.remote?.getCurrentWebContents().session;
		if (!session || typeof session.listWordsInSpellCheckerDictionary !== "function") return null;
		return {
			list: () => session.listWordsInSpellCheckerDictionary(),
			add: (word) => void session.addWordToSpellCheckerDictionary(word),
			remove: (word) => void session.removeWordFromSpellCheckerDictionary(word),
		};
	} catch {
		return null;
	}
}

const LIST_ITEM = /^\s*[-*+]\s+(.*?)\s*$/;

/** The words in the note: every list item, one word each. Other lines are ignored. */
export function parseNoteWords(text: string): string[] {
	const out = new Set<string>();
	for (const line of text.split("\n")) {
		const word = LIST_ITEM.exec(line)?.[1]?.replace(/^`(.*)`$/, "$1").trim();
		// A dictionary word is one word: an item with spaces in it is someone's note.
		if (word && !/\s/.test(word)) out.add(word);
	}
	return [...out];
}

const byWord = (a: string, b: string): number => a.localeCompare(b, undefined, { sensitivity: "base" }) || (a < b ? -1 : a > b ? 1 : 0);

/** The note's text for these words. */
export function formatNote(words: string[]): string {
	const list = [...words].sort(byWord).map((word) => `- ${word}`);
	return (
		"The words in Obsidian's spell-check dictionary, kept in step with this note by " +
		"Anvil-Tools. Add a word as a list item to add it on every device; delete an item " +
		"to remove it. Anything else in this note is replaced.\n\n" +
		(list.length > 0 ? `${list.join("\n")}\n` : "")
	);
}

/** How many words the note may lose at once before it looks like an accident. */
export const MAX_REMOVED_BY_NOTE = 20;

export interface Merge {
	/** The words both sides should hold. */
	words: string[];
	addToApp: string[];
	removeFromApp: string[];
	/** Whether the note needs writing. */
	noteChanged: boolean;
	/** Words the note dropped that were kept, as too many went at once. */
	kept: string[];
}

/**
 * The words the dictionary and the note should both hold, given what each holds now
 * and what they held when they last agreed (`base`; null the first time).
 *
 * A word they agreed on stays only while both still have it: removed on either side,
 * it goes from both. A word they didn't agree on is new on one side, and is added to
 * the other. The first time, with nothing agreed, words are only ever added.
 *
 * A note that loses more than MAX_REMOVED_BY_NOTE words at once more likely lost them
 * by accident (emptied, or overwritten by an old copy) than by choice: those words are
 * kept, and written back to it.
 */
export function mergeWords(app: string[], note: string[], base: string[] | null): Merge {
	const inApp = new Set(app);
	const inNote = new Set(note);
	const agreed = new Set(base ?? []);
	const droppedByNote = base ? base.filter((w) => inApp.has(w) && !inNote.has(w)) : [];
	const kept = droppedByNote.length > MAX_REMOVED_BY_NOTE ? droppedByNote : [];
	const keep = new Set(kept);

	const words: string[] = [];
	for (const word of new Set([...app, ...note])) {
		const stays = agreed.has(word) ? (inApp.has(word) && inNote.has(word)) || keep.has(word) : true;
		if (stays) words.push(word);
	}
	words.sort(byWord);
	const result = new Set(words);
	const sortedNote = [...new Set(note)].sort(byWord);
	return {
		words,
		addToApp: words.filter((w) => !inApp.has(w)),
		removeFromApp: app.filter((w) => !result.has(w)),
		noteChanged: sortedNote.length !== words.length || sortedNote.some((w, i) => w !== words[i]),
		kept,
	};
}

/** Where the words last agreed on are kept: this device only, as the dictionary is. */
const BASE_KEY = "anvil-tools:dictionary-agreed";

/** How often the dictionary is checked for words added in Obsidian, without being asked. */
const CHECK_EVERY_MS = 30_000;

/** How long after the note changes it is read, so a burst of edits is read once. */
const NOTE_SETTLE_MS = 1_000;

/** How long after the note's place is changed in settings it moves, so typing a name moves it once. */
const MOVE_SETTLE_MS = 1_500;

export class SpellcheckDictionaryModule extends Component {
	/** Runs one at a time, so two merges never interleave. */
	private queue: Promise<void> = Promise.resolve();
	private noteTimer: number | undefined;
	/** Where the note and its backups were before their place started changing, until they move. */
	private movingFrom: { note: string; backups: string } | null = null;
	private moveTimer: number | undefined;
	/** Set on unload, so work still queued when the module stops is dropped. */
	private stopped = false;

	constructor(
		private app: App,
		private settings: () => DictionarySettings,
		/** The note's path when none is saved: the default under the Anvil folder. */
		private defaultNote: () => string,
		/** The Backups folder under the Anvil folder. */
		private backupsFolder: () => string,
		private dictionary: Dictionary | null = appDictionary()
	) {
		super();
	}

	onload(): void {
		if (!this.dictionary) return;
		this.app.workspace.onLayoutReady(() => {
			void this.adoptOldBackups();
			if (this.settings().auto) void this.sync();
		});
		// Words are added through Obsidian's own menu, which says nothing: look now and then,
		// and whenever the window comes back to the front.
		this.registerInterval(
			window.setInterval(() => {
				if (this.settings().auto) void this.sync();
			}, CHECK_EVERY_MS)
		);
		this.registerDomEvent(window, "focus", () => {
			if (this.settings().auto) void this.sync();
		});
		// The note changed: by hand, or by Sync bringing another device's words.
		this.registerEvent(
			this.app.vault.on("modify", (file) => {
				if (!this.settings().auto || file.path !== this.notePath()) return;
				window.clearTimeout(this.noteTimer);
				this.noteTimer = window.setTimeout(() => void this.sync(), NOTE_SETTLE_MS);
			})
		);
	}

	onunload(): void {
		this.stopped = true;
		window.clearTimeout(this.noteTimer);
		window.clearTimeout(this.moveTimer);
	}

	/** Whether there is a dictionary to keep: desktop only. */
	get available(): boolean {
		return this.dictionary !== null;
	}

	notePath(): string {
		return notePathFrom(this.settings().notePath, this.defaultNote());
	}

	/**
	 * The note's place changed from `from`, a full path: move the note, and its backups,
	 * there once the typing stops. A move already waiting keeps its first `from`.
	 */
	noteMoved(from: string, fromBackups = this.backupsFolder()): void {
		this.movingFrom ??= { note: from, backups: fromBackups };
		window.clearTimeout(this.moveTimer);
		this.moveTimer = window.setTimeout(() => {
			const origin = this.movingFrom;
			this.movingFrom = null;
			if (origin) void this.moveNote(origin.note, this.notePath(), origin.backups, this.backupsFolder());
		}, MOVE_SETTLE_MS);
	}

	/**
	 * The Anvil folder moved from `fromRoot`: the backups follow it, and so does the
	 * note when it's kept in the default place.
	 */
	anvilFolderMoved(fromRoot: string): void {
		const fromBackups = normalizePath(`${fromRoot}/${ANVIL_SUBFOLDERS.backups}`);
		const from = this.settings().notePath.trim() ? this.notePath() : defaultDictionaryNote(fromRoot);
		if (from !== this.notePath() || fromBackups !== this.backupsFolder()) this.noteMoved(from, fromBackups);
	}

	/**
	 * Moves the note, and its backups to match. The note never goes over one already
	 * there; a backup never goes over one either.
	 */
	private moveNote(from: string, to: string, fromBackups: string, toBackups: string): Promise<void> {
		return this.enqueue(async () => {
			if (from !== to) {
				const note = this.app.vault.getFileByPath(from);
				if (!note) return;
				if (this.app.vault.getAbstractFileByPath(to)) {
					new Notice(
						`There's already a note at ${to}, so it's now the spelling list, and its ` +
							`words are merged with the dictionary. The old one is still at ${from}.`
					);
					return;
				}
				await this.ensureFolder(to);
				await this.app.fileManager.renameFile(note, to);
				// What the note and the dictionary last agreed on goes with it.
				const agreed: unknown = this.app.loadLocalStorage(`${BASE_KEY}:${from}`);
				this.app.saveLocalStorage(`${BASE_KEY}:${to}`, agreed);
				this.app.saveLocalStorage(`${BASE_KEY}:${from}`, null);
			}
			await this.moveBackups(fromBackups, from, toBackups, to);
		});
	}

	/** Moves each backup of a note to its place for another, unless one is there. */
	private async moveBackups(fromFolder: string, fromNote: string, toFolder: string, toNote: string): Promise<void> {
		if (backupPath(fromFolder, fromNote, 1) === backupPath(toFolder, toNote, 1)) return;
		for (let n = 1; n <= MAX_BACKUPS; n++) {
			const backup = this.app.vault.getFileByPath(backupPath(fromFolder, fromNote, n));
			const target = backupPath(toFolder, toNote, n);
			if (!backup || this.app.vault.getAbstractFileByPath(target)) continue;
			await this.ensureFolder(target);
			await this.app.fileManager.renameFile(backup, target);
		}
		// The old backups folder goes, if that left it empty.
		const old = fromFolder ? this.app.vault.getFolderByPath(fromFolder) : null;
		if (old && old.children.length === 0) await this.app.fileManager.trashFile(old);
	}

	/** Backups kept beside the note, as before 1.0, move into the Backups folder. Once. */
	private adoptOldBackups(): Promise<void> {
		return this.enqueue(async () => {
			const note = this.notePath();
			const beside = backupFolderOfOld(note);
			if (beside === this.backupsFolder()) return;
			if (!this.app.vault.getFileByPath(backupPath(beside, note, 1))) return;
			for (let n = 1; n <= MAX_BACKUPS; n++) {
				const backup = this.app.vault.getFileByPath(backupPath(beside, note, n));
				const target = backupPath(this.backupsFolder(), note, n);
				if (!backup || this.app.vault.getAbstractFileByPath(target)) continue;
				await this.ensureFolder(target);
				await this.app.fileManager.renameFile(backup, target);
			}
		});
	}

	/** Brings the note and the dictionary into step. Says what changed when asked to. */
	sync(tell = false): Promise<void> {
		return this.enqueue(async (dictionary) => {
			// The note is about to move: syncing now would make a new one where it's going.
			if (this.movingFrom !== null) return;
			const note = this.app.vault.getFileByPath(this.notePath());
			const noteWords = note ? parseNoteWords(await this.app.vault.cachedRead(note)) : [];
			// No note yet (or moved away): nothing it holds can have been removed from it.
			const base = note ? this.loadBase() : null;
			const merge = mergeWords(await dictionary.list(), noteWords, base);
			for (const word of merge.addToApp) dictionary.add(word);
			for (const word of merge.removeFromApp) dictionary.remove(word);
			if (merge.noteChanged || !note) await this.writeNote(merge.words);
			this.saveBase(merge.words);
			if (merge.kept.length > 0) {
				new Notice(
					`Anvil-Tools: the spelling list lost ${plural(merge.kept.length, "word")} at once, so they were ` +
						"kept and written back. To delete them, delete fewer at a time."
				);
			}
			if (tell) {
				const parts = [
					merge.addToApp.length ? `${plural(merge.addToApp.length, "word")} added to it` : "",
					merge.removeFromApp.length ? `${plural(merge.removeFromApp.length, "word")} deleted from it` : "",
				].filter(Boolean);
				new Notice(
					`The dictionary holds ${plural(merge.words.length, "word")}` +
						(parts.length ? `; ${parts.join(", ")}.` : ", the same as the spelling list.")
				);
			}
		});
	}

	/** Writes the dictionary's words to the note, replacing what it held. */
	saveToNote(): Promise<void> {
		return this.enqueue(async (dictionary) => {
			const words = await dictionary.list();
			await this.writeNote(words);
			this.saveBase(words);
			new Notice(`${plural(words.length, "word")} saved to ${this.notePath()}.`);
		});
	}

	/** Adds the note's words to the dictionary. Removes nothing. */
	addFromNote(): Promise<void> {
		return this.enqueue(async (dictionary) => {
			const note = this.app.vault.getFileByPath(this.notePath());
			if (!note) {
				new Notice(`Nothing to add: there's no spelling list at ${this.notePath()}. Open the spelling list to make one.`);
				return;
			}
			const have = new Set(await dictionary.list());
			const adding = parseNoteWords(await this.app.vault.read(note)).filter((w) => !have.has(w));
			for (const word of adding) dictionary.add(word);
			new Notice(
				adding.length
					? `${plural(adding.length, "word")} added to the dictionary.`
					: "Nothing to add: the dictionary has every word in the spelling list already."
			);
		});
	}

	/** The dictionary's words, for an export; null where it can't be reached. */
	async words(): Promise<string[] | null> {
		let words: string[] | null = null;
		await this.enqueue(async (dictionary) => {
			words = await dictionary.list();
		});
		return words;
	}

	/** Adds words to the dictionary, then brings the note into step. Removes nothing. Returns how many were new. */
	async addWords(words: string[]): Promise<number> {
		let added = 0;
		await this.enqueue(async (dictionary) => {
			const have = new Set(await dictionary.list());
			for (const word of words) {
				if (have.has(word) || /\s/.test(word)) continue;
				dictionary.add(word);
				have.add(word);
				added++;
			}
		});
		await this.sync();
		return added;
	}

	async openNote(): Promise<void> {
		let note = this.app.vault.getFileByPath(this.notePath());
		if (!note) {
			await this.sync();
			note = this.app.vault.getFileByPath(this.notePath());
		}
		if (note) await this.app.workspace.getLeaf(false).openFile(note);
	}

	private enqueue(run: (dictionary: Dictionary) => Promise<void>): Promise<void> {
		const dictionary = this.dictionary;
		if (!dictionary) {
			new Notice("Anvil-Tools: the spell-check dictionary can only be reached on desktop.");
			return Promise.resolve();
		}
		this.queue = this.queue
			.then(() => (this.stopped ? undefined : run(dictionary)))
			.catch((error: unknown) => {
				console.error("Anvil-Tools: keeping the spell-check dictionary failed", error);
			});
		return this.queue;
	}

	private async writeNote(words: string[]): Promise<void> {
		const path = this.notePath();
		const text = formatNote(words);
		const note = this.app.vault.getFileByPath(path);
		if (note instanceof TFile) {
			const old = await this.app.vault.read(note);
			if (old === text) return;
			await this.backUp(note, old);
			// Locked read-modify-write: a note edited since it was read is left as it is now,
			// and that edit brings another merge (or the next one) that takes it in.
			// Through the editor if the note is open, so typing in it not yet saved is kept.
			await processNote(this.app, note, (current) => (current === old ? text : current));
			return;
		}
		await this.ensureFolder(path);
		await this.app.vault.create(path, text);
	}

	/** Makes the folder a note at this path goes in, if it isn't there. */
	private async ensureFolder(path: string): Promise<void> {
		const { folder } = splitNotePath(path);
		if (folder) await ensureFolder(this.app, folder);
	}

	/**
	 * Keeps the note's text as it was before a change, as backup 01, moving the older
	 * ones down a number. Backups past the number kept go the way of any deleted file
	 * (Obsidian's "Deleted files" setting): they are this module's own files, named
	 * after the note, and nothing else matches that name.
	 */
	private async backUp(note: TFile, text: string): Promise<void> {
		const keep = backupCountFrom(this.settings().backups);
		const vault = this.app.vault;
		const folder = this.backupsFolder();
		const backups = (this.app.vault.getFolderByPath(folder)?.children ?? [])
			.filter((file): file is TFile => file instanceof TFile)
			.map((file) => ({ file, n: backupNumber(folder, note.path, file.path) }))
			.filter((b): b is { file: TFile; n: number } => b.n !== null)
			.sort((a, b) => b.n - a.n);
		// Oldest first, so each moves into a number already free.
		for (const { file, n } of backups) {
			if (n >= keep) await this.app.fileManager.trashFile(file);
			else await vault.rename(file, backupPath(folder, note.path, n + 1));
		}
		if (keep === 0) return;
		const first = backupPath(folder, note.path, 1);
		await this.ensureFolder(first);
		await vault.create(first, text);
	}

	private loadBase(): string[] | null {
		const saved: unknown = this.app.loadLocalStorage(`${BASE_KEY}:${this.notePath()}`);
		return Array.isArray(saved) ? saved.filter((w): w is string => typeof w === "string") : null;
	}

	private saveBase(words: string[]): void {
		this.app.saveLocalStorage(`${BASE_KEY}:${this.notePath()}`, words);
	}
}
