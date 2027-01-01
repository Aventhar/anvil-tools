/**
 * One view of a base as a base of its own, and the code block that shows it in a note.
 * Plain code, no Obsidian: a base here is its YAML, parsed.
 */

export type BaseConfig = Record<string, unknown>;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** A base's views, each with its name; one without a name has "". */
function viewsOf(base: BaseConfig): Array<{ name: string; view: Record<string, unknown> }> {
	const views: unknown[] = Array.isArray(base.views) ? base.views : [];
	return views.filter(isRecord).map((view) => ({ name: typeof view.name === "string" ? view.name : "", view }));
}

/** The names of a base's views, in its order. */
export const viewNames = (base: BaseConfig): string[] => viewsOf(base).map(({ name }) => name);

/** Every text in a value, the names of its parts included. */
function textsIn(value: unknown): string[] {
	if (typeof value === "string") return [value];
	if (Array.isArray(value)) return value.flatMap(textsIn);
	return isRecord(value) ? Object.entries(value).flatMap(([key, inside]) => [key, ...textsIn(inside)]) : [];
}

/** Whether a text uses a formula: `formula.Name`, `formula["Name"]`, or any by a name worked out as it runs. */
function usesFormula(text: string, name: string): boolean {
	const lower = text.toLowerCase();
	const wanted = name.toLowerCase();
	if (/\bformula\s*\[\s*[^"'\s]/.test(lower)) return true;
	if (/\bformula\s*\[/.test(lower) && (lower.includes(`"${wanted}"`) || lower.includes(`'${wanted}'`))) return true;
	const dotted = `formula.${wanted}`;
	for (let at = lower.indexOf(dotted); at >= 0; at = lower.indexOf(dotted, at + 1)) {
		if (!/^[\p{L}\p{N}_]/u.test(lower.slice(at + dotted.length))) return true;
	}
	return false;
}

/** The parts of a record whose names pass, or undefined when none does. */
function only(record: unknown, keep: (name: string) => boolean): Record<string, unknown> | undefined {
	if (!isRecord(record)) return undefined;
	const kept = Object.entries(record).filter(([name]) => keep(name));
	return kept.length > 0 ? Object.fromEntries(kept) : undefined;
}

/** A property's name as a base can write it either way: "note.level" is "level". */
const bare = (property: string): string => property.replace(/^note\./, "").toLowerCase();

/**
 * A base with one of its views, which shows just what it does there: the filters every
 * view shares stay, with the formulas, summaries and display names that the view uses.
 * Null when there's no view of that name.
 */
export function singleView(base: BaseConfig, name: string): BaseConfig | null {
	const view = viewsOf(base).find((v) => v.name === name)?.view;
	if (!view) return null;

	const summaryNames = new Set(isRecord(view.summaries) ? Object.values(view.summaries) : []);
	const summaries = only(base.summaries, (summary) => summaryNames.has(summary));

	// A formula can use others, so each one found is searched too.
	const formulas = isRecord(base.formulas) ? base.formulas : {};
	const used = new Set<string>();
	const search = [...textsIn(base.filters), ...textsIn(view), ...textsIn(summaries)];
	for (let text = search.pop(); text !== undefined; text = search.pop()) {
		for (const [formula, code] of Object.entries(formulas)) {
			if (used.has(formula) || !usesFormula(text, formula)) continue;
			used.add(formula);
			search.push(...textsIn(code));
		}
	}

	const shown = new Set(textsIn(view).map(bare));
	const parts: BaseConfig = {
		formulas: only(base.formulas, (formula) => used.has(formula)),
		properties: only(base.properties, (property) => shown.has(bare(property))),
		summaries,
		views: [view],
	};
	// In the base's own order, with anything else it has.
	return Object.fromEntries(Object.entries({ ...base, ...parts }).filter(([, value]) => value !== undefined));
}

/** A base's YAML as the code block that shows it in a note. */
export function baseCodeBlock(yaml: string): string {
	const longest = Math.max(2, ...(yaml.match(/`+/g) ?? []).map((run) => run.length));
	const fence = "`".repeat(longest + 1);
	return `${fence}base\n${yaml.trimEnd()}\n${fence}\n`;
}

/** The YAML of each base written in a note as a code block, in callouts and lists too. */
export function baseBlocksIn(note: string): string[] {
	const blocks: string[] = [];
	let open: { fence: string; indent: string; lines: string[] } | null = null;
	for (const line of note.split(/\r?\n/)) {
		if (!open) {
			const start = /^([\s>]*(?:[-*+]\s+|\d+[.)]\s+)?)(`{3,}|~{3,})\s*(\S*)/.exec(line);
			if (start) open = { fence: start[2], indent: start[1], lines: [start[3].toLowerCase()] };
			continue;
		}
		const inside = withoutIndent(line, open.indent);
		const end = inside.trim();
		if (end.length >= open.fence.length && end === open.fence[0].repeat(end.length)) {
			const [language, ...lines] = open.lines;
			if (language === "base") blocks.push(lines.join("\n"));
			open = null;
		} else open.lines.push(inside);
	}
	return blocks;
}

/** A line of a code block without what its first line has before the fence: quote marks and spaces. */
function withoutIndent(line: string, indent: string): string {
	let at = 0;
	for (const mark of indent) {
		if (mark === ">") {
			while (line[at] === " ") at++;
			if (line[at] === ">") at++;
		} else if (line[at] === " " || line[at] === "\t") at++;
	}
	return line.slice(at);
}
