/**
 * The formatting in a line of text, for Property links: links, bold, italics and the like,
 * in the order they come and inside one another. Only what makes sense within a line:
 * headings, lists and tables stay as typed. Plain code, no Obsidian.
 */

export type Inline =
	| { type: "text"; text: string }
	| { type: "code"; text: string }
	/** A wikilink: where it leads, and its words. */
	| { type: "link"; target: string; text: string }
	/** A link to the web, or to another app. */
	| { type: "url"; url: string; inside: Inline[] }
	| { type: "strong" | "em" | "del" | "mark"; inside: Inline[] };

const WIKILINK = /^\[\[([^\]|[]+)(?:\|((?:[^\]]|\](?!\]))*))?\]\]/;
const EMBED = /^!\[\[[^\]]*\]\]/;
const URL_LINK = /^\[((?:[^[\]]|\[[^[\]]*\])+)\]\((<[^<>]+>|[^\s()]+(?:\([^\s()]*\)[^\s()]*)*)\)/;
const CODE = /^(`+)(?!`)([\s\S]*?[^`])\1(?!`)/;
const SAFE_URL = /^(?:https?|obsidian|mailto):/i;

/** Marks around formatted words, longest first, and what each makes. */
const MARKS: ReadonlyArray<readonly [mark: string, types: ReadonlyArray<"strong" | "em" | "del" | "mark">]> = [
	["***", ["strong", "em"]],
	["___", ["strong", "em"]],
	["**", ["strong"]],
	["__", ["strong"]],
	["~~", ["del"]],
	["==", ["mark"]],
	["*", ["em"]],
	["_", ["em"]],
];

const isWord = (char: string | undefined): boolean => char !== undefined && /[\p{L}\p{N}]/u.test(char);
const isSpace = (char: string | undefined): boolean => char === undefined || /\s/.test(char);

/** What starts at a place in the text and is taken whole: a link, an embed, code or an escaped character. Its length, or 0. */
function wholeAt(text: string, at: number): number {
	if (text[at] === "\\" && /[!-/:-@[-`{-~]/.test(text[at + 1] ?? "")) return 2;
	const rest = text.slice(at);
	for (const part of [EMBED, WIKILINK, URL_LINK, CODE]) {
		const match = part.exec(rest);
		if (match) return match[0].length;
	}
	return 0;
}

/** Where a mark opened before `from` closes, or -1. */
function closing(text: string, mark: string, from: number): number {
	const char = mark[0];
	for (let at = from; at < text.length; ) {
		const whole = wholeAt(text, at);
		if (whole > 0) {
			at += whole;
			continue;
		}
		if (text[at] !== char) {
			at++;
			continue;
		}
		let run = 1;
		while (text[at + run] === char) run++;
		const wordAfter = char === "_" && isWord(text[at + run]);
		// "**bold *both***": three close both, the inner one first.
		const fits = run === mark.length || (run === 3 && mark.length < 3);
		if (fits && at > from && !isSpace(text[at - 1]) && !wordAfter) return run === 3 && mark.length === 2 ? at + 1 : at;
		at += run;
	}
	return -1;
}

/** The parts of a text, in order. */
export function inlineParts(text: string): Inline[] {
	const out: Inline[] = [];
	let plain = "";
	const flush = (): void => {
		if (plain) out.push({ type: "text", text: plain });
		plain = "";
	};
	const add = (part: Inline): void => {
		flush();
		out.push(part);
	};
	let at = 0;
	parts: while (at < text.length) {
		const rest = text.slice(at);
		const whole = wholeAt(text, at);
		if (whole > 0) {
			const all = rest.slice(0, whole);
			const link = WIKILINK.exec(all);
			const url = URL_LINK.exec(all);
			const code = CODE.exec(all);
			if (all[0] === "\\") plain += all[1];
			else if (link) add({ type: "link", target: link[1].trim(), text: (link[2] ?? link[1]).trim() || link[1].trim() });
			else if (url && SAFE_URL.test(url[2].replace(/^</, ""))) add({ type: "url", url: url[2].replace(/^<|>$/g, ""), inside: inlineParts(url[1]) });
			else if (code) add({ type: "code", text: code[2] });
			else plain += all;
			at += whole;
			continue;
		}
		for (const [mark, types] of MARKS) {
			if (!rest.startsWith(mark) || isSpace(rest[mark.length])) continue;
			// Inside a word, "_" is only a letter: snake_case_name.
			if (mark[0] === "_" && isWord(text[at - 1])) continue;
			const end = closing(text, mark, at + mark.length);
			if (end < 0) continue;
			add(types.reduceRight<Inline[]>((inside, type) => [{ type, inside }], inlineParts(text.slice(at + mark.length, end)))[0]);
			at = end + mark.length;
			continue parts;
		}
		// The whole run of a mark that opens nothing, so its last character isn't tried alone.
		const run = /^([*_~=])\1*/.exec(rest)?.[0] ?? rest[0];
		plain += run;
		at += run.length;
	}
	flush();
	return out;
}

/** Whether the parts show anything but the text as it's typed. */
export const isFormatted = (parts: readonly Inline[]): boolean => parts.some((part) => part.type !== "text");

/**
 * The value behind a cell Obsidian shows as one link. It takes any value that starts
 * with "[[" and ends with "]]" for that, so "[[A|a]], [[B|b]]" becomes a link to A
 * called "a]], [[B|b", or one to "A|a]], [[B" called "b". Null when it's one link indeed,
 * with nothing to draw in its words.
 */
export function misreadLink(target: string, words: string): string | null {
	const value = target === words ? `[[${target}]]` : `[[${target}|${words}]]`;
	const parts = inlineParts(value);
	return parts.length === 1 && parts[0].type === "link" ? null : value;
}
