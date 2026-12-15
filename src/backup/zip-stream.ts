/**
 * A zip written piece by piece to wherever `sink` sends it, so a vault of many
 * gigabytes never has to fit in memory: only one file at a time does. Files over
 * 4 GB, offsets past 4 GB and more than 65,535 files use zip64, which every current
 * unzip tool reads. Names are UTF-8 (flag bit 11).
 */

import { crc32 } from "../fonts/zip";

export interface ZipSink {
	write(chunk: Uint8Array): Promise<void>;
}

/** Compresses a file's bytes as raw deflate. */
export type Deflate = (data: Uint8Array) => Uint8Array;

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const END64 = 0x06064b50;
const LOCATOR64 = 0x07064b50;
const MAX32 = 0xffffffff;
const MAX16 = 0xffff;
const UTF8 = 0x0800;

/** The DOS date and time zip keeps, from a time; zip's dates start in 1980. */
export function dosDateTime(when: Date): { date: number; time: number } {
	const year = Math.max(when.getFullYear(), 1980);
	return {
		date: ((year - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate(),
		time: (when.getHours() << 11) | (when.getMinutes() << 5) | Math.floor(when.getSeconds() / 2),
	};
}

interface Written {
	name: Uint8Array;
	crc: number;
	size: number;
	stored: number;
	method: number;
	offset: number;
	date: number;
	time: number;
}

export class ZipStreamWriter {
	private entries: Written[] = [];
	private offset = 0;
	private encoder = new TextEncoder();

	/** `forceZip64` writes zip64 records even when not needed: for tests. */
	constructor(
		private sink: ZipSink,
		private deflate: Deflate | null,
		private forceZip64 = false
	) {}

	/** Bytes written so far. */
	get written(): number {
		return this.offset;
	}

	/**
	 * Adds a file. `compress` asks for deflate; it's kept only if it saves space,
	 * so pictures and other packed files are stored as they are.
	 */
	async addFile(path: string, data: Uint8Array, modified: Date, compress: boolean): Promise<void> {
		const name = this.encoder.encode(path);
		const crc = crc32(data);
		let body = data;
		let method = 0;
		if (compress && this.deflate && data.length > 0) {
			const packed = this.deflate(data);
			if (packed.length < data.length) {
				body = packed;
				method = 8;
			}
		}
		const { date, time } = dosDateTime(modified);
		const entry: Written = { name, crc, size: data.length, stored: body.length, method, offset: this.offset, date, time };
		const big = this.forceZip64 || entry.size >= MAX32 || entry.stored >= MAX32 || entry.offset >= MAX32;

		const local = new Uint8Array(30 + name.length + (big ? 20 : 0));
		const v = new DataView(local.buffer);
		v.setUint32(0, LOCAL, true);
		v.setUint16(4, big ? 45 : 20, true);
		v.setUint16(6, UTF8, true);
		v.setUint16(8, method, true);
		v.setUint16(10, time, true);
		v.setUint16(12, date, true);
		v.setUint32(14, crc, true);
		v.setUint32(18, big ? MAX32 : entry.stored, true);
		v.setUint32(22, big ? MAX32 : entry.size, true);
		v.setUint16(26, name.length, true);
		v.setUint16(28, big ? 20 : 0, true);
		local.set(name, 30);
		if (big) {
			const at = 30 + name.length;
			v.setUint16(at, 0x0001, true);
			v.setUint16(at + 2, 16, true);
			v.setBigUint64(at + 4, BigInt(entry.size), true);
			v.setBigUint64(at + 12, BigInt(entry.stored), true);
		}
		await this.put(local);
		await this.put(body);
		this.entries.push(entry);
	}

	/** Writes the directory at the end. Nothing can be added after. */
	async finish(): Promise<void> {
		const start = this.offset;
		for (const entry of this.entries) {
			const big = this.forceZip64 || entry.size >= MAX32 || entry.stored >= MAX32 || entry.offset >= MAX32;
			const central = new Uint8Array(46 + entry.name.length + (big ? 28 : 0));
			const v = new DataView(central.buffer);
			v.setUint32(0, CENTRAL, true);
			v.setUint16(4, big ? 45 : 20, true);
			v.setUint16(6, big ? 45 : 20, true);
			v.setUint16(8, UTF8, true);
			v.setUint16(10, entry.method, true);
			v.setUint16(12, entry.time, true);
			v.setUint16(14, entry.date, true);
			v.setUint32(16, entry.crc, true);
			v.setUint32(20, big ? MAX32 : entry.stored, true);
			v.setUint32(24, big ? MAX32 : entry.size, true);
			v.setUint16(28, entry.name.length, true);
			v.setUint16(30, big ? 28 : 0, true);
			v.setUint32(42, big ? MAX32 : entry.offset, true);
			central.set(entry.name, 46);
			if (big) {
				const at = 46 + entry.name.length;
				v.setUint16(at, 0x0001, true);
				v.setUint16(at + 2, 24, true);
				v.setBigUint64(at + 4, BigInt(entry.size), true);
				v.setBigUint64(at + 12, BigInt(entry.stored), true);
				v.setBigUint64(at + 20, BigInt(entry.offset), true);
			}
			await this.put(central);
		}
		const size = this.offset - start;
		const count = this.entries.length;
		const big = this.forceZip64 || count >= MAX16 || size >= MAX32 || start >= MAX32;

		if (big) {
			const end64At = this.offset;
			const record = new Uint8Array(56 + 20);
			const v = new DataView(record.buffer);
			v.setUint32(0, END64, true);
			v.setBigUint64(4, BigInt(44), true);
			v.setUint16(12, 45, true);
			v.setUint16(14, 45, true);
			v.setUint32(16, 0, true);
			v.setUint32(20, 0, true);
			v.setBigUint64(24, BigInt(count), true);
			v.setBigUint64(32, BigInt(count), true);
			v.setBigUint64(40, BigInt(size), true);
			v.setBigUint64(48, BigInt(start), true);
			v.setUint32(56, LOCATOR64, true);
			v.setUint32(60, 0, true);
			v.setBigUint64(64, BigInt(end64At), true);
			v.setUint32(72, 1, true);
			await this.put(record);
		}

		const end = new Uint8Array(22);
		const v = new DataView(end.buffer);
		v.setUint32(0, END, true);
		v.setUint16(8, big ? MAX16 : count, true);
		v.setUint16(10, big ? MAX16 : count, true);
		v.setUint32(12, big ? MAX32 : size, true);
		v.setUint32(16, big ? MAX32 : start, true);
		await this.put(end);
	}

	private async put(chunk: Uint8Array): Promise<void> {
		await this.sink.write(chunk);
		this.offset += chunk.length;
	}
}
