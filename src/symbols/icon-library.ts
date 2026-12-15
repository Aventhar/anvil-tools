/**
 * Icon libraries: a zip of SVG files, such as a downloaded icon set, unpacked into a
 * folder of its own under Vectors, with its licence and readme beside it.
 */

import type { ZipEntry } from "../fonts/zip";

/** Files kept beside the pictures, so a library's terms travel with it. */
const KEEP_BESIDE = /^(licen[cs]e|copying|notice|readme|credits|authors|attribution)([._-].*)?$/i;

const fileName = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

/** "game-icons-master.zip" → "game-icons": the library's folder name. */
export function libraryName(zipName: string): string {
	const name = zipName
		.replace(/\.zip$/i, "")
		.replace(/[-_ ](main|master)$/i, "")
		.replace(/[\\/:*?"<>|#^[\]]/g, "-")
		.trim();
	return name || "Icons";
}

/**
 * The files to unpack, by path inside the library's folder: every SVG, and any
 * licence or readme. A folder the whole zip sits in is left out; folders inside it
 * are kept. Mac and hidden files are skipped.
 */
export function libraryFiles(entries: ZipEntry[]): Array<{ path: string; data: Uint8Array }> {
	const wanted = entries.filter((e) => {
		const parts = e.path.split("/");
		if (parts.some((p) => p.startsWith(".") || p === "__MACOSX")) return false;
		const name = fileName(e.path);
		return name.toLowerCase().endsWith(".svg") || KEEP_BESIDE.test(name);
	});
	// Strip folders every file shares, so "set-1.0/icons/a.svg" lands as "icons/a.svg"
	// rather than one folder deeper than it need be, but never past the pictures.
	let common = wanted.length ? wanted[0].path.split("/").slice(0, -1) : [];
	for (const e of wanted) {
		const dirs = e.path.split("/").slice(0, -1);
		let i = 0;
		while (i < common.length && i < dirs.length && common[i] === dirs[i]) i++;
		common = common.slice(0, i);
	}
	const svgDirs = wanted.filter((e) => e.path.toLowerCase().endsWith(".svg")).map((e) => e.path.split("/").length - 1);
	const keep = Math.min(common.length, ...svgDirs);
	return wanted.map((e) => ({ path: e.path.split("/").slice(keep).join("/"), data: e.data }));
}
