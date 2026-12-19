import { describe, expect, it } from "vitest";
import { glyphsIn, sinceText, trashText } from "../src/sidebar-sections";

describe("the Anvil sidebar's This note section", () => {
	it("counts the glyphs a note uses, most first, leaving out the rest", () => {
		expect(glyphsIn("A :fire: and :sword: and :fire:. TODO", [":fire:", ":sword:", ":ice:", "TODO", ""])).toEqual([
			{ match: ":fire:", count: 2 },
			{ match: ":sword:", count: 1 },
			{ match: "TODO", count: 1 },
		]);
		expect(glyphsIn("Nothing here.", [":fire:"])).toEqual([]);
	});
});

describe("the Anvil sidebar's Vault section", () => {
	const at = Date.UTC(2026, 11, 19, 12, 0, 0);
	const later = (ms: number): number => at + ms;
	it("says how long ago the last backup was", () => {
		expect(sinceText(at, later(20_000))).toBe("just now");
		expect(sinceText(at, later(60_000))).toBe("a minute ago");
		expect(sinceText(at, later(5 * 60_000))).toBe("5 minutes ago");
		expect(sinceText(at, later(60 * 60_000))).toBe("an hour ago");
		expect(sinceText(at, later(23 * 60 * 60_000))).toBe("23 hours ago");
		expect(sinceText(at, later(24 * 60 * 60_000))).toBe("yesterday");
		expect(sinceText(at, later(3 * 24 * 60 * 60_000))).toBe("3 days ago");
		expect(sinceText(at, later(-5_000))).toBe("just now");
	});
	it("counts the trash in words", () => {
		expect(trashText(0)).toBe("Empty.");
		expect(trashText(1)).toBe("1 item.");
		expect(trashText(12)).toBe("12 items.");
	});
});
