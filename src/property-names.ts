/**
 * The names of the properties Anvil-Tools owns, as every Anvil plugin names its own:
 * a prefix (anv- unless changed) and the name, or a name of the person's choosing.
 * A name a property had is kept as a former one, read as well, so no note is left
 * behind; former names no note uses are let go.
 */

import { SUITE_PREFIX, prefixProblem, propertyNameProblem } from "./kit/properties";
import type { AnvilToolsData } from "./settings";

export { SUITE_PREFIX, prefixProblem };

/** Each owned property: where its name lives in the settings, and its name after the prefix. */
export const OWNED_PROPERTIES = {
	fold: { end: "fold-properties" },
	view: { end: "default-view" },
	lock: { end: "locked" },
	style: { end: "note-style" },
} as const;

export type OwnedProperty = keyof typeof OWNED_PROPERTIES;

export const OWNED_KEYS = Object.keys(OWNED_PROPERTIES) as OwnedProperty[];

/** A property's name in the settings. */
export function nameOf(data: AnvilToolsData, which: OwnedProperty): string {
	if (which === "fold") return data.foldProperties.overrideProperty;
	if (which === "style") return data.noteStyles.property;
	return which === "view" ? data.noteView.overrideProperty : data.noteView.lockProperty;
}

/** A property's former names in the settings, made if missing. */
export function formerOf(data: AnvilToolsData, which: OwnedProperty): string[] {
	if (which === "fold") return (data.foldProperties.formerOverrideProperties ??= []);
	if (which === "view") return (data.noteView.formerOverrideProperties ??= []);
	if (which === "style") return (data.noteStyles.formerProperties ??= []);
	return (data.noteView.formerLockProperties ??= []);
}

function setName(data: AnvilToolsData, which: OwnedProperty, name: string): void {
	if (which === "fold") data.foldProperties.overrideProperty = name;
	else if (which === "view") data.noteView.overrideProperty = name;
	else if (which === "style") data.noteStyles.property = name;
	else data.noteView.lockProperty = name;
}

/** A property's name by the prefix: what a blank name falls back to. */
export function byPrefix(data: AnvilToolsData, which: OwnedProperty): string {
	return data.propertyPrefix + OWNED_PROPERTIES[which].end;
}

/**
 * Renames a property, keeping the name it had; blank gives it back the prefix and its
 * name. Returns why the name can't be one, leaving it as it was, or null.
 */
export function renameProperty(data: AnvilToolsData, which: OwnedProperty, given: unknown): string | null {
	const typed = typeof given === "string" ? given.trim() : "";
	const problem = propertyNameProblem(typed);
	if (problem) return problem;
	const name = typed || byPrefix(data, which);
	const was = nameOf(data, which);
	if (name === was) return null;
	const former = formerOf(data, which);
	const kept = former.filter((n) => n.toLowerCase() !== name.toLowerCase());
	if (!kept.some((n) => n.toLowerCase() === was.toLowerCase())) kept.push(was);
	former.splice(0, former.length, ...kept);
	setName(data, which, name);
	return null;
}

/**
 * Changes the prefix: each property named by the old one takes the new one. Returns
 * why the prefix can't be one, leaving it as it was, or null.
 */
export function setPropertyPrefix(data: AnvilToolsData, given: unknown): string | null {
	const prefix = typeof given === "string" ? given.trim() : "";
	const problem = prefixProblem(prefix);
	if (problem) return problem;
	if (prefix === data.propertyPrefix) return null;
	const byOld = OWNED_KEYS.filter((which) => nameOf(data, which) === byPrefix(data, which));
	data.propertyPrefix = prefix;
	for (const which of byOld) renameProperty(data, which, byPrefix(data, which));
	return null;
}

/** Lets go of former names no note uses. `used` holds the vault's property names, lowercased. */
export function pruneFormer(data: AnvilToolsData, used: Set<string>): boolean {
	let changed = false;
	for (const which of OWNED_KEYS) {
		const former = formerOf(data, which);
		const kept = former.filter((n) => used.has(n.toLowerCase()));
		if (kept.length !== former.length) {
			former.splice(0, former.length, ...kept);
			changed = true;
		}
	}
	return changed;
}
