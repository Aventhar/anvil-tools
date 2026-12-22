/**
 * The modules Anvil-Tools offers. Each is switched on by the user, and runs as a
 * Component of the plugin while it is: switching it off unloads it, and everything
 * it registered goes with it, so a module that is off costs nothing.
 *
 * Adding a module: a file in this folder, an entry in the tools-*.ts file for its job
 * (types.ts says what an entry holds), its settings in AnvilToolsData, and its id in
 * anvil-kit's TOOLS_MODULES if other plugins may ask about it.
 */

import { NOTES_TOOLS } from "./tools-notes";
import { OPENING_TOOLS } from "./tools-opening";
import { PROPERTY_TOOLS } from "./tools-properties";
import { VAULT_TOOLS } from "./tools-vault";
import { ToolModule } from "./types";

export * from "./types";

/** Every module, grouped by job (TOOL_JOBS) in the order the settings list them. */
export const MODULES: ToolModule[] = [...NOTES_TOOLS, ...PROPERTY_TOOLS, ...OPENING_TOOLS, ...VAULT_TOOLS];
