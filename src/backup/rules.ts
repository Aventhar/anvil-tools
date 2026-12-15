/**
 * Vault backup's rules: what a backup is called, what goes in it, when one is due,
 * and which old ones go. Plain code, so it's tested without Obsidian or a disk.
 */

export type BackupSchedule = "manual" | "startup" | "daily" | "6h";

export interface VaultBackupSettings {
	schedule: BackupSchedule;
	/** How many backups to keep in the folder: older ones go to the system trash. */
	keep: number;
	/** Include Obsidian's settings folder: settings, plugins, themes, snippets. */
	includeConfig: boolean;
	/** Leave out Obsidian's trash folder, `.trash`. */
	skipTrash: boolean;
	/** Folders to leave out, from the vault's root. */
	skipFolders: string[];
}

export function defaultVaultBackupSettings(): VaultBackupSettings {
	return { schedule: "manual", keep: 3, includeConfig: true, skipTrash: true, skipFolders: [] };
}

export const MAX_KEPT = 99;

/** A count of backups as typed: a whole number from 1 to MAX_KEPT. */
export function keepCountFrom(value: unknown): number {
	const n = Math.floor(Number(value));
	return Number.isFinite(n) ? Math.min(Math.max(n, 1), MAX_KEPT) : 3;
}

const pad = (n: number, width = 2): string => String(n).padStart(width, "0");

/**
 * "Notes 2026-12-15 1430.zip": the vault's name and the time, so they sort by date.
 * A name already taken gets " 2", " 3"…
 */
export function backupName(vaultName: string, when: Date, taken: (name: string) => boolean): string {
	const stamp =
		`${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())} ` +
		`${pad(when.getHours())}${pad(when.getMinutes())}`;
	const base = `${vaultName} ${stamp}`;
	if (!taken(`${base}.zip`)) return `${base}.zip`;
	for (let n = 2; ; n++) if (!taken(`${base} ${n}.zip`)) return `${base} ${n}.zip`;
}

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whether a file name is one of this vault's backups, as backupName makes them. */
export function isBackupOf(vaultName: string, fileName: string): boolean {
	return new RegExp(`^${escape(vaultName)} \\d{4}-\\d{2}-\\d{2} \\d{4}( \\d+)?\\.zip$`).test(fileName);
}

/** The backups past the number kept, oldest first: what to remove. */
export function backupsToRemove(vaultName: string, fileNames: string[], keep: number): string[] {
	const ours = fileNames.filter((name) => isBackupOf(vaultName, name)).sort(byStamp);
	return ours.slice(0, Math.max(ours.length - keepCountFrom(keep), 0));
}

/** By time, then by the " 2" a same-minute name gets. */
function byStamp(a: string, b: string): number {
	const key = (name: string): [string, number] => {
		const match = / (\d{4}-\d{2}-\d{2} \d{4})(?: (\d+))?\.zip$/.exec(name);
		return [match?.[1] ?? "", Number(match?.[2] ?? 1)];
	};
	const [sa, na] = key(a);
	const [sb, nb] = key(b);
	return sa === sb ? na - nb : sa < sb ? -1 : 1;
}

/** "Projects/Old/" → "Projects/Old": commas or lines, no slashes at the ends, each once. */
export function parseSkipFolders(text: string): string[] {
	const out: string[] = [];
	for (const part of text.split(/[,\n]/)) {
		const folder = part.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
		if (folder && !out.includes(folder)) out.push(folder);
	}
	return out;
}

const within = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);

/**
 * Whether a path, from the vault's root with "/" between folders, is left out.
 * `alwaysSkip` holds folders never backed up, such as the backup folder itself when
 * it's inside the vault.
 */
export function leftOut(
	path: string,
	settings: VaultBackupSettings,
	configDir: string,
	alwaysSkip: string[] = []
): boolean {
	if (alwaysSkip.some((folder) => within(path, folder))) return true;
	if (!settings.includeConfig && within(path, configDir)) return true;
	if (settings.skipTrash && within(path, ".trash")) return true;
	return settings.skipFolders.some((folder) => within(path, folder));
}

/** Kinds of file that deflate shrinks; others (pictures, PDFs, zips, sound) are stored as they are. */
const COMPRESSIBLE = new Set([
	"md", "txt", "json", "canvas", "base", "css", "js", "mjs", "ts", "html", "htm", "xml", "svg",
	"csv", "tsv", "yaml", "yml", "toml", "ini", "log", "tex", "bib", "ttf", "otf", "eps", "ps",
]);

export function worthCompressing(path: string): boolean {
	const dot = path.lastIndexOf(".");
	return dot > path.lastIndexOf("/") && COMPRESSIBLE.has(path.slice(dot + 1).toLowerCase());
}

const HOUR = 60 * 60 * 1000;

/**
 * Whether a scheduled backup is due. "manual" never is; "startup" is, once, as
 * Obsidian starts; the others once their time since the last has passed.
 */
export function backupDue(schedule: BackupSchedule, lastAt: number, now: number, starting: boolean): boolean {
	switch (schedule) {
		case "manual":
			return false;
		case "startup":
			return starting;
		case "daily":
			return now - lastAt >= 24 * HOUR;
		case "6h":
			return now - lastAt >= 6 * HOUR;
	}
}
