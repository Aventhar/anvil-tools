# Anvil-Tools — Design

## Positioning

Anvil-Tools gathers small fixes for everyday annoyances: things too small to be a
plugin of their own, too useful to go without. Each is a module the user switches on.
A module that grows a real interface of its own, with an editor or a library, has
outgrown Anvil-Tools and becomes its own Anvil plugin.

## Modules

A module is an entry in `MODULES` (`src/modules/index.ts`), which gathers them from one
file per job: `tools-notes.ts`, `tools-properties.ts`, `tools-opening.ts` and
`tools-vault.ts`. What an entry holds, and the small helpers that build controls and
commands (`onModule`, `toggleControl`, `listControl`, `choiceControl`), are in
`src/modules/types.ts`. An entry has:

- `id`, `name` and `description`, shown in settings. The name can change freely; the
  id can't, since saved settings, setting keys and command ids (and so the user's
  hotkeys) hang on it. Fold properties is still `fold-properties`, Import fonts
  `fonts`, Inline glyphs `styled-symbols`, Note view `note-default-view`, Spelling
  list `spellcheck-dictionary` and Trash manager `obsidian-trash`;
- `create(app, data)`, which returns an Obsidian `Component` holding everything the
  module does: its events, timers and DOM;
- `job`, the group the settings list it in (`TOOL_JOBS`: Styling notes, Properties,
  Opening notes, Vault care), in the order `MODULES` gives;
- `settings`, the module's declarative setting definitions, and `controls`, which read
  and write them in the plugin's data. A control marked `takenOnLeave` is drawn as the
  kit's `addCommitText`, taken when the field is left: Obsidian's own text control
  saves at every letter typed, which for a name that moves a file means a move per letter;
- `exchange`, its Export and Import: two commands, and one "Export and import …" row
  last in its card, each file made with the kit's `exportAs` and read with `importAs`.

The plugin keeps one running component per switched-on module, added as a child of
the plugin. Switching a module off removes the child, so Obsidian unloads its events
and the module's `onunload` clears the rest. Nothing needs a reload, and a module
that is off costs nothing.

Rules every module keeps:

- **Off by default.** Installing Anvil-Tools changes nothing until a module is on.
- **Undo on unload.** Whatever a module adds to the screen or the workspace, it takes
  away when switched off.
- **Notes are the user's.** A module reads notes freely but writes to them only when
  the user asks, through `vault.process`.
- **Every window.** Timers and DOM use the window the note is in.
- **Logic testable without Obsidian.** The decision (should this note fold?) is a
  plain function with tests; the component only wires it to the workspace.

## Settings and data

`data.json` holds `modules` (id → on/off), one object per module's settings, and
`dataVersion`. Loading keeps keys it doesn't know, so data saved by a newer version
survives an older one, which also says so with a notice. Settings sync from another
device through `onExternalSettingsChange`, which restarts modules as needed.

The settings tab (`src/settings-tab.ts`) uses Obsidian's declarative settings, in the
suite's order: the tools, under a heading for each job, then, under Shared settings,
Colors (the kit's `paletteListDefinition`), Note properties (the kit's
`notePropertyItems`: the prefix and each owned property's name), Samples and Files (the Anvil folder). A job's heading is a group with
no rows (`at-job`), styled as a section heading rather than a card.
Each tool is a card (`asCards`): its **Turn on** toggle, then its buttons, its
settings and lists, and its Export and import row, shown only while it's on.

Every card is folded to its heading when the tab opens, the user's choice
(2026-12-31), and a tool's heading says **On** while it is (`src/settings-folds.ts`).
Obsidian keeps a card's element while the tab is open, so the element remembers that
it's open; nothing is saved. Folded rows are hidden by CSS alone, since Obsidian's
settings search lists only rows that are drawn. It marks the row it goes to with
`is-flashing`, which is what opens that row's card.

The suite's palette is one `PaletteStore` for the plugin, given to every tool through
`ToolContext.palette`. When the Anvil folder moves, Anvil-Tools moves the palette file
with it (`moveFolder`); a follower that gets there first has moved it already.
When a color is deleted from the palette, here or anywhere, the plugin writes its value
in place of every reference to it in base styles, note styles and glyph rules
(`src/palette-colors.ts`), as Anvil-Layouts and Anvil-Landmarks do with their own data,
so nothing changes how it looks. Settings redraw when the palette's list changes, not at
each step of a color being picked. Base styles and the note style window draw each
color as a text field with the kit's swatch beside it (`src/color-field.ts`).

The samples (`src/samples.ts`, installed by `installSamples` through `SamplesModal`)
are a handful of notes written from code, with the user's property names, into
`Samples/Anvil-Tools Examples` in the Anvil folder or a folder the user picks. They
add the sample note style and glyphs only where the vault has none of that name or
text, never replace a file, and move with the Anvil folder (only that folder: other
plugins move their own samples). The base among them lists its own folder
(`file.folder == this.file.folder`), so it keeps working wherever the folder goes.

## One owner per job

Where Anvil-Tools and another Anvil plugin could both do a job, one does it. Each
plugin publishes a versioned API through anvil-kit's registry (see anvil-kit's
`SUITE.md`), and the other asks before acting.

Anvil-Tools publishes `AnvilToolsApi` (`TOOLS_API_VERSION` 1): the modules and
whether each is on, `propertiesOnOpen(path)`, and `onModulesChanged`. Anvil-Layouts
asks `propertiesOnOpen` before folding properties in a note with a layout, and leaves
the note to Anvil-Tools whenever it answers. The more general tool wins: the user's
broader choice is the one that applies.

Anvil-Tools also owns the **Anvil folder** setting. `anvilFolder()`, `setAnvilFolder()`
and `onAnvilFolderChanged()` (optional methods, from 1.0.0) let another plugin follow
it and change it from its own settings. Every change goes through
`AnvilToolsPlugin.setAnvilFolder`, from either side: Anvil-Tools' modules move their own
files, then the change is announced with `moved: true`, and each follower moves its
own. A change that arrives by Sync is announced with `moved: false`, since the files
travel with it.

## Fold properties

Obsidian has no API to fold the properties panel, so the module clicks the panel's
header, as a person would. It listens to both `file-open` and `active-leaf-change`,
because opening the active note in a second tab changes the tab but not the active
file, and each tab remembers the note it last handled, so switching back to a tab,
or unfolding by hand, is respected.

It decides 150 ms after the note opens, when the panel is drawn and the view the note
opened in is settled; earlier, the view may not hold the note's text or its final
mode yet. A long note in Reading view can take longer to draw, so it looks again
for about a second. The note's text comes from `vault.cachedRead`, not the view, for
the same reason.

`decide` is a plain function over `NoteFacts` (path, properties, tags, age, whether
it holds a layout block, view), so every rule is tested without Obsidian. The note's
own say is read from its properties by the name in settings, so renaming it needs no
change elsewhere. It answers `"fold"`, `"open"` or nothing:

- `"fold"` folds a panel that is open.
- `"open"` unfolds a panel that is folded. Only a note's own `fold-properties: false`
  and *Leave notes with a layout open* give it, because those promise a note that
  opens unfolded, and Obsidian remembers each note's fold, so a note folded once
  would otherwise stay folded.
- Nothing: the module leaves the panel as it is.

The same answer is what `propertiesOnOpen` gives Anvil-Layouts, which folds a layout
note itself only when the answer is nothing. Anvil-Layouts asks once the panel is
drawn too, so both decide from the same settled view. Anvil-Layouts 2.0 dropped its
own folding setting, leaving the job to this module alone.

## Hidden properties

Obsidian draws each property as a `.metadata-property` row, its name in
`data-property-key`. The module marks rows to hide with `at-hidden-property`, and a
panel whose every row is marked with `at-all-properties-hidden`; styles.css hides
both. No style is written from code. A `MutationObserver` per window (the main one
and each pop-out) marks rows as they're drawn, added or renamed, and the panel a row
leaves is looked at again. Elements are recognized by node type, since a pop-out's
elements belong to its own window's classes.

The names to hide are the setting's list plus, while asked, the properties the other
tools read, taken from their settings while they're on (`toolPropertyNames`), so
renaming one there hides the new name. Any settings change re-marks every window
(`ToolContext.onSettingsChanged`). Rows in the Properties sidebar are left unmarked
when *Still show them in the Properties sidebar* is on. Showing them for now is a
body class, not saved.

## Property links

Asked for after the user's rulesets went into bases (2026-12-30), whose lists say things like "4th - [[Contortionist]]". Putting the words inside the links fixed only values with one link, and changed the notes, so it was undone for this.

- **Never touch a field.** Obsidian saves a text property from what its field holds. The drawn text is a sibling, and the field is only out of sight, so Obsidian can still focus it from the keyboard. `:focus` brings it back, in CSS alone.
- **A parser of our own** (`property-links-text.ts`), not Obsidian's Markdown renderer: that one works later than the cell is shown, makes blocks of "1. " and "- ", and would draw a base inside a base's cell.
- **Values taken for one link:** Obsidian takes any value that starts with `[[` and ends with `]]` for a link, and a field and a card split it differently. `misreadLink` puts the value back together from either.
- **Watching:** one watcher a window for bases and panels coming and going, and one for each of those. Redrawing a value that's right does nothing, which ends the loop.

## Export base views

Asked for once the user's rulesets each had a single base of hundreds of views (2026-12-31): a view as a base of its own, and as a code block for a note.

- **The view in front** comes from the tab's own state (`viewName` in `getViewState()`), which is public. An embedded base doesn't tell, so a note's views are chosen from a list rather than read from Obsidian's insides.
- **In the view switcher** (`base-view-menu.ts`), where the user looked for it first. Obsidian has no way to add to that menu, so it's found as it's put in the window's body, by its class, and two rows go after the part Obsidian redraws. The view is the one on the button, in notes too, or the one whose settings are open. If Obsidian changes the menu, the rows are just not there.
- **In the sidebar:** switching a base's view sends no event, so the row watches the name on the button (`watchSwitcher`).
- **What a view needs** is worked out on the parsed YAML (`base-view-text.ts`), by name: a formula is kept when any text in the view, the shared filters or another kept formula names it. When unsure it's kept, as one too many is harmless and one too few breaks the view.
- **The shared filters stay shared** instead of being folded into the view's, so views added to the new base later are limited the same way.

## Import fonts

Font files are kept in `Fonts` under the Anvil folder, with their family, weight and
style in the plugin's data, read from each file's own name table when imported and
checked by the user before saving. Each face is registered as a `FontFace` in every
window, the main one and each pop-out as it opens, so any CSS can name the family.
Renaming a family is announced through `onFontsChanged`, so Anvil-Layouts can follow
the rename in its templates and styles.

A font package is a zip of the files and a `fonts.json` describing them. Importing one,
or fonts handed over through `installFonts`, never replaces a face: the same bytes are
skipped, and different bytes under a name in use are reported and left out. A face
whose embedding permission forbids passing it on starts unchecked on export.

## Inline glyphs

A glyph is a rule: the exact text to match, what it shows (a character, an icon, a
picture, or the text restyled), and its style. `findMatches` finds the longest matches
first, without overlaps, and is shared by both views:

- **Live Preview:** a CodeMirror view plugin replaces each match with a widget, except
  where the cursor touches it and inside code, maths, links, tags, URLs, comments and
  frontmatter (judged from the syntax tree; Obsidian's bare `[text]` is not a link).
  Source mode is left as typed.
- **Reading view:** a Markdown post-processor walks text nodes, skipping code, links,
  maths and properties.

The note keeps the typed text, unless a character rule replaces as you type, through
an input handler, as typing the character would. Pictures, SVG or raster
(the kit's `PICTURE_EXTENSIONS`), are drawn as a CSS mask when colored, so their
opaque parts take the color, and as a background image otherwise. The source is still
called `svg` in saved rules, so older rules keep working. Icon libraries unpack into
`Vectors` under the Anvil folder, or `Raster` when they have no SVG files.

The glyph picker (anvil-kit's `src/ui/glyph-picker.ts`, shared with the other Anvil
plugins) is one modal with four tabs. A cell is
a key, a detail line and a draw function; the grid draws 240 at a time as it
scrolls, so sets of thousands open at once. A font's characters come from its own
tables (`src/fonts/glyph-list.ts`): the best Unicode `cmap` subtable (format 12,
else 4, else the symbol one), names from `post` format 2, and better names from
`GSUB` ligature lookups (`liga`, `dlig`, `rlig`, `clig`, `hlig`, extensions
unwrapped), so a ligature icon is named by the text that makes it. The file is
found by `src/symbols/font-source.ts`: the Import fonts tool's file, then
`@font-face` rules in the window's style sheets (`data:` URLs decoded, web ones
through `requestUrl`), then `queryLocalFonts` on desktop. One of Obsidian's font
settings is resolved to the families it lists. Lists are cached by family until the
Import fonts tool's fonts change. A collection (.ttc) is read from its first font.

Emoji are a source of their own, not a character: no font (the device's color emoji
font is asked for by name), and only size and background apply. Their list is
generated from Unicode's `emoji-test.txt` by anvil-kit's `scripts/emoji-data.mjs` into
its `src/emoji-data.ts`: fully-qualified emoji only, without skin-tone variants
or the Component group, one string per group (about 44 KB). The 299 that take a
skin tone are marked: `+` where the tone goes after the first code point (replacing a
variation selector there), or Unicode's five forms where it doesn't (people holding
hands). The generator checks each mark against the file's toned variants, so the
picker's skin tone swatch always gives Unicode's own sequences. Version 15.1, because
newer emoji show as boxes on devices whose emoji font is older. `isOneCharacter`
accepts one emoji however it's built (flags, keycaps, tones, tags, joiner sequences).

## Note view

It listens as folding does (`file-open` and `active-leaf-change`, once per note per
tab), and switches the view with `MarkdownView.setState`, keeping the rest of the
state and adding no history entry. Unlike folding it needs no delay: the mode is
part of the view's state, not something drawn. `"editing"` keeps the view's own
Source or Live Preview choice; `"source"` and `"live"` set it.

`decideView` is a plain function over `ViewFacts` (path, properties, tags, age), and
reuses the folder, tag and property matching of Fold properties. Its order:
a lock, the note's own `default-view`, new notes left alone, Editing rules, then
Reading rules. Editing wins over Reading so a narrower Editing folder can sit inside
a Reading one without ranking folders by depth.

A lock is kept by `layout-change`, which fires when a view switches mode: a tab
holding a locked note it showed in Reading view, and not unlocked, is put back. Only
tabs the module itself put in Reading view are watched, so a note opening is never
greeted by the lock's notice. Unlocking is per tab and lasts until that tab shows
another note. Locking is a guard against slips, not a permission: Obsidian has no
read-only mode, and other plugins, sync and other apps can still change the file.

## Spelling list

Obsidian's dictionary lives in Electron's session (`Custom Dictionary.txt` in the
app's folder), reached through `require("electron").remote` and the session's
`listWordsInSpellCheckerDictionary`, `addWordToSpellCheckerDictionary` and
`removeWordFromSpellCheckerDictionary`. Tested on macOS (Obsidian 1.15.1, Electron
43): a word added through Obsidian's own menu is listed there, so the module can read
and write the whole dictionary. Not reachable on mobile, where the module does
nothing.

Nothing announces a word added through the menu, so the dictionary is checked every
30 seconds and whenever the window regains focus; the note is read a second after it
changes.

Keeping the two in step is a three-way merge (`mergeWords`) of the dictionary, the
note, and the words they last agreed on, kept per device and per note path in
Obsidian's local storage (the dictionary is per device, so its agreement is too). A
word they agreed on stays only while both have it; any other word is new on one side
and is added to the other. Without a record (first run, or a new note path) words
are only added. A two-way union would be simpler, but then a word could never be
removed: the side that still had it would bring it back.

Removal can spread, so one guard: a note that loses more than 20 words at once is
taken to have lost them by accident, an emptied note or an old copy from a sync
conflict, and those words are kept and written back. Merges run one at a time.

Before each change to the note, its old text is kept as `Backups/<note>-bak01.md`
under the Anvil folder (the suite's place for backups; before 1.0 they sat beside the
note, and are moved there once on load), the older
backups moving down a number (oldest first, so each moves into a free name) and the
one past the number kept going through `fileManager.trashFile`. Only files named
exactly `<note>-bakNN.md`, in Backups, count as backups. The note itself is
written with the kit's `processNote`: through its editor when it's open, so typing
not yet saved is kept, else with `vault.process`. A note edited since it was read is
left as it is;
that edit brings another merge.

The note's place is two settings, a folder (Obsidian's folder picker) and a name,
kept as one path. Changing either moves the note (and a new name renames its backups
in Backups to match) with `fileManager.renameFile` 1.5 seconds after the last change, so typing a name renames
it once; automatic merges wait meanwhile, or they would make a new note at the place
it is going. The record of words last agreed on moves with it. A move never
overwrites a note already there. A setting's control can react to its change
(`ModuleControl.changed`, given the running module and the data as it was).

Commands a module offers can also be buttons in its settings (`ModuleCommand.button`),
so Export now and Import now in settings are the same code as the commands.

## Tab tidy

On `file-open` and `active-leaf-change`, the active tab's file is compared with every
other tab in the main area and pop-outs (not the sidebars). Two tabs are duplicates
when they show the same file in the same view type, and, with splits allowed, sit in
the same tab group (`leaf.parent`). A tab not yet loaded still names its file in its
view state, so it counts.

The module remembers the file each tab last showed. A tab that just came to show a
duplicate is closed if it showed nothing before (a new tab), or reopens its previous
file if it showed one (a link followed in place); a tab switched to, showing the file
it already did, is left alone. The existing tab is then made active, and given the
new tab's ephemeral state, so a link to a heading still scrolls there. This runs a
tick after the event, and the module ignores the events its own moves cause.

`sameTab`, `onDuplicate` and `duplicatesToClose` are plain functions with tests.

## Trash manager

With "Deleted files" set to Obsidian's trash, `fileManager.trashFile` and Obsidian's
own delete move items to `.trash`, flat: a file or folder lands at the top under its
own name, a second one of the same name gets a number ("Note 2.md"), and a folder
keeps its insides. Nothing records where an item came from or when it went, and the
item keeps its own dates. `.trash` isn't in the vault's index, so it's read and
changed through `vault.adapter`.

So the module listens to the vault's `delete` event (announced for a folder's
contents first, then the folder) while the setting is Obsidian's trash, waits for the
burst to settle, lists `.trash`, and matches each new entry to a deleted path by its
name, or the name before Obsidian numbered it; the shallowest path wins, so a folder
beats a file inside it of the same name. Records (where from, when) are kept per
device in local storage, keyed by the entry's path in `.trash`, and forgotten when
the entry goes. An entry with no record gets one when first seen, its age counted
from then: auto-empty can only ever be later than it should, never earlier.

Restoring renames the entry out of `.trash` to its folder (made again if gone) or a
chosen one, never onto a taken name. Deleting is `adapter.remove` or `rmdir`, as
`.trash` is already the trash. All of it runs one operation at a time.

The "Deleted files" setting is read with `vault.getConfig("trashOption")`, which
isn't in Obsidian's published API; it is called guardedly, and where it can't be
read, the module behaves as if the setting were Obsidian's trash.

## Vault backup

Desktop only, flagged `desktopOnly` so its settings say so (as Spelling list's do).
Node's `fs`, `path` and `zlib`, and Electron, are required only when used, so mobile
never loads them.

Files are read from disk under the vault's base path, not through the vault, so
hidden folders (the settings folder, `.trash`) can come too; `leftOut` decides,
always leaving out the backup folder if it's inside the vault, and symlinks.
`ZipStreamWriter` writes one file at a time to a `.part` file through a sink, so only
one file is ever in memory, and switches to zip64 for files or offsets past 4 GB or
more than 65,535 files. Text deflates, other kinds are stored; deflate is kept only if
it saves space. The finished file is renamed into place. Tests read its output with
Python's `zipfile`, in both forms, as an outside check.

The backup folder and last backup time are per device (`loadLocalStorage`), since
paths differ between computers. Scheduled backups are checked every ten minutes and
30 seconds after start, and skipped when no file or folder changed since the last.
Old backups are removed by name pattern only (`isBackupOf`), to the system trash.

## Planned

Each would be a module, off by default. Ideas, not yet chosen: copying a note as
clean or rich text, exporting hotkeys and snippet lists, keeping CSS snippets in the
vault, and locking notes by folder or tag in Note view. For Inline glyphs: an
**Insert glyph…** command that opens the picker while writing, and a "text in a
font" source for ligature symbols that have no code of their own.
