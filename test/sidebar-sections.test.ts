import { describe, expect, it } from "vitest";
import { glyphsIn } from "../src/sidebar-sections";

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
