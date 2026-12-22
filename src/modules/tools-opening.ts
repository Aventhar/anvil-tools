/**
 * The tools for opening notes: Note view and Tab tidy, as the settings tab and the
 * commands know them.
 */

import { AnvilToolsData } from "../settings";
import { viewRulesExchange } from "./exchange-commands";
import { parseFolders, parseTags } from "./fold-properties";
import { NoteDefaultViewModule } from "./note-default-view";
import { TabTidyModule } from "./tab-tidy";
import { ToolModule, listControl, onModule, toggleControl } from "./types";

const view = (data: AnvilToolsData): AnvilToolsData["noteView"] => data.noteView;

/** The command that unlocks a note for now, as notices and the sidebar name it. */
export const UNLOCK_COMMAND = "Unlock this note until it's closed";

export const OPENING_TOOLS: ToolModule[] = [
	{
		id: "note-default-view",
		name: "Note view",
		job: "opening",
		description:
			"Opens each note in the view that suits it: Reading view for notes you read, editing for " +
			"notes you write, chosen by folder, tag or the note's own property. A locked note opens in " +
			"Reading view and stays there until you unlock it.",
		create: (ctx) => new NoteDefaultViewModule(ctx.app, () => ctx.data().noteView),
		settings: [
			{
				heading: "By folder and tag",
				items: [
					{
						name: "Reading view in these folders",
						desc: "Folder paths, separated by commas. Subfolders count too.",
						control: { type: "text", key: "note-default-view.readingFolders", placeholder: "Reference, Archive" },
					},
					{
						name: "Reading view with these tags",
						desc: "Tags, separated by commas. Nested tags count too: recipe covers recipe/dessert.",
						control: { type: "text", key: "note-default-view.readingTags", placeholder: "recipe, reference" },
					},
					{
						name: "Editing view in these folders",
						desc: "These win over the Reading ones, so a Drafts folder inside a Reading folder still opens for editing.",
						control: { type: "text", key: "note-default-view.editingFolders", placeholder: "Reference/Drafts" },
					},
					{
						name: "Editing view with these tags",
						desc: "Notes with one of these tags, or one nested under it, open for editing.",
						control: { type: "text", key: "note-default-view.editingTags", placeholder: "draft" },
					},
				],
			},
			{
				heading: "By the note itself",
				items: [
					{
						name: "Let a note decide with a property",
						desc:
							"A note whose view property is reading, editing, source or live preview opens " +
							"that way, whatever the folder and tag settings say. Its name is under Note properties.",
						control: { type: "toggle", key: "note-default-view.overrideOn" },
					},
					{
						name: "Lock notes with a property",
						desc:
							"A note whose lock property is true or yes opens in Reading view, and switching it to " +
							`editing switches it back. The command ${UNLOCK_COMMAND} lets you edit ` +
							"it until its tab shows another note. A guard against slips, not a protection: the file itself can still change.",
						control: { type: "toggle", key: "note-default-view.lockOn" },
					},
					{
						name: "Leave new notes alone",
						desc: "A note made in the last minute stays in the view it opened in, ready to write in.",
						control: { type: "toggle", key: "note-default-view.leaveNewAlone" },
					},
				],
			},
		],
		controls: {
			"note-default-view.readingFolders": listControl(view, "readingFolders", parseFolders),
			"note-default-view.readingTags": listControl(view, "readingTags", parseTags),
			"note-default-view.editingFolders": listControl(view, "editingFolders", parseFolders),
			"note-default-view.editingTags": listControl(view, "editingTags", parseTags),
			"note-default-view.leaveNewAlone": toggleControl(view, "leaveNewAlone"),
			"note-default-view.overrideOn": toggleControl(view, "overrideOn"),
			"note-default-view.lockOn": toggleControl(view, "lockOn"),
		},
		commands: [
			onModule(NoteDefaultViewModule, "lock", "Lock this note", (m) => m.lockActive()),
			onModule(NoteDefaultViewModule, "unlock", UNLOCK_COMMAND, (m) => m.unlockActive()),
			onModule(NoteDefaultViewModule, "remove-lock", "Delete this note's lock", (m) => m.removeLockActive()),
		],
		exchange: viewRulesExchange(),
	},
	{
		id: "tab-tidy",
		name: "Tab tidy",
		job: "opening",
		description:
			"One tab per note. Opening a note that's already open in another tab takes you to that tab " +
			"instead: the new tab closes, or goes back to the note it showed before.",
		create: (ctx) => new TabTidyModule(ctx.app, () => ctx.data().tabTidy),
		settings: [
			{
				items: [
					{
						name: "Allow the same note in a split",
						desc:
							"On, a note can be open once in each tab group, so it can sit beside itself in a split. " +
							"Off, it's open in one tab in all.",
						control: { type: "toggle", key: "tab-tidy.allowSplits" },
					},
				],
			},
		],
		controls: {
			"tab-tidy.allowSplits": toggleControl((data) => data.tabTidy, "allowSplits"),
		},
		commands: [
			onModule(TabTidyModule, "close-duplicates", "Close duplicate tabs", (m) => m.closeDuplicates(), {
				name: "Close duplicate tabs",
				desc: "Closes every tab showing a note another tab already shows, keeping the one you're in.",
			}),
		],
	},
];
