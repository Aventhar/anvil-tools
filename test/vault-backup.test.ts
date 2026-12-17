import { execFileSync } from "child_process";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { deflateRawSync } from "zlib";
import { describe, expect, it } from "vitest";
import { ZipStreamWriter, dosDateTime } from "../src/backup/zip-stream";
import { readZip } from "../src/fonts/zip";
import {
	backupDue,
	backupName,
	backupsToRemove,
	defaultVaultBackupSettings,
	isBackupOf,
	keepCountFrom,
	leftOut,
	parseSkipFolders,
	worthCompressing,
} from "../src/backup/rules";
import { formatSize } from "../src/modules/vault-backup";
import { defaultData, loadSettings } from "../src/settings";
import { MODULES } from "../src/modules";

const text = (s: string): Uint8Array => new TextEncoder().encode(s);
const deflate = (data: Uint8Array): Uint8Array => new Uint8Array(deflateRawSync(data));

async function zipOf(files: Array<[string, string, boolean]>, zip64 = false): Promise<Uint8Array> {
	const chunks: Uint8Array[] = [];
	const writer = new ZipStreamWriter({ write: async (chunk) => void chunks.push(chunk.slice()) }, deflate, zip64);
	for (const [path, body, compress] of files) await writer.addFile(path, text(body), new Date(2026, 11, 15, 14, 30, 8), compress);
	await writer.finish();
	const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
	let at = 0;
	for (const chunk of chunks) {
		out.set(chunk, at);
		at += chunk.length;
	}
	return out;
}

const FILES: Array<[string, string, boolean]> = [
	["Notes/Ω note.md", "# Title\n\n".repeat(200), true],
	[".obsidian/app.json", '{"a":1}', true],
	["Pictures/tiny.png", "not really a png", false],
	["empty.md", "", true],
];

/** What Python's zip reader makes of a zip: an independent check. Null where there's no python3. */
function pythonReads(zip: Uint8Array): { names: string[]; bad: string | null; first: string } | null {
	const dir = mkdtempSync(join(tmpdir(), "anvil-zip-"));
	try {
		const file = join(dir, "t.zip");
		writeFileSync(file, zip);
		const script =
			"import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1])\n" +
			"print(json.dumps({'names':z.namelist(),'bad':z.testzip(),'first':z.read(z.namelist()[0]).decode()}))";
		return JSON.parse(execFileSync("python3", ["-c", script, file]).toString()) as {
			names: string[];
			bad: string | null;
			first: string;
		};
	} catch (error) {
		if ((error as { code?: string }).code === "ENOENT") return null;
		throw error;
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

describe("ZipStreamWriter", () => {
	it("writes a zip that reads back, compressing only where asked and worth it", async () => {
		const zip = await zipOf(FILES);
		const copy = new ArrayBuffer(zip.length);
		new Uint8Array(copy).set(zip);
		const entries = await readZip(copy);
		expect(entries.map((e) => e.path)).toEqual(FILES.map((f) => f[0]));
		expect(new TextDecoder().decode(entries[0].data)).toBe(FILES[0][1]);
		// The note shrank a lot: it was deflated.
		expect(zip.length).toBeLessThan(FILES[0][1].length);
	});

	for (const zip64 of [false, true]) {
		it(`is read by another zip reader${zip64 ? ", in zip64 form" : ""}`, async () => {
			const result = pythonReads(await zipOf(FILES, zip64));
			if (!result) return;
			expect(result.bad).toBeNull();
			expect(result.names).toEqual(FILES.map((f) => f[0]));
			expect(result.first).toBe(FILES[0][1]);
		});
	}

	it("dates files as DOS does, from 1980", () => {
		expect(dosDateTime(new Date(2026, 11, 15, 14, 30, 8))).toEqual({
			date: (46 << 9) | (12 << 5) | 15,
			time: (14 << 11) | (30 << 5) | 4,
		});
		expect(dosDateTime(new Date(1970, 0, 1)).date >> 9).toBe(0);
	});
});

describe("backup rules", () => {
	const when = new Date(2026, 11, 15, 9, 5);

	it("name backups by vault and time, never over another", () => {
		expect(backupName("My vault", when, () => false)).toBe("My vault 2026-12-15 0905.zip");
		const taken = new Set(["My vault 2026-12-15 0905.zip", "My vault 2026-12-15 0905 2.zip"]);
		expect(backupName("My vault", when, (n) => taken.has(n))).toBe("My vault 2026-12-15 0905 3.zip");
	});

	it("recognize only this vault's backups", () => {
		expect(isBackupOf("Ω vault (1)", "Ω vault (1) 2026-12-15 0905.zip")).toBe(true);
		expect(isBackupOf("Ω vault (1)", "Ω vault (1) 2026-12-15 0905 2.zip")).toBe(true);
		expect(isBackupOf("Ω vault (1)", "Ω vault (1) 2026-12-15 0905.zip.part")).toBe(false);
		expect(isBackupOf("Ω vault", "Ω vault (1) 2026-12-15 0905.zip")).toBe(false);
		expect(isBackupOf("Notes", "Notes final.zip")).toBe(false);
	});

	it("remove the oldest past the number kept, and nothing else", () => {
		const names = [
			"V 2026-12-15 0905.zip",
			"V 2026-12-14 2300.zip",
			"V 2026-12-15 0905 2.zip",
			"V 2026-12-16 0100.zip",
			"Other 2026-01-01 0000.zip",
			"notes.txt",
		];
		expect(backupsToRemove("V", names, 3)).toEqual(["V 2026-12-14 2300.zip"]);
		expect(backupsToRemove("V", names, 1)).toEqual(["V 2026-12-14 2300.zip", "V 2026-12-15 0905.zip", "V 2026-12-15 0905 2.zip"]);
		expect(backupsToRemove("V", names, 10)).toEqual([]);
	});

	it("leave out what they're told to, and the backup folder itself", () => {
		const s = { ...defaultVaultBackupSettings(), skipFolders: ["Archive/Videos"] };
		expect(leftOut(".trash/old.md", s, ".obsidian")).toBe(true);
		expect(leftOut(".trashcan/x.md", s, ".obsidian")).toBe(false);
		expect(leftOut(".obsidian/app.json", s, ".obsidian")).toBe(false);
		expect(leftOut(".obsidian/app.json", { ...s, includeConfig: false }, ".obsidian")).toBe(true);
		expect(leftOut("Archive/Videos/a.mp4", s, ".obsidian")).toBe(true);
		expect(leftOut("Archive/Notes.md", s, ".obsidian")).toBe(false);
		expect(leftOut("Backups/V 2026.zip", s, ".obsidian", ["Backups"])).toBe(true);
	});

	it("compress text, not pictures", () => {
		expect(worthCompressing("a/b.md")).toBe(true);
		expect(worthCompressing("a/b.CANVAS")).toBe(true);
		expect(worthCompressing("a/b.png")).toBe(false);
		expect(worthCompressing("a.d/README")).toBe(false);
	});

	it("are due on schedule", () => {
		const hour = 3_600_000;
		expect(backupDue("manual", 0, Date.now(), true)).toBe(false);
		expect(backupDue("startup", 0, 1, true)).toBe(true);
		expect(backupDue("startup", 0, 1, false)).toBe(false);
		expect(backupDue("daily", 0, 24 * hour, false)).toBe(true);
		expect(backupDue("daily", 0, 23 * hour, false)).toBe(false);
		expect(backupDue("6h", 10, 10 + 6 * hour, false)).toBe(true);
	});

	it("parse settings as typed", () => {
		expect(parseSkipFolders("/Archive/, Media\\Big ,Archive")).toEqual(["Archive", "Media/Big"]);
		expect(keepCountFrom("0")).toBe(1);
		expect(keepCountFrom(500)).toBe(99);
		expect(keepCountFrom("x")).toBe(3);
		expect(formatSize(512)).toBe("512 bytes");
		expect(formatSize(2.5 * 1024 * 1024)).toBe("2.5 MB");
	});
});

describe("vault backup settings", () => {
	it("default to on demand, keeping three, and repair what was saved", () => {
		expect(defaultData().vaultBackup).toEqual(defaultVaultBackupSettings());
		expect(defaultData().vaultBackup.schedule).toBe("manual");
		expect(defaultData().vaultBackup.keep).toBe(3);
		const loaded = loadSettings({ vaultBackup: { keep: -4, skipFolders: "x" } as never });
		expect(loaded.vaultBackup.keep).toBe(1);
		expect(loaded.vaultBackup.skipFolders).toEqual([]);
	});

	it("are marked desktop only, like the spelling list", () => {
		const desktopOnly = MODULES.filter((m) => m.desktopOnly).map((m) => m.id);
		expect(desktopOnly.sort()).toEqual(["spellcheck-dictionary", "vault-backup"]);
	});
});
