/**
 * A color typed in a text field with the kit's swatch beside it (anvil-kit's
 * addColorTextField), with Anvil-Tools' palette hint. Used by Base styles and the
 * note style window.
 */

import { App, Setting, TextComponent } from "obsidian";
import type { PaletteStore } from "./kit/palette-store";
import { addColorTextField } from "./kit/ui/fields";
import { PALETTE_HOME } from "./modules/context";

export interface ColorFieldOptions {
	app: App;
	/** The picker's title. */
	title: string;
	value: string;
	placeholder: string;
	palette: PaletteStore | null;
	/** Called with the color typed or picked. */
	set: (value: string) => void;
}

/** A text field for any CSS color, with a swatch beside it that picks one from the palette. */
export function addColorField(setting: Setting, options: ColorFieldOptions): TextComponent {
	return addColorTextField(setting, { ...options, paletteHome: PALETTE_HOME });
}
