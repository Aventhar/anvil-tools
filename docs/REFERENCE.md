# Anvil-Tools reference

This is the detailed reference for Anvil-Tools: every tool in depth, and notes for developers. For a step-by-step guide, read the user manual in the [README](../README.md).

A small toolbox of everyday helpers for Obsidian. Every tool is off until you switch it on, so you only get what you want, and switching one off undoes it straight away.

**Base styles.** Give every base's table view your own look: a header row, rows and every other row, each with its own font, size and colors.

**Export base views.** Take one view out of a base: save it as a base of its own, or copy it as a code block to paste into a note. It brings along the filters and formulas it needs.

**Fold properties.** Notes open with their properties tucked away, so your writing is the first thing you see. Choose which notes by folder, tag or property, leave brand-new notes open for filling in, or let a note decide for itself.

**Hidden properties.** Tuck away the properties you never need to look at, such as `cssclasses` or the ones other tools read, without removing them from your notes. A note with nothing left to show has no properties panel at all.

**Import fonts.** Bring your own font files into your vault so they travel with it to every device. Check each font's name and style before it's saved, then use it in themes, CSS snippets and Anvil-Layouts. Pack fonts into a zip to take to another vault.

**Inline glyphs.** Type a short code like [2] or :sword: and see a glyph instead. It can be a character from a symbol font, an emoji, one of Obsidian's built-in icons, your own picture, or the text itself in a bold color. Your note keeps the plain text, so nothing breaks without the plugin. Handy for game rules, ratings and status markers, and you can import whole icon sets.

**Note view.** Open each note the way you use it: reference notes and recipes in Reading view, drafts ready to edit. Choose by folder or tag, or let a note pick for itself. Lock a finished note so it can't be edited by accident.

**Property links.** See links, bold and italics in your properties, in notes and in bases, even when a value has other text or several links. Select a value to edit it as typed.

**Spelling list.** The words you teach Obsidian's spell checker are saved in a note, so they follow you to your other computers. Desktop only.

**Tab tidy.** One tab per note. Open a note that's already open and you're taken to its tab instead of getting a second one. A command closes the duplicates you already have.

**Trash manager.** See what's in your vault's hidden trash folder. Put things back where they came from, or empty it, by hand or automatically after a set number of days.

**Vault backup.** Save your whole vault as a zip, outside the vault, with one click or on a schedule. Keeps the last few and clears out older ones. Desktop only.

Everything the tools create is kept tidily in one Anvil folder of your choosing.

![A character's note with Inline glyphs: action diamonds, colored sword, shield, heart and coin icons, and READY, TO DO and DONE badges, with its properties folded away](inline-glyphs.jpg)

*Inline glyphs in Reading view, in a note from the samples. The note says
`:two-actions:`, `:shield:` and `:ready:`; the reader sees action symbols, colored icons
and status badges. Its properties are folded away.*

<table>
<tr>
<td width="33%"><img src="glyph-picker.png" alt="The glyph picker showing every character in an icon font, with the selected symbol named [one-action]"></td>
<td width="33%"><img src="glyph-list.png" alt="The Inline glyphs settings: each glyph's text, what it shows, and a preview"></td>
<td width="33%"><img src="import-fonts.png" alt="The Import fonts settings: each imported family listed in its own font"></td>
</tr>
<tr>
<td>The glyph picker: every character in a font, named from the font itself.
Icons and pictures have tabs of their own.</td>
<td>Your glyphs in settings, each with a preview.</td>
<td>Imported fonts, each shown in itself, ready for themes, snippets and
Anvil-Layouts.</td>
</tr>
</table>

Small quality-of-life utilities for [Obsidian](https://obsidian.md), each switched on
when you want it.

Every utility is a module, and every module starts switched off. Turn on the ones you
want under Settings → Anvil-Tools; the rest do nothing at all.

> **Status: 1.3.** Twelve modules so far: Base styles, Export base views, Fold properties, Hidden
> properties, Import fonts, Inline glyphs, Note view, Property links, Spelling list, Tab tidy,
> Trash manager, and Vault backup. Tools that can't work on phones and tablets say **Desktop only** in
> settings: Spelling list and Vault backup. More are planned; see
> [DESIGN.md](../DESIGN.md).

Anvil-Tools is part of the Anvil suite, with
[Anvil-Layouts](https://github.com/Aventhar/anvil-layouts). The plugins look alike,
and where two of them could do the same job, one leaves it to the other. See
[Better together](#better-together).

## Contents

- [Installing](#installing)
- [Modules](#modules)
  - [Base styles](#base-styles)
  - [Export base views](#export-base-views)
  - [Fold properties](#fold-properties)
  - [Hidden properties](#hidden-properties)
  - [Import fonts](#import-fonts)
  - [Inline glyphs](#inline-glyphs)
  - [Note view](#note-view)
  - [Property links](#property-links)
  - [Spelling list](#spelling-list)
  - [Tab tidy](#tab-tidy)
  - [Trash manager](#trash-manager)
  - [Vault backup](#vault-backup)
- [Better together](#better-together)
- [Settings](#settings)
- [What it touches](#what-it-touches)
- [Reporting a problem](#reporting-a-problem)
- [Development](#development)

---

## Installing

Requires Obsidian 1.14.0 or newer.

> **Mobile support is untested.** Anvil-Tools can be installed on phones and
> tablets, but so far it has been tested on desktop only. Please
> [report](#reporting-a-problem) anything that goes wrong there.

### BRAT (recommended for testing)

[BRAT](https://github.com/TfTHacker/obsidian42-brat) installs plugins straight from
GitHub and keeps them updated as new versions are released.

1. Install **Obsidian42 - BRAT** from Community plugins, and enable it.
2. Open the command palette and run **BRAT: Add a beta plugin for testing**.
3. Paste `Aventhar/anvil-tools` and confirm.
4. Enable **Anvil-Tools** under Settings → Community plugins.

To update later, run **BRAT: Check for updates to all beta plugins**.

### Manually

1. Download `main.js`, `manifest.json` and `styles.css` from the
   [latest release](https://github.com/Aventhar/anvil-tools/releases).
2. Put all three in `<your vault>/.obsidian/plugins/anvil-tools/`.
3. Reload Obsidian, then enable the plugin under Settings → Community plugins.

Those three files are the whole plugin. Nothing else needs to be copied.

---

## Modules

### Base styles

Styles the table view of every base in the vault. Each setting left empty keeps the
theme's style; each box takes any CSS value, and a bare number is pixels.

Settings:

- **Header row:** Font, Size, Text color, Background.
- **Rows:** Font, Size, Row height, Text color, Background.
- **Every other row:** Text color, Background: the second row, the fourth, and so on.

Colors have a swatch beside their box that opens the suite's picker, with its palette; fonts have the suite's font
picker, which lists imported fonts first.

Where Obsidian has a Bases variable (header background and color, font size, row
height), the tool sets it on each window's body; the rest are the tool's own `--at-base-*`
variables, read by its stylesheet while a matching body class is on. Anything nearer
wins: a callout, or an Anvil-Layouts block with Tables settings. Bases draws only the
rows in view and reuses them as you scroll, so the tool marks every other row from its
place in the table. A PDF export draws every row in order, and there every even row
is striped by the stylesheet alone.

### Export base views

Saves one view of a base as a new `.base` file, or copies it as a `base` code block. Two
commands, **Save this base view as a new base** and **Copy this base view as a code
block**, and the same two in a base's menu, at the end of its view switcher (the menu
under the view's name, in notes too), and in the Anvil sidebar.

- **Which view.** In a base's tab, the one it shows. In the view switcher, the one named on
  its button, or the one whose settings are open in it. In a note, or from the file list,
  you choose from a list; a base embedded as `![[Name.base#View]]` has that view first.
- **What comes along.** The view as it is, the base's shared filters, and the formulas,
  custom summaries and display names the view uses, with the formulas those use. Formulas
  it doesn't use are left out.
- **`this`** in a filter or formula means the file the base is in or opened from, so it can
  mean another file in the new place.

Settings:

- **Folder for new bases.** Empty by default: beside the base, or the note, it's from.
- **Open a new base once it's saved.** On by default.

### Fold properties

A note's properties panel starts folded, so the note itself is what you see first.

- Unfold the panel and it stays open until you open that note again; switching back
  to a tab doesn't fold it a second time.
- Obsidian remembers each note's fold, so a note folded once also opens folded with
  the module off, until you unfold it.
- It works the same in Reading view and Live Preview, and in pop-out windows.

**A note can decide for itself.** Add the property `anv-fold-properties: false` to a note
to have it always open unfolded (if it was folded, it's unfolded), or
`anv-fold-properties: true` to have it always fold, whatever the settings say. `yes` and
`no` work too. The property's name can be changed, or this switched off, in settings.

Settings:

- **Fold in.** Reading and editing views, or only one of them: the view a note opens
  in. Switching views afterward changes nothing.

*By folder and tag*

- **Only in these folders.** Folder paths, separated by commas. Subfolders count.
  Leave empty to fold everywhere.
- **Never in these folders.** Folders whose notes always open unfolded, such as
  `Templates`. Wins over the folders above.
- **Only with these tags.** Tags, with or without `#`, separated by commas. Nested
  tags count: `project` covers `project/active`. Leave empty for any note.
- **Never with these tags.** Notes with one of these tags open unfolded.

*By property*

- **Only with these properties.** Property names, separated by commas. Give a value
  to match it too, as `type: character`. Names and values are matched ignoring case,
  and a property holding a list matches if any item does. Leave empty for any note.
- **Never with these properties.** Notes matching one of these, by name or
  `name: value`, open unfolded. `status: draft` keeps drafts open.
- **Only with at least this many properties.** Not counting the property that decides. Notes with fewer are left unfolded.
  Notes with no properties are never touched.

*By the note itself*

- **Let a note decide with a property.** On by default: the note's own property,
  above, overrules every other setting. Off, it is an ordinary property.
- **Property that decides.** Its name, `anv-fold-properties` unless you change it.
- **Leave new notes open.** On by default. A note made in the last minute opens with
  its properties showing, ready to fill in.
- **Leave notes with a layout open.** Off by default. On, notes holding an
  [Anvil-Layouts](https://github.com/Aventhar/anvil-layouts) layout block open with
  their properties showing.

The rules apply in this order: the note's own `anv-fold-properties`; then *Leave notes
with a layout open*; then anything that says never (skipped folders, tags and
properties, new notes); then everything that says only (folders, tags, properties,
number of properties, view).

### Hidden properties

Hides the properties you choose from a note's properties panel, in Reading view and
Live Preview. They stay in the note and work as before: only their rows are out of
sight. Source mode shows the note as typed, properties included.

Settings:

- **Properties to hide.** Names, separated by commas. Capitals don't matter.
- **Hide the properties other tools read.** On by default. While Fold properties and
  Note view are on, the properties they read from a note (`anv-fold-properties`,
  `anv-default-view` and `anv-locked`, unless renamed) are hidden too.
- **Still show them in the Properties sidebar.** On by default, so a hidden property
  can still be edited in the sidebar's view of the note's properties.
- **Hide the panel when all its properties are hidden.** On by default. A note whose
  every property is hidden shows no properties panel at all.

**Show or hide hidden properties** (a button in settings, and the command *Show or hide hidden
properties*) shows them, faded, until you run it again: handy for editing one.

### Import fonts

Imports font files into the vault, so layouts, CSS snippets and themes can name them,
and they go wherever the vault goes. Each font is registered with every Obsidian
window as it opens.

- **Import fonts** takes `.woff2`, `.woff`, `.ttf` and `.otf` files. Each file's
  family, weight and style are read from the font itself, and shown with a sample in
  that font to check or correct before it's saved to the `Fonts` folder under the
  Anvil folder.
- Settings list each family, drawn in its own font, with **Edit…** to correct its
  names and **Delete**. A deleted family's files go the way of any deleted file.
- **Export fonts** packs the families you check into a zip, a *font package*, saved in
  the `Exports` folder: the font files and a `fonts.json` saying what each one is. A
  font whose license says it must not be passed on starts unchecked, with a warning.
- **Import font package** brings such a zip into another vault. Fonts already there
  are skipped, and a different font under a name already in use is reported and left
  out, never written over. Any zip of font files works too.

Other Anvil plugins list these fonts, and hear when one is added or renamed.
Anvil-Layouts 2.0 and later hands over the fonts it used to keep, and any carried by
older layout exports, so they're installed here like any other.

### Inline glyphs

Shows short text you type as a glyph: `[2]` as the two-action symbol of a game's
icon font, `:sword:` as a sword, `:hi:` as bold text on yellow. Each glyph is a rule
with:

- **Text to match,** exactly as typed, capitals included.
- **What it shows:** a character (any font's, typed, pasted or given by its code,
  such as `U+E001`), an emoji, an icon from the set Obsidian comes with, a
  picture from the vault (SVG, PNG, JPEG, GIF, WebP, AVIF or BMP), or the text itself, restyled. An emoji is drawn in your
  device's own emoji, in its own colors; only its size and background can change.
- **Its style:** font, color, background, bold, italic and size. The font picker
  offers Obsidian's own font settings (so a glyph can follow your text font), the
  Import fonts tool's fonts, every font loaded in Obsidian (its own, your theme's and
  snippets'), your computer's fonts (**Show my computer's fonts**, desktop only), and
  any name you type.

**The glyph picker** lets you browse instead of looking up codes. Choose the font
first, then **Pick…** beside the character. The picker opens a grid with four tabs:

- **Font character:** every character in the font. Icon fonts' own symbols (Unicode's
  private use area) come first, then other symbols, then letters and the rest, with
  a filter for each. Search by name or by code (`E902`, `U+E902`). Names come from
  the font: an icon font drawn by typing `[one-action]` shows that as the symbol's
  name. You can change the font from the picker. It reads fonts imported with the
  Import fonts tool, fonts your theme or snippets load, and your computer's fonts
  (desktop only). Fonts it can't find a file for can't be browsed, but you can still
  type a code.
- **Emoji:** Unicode's emoji (version 15.1, which current phones and computers all
  show), by group, searchable by name: `fire`, `thumbs up`. The swatch beside the
  groups sets the skin tone: every emoji that can take one is shown, and picked, in
  it, and the picker remembers it.
- **Icon:** Obsidian's icons, including any that other plugins add.
- **Picture:** the pictures in `Vectors` (SVG files) and `Raster` (PNG, JPEG, GIF,
  WebP, AVIF and BMP files) under the Anvil folder, or in any folder you choose. Each
  subfolder, such as an imported icon library, is a set you can browse on its own, or
  search across all of them. Animated GIF, WebP and AVIF pictures move. JPEG XL and
  video files, such as WebM, aren't offered: Obsidian can't show them as pictures.

Click a square to use it. A slider sets the squares' size, and the picker remembers
its size, folder and filters on this device.

Glyphs show in Reading view and Live Preview alike. Where the cursor touches one, it
shows as typed, so it can be edited. Code, maths, links, tags, web addresses and
Source mode are left as typed.

![Live Preview with the cursor on :two-actions:, which shows as typed while the other glyphs are drawn](live-preview.jpg)

*Live Preview: where the cursor is, `=2=` shows as typed, ready to edit.*

The note keeps the text you typed, so it still reads well without Anvil-Tools, in
search, and in other apps. A character or emoji glyph can instead **replace as you
type**: the match is written into the note as the character or emoji itself.

A glyph's color paints its picture as a shape: the parts that aren't see-through
take the color. That suits SVG icons and PNG icons with a transparent background; a
JPEG or BMP has no see-through parts, so leave its color unset to show it as it is.

**Import icon library** takes a zip of pictures, such as an icon set downloaded
from its site, and unpacks it into a folder of its own under the Anvil folder, with
its license and readme beside it: in `Vectors` for SVG files, in `Raster` for PNG and
other raster pictures. A set that has both keeps only its SVG files, since they're
usually the same icons. Its pictures can then be chosen on the Picture tab. Check an icon set's license before sharing a vault that uses it: some ask
to be credited.

### Note view

Opens each note in the view that suits it. Reference notes, recipes or a finished
archive can open in Reading view; drafts open ready to edit.

- **By folder and tag.** Notes in the Reading folders, or with a Reading tag, open in
  Reading view. Notes in the Editing folders, or with an Editing tag, open for
  editing; these win, so a `Drafts` folder inside a Reading folder still opens for
  editing. Subfolders and nested tags count too.
- **By the note itself.** A note with `anv-default-view: reading` (or `editing`, `source`,
  `live preview`) opens that way, whatever the folders and tags say. The property's
  name can be changed.
- **New notes** made in the last minute are left in the view they opened in, ready to
  write in, unless you turn that off.

It acts as a note opens. Switch views yourself and the note stays where you put it
until you open it again.

**Locked notes.** A note with `anv-locked: true` opens in Reading view, and switching it
to editing switches it straight back. Three commands go with it:

- **Lock this note** adds `anv-locked: true` and shows the note in Reading view.
- **Unlock this note until it's closed** lets you edit it until its tab shows another
  note or closes.
- **Delete this note's lock** takes the property off for good.

A lock guards against slips, not changes: the file can still be changed by other
plugins, sync or another app.

### Property links

Draws links, bold, italics, strikethrough, highlights, code and inline glyphs in text and
list properties. Obsidian draws a link in a property only when it's the whole value; a
value that starts with one link and ends with another it takes for a single broken one.

Settings:

- **In bases.** On by default. Table, cards and list views, formula columns included.
- **In notes' properties.** On by default. The panel at the top of a note, and the
  Properties sidebar.

A value is shown as typed while it's being edited. Headings, lists, tables and embeds
aren't drawn. The base must be in a window: a PDF export shows values as Obsidian does.

### Spelling list

Obsidian's spell-check dictionary, the words you add with **Add to dictionary**,
belongs to the app on one device, not to your vault. This module keeps those words
in a note in the vault, so they go wherever the vault goes: to your other computers
by Sync, or into a backup.

- The note is `word-list.md` in the `Dictionary` folder under the Anvil folder
  (see [Settings](#settings)) unless you choose another place. It
  lists one word per line, as a list, and is made the first time it's needed.
- A word you add in Obsidian is written to the note within half a minute (or as soon
  as you come back to the window). A word added to the note, by you or by Sync from
  another device, is added to the dictionary.
- Removing works the same way: delete a word from the note and it leaves the
  dictionary on every device. The module remembers which words the note and the
  dictionary last agreed on, so a word removed on one side isn't brought back by the
  other.
- If the note loses more than 20 words at once, say if it was emptied by accident,
  those words are kept and written back, with a notice. Delete words a few at a time.

Settings:

- **Keep in step automatically.** On by default. Off, nothing happens until you
  press a button or run a command.
- **Save the dictionary to the spelling list.** Writes the dictionary's words to the note, replacing its list.
- **Add the spelling list's words to the dictionary.** Adds the note's words to the dictionary. Deletes nothing.

*The note*

- **Folder** and **Note name.** Where the words are kept: `Dictionary` under the
  Anvil folder, and `word-list`, unless you change them. Change either and the note,
  with its backups, moves there once you stop typing. If a note is already at the new
  place, nothing is overwritten: that note becomes the spelling list, its words are
  merged with the dictionary, and the old one stays where it was.
- **Backups to keep.** 5 by default, up to 99. Before the note changes, its old text
  is kept in the `Backups` folder under the Anvil folder as `word-list-bak01.md`,
  the version before that as `-bak02`, and so on. Backups kept beside the note by
  earlier versions move there by themselves. The oldest one past this number goes to the trash, the way
  Obsidian's *Deleted files* setting says. 0 keeps none.

Commands, while the module is on:

- **Sync the spelling list and the dictionary.** What the automatic
  setting does, on demand, with a notice saying what changed.
- **Save the spell-check dictionary to the spelling list.** The same as **Save to the spelling list**.
- **Add the words in the spelling list to the spell-check dictionary.** The same
  as **Add from the spelling list**.
- **Open the spelling list.**

Desktop only: on phones and tablets, plugins can't reach the dictionary, so the
module does nothing there. The note still syncs, and the next desktop to open the
vault takes in any words added to it.

### Tab tidy

One tab per note. Open a note that's already open in another tab, from a link, search,
the file list or **Open in new tab**, and you're taken to that tab instead:

- A tab that was new or empty closes.
- A tab that was showing another note goes back to it.
- A link to a heading or block scrolls the existing tab there.

It covers notes, canvases, PDFs and any other file, in pop-out windows too. Two tabs
showing the same file in different kinds of view, such as a plugin's own view of a
note, aren't counted as the same. The sidebars are left alone.

Settings:

- **Allow the same note in a split.** On by default: a note can be open once in each
  tab group, so **Split right** can show it beside itself. Off, a note is open in one
  tab in all.

**Close duplicate tabs** (a button in settings, and a command) closes every tab
showing a note another tab shows, keeping the one you're in. Tabs already open when
Obsidian starts are left as they are until you run it.

### Trash manager

When Settings → Files and links → **Deleted files** is *Move to Obsidian trash*,
deleted files go to a hidden `.trash` folder in the vault, which Obsidian doesn't
show. This module does.

**Open trash…** (a button in settings, and the command *Open Obsidian's trash*) lists everything there: name,
where it came from, when it was deleted, and its size. For each item:

- **Restore** puts it back in the folder it came from, making the folder again if
  it's gone.
- **Restore to…** puts it in a folder you pick.
- **Delete for good**, after asking.

**Empty trash**, at the bottom of the list (or **Empty trash…** in settings, or the
command), deletes everything there for good, after asking. A restore never
overwrites a file: if the name is taken, it becomes `Note 2.md`.

Obsidian doesn't record where a trashed file came from, or when it was deleted, so
the module notes each deletion while it's on. For items that were in the trash
before, it shows "where it came from isn't known", restores them to the vault's root
unless you pick a folder, and counts their age from when it first saw them.

Settings:

- **Empty automatically after.** Days an item stays in the trash before it's deleted
  for good. 0, the default, never empties it.

With deleted files going to the system trash instead, the module says so, and only
shows what was put in `.trash` before.

### Vault backup

*Desktop only: phones and tablets don't let plugins write outside the vault.*

Saves the whole vault as a zip in a folder outside it: notes, attachments, hidden
folders, and Obsidian's settings, plugins and themes unless you leave them out. Unzip
a backup to get the vault back exactly as it was.

- **Back up now** (a button, and the command *Back up the vault now*) makes one at
  once. A notice shows progress, then the file's size and where it went.
- Backups are named after the vault and the time, as `My vault 2026-12-15 1430.zip`,
  so they sort by date.
- A backup is written as a `.part` file and renamed when it's whole, so an
  interrupted one never looks complete.
- Text is compressed; pictures, PDFs and other packed files are stored as they are,
  which keeps backups quick. Vaults past 4 GB work too.

Settings:

- **Backup folder.** The folder the vault's folder is in, unless you **Choose…**
  another. It's set per computer, since each has its own folders, and isn't synced.
  **Show** opens it.
- **Back up automatically.** *On demand* (the default) only when you ask; or *when
  Obsidian starts*, *once a day* or *every 6 hours*. A scheduled backup is skipped when
  nothing in the vault has changed since the last.
- **Backups to keep.** 3 by default. Older backups of this vault in the folder go to
  the system trash; other files there are never touched.
- **Include Obsidian's settings.** On by default: the settings folder, with hotkeys,
  plugins, themes and snippets.
- **Leave out Obsidian's trash.** On by default.
- **Leave out these folders.** Folder paths, separated by commas, such as a folder of
  large videos kept elsewhere too.

The backup folder is never backed up into itself, and linked folders (symlinks) are
left out.

---

## Better together

Anvil-Tools is part of the **Anvil suite**: plugins for Obsidian by the same author, built to work on their own and to work better side by side. They share one look, one folder and one set of habits, so moving between them feels like using one tool. Anvil-Tools is the suite's toolbox: it holds the shared settings the others follow.

| Plugin | What it does |
|---|---|
| [Anvil-Layouts](https://github.com/Aventhar/anvil-layouts) | Design a page once and reuse it across notes, filled from each note's properties or typed in place. |
| [Anvil-Tools](https://github.com/Aventhar/anvil-tools) | Everyday helpers, each off until you want it: fonts, glyphs, folding, views, backups and more. |
| [Anvil-Landmarks](https://github.com/Aventhar/anvil-landmarks) | Turn any picture into a scene to explore: zoom, layers, measuring and travel time, and landmarks that link to notes. |

What they share:

- **One Anvil folder.** Everything the plugins make (exports, imported fonts,
  pictures, icon sets, samples, backups) goes in one folder of your choosing, each
  kind in its own subfolder. Anvil-Tools holds the setting. The other plugins follow
  it by default, and changing it in any of them changes it for all.
- **Your fonts, everywhere.** Anvil-Tools' Import fonts brings font files into the
  vault. Every other Anvil plugin lists them in its font picker, each shown in itself,
  and follows along when one is renamed.
- **The same pickers.** Choosing a font, or a glyph (a font character, an emoji, an
  icon or a picture), opens the same window in every plugin. The glyph picker
  remembers its size, folder and skin tone across them.
- **One owner per job.** Where two plugins could do the same thing, one does it and
  the other steps aside, so it never happens twice. Folding a note's properties as it
  opens, for example, belongs to Anvil-Tools' Fold properties.
- **They look and feel alike.** Settings, dialogs and wording follow the same rules,
  colors always come from your theme, and everything works on phones and tablets
  unless it says **Desktop only**.
- **Each stands alone.** The plugins talk through small published interfaces, never
  each other's insides. Install one, two or all of them in any order. When one is
  missing, switched off or older, the others carry on with what they have.

With Anvil-Tools in particular:

- **Its Anvil folder setting is the suite's.** Other Anvil plugins show it too, with
  a checkbox to follow it, on by default.
- **Import fonts serves every plugin.** Fonts you import show up in Anvil-Layouts'
  font list, and fonts an older Anvil-Layouts kept are handed over to it.
- **Fold properties** knows about Anvil-Layouts, and can leave notes that hold a
  layout open.
- **Inline glyphs work inside Anvil-Layouts' layouts**, so a statblock can show
  action symbols from an icon font.
- **Inline glyphs' picker is shared.** The same glyph picker chooses icons in other
  Anvil plugins, such as landmark icons in Anvil-Landmarks.

## Settings

Settings → Anvil-Tools lists the tools under a heading for each job (Styling notes,
Properties, Opening notes, Vault care), one card per tool: a **Turn on** switch, and the
tool's own settings beneath it once it's on. Turning a tool off stops it at once;
nothing needs reloading. Then, under **Shared settings**, come **Colors**, **Note
properties**, **Samples** and **Files**.

- **Install samples**: a few notes from the Reach, a made-up campaign setting, in
  `Samples/Tools` (or a folder you choose), each showing a tool: a ledger in a note
  style, a character's actions in inline glyphs, a base for base styles, a character
  with folded properties, rumors that open in Reading view and a locked charter. It adds
  the note style Parchment and twelve glyphs where you don't have them, and never
  replaces a file.
- **Anvil folder** (`Anvil` unless set): where the files the tools make are kept,
  each kind in its own folder inside it: `Backups`, `Dictionary`, `Exports`, `Fonts`,
  `Palettes`, `Raster`, `Samples`, `Vectors`.
  Changing it moves what's in those folders, Anvil-Tools' samples included; files you
  placed elsewhere stay where they are.

  This is the suite's Anvil folder. Other Anvil plugins, such as
  [Anvil-Layouts](https://github.com/Aventhar/anvil-layouts), use it unless you turn
  off **Use Anvil folder location from Anvil-Tools settings** in theirs, and changing
  it there changes it here. When it changes, each plugin moves its own folders.

## What it touches

Anvil-Tools has no telemetry and no remote code, and sends nothing about you or your
vault anywhere. It makes a network request in one case only: when the glyph picker
shows the characters of a font that your theme or a CSS snippet loads from a web
address (`http:` or `https:`), it downloads that font file to read it. Its own
settings are in `.obsidian/plugins/anvil-tools/data.json`.

Fold properties changes only what's on screen: it clicks the properties
header as you would, and Obsidian remembers that fold as it would yours. It reads
your notes' properties, tags and text, and changes none of them.

Export base views writes new `.base` files, never over one that's there, and puts code
blocks on the clipboard. It reads the base a view is from, and doesn't change it.

Base styles changes only what's on screen: it sets variables and classes on each
window's body, and marks every other row of a base's table with a class.

Hidden properties changes only what's on screen: it marks the rows to hide with a
class, and its stylesheet hides them. It reads no notes, and changes none.

Property links changes only what's on screen: it draws a value's text beside the field
it's in, and hides the field while it isn't being edited. The field itself, which Obsidian
saves, is never touched.

Import fonts writes font files into its `Fonts` folder and packages into `Exports`. Fonts
are registered with Obsidian's windows while the module is on, and
removed when it's off.

Inline glyphs changes only what's on screen, unless a rule replaces as you type:
then it writes the rule's character into the note in place of what was typed, as
typing it yourself would. Importing an icon library writes its files into `Vectors` or `Raster`.

Note view switches the view a note is shown in, as the view's own button
would. It reads your notes' properties and tags; only its lock commands change a
note, adding or removing its lock property.

Spelling list writes its note and that note's backups
(`-bak01` and on, in `Backups`), and nothing else in the vault. Backups past the number
kept go to the trash. It adds words to and removes words from Obsidian's spell-check dictionary, as
the note says. On macOS, Obsidian may also pass words added there to the system's
own spelling list. It keeps the list of words last agreed on in Obsidian's local
storage on that device.

Tab tidy moves between tabs and closes duplicate ones; it reads and changes no files.

Trash manager reads the vault's `.trash` folder, moves items out of it when you
restore them, and deletes items in it for good only when you empty it, delete one,
or set it to empty automatically. Where each item came from, and when, is kept in
Obsidian's local storage on that device.

Vault backup reads every file in the vault, and writes only into its backup folder:
the zip, then the older backups of this vault it removes to the system trash. Its
folder and the time of the last backup are kept in Obsidian's local storage on that
device.

## Reporting a problem

Found a bug, or have an idea? [Open an issue](https://github.com/Aventhar/anvil-tools/issues/new/choose)
on GitHub (a free GitHub account is needed). The form asks for what's useful:

- which tool it is;
- what happened, and the steps that make it happen;
- your Anvil-Tools version (Settings → Community plugins) and Obsidian version
  (Settings → General);
- your device: macOS, Windows, Linux, iPhone or iPad, or Android.

Please check the [open issues](https://github.com/Aventhar/anvil-tools/issues) first, in
case it's already there, and leave anything private out of screenshots and sample
notes.

## Development

Requires Node.js 20.19 or later.

```
npm install
npm run dev     # watch and rebuild on save
npm run build   # typecheck + production bundle
npm run check   # typecheck only
npm test        # run the tests
npm run lint    # Obsidian's own lint rules and CSS check, as its plugin review runs them
```

The tests in `test/` cover what runs without Obsidian: when each module acts, and
how settings load and merge. `test/support/obsidian.ts` stands in for the `obsidian`
module.

`npm run lint` runs [eslint-plugin-obsidianmd](https://github.com/obsidianmd/eslint-plugin),
the rules Obsidian's community plugin review applies. Its `no-unsupported-api` rule
also fails on any Obsidian API newer than `minAppVersion` in `manifest.json`. It then
runs `npm run lint:css`, the review's check of `styles.css`. Both should report
nothing.

`src/kit/` is generated from [anvil-kit](https://github.com/Aventhar/anvil-kit), the
suite's shared code and style tokens, as is the marked block at the top of
`styles.css`. Change them there and sync; don't edit them here.

Clone into `<vault>/.obsidian/plugins/anvil-tools/`. A fresh clone has no `main.js`
until you build. Pair with [Hot Reload](https://github.com/pjeby/hot-reload) and add
a `.hotreload` file here to reload automatically on rebuild.

Release with `npm version patch|minor|major`, which carries the new number into
`manifest.json` and `versions.json` and tags the bare version — `0.2.0`, not
`v0.2.0`, which Obsidian will not match. Pushing the tag (`git push origin 0.2.0`)
runs the tests, builds, and leaves a draft GitHub release with `main.js`,
`manifest.json` and `styles.css` attached and the tag's message as its notes;
publish it from GitHub once it reads right.

## Design

How modules work, how Anvil-Tools shares jobs with the rest of the suite, and the
modules planned next are in [DESIGN.md](../DESIGN.md).

## License

MIT — see [LICENSE](../LICENSE). The released `main.js` includes a WOFF2 decoder under
its own MIT and Apache 2.0 licenses, and Unicode's emoji list under the Unicode
License V3; see [THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md).
