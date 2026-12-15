import { describe, expect, it } from "vitest";
import { guessFromFileName, readFontInfo } from "../src/fonts/font-files";
import { FontSpec, ttf, woff, woff2 } from "./support/fonts";

const wrappers = { ttf, woff, woff2 };

describe("readFontInfo", () => {
	for (const [kind, wrap] of Object.entries(wrappers)) {
		describe(kind, () => {
			const read = (spec: FontSpec, file = `font.${kind}`) => readFontInfo(wrap(spec), file);

			it("reads family, weight, style and licence", async () => {
				expect(
					await read({ family: "Inter", subfamily: "Bold Italic", weight: 700, italic: true, fsType: 0 })
				).toEqual({ family: "Inter", weight: "700", style: "italic", embedding: "installable" });
			});

			it("prefers the typographic family over the legacy one", async () => {
				const info = await read({
					family: "Inter Medium",
					subfamily: "Regular",
					typographicFamily: "Inter",
					typographicSubfamily: "Medium",
					weight: 500,
				});
				expect(info.family).toBe("Inter");
				expect(info.weight).toBe("500");
			});

			it("peels weight words off a legacy family that claims 400", async () => {
				const info = await read({ family: "Bouwsma Text Medium", subfamily: "Regular", weight: 400 });
				expect(info).toMatchObject({ family: "Bouwsma Text", weight: "500", style: "normal" });
			});

			it("believes a weight other than 400 over the name", async () => {
				const info = await read({ family: "Odd Light", subfamily: "Regular", weight: 600 });
				expect(info.weight).toBe("600");
			});

			it("reads a weight axis as a range", async () => {
				const info = await read({ family: "Inter", subfamily: "Regular", axis: [100, 900] });
				expect(info.weight).toBe("100 900");
			});

			it("reads the licence's embedding level", async () => {
				expect((await read({ family: "A", fsType: 0x0002 })).embedding).toBe("restricted");
				expect((await read({ family: "A", fsType: 0x0004 })).embedding).toBe("preview");
				expect((await read({ family: "A", fsType: 0x0008 })).embedding).toBe("editable");
				// The least restrictive bit is what applies.
				expect((await read({ family: "A", fsType: 0x000c })).embedding).toBe("editable");
			});

			it("calls the licence unknown without an OS/2 table", async () => {
				const info = await read({ family: "Plain", subfamily: "Bold", noOS2: true });
				expect(info).toMatchObject({ family: "Plain", weight: "700", embedding: "unknown" });
			});

			it("falls back to the file name when the font has no family name", async () => {
				const info = await read({ weight: 700 }, `Lora-BoldItalic.${kind}`);
				expect(info.family).toBe("Lora");
			});
		});
	}

	it("reads a WOFF2 table whose tag is written out in full", async () => {
		const info = await readFontInfo(woff2({ family: "Custom", weight: 300 }, { customTag: true }), "x.woff2");
		expect(info).toMatchObject({ family: "Custom", weight: "300" });
	});

	it("falls back to the file name for bytes that are not a font", async () => {
		const info = await readFontInfo(new TextEncoder().encode("not a font at all").buffer, "Inter-SemiBold.ttf");
		expect(info).toEqual({ family: "Inter", weight: "600", style: "normal", embedding: "unknown" });
	});

	it("falls back to the file name for a damaged WOFF2", async () => {
		const bytes = new Uint8Array(woff2({ family: "Broken" }));
		bytes.fill(0xff, 60); // the compressed tables
		const info = await readFontInfo(bytes.buffer, "Recovered-Bold.woff2");
		expect(info).toMatchObject({ family: "Recovered", weight: "700" });
	});
});

describe("guessFromFileName", () => {
	const cases: Array<[string, string, string, string]> = [
		["Inter-SemiBoldItalic.woff2", "Inter", "600", "italic"],
		["BouwsmaTextSemiBoldItalic.woff2", "Bouwsma Text", "600", "italic"],
		["SourceSans3-Regular.otf", "Source Sans 3", "400", "normal"],
		["PTSerif-Bold.ttf", "PT Serif", "700", "normal"],
		["Lato_Light.ttf", "Lato", "300", "normal"],
		["Roboto-ExtraBold.ttf", "Roboto", "800", "normal"],
		["Merriweather-BlackIt.otf", "Merriweather", "900", "italic"],
		["Inter[wght].ttf", "Inter", "400", "normal"],
		["Bold.ttf", "Bold", "400", "normal"],
	];
	for (const [file, family, weight, style] of cases) {
		it(file, () => {
			expect(guessFromFileName(file)).toMatchObject({ family, weight, style });
		});
	}
});
