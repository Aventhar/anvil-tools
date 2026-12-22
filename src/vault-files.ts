/**
 * Writing font files and pictures into the vault without ever writing over one: the
 * same bytes already there are reused. Making folders and free paths are the kit's.
 */

import { App, TFile, normalizePath } from "obsidian";
import { freePath as freePathOf } from "./kit/paths";
import { ensureFolder, sameBytes } from "./kit/vault-files";

export { ensureFolder };

/** The path, or "name 2", "name 3"… if something is there already. */
export function freePath(app: App, path: string): string {
	return freePathOf(path, (p) => app.vault.getAbstractFileByPath(p) !== null);
}

/**
 * Writes a file into a folder under its own name, or "name 2", "name 3"… if another
 * file has it. The same bytes already there are reused instead of written twice.
 * Returns the path, and whether anything was written.
 */
export async function writeUnique(
	app: App,
	folder: string,
	fileName: string,
	bytes: ArrayBuffer
): Promise<{ path: string; written: boolean }> {
	await ensureFolder(app, folder);
	const dot = fileName.lastIndexOf(".");
	const stem = dot > 0 ? fileName.slice(0, dot) : fileName;
	const ext = dot > 0 ? fileName.slice(dot) : "";
	for (let n = 1; ; n++) {
		const path = normalizePath(`${folder}/${n === 1 ? stem : `${stem} ${n}`}${ext}`);
		const existing = app.vault.getAbstractFileByPath(path);
		if (!existing) {
			await app.vault.createBinary(path, bytes);
			return { path, written: true };
		}
		if (existing instanceof TFile && sameBytes(await app.vault.readBinary(existing), bytes)) return { path, written: false };
	}
}
