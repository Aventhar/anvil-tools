/**
 * Zip files, read and written, for font packages.
 *
 * Written "stored", without compression: font files are compressed already (WOFF and
 * WOFF2 by design), so deflating them again saves next to nothing. Read either way,
 * stored or deflated, which is what every common zip tool writes. Reading moved here
 * from Anvil-Layouts' samples installer.
 */

export interface ZipEntry {
	path: string;
	data: Uint8Array;
}

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

/** The files in a zip, read from its central directory. Folders are left out. */
export async function readZip(buffer: ArrayBuffer): Promise<ZipEntry[]> {
	const bytes = new Uint8Array(buffer);
	const view = new DataView(buffer);
	const notAZip = (): Error => new Error("This is not a readable zip file.");

	// The end record sits last, after a comment of up to 64 KB.
	let end = -1;
	for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 22 - 0xffff); at--) {
		if (view.getUint32(at, true) === EOCD) {
			end = at;
			break;
		}
	}
	if (end < 0) throw notAZip();

	const count = view.getUint16(end + 10, true);
	let at = view.getUint32(end + 16, true);
	const decoder = new TextDecoder("utf-8");
	const entries: ZipEntry[] = [];

	for (let i = 0; i < count; i++) {
		if (at + 46 > bytes.length || view.getUint32(at, true) !== CENTRAL) throw notAZip();
		const method = view.getUint16(at + 10, true);
		const compressed = view.getUint32(at + 20, true);
		const nameLength = view.getUint16(at + 28, true);
		const extraLength = view.getUint16(at + 30, true);
		const commentLength = view.getUint16(at + 32, true);
		const local = view.getUint32(at + 42, true);
		const path = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
		at += 46 + nameLength + extraLength + commentLength;

		if (path.endsWith("/")) continue;
		if (compressed === 0xffffffff || local === 0xffffffff) throw notAZip();
		if (local + 30 > bytes.length || view.getUint32(local, true) !== LOCAL) throw notAZip();

		// The local header's own name and extra field can differ in length from the
		// central directory's, so the data's start is read from it.
		const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
		const raw = bytes.subarray(start, start + compressed);
		if (raw.length !== compressed) throw notAZip();

		if (method === 0) entries.push({ path, data: raw.slice() });
		else if (method === 8) entries.push({ path, data: await inflateRaw(raw) });
		else throw new Error(`"${path}" is packed in a way this version cannot unpack.`);
	}

	return entries;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
	if (typeof DecompressionStream === "undefined") {
		throw new Error("This device cannot unpack compressed files.");
	}
	const stream = new Blob([data.slice()]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
	return new Uint8Array(await new Response(stream).arrayBuffer());
}

let crcTable: Uint32Array | null = null;

/** The CRC-32 a zip records for each file, so tools can check it arrived whole. */
export function crc32(data: Uint8Array): number {
	if (!crcTable) {
		crcTable = new Uint32Array(256);
		for (let n = 0; n < 256; n++) {
			let c = n;
			for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
			crcTable[n] = c >>> 0;
		}
	}
	let crc = 0xffffffff;
	for (let i = 0; i < data.length; i++) crc = crcTable[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
	return (crc ^ 0xffffffff) >>> 0;
}

/**
 * A zip of these files, stored. Names are UTF-8 (flag bit 11), so any family name
 * survives. Dated 1 January 1980, zip's earliest date, so the same files always make
 * the same bytes.
 */
export function writeZip(entries: ZipEntry[]): Uint8Array {
	const encoder = new TextEncoder();
	const locals: Uint8Array[] = [];
	const centrals: Uint8Array[] = [];
	let offset = 0;
	const DOS_DATE = (0 << 9) | (1 << 5) | 1;

	for (const entry of entries) {
		const name = encoder.encode(entry.path);
		const crc = crc32(entry.data);
		const size = entry.data.length;

		const local = new Uint8Array(30 + name.length);
		const lv = new DataView(local.buffer);
		lv.setUint32(0, LOCAL, true);
		lv.setUint16(4, 20, true);
		lv.setUint16(6, 0x0800, true);
		lv.setUint16(8, 0, true);
		lv.setUint16(10, 0, true);
		lv.setUint16(12, DOS_DATE, true);
		lv.setUint32(14, crc, true);
		lv.setUint32(18, size, true);
		lv.setUint32(22, size, true);
		lv.setUint16(26, name.length, true);
		lv.setUint16(28, 0, true);
		local.set(name, 30);

		const central = new Uint8Array(46 + name.length);
		const cv = new DataView(central.buffer);
		cv.setUint32(0, CENTRAL, true);
		cv.setUint16(4, 20, true);
		cv.setUint16(6, 20, true);
		cv.setUint16(8, 0x0800, true);
		cv.setUint16(10, 0, true);
		cv.setUint16(12, 0, true);
		cv.setUint16(14, DOS_DATE, true);
		cv.setUint32(16, crc, true);
		cv.setUint32(20, size, true);
		cv.setUint32(24, size, true);
		cv.setUint16(28, name.length, true);
		cv.setUint32(42, offset, true);
		central.set(name, 46);

		locals.push(local, entry.data);
		centrals.push(central);
		offset += local.length + size;
	}

	const centralSize = centrals.reduce((sum, c) => sum + c.length, 0);
	const end = new Uint8Array(22);
	const ev = new DataView(end.buffer);
	ev.setUint32(0, EOCD, true);
	ev.setUint16(8, entries.length, true);
	ev.setUint16(10, entries.length, true);
	ev.setUint32(12, centralSize, true);
	ev.setUint32(16, offset, true);

	const out = new Uint8Array(offset + centralSize + 22);
	let at = 0;
	for (const part of [...locals, ...centrals, end]) {
		out.set(part, at);
		at += part.length;
	}
	return out;
}
