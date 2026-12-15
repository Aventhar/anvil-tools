/**
 * Vault backup: the whole vault, as a zip, in a folder outside it. Desktop only:
 * phones and tablets don't let plugins write outside the vault.
 *
 * Files are read from disk, not through the vault, so hidden folders such as
 * Obsidian's settings come too. The zip is written a file at a time to a ".part"
 * file, renamed when it's whole, so a backup is either complete or not there.
 */

import { App, Component, FileSystemAdapter, Notice, Platform } from "obsidian";
import type * as FS from "fs";
import type * as PathModule from "path";
import type * as Zlib from "zlib";
import { ZipStreamWriter } from "../backup/zip-stream";
import {
	VaultBackupSettings,
	backupDue,
	backupName,
	backupsToRemove,
	leftOut,
	worthCompressing,
} from "../backup/rules";

interface ElectronModule {
	remote?: {
		dialog?: {
			showOpenDialog(options: {
				properties: string[];
				defaultPath?: string;
				title?: string;
			}): Promise<{ canceled: boolean; filePaths: string[] }>;
		};
	};
	shell?: { openPath(path: string): Promise<string>; trashItem?(path: string): Promise<void> };
}

/** Node and Electron, on desktop only: required when used, so mobile never loads them. */
function desktop<T>(id: string): T | null {
	if (!Platform.isDesktopApp) return null;
	try {
		const load = (window as unknown as { require?: (id: string) => unknown }).require;
		return (load?.(id) as T | undefined) ?? null;
	} catch {
		return null;
	}
}

/** Where this device keeps its backup folder: paths differ per computer, so it isn't synced. */
const FOLDER_KEY = "anvil-tools:vault-backup:folder";
const LAST_KEY = "anvil-tools:vault-backup:last";
/** How often a scheduled backup is looked for. */
const CHECK_EVERY_MS = 10 * 60 * 1000;
/** How long after Obsidian starts a startup backup begins, so it doesn't slow opening. */
const STARTUP_DELAY_MS = 30 * 1000;

interface FileToZip {
	full: string;
	path: string;
	modified: Date;
}

export class VaultBackupModule extends Component {
	private running = false;
	private stopped = false;

	constructor(
		private app: App,
		private settings: () => VaultBackupSettings,
		/** Redraws the settings tab, after the folder or the last backup changed. */
		readonly settingsChanged: () => void
	) {
		super();
	}

	/** Whether backups can be made here: on desktop, with the vault in a folder on disk. */
	get available(): boolean {
		return this.vaultPath() !== null && desktop<typeof FS>("fs") !== null;
	}

	onload(): void {
		if (!this.available) return;
		this.app.workspace.onLayoutReady(() => {
			this.registerInterval(window.setInterval(() => void this.scheduled(false), CHECK_EVERY_MS));
			const timer = window.setTimeout(() => void this.scheduled(true), STARTUP_DELAY_MS);
			this.register(() => window.clearTimeout(timer));
		});
	}

	onunload(): void {
		this.stopped = true;
	}

	/** The vault's own folder on disk. */
	vaultPath(): string | null {
		const adapter = this.app.vault.adapter;
		return adapter instanceof FileSystemAdapter ? adapter.getBasePath() : null;
	}

	/** The folder the vault's folder is in: where backups go unless another is chosen. */
	defaultFolder(): string | null {
		const vault = this.vaultPath();
		const path = desktop<typeof PathModule>("path");
		return vault && path ? path.dirname(vault) : null;
	}

	/** The backup folder chosen on this device, or the default. */
	folder(): string | null {
		const saved: unknown = this.app.loadLocalStorage(FOLDER_KEY);
		return typeof saved === "string" && saved ? saved : this.defaultFolder();
	}

	/** Whether this device uses the default folder. */
	usesDefaultFolder(): boolean {
		const saved: unknown = this.app.loadLocalStorage(FOLDER_KEY);
		return !(typeof saved === "string" && saved);
	}

	/** When this device last made a backup, or 0. */
	lastBackupAt(): number {
		const saved: unknown = this.app.loadLocalStorage(LAST_KEY);
		return typeof saved === "number" ? saved : 0;
	}

	/** Asks for a folder with the system's picker. True if one was chosen. */
	async chooseFolder(): Promise<boolean> {
		const dialog = desktop<ElectronModule>("electron")?.remote?.dialog;
		if (!dialog) {
			new Notice("Choosing a folder isn't available here.");
			return false;
		}
		const result = await dialog.showOpenDialog({
			title: "Folder for vault backups",
			properties: ["openDirectory", "createDirectory"],
			defaultPath: this.folder() ?? undefined,
		});
		const chosen = result.filePaths[0];
		if (result.canceled || !chosen) return false;
		this.app.saveLocalStorage(FOLDER_KEY, chosen);
		return true;
	}

	/** Goes back to the folder the vault is in. */
	useDefaultFolder(): void {
		this.app.saveLocalStorage(FOLDER_KEY, null);
	}

	/** Opens the backup folder in the system's file manager. */
	async showBackups(): Promise<void> {
		const folder = this.folder();
		const shell = desktop<ElectronModule>("electron")?.shell;
		if (!folder || !shell) {
			new Notice("Vault backup works on desktop only.");
			return;
		}
		const problem = await shell.openPath(folder);
		if (problem) new Notice(`Couldn't open ${folder}: ${problem}`);
	}

	private async scheduled(starting: boolean): Promise<void> {
		if (this.stopped || this.running) return;
		if (!backupDue(this.settings().schedule, this.lastBackupAt(), Date.now(), starting)) return;
		await this.backUp(true);
	}

	/**
	 * Makes a backup now. A scheduled one is skipped when nothing in the vault has
	 * changed since the last, and says nothing unless it fails.
	 */
	async backUp(scheduled = false): Promise<void> {
		const fs = desktop<typeof FS>("fs");
		const pathModule = desktop<typeof PathModule>("path");
		const zlib = desktop<typeof Zlib>("zlib");
		const vault = this.vaultPath();
		const folder = this.folder();
		if (!fs || !pathModule || !vault || !folder) {
			new Notice("Vault backup works on desktop only.");
			return;
		}
		if (this.running) {
			new Notice("A backup is already being made.");
			return;
		}
		this.running = true;
		const vaultName = this.app.vault.getName();
		const progress = scheduled ? null : new Notice("Backing up the vault…", 0);
		let part: string | null = null;
		try {
			await fs.promises.mkdir(folder, { recursive: true });
			// The backup folder is never backed up into itself.
			const inside = pathModule.relative(vault, folder).split(pathModule.sep).join("/");
			const alwaysSkip = inside && !inside.startsWith("..") && !pathModule.isAbsolute(inside) ? [inside] : [];
			const { files, newest } = await this.listFiles(fs, pathModule, vault, alwaysSkip);
			if (scheduled && newest <= this.lastBackupAt()) return;

			const existing = new Set(await fs.promises.readdir(folder));
			const name = backupName(vaultName, new Date(), (n) => existing.has(n) || existing.has(`${n}.part`));
			const target = pathModule.join(folder, name);
			part = `${target}.part`;
			const handle = await fs.promises.open(part, "w");
			try {
				const zip = new ZipStreamWriter(
					{ write: async (chunk) => void (await handle.write(chunk)) },
					(data) => zlib ? new Uint8Array(zlib.deflateRawSync(data)) : data
				);
				let done = 0;
				for (const file of files) {
					if (this.stopped) throw new Error("Anvil-Tools was turned off");
					const data = await fs.promises.readFile(file.full);
					await zip.addFile(file.path, data, file.modified, zlib !== null && worthCompressing(file.path));
					done++;
					if (progress && done % 50 === 0) progress.setMessage(`Backing up the vault… ${done} of ${files.length} files`);
				}
				await zip.finish();
			} finally {
				await handle.close();
			}
			await fs.promises.rename(part, target);
			part = null;
			this.app.saveLocalStorage(LAST_KEY, Date.now());
			this.settingsChanged();
			const removed = await this.removeOld(fs, pathModule, folder, vaultName);
			const size = (await fs.promises.stat(target)).size;
			if (!scheduled) {
				new Notice(
					`Backed up ${files.length} files (${formatSize(size)}) to ${target}.` +
						(removed > 0 ? ` ${removed} older ${removed === 1 ? "backup" : "backups"} moved to the system trash.` : "")
				);
			}
		} catch (error) {
			console.error("Anvil-Tools: the vault backup failed", error);
			new Notice(`Vault backup failed: ${error instanceof Error ? error.message : String(error)}`);
		} finally {
			progress?.hide();
			if (part) await fs.promises.rm(part, { force: true }).catch(() => undefined);
			this.running = false;
		}
	}

	/** Every file to back up, and the newest change in the vault (files and folders). */
	private async listFiles(
		fs: typeof FS,
		pathModule: typeof PathModule,
		vault: string,
		alwaysSkip: string[]
	): Promise<{ files: FileToZip[]; newest: number }> {
		const settings = this.settings();
		const configDir = this.app.vault.configDir;
		const files: FileToZip[] = [];
		let newest = 0;
		const walk = async (dir: string, rel: string): Promise<void> => {
			for (const entry of await fs.promises.readdir(dir, { withFileTypes: true })) {
				const path = rel ? `${rel}/${entry.name}` : entry.name;
				if (leftOut(path, settings, configDir, alwaysSkip)) continue;
				// Links are left out: one pointing back up would never end.
				if (entry.isSymbolicLink()) continue;
				const full = pathModule.join(dir, entry.name);
				const stat = await fs.promises.stat(full);
				newest = Math.max(newest, stat.mtimeMs);
				if (entry.isDirectory()) await walk(full, path);
				else if (entry.isFile()) files.push({ full, path, modified: stat.mtime });
			}
		};
		await walk(vault, "");
		return { files, newest };
	}

	/** Old backups past the number kept go to the system trash. How many went. */
	private async removeOld(fs: typeof FS, pathModule: typeof PathModule, folder: string, vaultName: string): Promise<number> {
		const names = await fs.promises.readdir(folder);
		const shell = desktop<ElectronModule>("electron")?.shell;
		let removed = 0;
		for (const name of backupsToRemove(vaultName, names, this.settings().keep)) {
			const full = pathModule.join(folder, name);
			try {
				if (shell?.trashItem) await shell.trashItem(full);
				else await fs.promises.rm(full);
				removed++;
			} catch (error) {
				console.error(`Anvil-Tools: removing the old backup ${full} failed`, error);
			}
		}
		return removed;
	}
}

/** "2.4 MB". */
export function formatSize(bytes: number): string {
	if (bytes < 1024) return `${bytes} bytes`;
	const units = ["KB", "MB", "GB", "TB"];
	let value = bytes / 1024;
	let unit = 0;
	while (value >= 1024 && unit < units.length - 1) {
		value /= 1024;
		unit++;
	}
	return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}
