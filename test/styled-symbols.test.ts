import { describe, expect, it } from "vitest";
import {
	SymbolRule,
	characterCode,
	cleanRule,
	displayKey,
	findMatches,
	isOneCharacter,
	newRule,
	parseCharacter,
	replacementFor,
	symbolCssProps,
} from "../src/symbols/rules";
import { SKIN_TONES, emojiGroups, emojiList, emojiName, fontFamilyCss, searchEmoji, skinToneOf, withSkinTone } from "../src/kit";
import { libraryFiles, libraryName } from "../src/symbols/icon-library";
import { defaultData, loadSettings } from "../src/settings";

const rule = (match: string, show = "★", extra: Partial<SymbolRule> = {}): SymbolRule => ({
	...newRule(`r-${match}`),
	match,
	show,
	...extra,
});

describe("finding symbols", () => {
	it("finds each match in order, never overlapping", () => {
		const found = findMatches("Strike [2] then [1].", [rule("[1]"), rule("[2]")]);
		expect(found.map((m) => [m.from, m.to, m.rule.match])).toEqual([
			[7, 10, "[2]"],
			[16, 19, "[1]"],
		]);
	});

	it("prefers the longer match where two start together", () => {
		const found = findMatches("[2a]", [rule("[2"), rule("[2a]")]);
		expect(found.map((m) => m.rule.match)).toEqual(["[2a]"]);
	});

	it("matches exactly, capitals included", () => {
		expect(findMatches(":React:", [rule(":react:")])).toEqual([]);
	});

	it("skips rules with nothing to show", () => {
		expect(findMatches("[2]", [rule("[2]", "")])).toEqual([]);
		expect(findMatches("[2]", [rule("[2]", "", { source: "text" })])).toHaveLength(1);
	});

	it("styles the written character for a rule that replaces as you type", () => {
		const replacing = rule("[2]", "\ue001", { replace: true });
		expect(displayKey(replacing)).toBe("\ue001");
		expect(findMatches("a \ue001 b [2]", [replacing]).map((m) => m.from)).toEqual([2]);
	});
});

describe("replacing as you type", () => {
	const rules = [rule("[2]", "②", { replace: true }), rule("[12]", "⑫", { replace: true }), rule("[3]", "③")];

	it("replaces a match just completed", () => {
		expect(replacementFor("Take [2]", rules)).toEqual({ length: 3, insert: "②" });
		expect(replacementFor("Take [12]", rules)).toEqual({ length: 4, insert: "⑫" });
	});

	it("leaves rules that only show alone, and text not yet finished", () => {
		expect(replacementFor("Take [3]", rules)).toBeNull();
		expect(replacementFor("Take [2", rules)).toBeNull();
	});
});

describe("characters", () => {
	it("are read as typed, or from their code", () => {
		expect(parseCharacter("★")).toBe("★");
		expect(parseCharacter("U+E001")).toBe("\ue001");
		expect(parseCharacter("u+e001")).toBe("\ue001");
		expect(parseCharacter("\\ue001")).toBe("\ue001");
		expect(parseCharacter("0x2605")).toBe("★");
		expect(parseCharacter("&#x2605;")).toBe("★");
		expect(parseCharacter("😀")).toBe("😀");
		expect(parseCharacter("ab")).toBe("");
		expect(parseCharacter("U+110000")).toBe("");
		expect(characterCode("\ue001")).toBe("U+E001");
	});
});

describe("styling", () => {
	it("names a font by family, falling back to the text font, or uses Obsidian's setting", () => {
		expect(fontFamilyCss("Pathfinder Icons")).toBe('"Pathfinder Icons", var(--font-text)');
		expect(fontFamilyCss("var(--font-monospace)")).toBe("var(--font-monospace)");
		expect(fontFamilyCss("")).toBe("");
		expect(fontFamilyCss('Bad"Name')).toBe('"BadName", var(--font-text)');
	});

	it("sets only what the rule sets", () => {
		expect(symbolCssProps(rule("[2]"))).toEqual({});
		expect(symbolCssProps(rule("[2]", "★", { color: "#c00", bold: true, size: 150, font: "X" }))).toEqual({
			"--at-symbol-color": "#c00",
			"--at-symbol-weight": "bold",
			"--at-symbol-size": "1.5em",
			"--at-symbol-font": '"X", var(--font-text)',
		});
		// Icons and pictures have no font.
		expect(symbolCssProps(rule("[2]", "lucide-sword", { source: "icon", font: "X" }))).toEqual({});
	});
});

describe("saved rules", () => {
	it("are put right when loaded", () => {
		const clean = cleanRule({ match: "[2]", source: "nonsense" as never, size: 999, replace: true }, "a");
		expect(clean).toMatchObject({ id: "a", source: "text", size: 300, replace: false });
		const data = loadSettings({ symbols: { rules: [{ match: "[2]", show: "★" }, null] } } as never);
		expect(data.symbols.rules).toHaveLength(1);
		expect(data.symbols.rules[0]).toMatchObject({ id: "rule-1", match: "[2]", source: "character", size: 100 });
		expect(defaultData().symbols).toEqual({ rules: [] });
	});
});

describe("icon libraries", () => {
	const file = (path: string) => ({ path, data: new Uint8Array([1]) });

	it("are named after their zip", () => {
		expect(libraryName("game-icons-master.zip")).toBe("game-icons");
		expect(libraryName("RPG Awesome.zip")).toBe("RPG Awesome");
		expect(libraryName(".zip")).toBe("Icons");
	});

	it("keep their pictures and license, without the folder the zip wraps them in", () => {
		const files = libraryFiles([
			file("set-1.0/LICENSE.txt"),
			file("set-1.0/icons/a.svg"),
			file("set-1.0/icons/b.svg"),
			file("set-1.0/icons/b.png"),
			file("__MACOSX/set-1.0/icons/._a.svg"),
			file("set-1.0/.DS_Store"),
		]);
		expect(files.kind).toBe("vectors");
		expect(files.files.map((f) => f.path)).toEqual(["LICENSE.txt", "icons/a.svg", "icons/b.svg"]);
	});

	it("go under Raster when they have raster pictures and no SVG", () => {
		const files = libraryFiles([file("pixel/README.md"), file("pixel/32/coin.PNG"), file("pixel/32/gem.webp"), file("pixel/clip.webm")]);
		expect(files.kind).toBe("raster");
		expect(files.files.map((f) => f.path)).toEqual(["README.md", "32/coin.PNG", "32/gem.webp"]);
	});

	it("have nothing to unpack without pictures", () => {
		expect(libraryFiles([file("LICENSE"), file("notes.txt")]).files).toEqual([]);
	});

	it("keep subfolders that sort the pictures", () => {
		const { files } = libraryFiles([file("lorc/axe.svg"), file("delapouite/bow.svg")]);
		expect(files.map((f) => f.path)).toEqual(["lorc/axe.svg", "delapouite/bow.svg"]);
	});

	it("unwrap a zip that is just pictures in one folder", () => {
		const { files } = libraryFiles([file("pack/a.svg"), file("pack/b.svg")]);
		expect(files.map((f) => f.path)).toEqual(["a.svg", "b.svg"]);
	});
});

describe("emoji", () => {
	it("takes one emoji however it's built", () => {
		for (const emoji of ["😀", "❤️", "👍🏽", "👨‍👩‍👧", "🏳️‍🌈", "🇨🇦", "#️⃣", "🏴󠁧󠁢󠁳󠁣󠁴󠁿", "🧑🏽‍🚀"]) {
			expect(isOneCharacter(emoji), emoji).toBe(true);
			expect(parseCharacter(emoji)).toBe(emoji);
		}
	});

	it("still refuses two characters side by side", () => {
		for (const text of ["ab", "😀😀", "🇨🇦🇨", "a‍", "★★"]) expect(isOneCharacter(text), text).toBe(false);
		expect(parseCharacter("👍👍")).toBe("");
	});

	it("names every code of an emoji made of several", () => {
		expect(characterCode("👍🏽")).toBe("U+1F44D U+1F3FD");
		expect(characterCode("★")).toBe("U+2605");
	});

	it("keeps an emoji glyph, and lets it replace as you type", () => {
		const rule = cleanRule({ match: ":fire:", source: "emoji", show: "🔥", replace: true }, "e");
		expect(rule.source).toBe("emoji");
		expect(rule.replace).toBe(true);
		expect(displayKey(rule)).toBe("🔥");
	});

	it("styles an emoji's background and size only", () => {
		const rule = cleanRule({ match: ":fire:", source: "emoji", show: "🔥", font: "Inter", color: "#f00", background: "#000", bold: true, italic: true, size: 150 }, "e");
		expect(symbolCssProps(rule)).toEqual({ "--at-symbol-background": "#000", "--at-symbol-size": "1.5em" });
	});
});

describe("emoji list", () => {
	it("lists Unicode's emoji by group, without skin tones or components", () => {
		const list = emojiList();
		expect(list.length).toBeGreaterThan(1800);
		expect(emojiGroups()).not.toContain("Component");
		expect(list.some((e) => /skin tone/.test(e.name))).toBe(false);
		expect(list[0]).toEqual({ char: "😀", name: "grinning face", group: "Smileys & Emotion" });
	});

	it("names an emoji, with or without its variation selector", () => {
		expect(emojiName("🔥")).toBe("fire");
		expect(emojiName("❤️")).toBe("red heart");
		expect(emojiName("❤")).toBe("red heart");
		expect(emojiName("x")).toBe("");
	});

	it("finds by the starts of the name's words, or by the emoji pasted", () => {
		const names = (q: string) => searchEmoji(emojiList(), q).map((e) => e.name);
		expect(names("fire")).toContain("fire");
		expect(names("thumbs up")).toEqual(["thumbs up"]);
		expect(names("thu up")).toEqual(["thumbs up"]);
		expect(names("🔥")).toEqual(["fire"]);
		expect(names("ire")).not.toContain("fire");
	});
});

describe("skin tones", () => {
	const find = (name: string) => {
		const found = emojiList().find((e) => e.name === name);
		if (!found) throw new Error(`No emoji named ${name}`);
		return found;
	};

	it("marks the emoji that take a tone, and only those", () => {
		expect(emojiList().filter((e) => e.tones).length).toBe(299);
		expect(find("waving hand").tones).toBe("+");
		expect(find("fire").tones).toBeUndefined();
	});

	it("puts the tone where Unicode does", () => {
		expect(withSkinTone(find("waving hand"), 3)).toBe("👋🏽");
		expect(withSkinTone(find("man frowning"), 3)).toBe("🙍🏽‍♂️");
		// Unicode's own forms, for the few that don't follow the usual rule.
		expect(withSkinTone(find("people holding hands"), 3)).toBe("🧑🏽‍🤝‍🧑🏽");
	});

	it("leaves emoji without tones, and the default, as they are", () => {
		expect(withSkinTone(find("fire"), 3)).toBe("🔥");
		expect(withSkinTone(find("waving hand"), 0)).toBe("👋");
	});

	it("makes every toned emoji one character, named with its tone", () => {
		for (const emoji of emojiList().filter((e) => e.tones)) {
			for (let tone = 1; tone <= 5; tone++) {
				const char = withSkinTone(emoji, tone);
				expect(isOneCharacter(char), `${emoji.name} ${tone}`).toBe(true);
				expect(skinToneOf(char)).toBe(tone);
				expect(emojiName(char)).toBe(`${emoji.name}: ${SKIN_TONES[tone].name.toLowerCase()}`);
			}
		}
	});

	it("finds an emoji pasted in any tone", () => {
		expect(searchEmoji(emojiList(), "👋🏿").map((e) => e.name)).toEqual(["waving hand"]);
	});
});
