import { describe, expect, it } from "vitest";
import { Inline, inlineParts, isFormatted, misreadLink } from "../src/modules/property-links-text";

/** Parts as short text to compare: links as <target:words>, marks as their tags. */
const show = (parts: Inline[]): string =>
	parts
		.map((part) => {
			if (part.type === "text") return part.text;
			if (part.type === "code") return `<code>${part.text}</code>`;
			if (part.type === "link") return `<${part.target}:${part.text}>`;
			if (part.type === "url") return `<${part.url}:${show(part.inside)}>`;
			return `<${part.type}>${show(part.inside)}</${part.type}>`;
		})
		.join("");
const shown = (text: string): string => show(inlineParts(text));

describe("a line's formatting", () => {
	it("has each link where it is, with the words around it", () => {
		expect(shown("[[Skills/Acrobatics|Acrobatics]] +14")).toBe("<Skills/Acrobatics:Acrobatics> +14");
		expect(shown("4th - [[Contortionist]]")).toBe("4th - <Contortionist:Contortionist>");
		expect(shown("[[A|a]] and other [[B|b]] things")).toBe("<A:a> and other <B:b> things");
		expect(shown("[[A|a]], [[B|b]]")).toBe("<A:a>, <B:b>");
		expect(shown("[[A|Grab [reaction] ]]")).toBe("<A:Grab [reaction]>");
	});

	it("has bold and italics, inside and around links and each other", () => {
		expect(shown("**[[A|Strike]]** [reaction]")).toBe("<strong><A:Strike></strong> [reaction]");
		expect(shown("*+1 [[S|striking]] [[W|warhammer]]*")).toBe("<em>+1 <S:striking> <W:warhammer></em>");
		expect(shown("***both*** and __bold__ and _it_")).toBe("<strong><em>both</em></strong> and <strong>bold</strong> and <em>it</em>");
		expect(shown("**bold *both***")).toBe("<strong>bold <em>both</em></strong>");
		expect(shown("**a *b* c**")).toBe("<strong>a <em>b</em> c</strong>");
		expect(shown("*a **b** c*")).toBe("<em>a <strong>b</strong> c</em>");
		expect(shown("~~old~~ ==new== `code`")).toBe("<del>old</del> <mark>new</mark> <code>code</code>");
	});

	it("has web links, only to places a note's could lead", () => {
		expect(shown("See [the site](https://example.com/a_(b)) now")).toBe("See <https://example.com/a_(b):the site> now");
		expect(shown("[run](javascript:alert)")).toBe("[run](javascript:alert)");
	});

	it("leaves what isn't formatting", () => {
		for (const text of ["2 * 3 * 4", "snake_case_name", "a ** b", "[one-action] Strike", "![[Map.png]]", "5* rating", "[[unfinished", "***", "_", "50 = 50"]) {
			expect(shown(text)).toBe(text);
			expect(isFormatted(inlineParts(text))).toBe(false);
		}
		expect(shown("\\*not italic\\*")).toBe("*not italic*");
	});
});

describe("a value Obsidian takes for one link", () => {
	it("is put back together, from a field and from a card", () => {
		expect(misreadLink("A", "a]], [[B|b")).toBe("[[A|a]], [[B|b]]");
		expect(misreadLink("A|a]], [[B", "b")).toBe("[[A|a]], [[B|b]]");
	});

	it("is left when it is one", () => {
		expect(misreadLink("A", "a")).toBeNull();
		expect(misreadLink("A", "A")).toBeNull();
		expect(misreadLink("A", "Grab [reaction] ")).toBeNull();
	});
});
