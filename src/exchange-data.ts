/**
 * What Anvil-Tools exports and imports besides fonts: inline glyphs, base styles,
 * hidden properties, the spelling list, fold rules and note view rules (note styles'
 * own are in notestyles/model.ts). The files' kinds, and what an
 * import adds, in plain code so it's tested on its own; the commands that write and
 * read the files are in modules/exchange-commands.ts.
 */

import { ExchangeKind, cleanNames } from "./kit/exchange";
import { sameValue } from "./kit/same";
import { BaseStylesSettings, defaultBaseStylesSettings } from "./modules/base-styles";
import { FoldSettings, formatPropertyRules, parseFolders, parsePropertyRules, parseTags } from "./modules/fold-properties";
import type { NoteViewSettings } from "./modules/note-default-view";
import { SymbolRule, cleanRule, isComplete } from "./symbols/rules";

const PLUGIN = "Anvil-Tools";

export const GLYPHS_EXCHANGE: ExchangeKind = { kind: "anvil-tools/inline-glyphs", format: 1, what: "inline glyphs", plugin: PLUGIN };
export const BASE_STYLES_EXCHANGE: ExchangeKind = { kind: "anvil-tools/base-styles", format: 1, what: "base styles", plugin: PLUGIN };
export const HIDDEN_EXCHANGE: ExchangeKind = { kind: "anvil-tools/hidden-properties", format: 1, what: "hidden properties", plugin: PLUGIN };
export const WORDS_EXCHANGE: ExchangeKind = { kind: "anvil-tools/spelling-list", format: 1, what: "spelling list words", plugin: PLUGIN };
export const FOLD_RULES_EXCHANGE: ExchangeKind = { kind: "anvil-tools/fold-rules", format: 1, what: "fold rules", plugin: PLUGIN };
export const NOTE_VIEW_RULES_EXCHANGE: ExchangeKind = { kind: "anvil-tools/note-view-rules", format: 1, what: "note view rules", plugin: PLUGIN };
export { NOTE_STYLES_EXCHANGE } from "./notestyles/model";

/** A rule as it travels: without its id, which belongs to the vault it's in. */
export function exportedRule(rule: SymbolRule): Omit<SymbolRule, "id"> {
	const { id: _id, ...rest } = rule;
	return rest;
}

/**
 * The rules an import adds. One the vault has already, the same, is skipped; one
 * matching the same text as a rule here but showing something else is left out, so
 * yours keeps working, and its text is reported. Incomplete ones are left out.
 */
export function glyphsToImport(
	have: SymbolRule[],
	incoming: unknown,
	newId: (index: number) => string
): { add: SymbolRule[]; same: number; clashing: string[] } {
	const add: SymbolRule[] = [];
	const clashing: string[] = [];
	let same = 0;
	const list = Array.isArray(incoming) ? incoming : [];
	list.forEach((raw, index) => {
		if (typeof raw !== "object" || raw === null) return;
		const rule = cleanRule(raw as Partial<SymbolRule>, newId(index));
		if (!isComplete(rule)) return;
		const taken = [...have, ...add].find((r) => r.match === rule.match);
		if (!taken) add.push(rule);
		else if (sameValue(exportedRule(taken), exportedRule(rule))) same++;
		else clashing.push(rule.match);
	});
	return { add, same, clashing };
}

/** Base styles from a file: each known setting that's a string, the rest left empty. */
export function readBaseStyles(raw: unknown): BaseStylesSettings | null {
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
	const record = raw as Record<string, unknown>;
	const styles = defaultBaseStylesSettings();
	for (const key of Object.keys(styles) as Array<keyof BaseStylesSettings>) {
		const value = record[key];
		if (typeof value === "string") styles[key] = value.trim();
	}
	return styles;
}

/** Whether base styles set anything at all. */
export function setsAnything(styles: BaseStylesSettings): boolean {
	return Object.values(styles).some((v) => v !== "");
}

/** The property names an import adds: those not hidden already, capitals ignored. */
export function namesToImport(have: string[], incoming: unknown): string[] {
	const taken = new Set(have.map((n) => n.toLowerCase()));
	return cleanNames(incoming).filter((n) => !taken.has(n.toLowerCase()));
}

/** Words from a file: each one word, without spaces, once. */
export function wordsFrom(incoming: unknown): string[] {
	return cleanNames(incoming).filter((w) => !/\s/.test(w));
}

/** Fold properties' rules, each a list: folders, tags, and properties as "name" or "name: value". */
export const FOLD_RULE_LISTS = ["folders", "skipFolders", "tags", "skipTags", "properties", "skipProperties"] as const;
/** Note view's rules: folders and tags for each view. */
export const VIEW_RULE_LISTS = ["readingFolders", "readingTags", "editingFolders", "editingTags"] as const;

export type FoldRules = Record<(typeof FOLD_RULE_LISTS)[number], string[]>;
export type ViewRules = Record<(typeof VIEW_RULE_LISTS)[number], string[]>;

/** Fold properties' rules as they travel: lists of text. */
export function foldRulesOf(settings: FoldSettings): FoldRules {
	const asText = (rules: FoldSettings["properties"]): string[] => rules.map((rule) => formatPropertyRules([rule]));
	return {
		folders: [...settings.folders],
		skipFolders: [...settings.skipFolders],
		tags: [...settings.tags],
		skipTags: [...settings.skipTags],
		properties: asText(settings.properties),
		skipProperties: asText(settings.skipProperties),
	};
}

/** Note view's rules as they travel. */
export function viewRulesOf(settings: NoteViewSettings): ViewRules {
	return {
		readingFolders: [...settings.readingFolders],
		readingTags: [...settings.readingTags],
		editingFolders: [...settings.editingFolders],
		editingTags: [...settings.editingTags],
	};
}

/** Whether rules hold anything. */
export function hasRules(rules: Record<string, string[]>): boolean {
	return Object.values(rules).some((list) => list.length > 0);
}

/** Text from a file's list, as one line to parse: what isn't text is left out. */
const lineOf = (raw: unknown): string => (Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string").join(", ") : "");

/** Adds what `incoming` has that `list` hasn't, capitals aside. Returns how many came in. */
function addMissing<T>(list: T[], incoming: T[], key: (item: T) => string): number {
	const have = new Set(list.map((item) => key(item).toLowerCase()));
	let added = 0;
	for (const item of incoming) {
		const k = key(item).toLowerCase();
		if (have.has(k)) continue;
		have.add(k);
		list.push(item);
		added++;
	}
	return added;
}

/**
 * Adds a file's fold rules to these settings: each folder, tag or property rule they
 * lack. Nothing is taken away, and a rule already here is skipped. Returns how many came in.
 */
export function importFoldRules(settings: FoldSettings, body: Record<string, unknown>): number {
	const same = (s: string): string => s;
	let added = 0;
	added += addMissing(settings.folders, parseFolders(lineOf(body.folders)), same);
	added += addMissing(settings.skipFolders, parseFolders(lineOf(body.skipFolders)), same);
	added += addMissing(settings.tags, parseTags(lineOf(body.tags)), same);
	added += addMissing(settings.skipTags, parseTags(lineOf(body.skipTags)), same);
	const rule = (r: FoldSettings["properties"][number]): string => formatPropertyRules([r]);
	added += addMissing(settings.properties, parsePropertyRules(lineOf(body.properties)), rule);
	added += addMissing(settings.skipProperties, parsePropertyRules(lineOf(body.skipProperties)), rule);
	return added;
}

/** Adds a file's note view rules, as importFoldRules does. */
export function importViewRules(settings: NoteViewSettings, body: Record<string, unknown>): number {
	const same = (s: string): string => s;
	let added = 0;
	added += addMissing(settings.readingFolders, parseFolders(lineOf(body.readingFolders)), same);
	added += addMissing(settings.readingTags, parseTags(lineOf(body.readingTags)), same);
	added += addMissing(settings.editingFolders, parseFolders(lineOf(body.editingFolders)), same);
	added += addMissing(settings.editingTags, parseTags(lineOf(body.editingTags)), same);
	return added;
}
