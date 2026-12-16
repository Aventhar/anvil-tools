/**
 * Icon libraries: a zip of pictures, such as a downloaded icon set, unpacked into a
 * folder of its own, with its licence and readme beside it: under Vectors for SVG
 * files, under Raster for PNG and the other raster kinds.
 */

import type { ZipEntry } from "../fonts/zip";
import { isRaster, isVector } from "../kit";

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

/** A library to unpack: which folder it goes under, and its files. */
export interface IconLibrary {
	/** "vectors" for a library of SVG files, "raster" for one of PNG files and the like. */
	kind: "vectors" | "raster";
	files: Array<{ path: string; data: Uint8Array }>;
}

/**
 * The files to unpack, by path inside the library's folder: its pictures, and any
 * licence or readme. A library with SVG files is a vector one, and only they are kept:
 * many sets ship PNG copies of the same icons beside them. One without is a raster
 * one, of its PNG, JPEG, GIF, WebP, AVIF and BMP files. A folder the whole zip sits in
 * is left out; folders inside it are kept. Mac and hidden files are skipped. With no
 * pictures, there's nothing to unpack.
 */
export function libraryFiles(entries: ZipEntry[]): IconLibrary {
	const visible = entries.filter((e) => !e.path.split("/").some((p) => p.startsWith(".") || p === "__MACOSX"));
	const kind = visible.some((e) => isVector(e.path)) ? "vectors" : "raster";
	const isPicture = kind === "vectors" ? isVector : isRaster;
	if (!visible.some((e) => isPicture(e.path))) return { kind, files: [] };
	const wanted = visible.filter((e) => isPicture(e.path) || KEEP_BESIDE.test(fileName(e.path)));
	// Strip folders every file shares, so "set-1.0/icons/a.svg" lands as "icons/a.svg"
	// rather than one folder deeper than it need be, but never past the pictures.
	let common = wanted.length ? wanted[0].path.split("/").slice(0, -1) : [];
	for (const e of wanted) {
		const dirs = e.path.split("/").slice(0, -1);
		let i = 0;
		while (i < common.length && i < dirs.length && common[i] === dirs[i]) i++;
		common = common.slice(0, i);
	}
	const pictureDirs = wanted.filter((e) => isPicture(e.path)).map((e) => e.path.split("/").length - 1);
	const keep = Math.min(common.length, ...pictureDirs);
	return { kind, files: wanted.map((e) => ({ path: e.path.split("/").slice(keep).join("/"), data: e.data })) };
}
