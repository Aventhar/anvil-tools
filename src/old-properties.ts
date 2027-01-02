/**
 * Giving notes and bases that use a name one of the tools' properties had the name in
 * use, all at once. Old names are read either way. The window is the suite's (anvil-kit).
 */

import { App } from "obsidian";
import { offerRenameOld } from "./kit/ui/note-properties";
import { nameOf, oldPropertyNames } from "./property-names";
import type { AnvilToolsData } from "./settings";

export const RENAME_OLD_COMMAND = "Rename old tool properties";

/** Opens the rename, or says there's nothing to rename. */
export function offerRenameOldProperties(app: App, data: AnvilToolsData): Promise<void> {
	return offerRenameOld(app, {
		plugin: "Anvil-Tools",
		command: RENAME_OLD_COMMAND,
		intro: `Anvil-Tools names its note properties ${nameOf(data, "style")}, ${nameOf(data, "view")} and so on, as its settings say. Notes with names they had before still work.`,
		olds: oldPropertyNames(data),
	});
}
