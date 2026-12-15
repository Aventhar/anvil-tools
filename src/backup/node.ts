/**
 * The few parts of Node's fs, path and zlib modules that Vault backup uses, described
 * here rather than imported. Node only exists on desktop, where the modules are
 * loaded at run time; importing even their types fails the community review, which
 * checks the plugin as if for mobile and without Node's type definitions.
 */

export interface DirEntry {
	name: string;
	isFile(): boolean;
	isDirectory(): boolean;
	isSymbolicLink(): boolean;
}

export interface FileStats {
	size: number;
	mtimeMs: number;
	mtime: Date;
}

export interface FileHandle {
	write(data: Uint8Array): Promise<unknown>;
	close(): Promise<void>;
}

export interface NodeFs {
	promises: {
		mkdir(path: string, options: { recursive: boolean }): Promise<unknown>;
		readdir(path: string): Promise<string[]>;
		readdir(path: string, options: { withFileTypes: true }): Promise<DirEntry[]>;
		open(path: string, flags: string): Promise<FileHandle>;
		readFile(path: string): Promise<Uint8Array>;
		rename(from: string, to: string): Promise<void>;
		stat(path: string): Promise<FileStats>;
		rm(path: string, options?: { force?: boolean }): Promise<void>;
	};
}

export interface NodePath {
	sep: string;
	dirname(path: string): string;
	join(...parts: string[]): string;
	relative(from: string, to: string): string;
	isAbsolute(path: string): boolean;
}

export interface NodeZlib {
	deflateRawSync(data: Uint8Array): Uint8Array;
}
