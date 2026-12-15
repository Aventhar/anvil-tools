/**
 * Writing files into the vault without ever writing over one.
 */

import { App, TFile, normalizePath } from "obsidian";
import { sameBytes } from "./fonts/font-files";

/** Makes a folder and any folders above it that are missing. */
export async function ensureFolder(app: App, folder: string): Promise<void> {
	let path = "";
	for (const part of folder.split("/").filter(Boolean)) {
		path = path ? `${path}/${part}` : part;
		if (!app.vault.getAbstractFileByPath(path)) await app.vault.createFolder(path);
	}
}

/** The path, or "name 2", "name 3"… if something is there already. */
export function freePath(app: App, path: string): string {
	const slash = path.lastIndexOf("/");
	const dot = path.lastIndexOf(".");
	const stem = dot > slash + 1 ? path.slice(0, dot) : path;
	const ext = dot > slash + 1 ? path.slice(dot) : "";
	let candidate = path;
	for (let n = 2; app.vault.getAbstractFileByPath(candidate); n++) candidate = `${stem} ${n}${ext}`;
	return candidate;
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
