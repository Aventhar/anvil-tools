/**
 * Trash manager: view, restore and empty the vault's `.trash` folder, where deleted
 * files go when Settings → Files and links → Deleted files is "Move to Obsidian trash".
 *
 * Obsidian keeps no record of where a trashed file came from, or when it was deleted:
 * `.trash` is flat (a second "Note.md" becomes "Note 2.md"), and a file keeps its own
 * dates. So while this module is on, it notes each deletion as it happens, by the
 * vault's `delete` event, and matches it to the entry that appears in `.trash`. Items
 * trashed before then are restored to a folder you choose, and their age counts from
 * when the module first saw them: later than they were deleted, never earlier.
 */

import { App, Component, FuzzySuggestModal, Modal, Setting, TFolder, setIcon } from "obsidian";

export interface TrashSettings {
	/** Empty items that have been in the trash this many days. 0: never. */
	emptyAfterDays: number;
}

export function defaultTrashSettings(): TrashSettings {
	return { emptyAfterDays: 0 };
}

/** A day count as typed: a whole number from 0 to 3650. */
export function dayCountFrom(value: unknown): number {
	const n = Math.floor(Number(value));
	return Number.isFinite(n) ? Math.min(Math.max(n, 0), 3650) : 0;
}

export const TRASH_FOLDER = ".trash";
const DAY_MS = 24 * 60 * 60 * 1000;

/** What the module knows about an entry in the trash. */
export interface TrashRecord {
	/** Where it was in the vault, if the module saw it deleted. */
	from?: string;
	/** When it was deleted, if `from` is known; else when the module first saw it. */
	at: number;
}

export interface TrashEntry extends TrashRecord {
	/** Its path, inside `.trash`. */
	path: string;
	name: string;
	isFolder: boolean;
	/** Bytes, a folder's contents included. */
	size: number;
}

/** "a/b/Note.md" → "Note.md". */
export const baseName = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

/** "a/b/Note.md" → "a/b"; "Note.md" → "". */
export const parentOf = (path: string): string => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");

/** "Note 2.md" → "Note.md": the name before Obsidian numbered it to fit beside another. */
export function unnumbered(name: string): string {
	return name.replace(/ \d+(\.[^./ ]+)?$/, "$1");
}

/**
 * Which deleted path a new trash entry came from: a path with the entry's name, or
 * the name it had before Obsidian numbered it. A folder's own path is preferred to
 * its contents', which are announced deleted too.
 */
export function deletedPathFor(entryName: string, deleted: string[]): string | undefined {
	const exact = deleted.filter((path) => baseName(path) === entryName);
	const loose = exact.length > 0 ? exact : deleted.filter((path) => baseName(path) === unnumbered(entryName));
	// The shortest: a folder is announced after its contents, and is shallower.
	return [...loose].sort((a, b) => a.split("/").length - b.split("/").length)[0];
}

/** "Folder/Note.md" taken → "Folder/Note 2.md", then 3, and on. */
export function freePath(path: string, taken: (path: string) => boolean): string {
	if (!taken(path)) return path;
	const folder = parentOf(path);
	const name = baseName(path);
	const dot = name.lastIndexOf(".");
	const stem = dot > 0 ? name.slice(0, dot) : name;
	const ext = dot > 0 ? name.slice(dot) : "";
	for (let n = 2; ; n++) {
		const candidate = `${folder ? `${folder}/` : ""}${stem} ${n}${ext}`;
		if (!taken(candidate)) return candidate;
	}
}

/** Entries that have been in the trash at least `days` days. None when days is 0. */
export function expired(entries: TrashEntry[], now: number, days: number): TrashEntry[] {
	if (days <= 0) return [];
	return entries.filter((entry) => now - entry.at >= days * DAY_MS);
}

export function formatSize(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatAge(at: number, now: number): string {
	const days = Math.floor((now - at) / DAY_MS);
	if (days <= 0) return "today";
	if (days === 1) return "yesterday";
	return `${days} days ago`;
}

/** Where the records are kept: this device only, as `.trash` is. */
const RECORDS_KEY = "anvil-tools:trash-records";

/** How long after a deletion `.trash` is looked at, so a folder's many events are read once. */
const SETTLE_MS = 400;

/** How often items past their days are emptied. */
const EMPTY_EVERY_MS = 60 * 60 * 1000;

export class ObsidianTrashModule extends Component {
	private deleted: string[] = [];
	private settleTimer: number | undefined;
	/** Runs one at a time, so a restore and an empty never interleave. */
	private queue: Promise<unknown> = Promise.resolve();
	private stopped = false;

	constructor(
		readonly app: App,
		private settings: () => TrashSettings
	) {
		super();
	}

	onload(): void {
		this.registerEvent(
			this.app.vault.on("delete", (file) => {
				// Only deletions that go to Obsidian's trash leave anything there to match.
				if (!this.usesObsidianTrash()) return;
				this.deleted.push(file.path);
				window.clearTimeout(this.settleTimer);
				this.settleTimer = window.setTimeout(() => void this.note(), SETTLE_MS);
			})
		);
		this.app.workspace.onLayoutReady(() => void this.emptyExpired());
		this.registerInterval(window.setInterval(() => void this.emptyExpired(), EMPTY_EVERY_MS));
	}

	onunload(): void {
		this.stopped = true;
		window.clearTimeout(this.settleTimer);
	}

	/**
	 * Obsidian's "Deleted files" setting: "local" for its own trash, "system", or "none".
	 * Read through `getConfig`, which isn't in Obsidian's published API, so guarded:
	 * undefined where it can't be read.
	 */
	trashOption(): string | undefined {
		const vault = this.app.vault as unknown as { getConfig?: (key: string) => unknown };
		const value = typeof vault.getConfig === "function" ? vault.getConfig("trashOption") : undefined;
		return typeof value === "string" ? value : undefined;
	}

	/** Whether deleted files go to `.trash`: yes, unless the setting says otherwise. */
	usesObsidianTrash(): boolean {
		const option = this.trashOption();
		return option === undefined || option === "local";
	}

	/** How many entries the trash holds: quick, without sizes or records. */
	async count(): Promise<number> {
		const adapter = this.app.vault.adapter;
		if (!(await adapter.exists(TRASH_FOLDER))) return 0;
		const listing = await adapter.list(TRASH_FOLDER);
		return listing.files.length + listing.folders.length;
	}

	/** What is in the trash, newest first. */
	entries(): Promise<TrashEntry[]> {
		return this.enqueue(() => this.read([]));
	}

	/** Puts an entry back where it came from, or in `folder`; never over another file. Returns where. */
	restore(entry: TrashEntry, folder?: string): Promise<string> {
		return this.enqueue(async () => {
			const adapter = this.app.vault.adapter;
			const target = folder ?? (entry.from ? parentOf(entry.from) : "");
			const name = entry.from ? baseName(entry.from) : entry.name;
			await this.ensureFolder(target);
			const path = await this.freeVaultPath(target ? `${target}/${name}` : name);
			await adapter.rename(entry.path, path);
			const records = this.loadRecords();
			delete records[entry.path];
			this.saveRecords(records);
			return path;
		});
	}

	/** Deletes an entry for good. */
	remove(entry: TrashEntry): Promise<void> {
		return this.enqueue(() => this.removeNow([entry]));
	}

	/** Deletes everything in the trash for good. Returns how many items went. */
	empty(): Promise<number> {
		return this.enqueue(async () => {
			const entries = await this.read([]);
			await this.removeNow(entries);
			return entries.length;
		});
	}

	/** Empties what has been in the trash longer than the setting allows. */
	private emptyExpired(): Promise<void> {
		const days = this.settings().emptyAfterDays;
		if (days <= 0) return Promise.resolve();
		return this.enqueue(async () => {
			const entries = await this.read([]);
			await this.removeNow(expired(entries, Date.now(), days));
		});
	}

	/** After deletions: matches what appeared in the trash to where it came from. */
	private note(): Promise<void> {
		const deleted = this.deleted;
		this.deleted = [];
		return this.enqueue(async () => {
			await this.read(deleted);
		});
	}

	/**
	 * Lists the trash, records any entry not seen before (with where it came from, if it
	 * is among `deleted`), and forgets records of entries no longer there.
	 */
	private async read(deleted: string[]): Promise<TrashEntry[]> {
		const adapter = this.app.vault.adapter;
		if (!(await adapter.exists(TRASH_FOLDER))) {
			this.saveRecords({});
			return [];
		}
		const listing = await adapter.list(TRASH_FOLDER);
		const records = this.loadRecords();
		const kept: Record<string, TrashRecord> = {};
		const now = Date.now();
		const entries: TrashEntry[] = [];
		for (const [path, isFolder] of [
			...listing.folders.map((p) => [p, true] as const),
			...listing.files.map((p) => [p, false] as const),
		]) {
			const name = baseName(path);
			let record = records[path];
			if (!record) {
				const from = deletedPathFor(name, deleted);
				record = from ? { from, at: now } : { at: now };
				// Matched once only: two new entries can't both have come from one path.
				if (from) deleted = deleted.filter((p) => p !== from);
			}
			kept[path] = record;
			entries.push({ ...record, path, name, isFolder, size: await this.sizeOf(path, isFolder) });
		}
		this.saveRecords(kept);
		return entries.sort((a, b) => b.at - a.at || a.name.localeCompare(b.name));
	}

	private async sizeOf(path: string, isFolder: boolean): Promise<number> {
		const adapter = this.app.vault.adapter;
		if (!isFolder) return (await adapter.stat(path))?.size ?? 0;
		const listing = await adapter.list(path);
		let total = 0;
		for (const file of listing.files) total += (await adapter.stat(file))?.size ?? 0;
		for (const folder of listing.folders) total += await this.sizeOf(folder, true);
		return total;
	}

	private async removeNow(entries: TrashEntry[]): Promise<void> {
		const adapter = this.app.vault.adapter;
		const records = this.loadRecords();
		for (const entry of entries) {
			if (entry.isFolder) await adapter.rmdir(entry.path, true);
			else await adapter.remove(entry.path);
			delete records[entry.path];
		}
		this.saveRecords(records);
	}

	private async ensureFolder(folder: string): Promise<void> {
		if (!folder) return;
		let path = "";
		for (const part of folder.split("/")) {
			path = path ? `${path}/${part}` : part;
			if (!(await this.app.vault.adapter.exists(path))) await this.app.vault.createFolder(path);
		}
	}

	private async freeVaultPath(path: string): Promise<string> {
		// Each candidate asked of the disk, so a file the vault hasn't indexed yet still counts.
		const adapter = this.app.vault.adapter;
		const taken = new Set<string>();
		let candidate = path;
		while (await adapter.exists(candidate)) {
			taken.add(candidate);
			candidate = freePath(path, (p) => taken.has(p));
		}
		return candidate;
	}

	private enqueue<T>(run: () => Promise<T>): Promise<T> {
		const next = this.queue.then(() => {
			if (this.stopped) throw new Error("Anvil-Tools: the Trash manager was switched off.");
			return run();
		});
		this.queue = next.catch((error: unknown) => {
			console.error("Anvil-Tools: working on the Obsidian trash failed", error);
		});
		return next;
	}

	private loadRecords(): Record<string, TrashRecord> {
		const saved: unknown = this.app.loadLocalStorage(RECORDS_KEY);
		return saved && typeof saved === "object" ? (saved as Record<string, TrashRecord>) : {};
	}

	private saveRecords(records: Record<string, TrashRecord>): void {
		this.app.saveLocalStorage(RECORDS_KEY, records);
	}
}

/** Asks before something that can't be undone. */
export class ConfirmModal extends Modal {
	constructor(
		app: App,
		private title: string,
		private body: string,
		private confirm: string,
		private onConfirm: () => Promise<unknown>
	) {
		super(app);
	}

	onOpen(): void {
		this.titleEl.setText(this.title);
		this.contentEl.createEl("p", { text: this.body });
		new Setting(this.contentEl)
			.addButton((btn) => btn.setButtonText("Cancel").onClick(() => this.close()))
			.addButton((btn) =>
				btn
					.setButtonText(this.confirm)
					.setDestructive()
					.onClick(async () => {
						this.close();
						await this.onConfirm();
					})
			);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

/** Picks a folder in the vault, its root included. */
class FolderPickerModal extends FuzzySuggestModal<TFolder> {
	constructor(
		app: App,
		private onPick: (folder: TFolder) => void
	) {
		super(app);
		this.setPlaceholder("Restore to which folder?");
	}

	getItems(): TFolder[] {
		return this.app.vault.getAllFolders(true);
	}

	getItemText(folder: TFolder): string {
		return folder.isRoot() ? "/ (the vault's root)" : folder.path;
	}

	onChooseItem(folder: TFolder): void {
		this.onPick(folder);
	}
}

/** The trash, item by item, with restore and delete for each, and empty for all. */
export class TrashModal extends Modal {
	/** `closed` is called when the dialog closes, so what shows the trash can count it again. */
	constructor(
		private module: ObsidianTrashModule,
		private closed?: () => void
	) {
		super(module.app);
	}

	onOpen(): void {
		this.titleEl.setText("Trash manager");
		this.modalEl.addClass("at-trash-modal");
		void this.draw();
	}

	onClose(): void {
		this.contentEl.empty();
		this.closed?.();
	}

	private async draw(): Promise<void> {
		const entries = await this.module.entries();
		const { contentEl } = this;
		contentEl.empty();
		const now = Date.now();

		if (!this.module.usesObsidianTrash()) {
			contentEl.createEl("p", {
				cls: "at-trash-aside",
				text:
					"Deleted files go to your system's trash, as Settings → Files and links → Deleted " +
					"files says, so only what was put here earlier is here.",
			});
		}

		if (entries.length === 0) {
			contentEl.createEl("p", { cls: "at-trash-empty", text: "The trash is empty." });
			return;
		}

		const total = entries.reduce((sum, entry) => sum + entry.size, 0);
		contentEl.createEl("p", {
			text: `${entries.length} ${entries.length === 1 ? "item" : "items"}, ${formatSize(total)}.`,
		});

		const list = contentEl.createDiv({ cls: "at-trash-list" });
		for (const entry of entries) {
			const row = new Setting(list).setName(entry.name);
			setIcon(row.nameEl.createSpan({ cls: "at-trash-icon", prepend: true }), entry.isFolder ? "folder" : "file");
			const where = entry.from
				? `From ${parentOf(entry.from) || "the vault's root"} · deleted ${formatAge(entry.at, now)}`
				: `Where it came from isn't known · seen here ${formatAge(entry.at, now)}`;
			row.setDesc(`${where} · ${formatSize(entry.size)}`);
			row.addExtraButton((btn) =>
				btn
					.setIcon("undo-2")
					.setTooltip(
						entry.from ? `Restore to ${parentOf(entry.from) || "the vault's root"}` : "Restore to the vault's root"
					)
					.onClick(() => void this.restore(entry))
			);
			row.addExtraButton((btn) =>
				btn
					.setIcon("folder-input")
					.setTooltip("Restore to…")
					.onClick(() =>
						new FolderPickerModal(this.app, (folder) => void this.restore(entry, folder.isRoot() ? "" : folder.path)).open()
					)
			);
			row.addExtraButton((btn) =>
				btn
					.setIcon("trash-2")
					.setTooltip("Delete for good")
					.onClick(() =>
						new ConfirmModal(
							this.app,
							`Delete "${entry.name}" for good?`,
							"It can't be restored afterward.",
							"Delete",
							async () => {
								await this.module.remove(entry);
								await this.draw();
							}
						).open()
					)
			);
		}

		new Setting(contentEl).addButton((btn) =>
			btn
				.setButtonText("Empty trash")
				.setDestructive()
				.onClick(() =>
					new ConfirmModal(
						this.app,
						"Empty the trash?",
						`${entries.length} ${entries.length === 1 ? "item is" : "items are"} deleted for good. They can't be restored afterward.`,
						"Empty trash",
						async () => {
							await this.module.empty();
							await this.draw();
						}
					).open()
				)
		);
	}

	private async restore(entry: TrashEntry, folder?: string): Promise<void> {
		await this.module.restore(entry, folder);
		await this.draw();
	}
}
