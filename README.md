# Anvil-Tools

Anvil-Tools is a set of small helpers for Obsidian. Each one fixes an everyday annoyance, such as properties that crowd the top of every note or duplicate tabs, and each one stays off until you turn it on.

![A character's note with Inline glyphs: action diamonds, colored sword, shield, heart and coin icons, and READY, TO DO and DONE badges, with its properties folded away](docs/inline-glyphs.jpg)

*A note from the samples, in Reading view. The note says `:two-actions:`, `:shield:` and `:ready:`; you see action symbols, colored icons and status badges. Its properties are folded away.*

## Contents

- [Installing](#installing)
  - [From Community plugins](#from-community-plugins)
  - [Testing pre-releases with BRAT](#with-brat)
  - [Installing by hand](#by-hand)
  - [Requirements](#requirements)
- [Getting started](#getting-started)
  - [Turn a tool on](#turn-a-tool-on)
  - [Try Fold properties](#try-fold-properties)
  - [Try Inline glyphs](#try-inline-glyphs)
- [Base styles](#base-styles)
  - [Style your base tables](#style-your-base-tables)
  - [Take base styles to another vault](#take-base-styles-to-another-vault)
- [Export base views](#export-base-views)
  - [Save a view as a new base](#save-a-view-as-a-new-base)
  - [Copy a view into a note](#copy-a-view-into-a-note)
  - [Export a view of a base in a note](#export-a-view-of-a-base-in-a-note)
- [Fold properties](#fold-properties)
  - [Choose which notes fold](#choose-which-notes-fold)
  - [Let a note decide for itself](#let-a-note-decide-for-itself)
  - [Keep new notes and layouts open](#keep-new-notes-and-layouts-open)
- [Hidden properties](#hidden-properties)
  - [Hide properties you never look at](#hide-properties-you-never-look-at)
  - [See hidden properties again](#see-hidden-properties-again)
  - [Take hidden properties to another vault](#take-hidden-properties-to-another-vault)
- [Import fonts](#import-fonts)
  - [Import font files](#import-font-files)
  - [Fix a font's name, weight or style](#fix-a-fonts-name-weight-or-style)
  - [Delete a font](#delete-a-font)
  - [Take fonts to another vault](#take-fonts-to-another-vault)
- [Inline glyphs](#inline-glyphs)
  - [Make a glyph](#make-a-glyph)
  - [Use the glyph picker](#use-the-glyph-picker)
  - [Style a glyph](#style-a-glyph)
  - [Keep the text or replace it](#keep-the-text-or-replace-it)
  - [Edit or delete a glyph](#edit-or-delete-a-glyph)
  - [Import an icon library](#import-an-icon-library)
  - [Take glyphs to another vault](#take-glyphs-to-another-vault)
- [Note styles](#note-styles)
  - [Make a style](#make-a-style)
  - [Give notes a style](#give-notes-a-style)
  - [Share styles](#share-styles)
- [Note view](#note-view)
  - [Open notes in the right view by folder or tag](#open-notes-in-the-right-view-by-folder-or-tag)
  - [Let a note choose its view](#let-a-note-choose-its-view)
  - [Lock a finished note](#lock-a-finished-note)
- [Property links](#property-links)
  - [See links in properties and bases](#see-links-in-properties-and-bases)
  - [Edit a value](#edit-a-value)
- [Spelling list](#spelling-list)
  - [Keep your dictionary words in a note](#keep-your-dictionary-words-in-a-note)
  - [Add and remove words in the note](#add-and-remove-words-in-the-note)
  - [Move or rename the spelling list](#move-or-rename-the-spelling-list)
  - [Take words to another vault](#take-words-to-another-vault)
- [Tab tidy](#tab-tidy)
  - [Open each note in one tab](#open-each-note-in-one-tab)
  - [Close the duplicates you already have](#close-the-duplicates-you-already-have)
- [Trash manager](#trash-manager)
  - [See and restore deleted files](#see-and-restore-deleted-files)
  - [Empty the trash](#empty-the-trash)
- [Vault backup](#vault-backup)
  - [Make a backup now](#make-a-backup-now)
  - [Back up on a schedule](#back-up-on-a-schedule)
  - [Choose what goes in a backup](#choose-what-goes-in-a-backup)
  - [Restore from a backup](#restore-from-a-backup)
- [The Anvil sidebar](#the-anvil-sidebar)
- [Settings](#settings)
  - [Note styles settings](#note-styles-settings)
  - [Base styles settings](#base-styles-settings)
  - [Inline glyphs settings](#inline-glyphs-settings)
  - [Import fonts settings](#import-fonts-settings)
  - [Export base views settings](#export-base-views-settings)
  - [Fold properties settings](#fold-properties-settings)
  - [Hidden properties settings](#hidden-properties-settings)
  - [Property links settings](#property-links-settings)
  - [Note view settings](#note-view-settings)
  - [Tab tidy settings](#tab-tidy-settings)
  - [Vault backup settings](#vault-backup-settings)
  - [Trash manager settings](#trash-manager-settings)
  - [Spelling list settings](#spelling-list-settings)
  - [Colors](#colors)
  - [Note properties](#note-properties)
  - [Samples](#samples)
  - [Files](#files)
- [Commands](#commands)
- [Using it with the other Anvil plugins](#using-it-with-the-other-anvil-plugins)
- [On phones and tablets](#on-phones-and-tablets)
- [Troubleshooting](#troubleshooting)
- [What it changes in your vault](#what-it-changes-in-your-vault)
- [Getting help](#getting-help)
- [More](#more)

## Installing

### From Community plugins

1. Open **Settings → Community plugins**.
2. If you see **Turn on community plugins**, select it.
3. Select **Browse**, and search for **Anvil-Tools**.
4. Select **Install**, then **Enable**.

Nothing changes in your vault yet. Every tool starts off; see [Getting started](#getting-started).

### With BRAT

Use BRAT only if you want to try a version before it reaches Community plugins.

1. Install **Obsidian42 - BRAT** from Community plugins, and enable it.
2. Open the command palette and run **BRAT: Add a beta plugin for testing**.
3. Paste `Aventhar/anvil-tools` and confirm.
4. Enable **Anvil-Tools** under **Settings → Community plugins**.

### By hand

1. Open the [latest release](https://github.com/Aventhar/anvil-tools/releases) on GitHub.
2. Download `main.js`, `manifest.json` and `styles.css`.
3. In your vault, open the hidden `.obsidian` folder, then `plugins`. Make a folder there called `anvil-tools`, and put the three files in it.
4. Restart Obsidian, then enable **Anvil-Tools** under **Settings → Community plugins**.

Those three files are the whole plugin.

### Requirements

- Obsidian 1.14.0 or newer.
- Works on computers (Windows, macOS, Linux), phones and tablets. Two tools, Spelling list and Vault backup, work on computers only and say **Desktop only** in settings. See [On phones and tablets](#on-phones-and-tablets).

## Getting started

This walkthrough takes about five minutes. You turn on two tools and try each one. To see several tools at work at once, install the [samples](#samples) too.

### Turn a tool on

1. Open **Settings → Anvil-Tools**.
2. The tools are grouped by what they're for, each group under a heading: **Styling notes**, **Properties**, **Opening notes** and **Vault care**. Each tool has a box of its own, folded to its name.
3. Select the tool's name to open its box, and turn on **Turn on**. The tool starts at once, and its settings appear under the switch.
4. Turn the switch off to stop the tool. Whatever it changed on screen goes back to how it was. You don't need to restart Obsidian.

The tool's commands only appear in the command palette while the tool is on.

### Try Fold properties

Fold properties tucks a note's properties out of sight when you open it, so your writing comes first.

1. In **Settings → Anvil-Tools**, find **Fold properties** and turn on **Turn on**.
2. Close settings, and open a note that has some properties.
3. The properties panel opens folded. Select **Properties** at the top of the note to unfold it.
4. It stays open while you work. The next time you open that note, it's folded again.

### Try Inline glyphs

Inline glyphs shows short text you type as a symbol. Here you make `:fire:` show as a fire emoji.

1. In **Settings → Anvil-Tools**, find **Inline glyphs** and turn on **Turn on**.
2. Select **New inline glyph…**. The **New inline glyph** window opens.
3. In **Text to match**, type `:fire:`.
4. Set **Show** to **An emoji**.
5. Select **Pick…**, type `fire` in the search box, and select the fire emoji.
6. Select **Add**.
7. Close settings, and type `:fire:` in any note. It shows as the emoji. Move the cursor onto it and you see the text again, so you can edit it.

Your note still holds the text `:fire:`. Turn the tool off and you see that text again.

## Base styles

Gives the table view of every base in your vault the style you choose: the header row, the rows, and every other row, each with its own font, size and colors. Anything you leave empty keeps your theme's style.

To turn it on: **Settings → Anvil-Tools → Base styles → Turn on**.

### Style your base tables

1. Open **Settings → Anvil-Tools → Base styles**.
2. Under **Header row**, set the column names' **Font**, **Size**, **Text color** and **Background**.
3. Under **Rows**, set the **Font**, **Size**, **Row height**, **Text color** and **Background** of every row.
4. Under **Every other row**, set a **Text color** or **Background** for the second row, the fourth, and so on. Stripes make a wide table easier to follow.

Each box takes any CSS value. A size or height that's just a number is in pixels, so `14` means 14 pixels; `1.1em` works too. Next to each color is a swatch showing it: select it to pick a color, or one of your [Colors](#colors). Typing a color repaints the swatch. Next to each font, select the font button to choose from your fonts, including those you imported with Import fonts.

Your bases look the same in a PDF export. A base embedded in an Anvil-Layouts block with its own **Tables** settings takes that block's header colors and line color instead.

![A base of the sample notes with a brown header row in Georgia and darker stripes on every other row](docs/base-styles.jpg)

### Take base styles to another vault

1. In **Settings → Anvil-Tools → Base styles**, select **Export** beside **Export and import base styles**. A file is saved in the `Exports` folder inside your Anvil folder.
2. In the other vault, put the file anywhere in the vault, select **Import…** there, and choose it.

Importing replaces the base styles there. If that vault has some already, it asks first.

## Export base views

Takes one view out of a base: saves it as a base of its own, or copies it as a code block to paste into a note. Handy when one big base has a view you want on its own, or inside a note.

To turn it on: **Settings → Anvil-Tools → Export base views → Turn on**.

The new base or code block shows just what the view shows. It has the view's filters, columns, sorting and sizes, with whatever else of the base's the view needs: the filters all its views share, and the formulas, summaries and display names it uses. The base it's from isn't changed, and later changes to one don't reach the other.

### Save a view as a new base

1. Open the base, and switch to the view.
2. Select the view's name at the top left of the base, and then **Save view as a new base**, at the end of the menu.

It's also under **More options** (the three dots), in the [Anvil sidebar](#the-anvil-sidebar), and a command: **Anvil-Tools: Save this base view as a new base**. To save a view without switching to it, select the arrow beside it in the menu of views first.

The new base is named after the view and saved beside the base it's from, then opened in a new tab. Nothing is replaced: if there's a base of that name already, the new one has a number after its name. You can choose another folder, or not to open it, in [settings](#export-base-views-settings).

You can also right-click a base in the file list and select **Save view as a new base…**, then choose the view.

### Copy a view into a note

1. Open the base, and switch to the view.
2. Select the view's name at the top left of the base, and then **Copy view as a code block**. The other places are the same as for saving; the command is **Anvil-Tools: Copy this base view as a code block**.
3. Paste it into a note.

The note shows the view where you pasted it. Everything it needs is in the note, as text, so it keeps working if the base is changed or deleted.

### Export a view of a base in a note

A base embedded in a note, or written in it as a code block, has the same menu: select its view's name, and then **Save view as a new base** or **Copy view as a code block**.

The commands and the Anvil sidebar work in a note too. They can't tell which base you mean, or which view it's showing, so you choose the view from a list, unless there's only one.

## Fold properties

Notes open with their properties folded, so the note itself is the first thing you see. You decide which notes fold: by folder, by tag, by property, or by the note's own choice.

To turn it on: **Settings → Anvil-Tools → Fold properties → Turn on**. With no other settings changed, every note that has properties opens folded, except notes made in the last minute.

Good to know:

- Unfold the panel and it stays open until you open that note again. Switching back to its tab doesn't fold it a second time.
- Obsidian remembers each note's fold. A note folded once still opens folded after you turn the tool off, until you unfold it.
- Notes with no properties are never touched.
- It works in Reading view, in Live Preview and in pop-out windows.

### Choose which notes fold

Use these settings to fold only some notes, or to leave some notes alone.

1. Open **Settings → Anvil-Tools → Fold properties**.
2. Pick **Fold in**: **Reading and editing**, **Reading view only** or **Editing view only**. This is the view a note opens in; switching views afterward changes nothing.
3. Under **By folder and tag**, fill in any of these, with commas between items:
   - **Only in these folders**: for example `Projects, Journal/2026`. Subfolders count too.
   - **Never in these folders**: for example `Templates`. Notes here always open unfolded, even inside a folder listed above.
   - **Only with these tags**: for example `recipe, character`. You can type tags with or without `#`. Nested tags count: `project` covers `project/active`.
   - **Never with these tags**: notes with one of these tags always open unfolded.
4. Under **By property**, fill in any of these:
   - **Only with these properties**: property names, such as `cover`. Add a value to match it too: `type: character` folds only notes whose `type` property says `character`.
   - **Never with these properties**: for example `status: draft` keeps drafts unfolded.
   - **Only with at least this many properties**: a note with only one or two properties can show them, while one with many folds.

Leave a box empty and it doesn't limit anything. Capitals don't matter in property names and values, and a property holding a list matches if any item in it does.

When settings disagree, the note's own choice (below) wins first, then the "never" settings, then the "only" settings. The [reference](docs/REFERENCE.md#fold-properties) lists the exact order.

### Let a note decide for itself

A single note can overrule every other setting.

1. Open the note, and add a property named `anv-fold-properties`.
2. Make it a checkbox, or type a value:
   - checked, `true` or `yes`: the note always opens folded.
   - unchecked, `false` or `no`: the note always opens unfolded.

For example, a note whose properties include:

```
anv-fold-properties: false
```

always opens with its properties showing.

You can rename this property under [Note properties](#note-properties) (**Fold**), or turn the whole idea off with **Let a note decide with a property**. Turn on [Hidden properties](#hidden-properties) to keep the `anv-fold-properties` row itself out of sight.

Every property an Anvil plugin reads starts with `anv-`, so it never mixes with your own. A vault that had Anvil-Tools before 1.11.0 keeps the older names, `fold-properties`, `default-view` and `locked`, so its notes work as before; change them in settings whenever you like.

### Keep new notes and layouts open

- **Leave new notes open** (on unless you change it): a note made in the last minute opens with its properties showing, so you can fill them in.
- **Leave notes with a layout open** (off unless you change it): notes that hold an [Anvil-Layouts](https://github.com/Aventhar/anvil-layouts) layout open with their properties showing.

## Hidden properties

Hides the properties you never need to look at, such as `cssclasses` or the ones other plugins read, without removing them from your notes. They stay in the note and keep working; only their rows are out of sight.

To turn it on: **Settings → Anvil-Tools → Hidden properties → Turn on**.

Hidden properties are hidden in Reading view and Live Preview. Source mode shows the note exactly as typed, hidden properties included.

### Hide properties you never look at

1. Open **Settings → Anvil-Tools → Hidden properties**.
2. In **Properties to hide**, type the property names with commas between them, for example `cssclasses, aliases`. Capitals don't matter.
3. Leave **Hide the properties other tools read** on to also hide `anv-fold-properties`, `anv-default-view` and `anv-locked`, the properties Fold properties and Note view read, while those tools are on.
4. Leave **Hide the panel when all its properties are hidden** on, and a note whose every property is hidden shows no properties panel at all.

With **Still show them in the Properties sidebar** on, the **Properties** view in the sidebar still lists every property, so you can edit a hidden one there.

### See hidden properties again

To edit a hidden property in the note itself:

1. Open the command palette and run **Anvil-Tools: Show or hide hidden properties**. You can also select **Show or hide hidden properties** in the tool's settings.
2. Hidden properties appear, faded.
3. Run the command again to hide them.

### Take hidden properties to another vault

1. In **Settings → Anvil-Tools → Hidden properties**, select **Export** beside **Export and import hidden properties**. A file of the names you hide is saved in the `Exports` folder inside your Anvil folder.
2. In the other vault, put the file anywhere in the vault, select **Import…** there, and choose it.

Importing adds the file's names to those hidden there. None is taken away.

## Import fonts

Brings font files into your vault, so they travel with it to every device. You can then use them in themes, CSS snippets, [Inline glyphs](#inline-glyphs) and [Anvil-Layouts](https://github.com/Aventhar/anvil-layouts). You can also pack fonts into a zip, a *font package*, to take to another vault.

To turn it on: **Settings → Anvil-Tools → Import fonts → Turn on**.

![The Import fonts settings: each imported family listed in its own font](docs/import-fonts.png)

### Import font files

1. Open **Settings → Anvil-Tools → Import fonts**, and select **Import fonts…**. You can also run **Anvil-Tools: Import fonts** from the command palette.
2. Choose one or more font files. Anvil-Tools takes `.woff2`, `.woff`, `.ttf` and `.otf` files.
3. A window shows each file with a sample in that font. Its **Family**, **Weight** and **Style** (**Upright** or **Italic**) are read from the font itself. Check them, and correct any that look wrong. Files of one family should share a family name, so bold and italic text finds them.
4. Select **Import**.

The fonts are saved in the `Fonts` folder inside your [Anvil folder](#files), and each family appears in the settings, drawn in its own font. To use one in a theme or CSS snippet, use its family name.

### Fix a font's name, weight or style

1. In **Settings → Anvil-Tools → Import fonts**, find the family, and select its pencil (**Edit**).
2. Correct the **Family**, **Weight** or **Style** of each file. **Guess again** fills them in from the file names, if those are more helpful.
3. Select **Save**.

When you rename a family, the other Anvil plugins are told its new name.

### Delete a font

1. Find the family in the tool's settings, and select its trash can (**Delete**).
2. Confirm. Its files go wherever your deleted files go, as set in **Settings → Files and links → Deleted files**. Anything using the font falls back to another font.

### Take fonts to another vault

To pack fonts:

1. Select **Export…** beside **Export and import fonts** in the tool's settings, or run **Anvil-Tools: Export fonts**.
2. Turn on the switch beside each family you want to take. A font whose license says it must not be passed on starts off, with a warning. Check its license before you include it.
3. Select **Export**. The zip is saved in the `Exports` folder inside your Anvil folder.

To bring them into the other vault:

1. Turn on Import fonts in that vault, and select **Import…** beside **Export and import fonts**, or run **Anvil-Tools: Import font package**.
2. Choose the zip. A zip of plain font files works too.

Fonts the vault already has are skipped. A different font under a name already in use is left out and reported, never written over.

## Inline glyphs

Shows short text you type as a glyph. A glyph can be a character from a font (such as a symbol from a game's icon font), an emoji, one of Obsidian's built-in icons, a picture from your vault, or the text itself in a bold color. Use it for game rules, ratings, status markers and more.

Your note keeps the plain text you typed, so it still reads well without the plugin, in search and in other apps.

To turn it on: **Settings → Anvil-Tools → Inline glyphs → Turn on**.

![The Inline glyphs settings: each glyph's text, what it shows, and a preview](docs/glyph-list.png)

Glyphs show in Reading view and Live Preview. Where the cursor touches one, you see the text as typed, so you can edit it. Text inside code, math, links, tags and web addresses is left as typed, and so is Source mode.

![Live Preview with the cursor on :two-actions:, which shows as typed while the other glyphs are drawn](docs/live-preview.jpg)

### Make a glyph

1. Open **Settings → Anvil-Tools → Inline glyphs**, and select **New inline glyph…**. You can also run **Anvil-Tools: New inline glyph** from the command palette.
2. In **Text to match**, type the text exactly as you'll type it in notes, capitals included, such as `[2]`, `:sword:` or `TODO`.
3. Pick what it shows in **Show**:
   - **A character**: a character from a font. Choose the **Font** first, then select **Pick…** beside **Character**. You can also type or paste the character, or its code, such as `U+E001`.
   - **An emoji**: select **Pick…**, or paste an emoji in. Emoji are drawn in your device's own emoji style.
   - **An icon**: select **Choose…** to pick one of the icons Obsidian comes with.
   - **A picture**: select **Choose…** to pick an SVG, PNG, JPEG, GIF, WebP, AVIF or BMP file from your vault.
   - **The text itself, restyled**: the text stays the same, in the font, color and background you choose.
4. Set its style (see [Style a glyph](#style-a-glyph)). The preview at the top of the window shows the result.
5. Select **Add**.

For example, with **Text to match** set to `[2]` and **Show** set to a two-action symbol from a game's icon font, the note says `[2]` and you see the symbol.

### Use the glyph picker

The glyph picker lets you browse instead of looking up codes. It opens when you select **Pick…** or **Choose…** while adding a glyph.

![The glyph picker showing every character in an icon font, with the selected symbol named [one-action]](docs/glyph-picker.png)

It has four tabs:

- **Font character**: every character in the font. The font is shown at the top; select **Change…** to browse another. Use the filter to show **Private use** (where icon fonts keep their symbols), **Symbols** or **Letters and more**, and search by name or by code, such as `E902`. Names come from the font itself.
- **Emoji**: emoji by group, searchable by name, such as `fire` or `thumbs up`. The colored swatch sets the skin tone, and the picker remembers it.
- **Icon**: Obsidian's icons, including icons other plugins add. Search by name.
- **Picture**: the pictures in the `Vectors` and `Raster` folders inside your Anvil folder. Select **Change…** to browse another folder. Each subfolder, such as an [imported icon library](#import-an-icon-library), is a set you can pick from the list, or search across all of them.

Select a square to use it. The **Size** slider makes the squares bigger or smaller. The picker remembers its size, folder and filters on this device.

The picker can read fonts you imported with [Import fonts](#import-fonts), fonts your theme or CSS snippets load, and, on a computer, the fonts installed on it. If it can't find a font's file, you can't browse it, but you can still type a character's code.

### Style a glyph

These are in the same window, under **Show**:

- **Font**: for a character or restyled text. Select **Choose…**. You can pick Obsidian's own **Text font**, **Interface font** or **Monospace font** (so a glyph follows your font settings), a font you imported, a font loaded in Obsidian, or type any font name. On a computer, **Show my computer's fonts…** adds the fonts installed on it. The reset button beside it goes back to the note's font.
- **Color**: the glyph's color. For a picture, the color paints its shape: the parts that aren't see-through take the color. That suits icons with a transparent background. A JPEG or BMP has no see-through parts, so leave **Color** unset to show the picture as it is. Emoji keep their own colors.
- **Background**: a color behind the glyph.
- **Bold** and **Italic**: for a character or restyled text.
- **Size**: compared with the text around it.

The reset button beside **Color** and **Background** unsets them.

### Keep the text or replace it

For a character or an emoji, you can turn on **Replace as you type**. Then typing the text writes the character or emoji itself into your note in its place.

Leave it off, and the note keeps the text you typed and only shows the glyph. That's usually better: the note still reads well without Anvil-Tools.

### Edit or delete a glyph

Your glyphs are listed in the tool's settings, each with its text, what it shows, and a preview.

- To change one, select its pencil (**Edit**), make your changes, and select **Save**.
- To remove one, select its trash can (**Delete**) and confirm. Notes keep the text as typed, and it's no longer shown as a glyph. Characters already written into notes by **Replace as you type** stay there, without their style.

### Import an icon library

Many icon sets can be downloaded as a zip of pictures. You can bring one into your vault in one step.

1. Download the icon set's zip from its website.
2. In **Settings → Anvil-Tools → Inline glyphs**, select **Import icon library…**, and choose the zip.
3. It's unpacked into a folder of its own inside your Anvil folder, with its license and readme beside it: in `Vectors` for SVG files, in `Raster` for PNG and other pictures. A set that has both keeps only its SVG files, since they're usually the same icons.
4. Its pictures are now on the glyph picker's **Picture** tab.

Check an icon set's license before you share a vault that uses it. Some ask to be credited.

### Take glyphs to another vault

1. In **Settings → Anvil-Tools → Inline glyphs**, select **Export** beside **Export and import inline glyphs**. Every glyph is saved to a file in the `Exports` folder inside your Anvil folder.
2. In the other vault, put the file anywhere in the vault, select **Import…** there, and choose it.

Importing adds the file's glyphs. A glyph that's there already is skipped. One whose text another glyph there already uses is left out, so that vault's glyph keeps working, and the notice names it. Pictures and fonts aren't in the file: bring pictures with [Import icon library](#import-an-icon-library), and fonts with a [font package](#take-fonts-to-another-vault).

## Note styles

Styles you make and name, for notes that don't have an Anvil-Layouts layout: the
background behind the note, or a picture; a page with paper, a border and a shadow;
the text, headings, quotes, code, lists and tables; and the properties at the top.
Anything a style leaves empty keeps your theme's style.

To turn it on: **Settings → Anvil-Tools → Note styles → Turn on**.

![The Harbor Ledger in the sample style Parchment: warm paper on a page with a border, brown headings with a rule under them, a shaded quote, and a table in the style's colors](docs/note-style.jpg)

### Make a style

1. Open a note to try it on.
2. Select **New note style…** in Note styles' settings, or run **Anvil-Tools: New note style**.
3. Give it a name (any but `none`, which a note's property keeps for the theme's own style), then open a group and set what you like:
   - **Background**: a color, and a picture from your vault that stays put as the note
     scrolls. **Picture fade** blends it toward the color so the text stays easy to read.
   - **Page**: the paper the note is written on, its border's color, width and style
     (solid, double, dashed and more), its corners, padding, shadow, and how wide it is.
   - **Text**: the font, size, line height and color, and the color of faint text, links,
     bold, italic, highlights and tags.
   - **Headings**: every heading's font, color and weight, a line under the first two
     levels, the note's title, and each level's size and color.
   - **Quotes, code and lines**, **Lists**, **Tables** (with stripes for every other row)
     and **Properties** (their background, a border, corners, padding, heading, names,
     values, font and size).
4. Each change shows at once on the note in front. **Save** keeps the style; **Cancel**
   puts the note back as it was. **Clear all** empties every field. Closing the window
   with changes not saved asks first.

To change a style later, select the pencil beside it in settings (beside it are also
**Duplicate**, **Export** and **Delete**), or run **Anvil-Tools:
Edit this note's style** on a note that has it. Renaming a style updates the rules and
the notes that name it.

### Give notes a style

A note gets the first of these that applies:

1. **Its own property**, `anv-note-style`, naming a style. `none` keeps the theme's style
   whatever the rules say. Run **Anvil-Tools: Choose this note's style** to set it, or use
   **Choose…** in the Anvil sidebar.
2. **By tag**: one line each in settings, a tag, a colon and a style, such as
   `#recipe: Kitchen`. A tag covers its nested tags.
3. **By folder**: one line each, such as `History: Parchment`.
4. **Default style**: for every other note.

With **Leave notes with a layout alone** on (the default), a note holding an Anvil-Layouts
layout keeps its layout's style unless its own property names a style. The property's name
can be changed under [Note properties](#note-properties) (**Note style**).

### Share styles

Select the download button (**Export**) beside a style, or **Export** beside **Export and
import note styles** for all of them, to write the styles to a file in your Anvil folder's
`Exports` folder. In another vault, select **Import…** and choose that file. An imported
style whose name you already use comes in as "Name (imported)", so none of yours is
replaced, and one you have already is skipped. Files exported by earlier versions import too. A style's picture is named by its place in the vault: copy the
picture too.

## Note view

Opens each note in the view that suits it. Reference notes, recipes or a finished archive can open in Reading view; drafts open ready to edit. You can also lock a finished note so you can't edit it by accident.

To turn it on: **Settings → Anvil-Tools → Note view → Turn on**.

Note view acts as a note opens. If you switch views yourself, the note stays where you put it until you open it again. A note made in the last minute stays in the view it opened in, ready to write in, unless you turn off **Leave new notes alone**.

### Open notes in the right view by folder or tag

1. Open **Settings → Anvil-Tools → Note view**.
2. Under **By folder and tag**, fill in any of these, with commas between items:
   - **Reading view in these folders**: for example `Reference, Archive`.
   - **Reading view with these tags**: for example `recipe`. Nested tags count: `recipe` covers `recipe/dessert`.
   - **Editing view in these folders**: for example `Reference/Drafts`.
   - **Editing view with these tags**: for example `draft`.

Subfolders count too. The Editing settings win over the Reading ones, so a `Drafts` folder inside a Reading folder still opens for editing.

### Let a note choose its view

1. Open the note, and add a property named `anv-default-view`.
2. Give it one of these values: `reading`, `editing`, `source` or `live preview`.

For example:

```
anv-default-view: reading
```

The note opens that way, whatever the folder and tag settings say. You can rename the property under [Note properties](#note-properties) (**View**), or turn this off with **Let a note decide with a property**.

### Lock a finished note

A locked note opens in Reading view, and if you switch it to editing, it switches straight back.

To lock a note:

1. Open the note.
2. Run **Anvil-Tools: Lock this note** from the command palette.

This adds the property `anv-locked: true` to the note. You can also add that property yourself; the value `yes` works too.

In a vault that had Anvil-Tools before 1.11.0, the properties are still named `default-view` and `locked` until you rename them in settings.

To edit a locked note for a while, run **Anvil-Tools: Unlock this note until it's closed**. You can edit it until its tab shows another note or closes. To unlock it for good, run **Anvil-Tools: Delete this note's lock**.

A lock guards against slips. It doesn't protect the file: other plugins, sync or another app can still change it. The lock setting is **Lock notes with a property**; the property's name is under [Note properties](#note-properties) (**Lock**).

## Property links

Shows links, bold and italics in your properties the way they look in a note. Obsidian draws a link in a property only when the link is the whole value. With any other text beside it, such as `[[Acrobatics]] +14`, or with two links in one value, you see the code. This tool shows *Acrobatics* +14 instead, with a link that works.

To turn it on: **Settings → Anvil-Tools → Property links → Turn on**.

### See links in properties and bases

Once it's on, there's nothing to set up. It works on text and list properties in two places, each with a switch of its own:

- **In bases**: every base's table, cards and list, formulas included.
- **In notes' properties**: the properties at the top of a note, and the **Properties** view in the sidebar.

It shows wikilinks, web links, **bold**, *italics*, ~~strikethrough~~, highlights and code. With [Inline glyphs](#inline-glyphs) on, your glyphs show too. Select a link to open it, hold Command (Ctrl on Windows and Linux) to open it in a new tab, or right-click it for its menu.

Headings, lists, tables and embeds in a property still show as typed.

### Edit a value

Select a value anywhere but on a link, and it's shown as typed, ready to edit. When you leave it, its links are drawn again. Your notes keep exactly what you type.


## Spelling list

*Desktop only.*

Obsidian keeps the words you add to its spell checker (**Add to dictionary**) on one device, not in your vault. Spelling list keeps those words in a note in your vault, so they go wherever the vault goes: to your other computers by Sync, and into backups.

To turn it on: **Settings → Anvil-Tools → Spelling list → Turn on**.

### Keep your dictionary words in a note

1. Turn the tool on. Leave **Keep in step automatically** on.
2. When the spell checker underlines a word you know is right, right-click it and select **Add to dictionary**, as usual.
3. Within half a minute, or as soon as you come back to the window, the word is written to the spelling list.
4. To see the list, run **Anvil-Tools: Open the spelling list**.

The note is called `word-list`, in the `Dictionary` folder inside your Anvil folder, unless you change it. It's made the first time it's needed, with one word per line as a list.

On another computer with the same vault, turn the tool on there too. Words added to the note on one computer are added to the dictionary on the other.

### Add and remove words in the note

You can edit the spelling list like any note.

- Add a word to the list, and it's added to the dictionary.
- Delete a word from the list, and it leaves the dictionary on every computer.

If the list loses more than 20 words at once, for example if it was emptied by accident, those words are kept and written back, with a notice. To remove many words, delete a few at a time.

Before the note changes, its old text is saved as a backup in the `Backups` folder inside your Anvil folder, as `word-list-bak01`, then `word-list-bak02` and so on. **Backups to keep** sets how many (5 unless you change it).

If you turn off **Keep in step automatically**, nothing happens until you ask. Then use:

- **Save the dictionary to the spelling list**: writes the dictionary's words to the note, replacing its list.
- **Add the spelling list's words to the dictionary**: adds the note's words to the dictionary. Deletes nothing.

Both are buttons in the tool's settings, and commands in the palette. **Anvil-Tools: Sync the spelling list and the dictionary** does what the automatic setting does, once, and tells you what changed.

### Move or rename the spelling list

1. Under **The note** in the tool's settings, change **Folder** or **Note name**.
2. When you choose a folder, or leave the name's box or press Enter, the note moves there, and its backups are renamed to match.

If a note already exists at the new place, nothing is written over: that note becomes the spelling list, its words are merged with the dictionary, and the old one stays where it was.

### Take words to another vault

1. In **Settings → Anvil-Tools → Spelling list**, select **Export** beside **Export and import spelling list**. The dictionary's words are saved to a file in the `Exports` folder inside your Anvil folder.
2. In the other vault, put the file anywhere in the vault, select **Import…** there, and choose it.

Importing adds the file's words to the dictionary and the spelling list. None is taken away.

## Tab tidy

One tab per note. Open a note that's already open in another tab, from a link, a search, the file list or **Open in new tab**, and you're taken to that tab instead of getting a second one.

To turn it on: **Settings → Anvil-Tools → Tab tidy → Turn on**.

### Open each note in one tab

With Tab tidy on, when you open a note that's already open:

- A new or empty tab closes.
- A tab that was showing another note goes back to it.
- A link to a heading or block scrolls the existing tab to that spot.

It works for notes, canvases, PDFs and other files, and in pop-out windows too. The sidebars are left alone.

**Allow the same note in a split** is on unless you change it: a note can be open once in each group of tabs, so **Split right** can show a note beside itself. Turn it off to keep each note in one tab in all.

### Close the duplicates you already have

Tabs already open when Obsidian starts are left as they are. To tidy them:

1. Run **Anvil-Tools: Close duplicate tabs**, or select **Close duplicate tabs** in the tool's settings.
2. Every tab showing a note another tab shows is closed. The tab you're in is kept.

## Trash manager

When you delete a file, Obsidian can move it to a hidden `.trash` folder in your vault. Obsidian doesn't show that folder. Trash manager does, and lets you put files back or empty it.

To turn it on: **Settings → Anvil-Tools → Trash manager → Turn on**.

This tool is for when **Settings → Files and links → Deleted files** is set to **Move to Obsidian trash**. If deleted files go to your system's trash instead, Trash manager says so, and only shows what was put in `.trash` earlier.

### See and restore deleted files

1. Run **Anvil-Tools: Open Obsidian's trash**, or select **Open trash…** in the tool's settings.
2. The **Obsidian's trash** window lists everything in the trash: its name, where it came from, when it was deleted, and its size.
3. Beside each item:
   - The first button (its tooltip says **Restore to** and the folder) puts it back where it came from, making the folder again if it's gone.
   - **Restore to…** lets you pick a folder.
   - **Delete for good** deletes it, after asking.

A restore never writes over a file. If the name is taken, the restored file gets a number, such as `Note 2.md`.

Obsidian doesn't record where a deleted file came from, so Trash manager notes each deletion while it's on. For items that were in the trash before you turned it on, it says "Where it came from isn't known" and restores them to the top of your vault unless you pick a folder.

### Empty the trash

- To empty it now, select **Empty trash** at the bottom of the **Obsidian's trash** window, **Empty trash…** in settings, or run **Anvil-Tools: Empty Obsidian's trash**. You're asked first. Emptied items can't be restored.
- To empty it automatically, set **Empty automatically after** to a number of days. Items older than that are deleted for good. 0, the starting value, never empties it. For items that were in the trash before the tool was on, the days count from when it first saw them.

## Vault backup

*Desktop only.*

Saves your whole vault as a zip file in a folder outside the vault: notes, attachments, hidden folders and, unless you leave them out, Obsidian's settings, plugins and themes. Unzip a backup to get your vault back exactly as it was.

To turn it on: **Settings → Anvil-Tools → Vault backup → Turn on**.

### Make a backup now

1. Select **Back up now** in the tool's settings, or run **Anvil-Tools: Back up the vault now**.
2. A notice shows the progress, then how many files were saved, the backup's size and where it went.

Backups are named after the vault and the time, such as `My vault 2026-12-15 1430.zip`, so they sort by date. **Last backup** in the settings shows when the last one on this computer was made.

To open the backup folder, select **Show** beside **Backup folder**, or run **Anvil-Tools: Show vault backups**.

By default, backups go in the folder that holds your vault's folder. To change that, select **Choose…** beside **Backup folder**. **Use the vault's folder** goes back to the default. The backup folder is set for each computer separately, since each has its own folders.

### Back up on a schedule

1. Set **Back up automatically** to **When Obsidian starts**, **Once a day** or **Every 6 hours**. **On demand**, the starting value, only backs up when you ask.
2. Set **Backups to keep** (3 unless you change it). When there are more, the oldest backups of this vault go to your system's trash. Other files in the folder are never touched.

Scheduled backups happen while Obsidian is open. A scheduled backup is skipped when nothing in the vault has changed since the last one.

### Choose what goes in a backup

- **Include Obsidian's settings** (on): includes your settings, hotkeys, plugins, themes and snippets, so a restored vault is set up as it was.
- **Leave out Obsidian's trash** (on): leaves out the `.trash` folder.
- **Leave out these folders**: folder paths, with commas between them, such as a folder of large videos you keep elsewhere too. Their subfolders are left out as well.

The backup folder is never backed up into itself.

### Restore from a backup

1. Close Obsidian.
2. Unzip the backup you want into a new, empty folder. It holds your vault's files as they were.
3. In Obsidian, open that folder as a vault. Or, to replace your vault, move the unzipped files to where your vault lives.

A backup is written under a temporary name and only given its final name when it's complete, so a backup that was interrupted never looks complete.

## The Anvil sidebar

The Anvil sidebar is one panel in Obsidian's right sidebar, shared by every Anvil plugin
you have installed. It follows the note you're reading and shows what each plugin can do
with it, one section each:

- **Landmarks** (Anvil-Landmarks): the scene in the note: its views, layers and overlays
  (with settings each view can have its own), measuring, study, tours and landmarks.
- **Layouts** (Anvil-Layouts): which layout the note uses, with **Edit layout**,
  **Fill in…**, and the layout's settings, to change a block's style right there.
- **Tools (note)** (Anvil-Tools): the note's properties folded or not, hidden properties,
  Note view's lock, the inline glyphs the note uses, its note style, and its bases' views.
  With a base in front, the view it shows.
- **Tools (vault)** (Anvil-Tools): the last backup with **Back up now**, the trash and the
  spelling list.

![A note with a map window and a gazetteer layout, and the Anvil sidebar beside it: Layouts with the layout the note uses, Landmarks and Chronicles folded, Tools (note) with its properties, hidden properties, lock and glyphs, and Tools (vault) with the last backup, the trash and the spelling list](docs/anvil-sidebar.jpg)

*The Anvil sidebar with all three plugins installed. Landmarks is folded here; select its heading to open it.*

To open it, select the anvil button in the left ribbon, or run **Show Anvil sidebar**
from the command palette, or select the anvil tab at the top of the right sidebar. A section with nothing for the note you're reading says so under its heading.
Select a section's heading to fold or unfold it; the panel remembers which are folded. The gear at the right of a heading opens that plugin's settings.

Each row in **Tools (note)** and **Tools (vault)** shows only while its tool is on:

| Row | Tool | What you can do |
|---|---|---|
| **Properties** | Fold properties | See whether the note's properties are folded, and why they fold or not when it opens; **Fold** or **Unfold** them now. The row follows along when you fold them in the note. |
| **Hidden properties** | Hidden properties | **Show hidden properties**, or **Hide them again**. |
| **Note view** | Note view, with **Lock notes with a property** on | **Lock** the note, or **Unlock until closed** and **Delete lock**. |
| **Inline glyphs** | Inline glyphs | See which of your glyphs the note uses, and how often. Select one to change it. |
| **Note style** | Note styles | See the note's style and why it has it; **Choose…** another, or **Edit** it. |
| **Base view** or **Bases in this note** | Export base views | For a base: see the view it shows, and **Save as a new base** or **Copy as a code block**. For a note with bases in it: the same, choosing the view from a list. |
| **Vault backup** | Vault backup (Desktop only) | See when the last backup was, **Back up now**, **Show backups**. |
| **Trash** | Trash manager | See how many items are in the trash, and **Open…** it. |
| **Spelling list** | Spelling list (Desktop only) | **Open** the spelling list. |

The time of the last backup is updated every minute, and the trash is counted again
whenever files are deleted or brought back.

## Settings

**Settings → Anvil-Tools** lists the tools first, grouped by what they're for:

- **Styling notes**: Note styles, Base styles, Inline glyphs, Import fonts.
- **Properties**: Export base views, Fold properties, Hidden properties, Property links.
- **Opening notes**: Note view, Tab tidy.
- **Vault care**: Vault backup, Trash manager, Spelling list.

Then, under **Shared settings**, come **Colors**, **Note properties**, **Samples** and **Files**, as in every Anvil plugin.

Each tool has a box of its own, folded to its name when you open the settings. Select the name to open it, and again to fold it. **On** beside a name means the tool is on. To find a setting wherever it is, use **Search settings…**: choosing a result opens its box.

In each tool's box there's a **Turn on** switch (off to start with). Its other settings appear while it's on: its buttons first, then its settings and what it holds, and last, for a tool whose setup you can take to another vault, an **Export and import** row with **Export** and **Import…**. Buttons run the same actions as the tool's [commands](#commands). Rows of things you made end in icons: a pencil (**Edit**), **Duplicate**, a download arrow (**Export**) and a trash can (**Delete**, which asks first).

A box that names a file, a folder or a property's name is taken when you leave it or press Enter, not as you type.

### Note styles settings

See [Note styles](#note-styles).

| Setting | What it does | Default |
|---|---|---|
| **New note style…** | Button: make a style and name it. | |
| Your styles | Each style, with **Edit**, **Duplicate**, **Export** and **Delete**. | |
| *Which notes* | | |
| **Default style** | The style of every note no property or rule gives one. | None |
| **By tag** | One line each: `#tag: Style`. | Empty |
| **By folder** | One line each: `Folder: Style`. | Empty |
| **Leave notes with a layout alone** | A note holding an Anvil-Layouts layout keeps its layout's style. | On |
| **Export and import note styles** | **Export** writes every style to a file in `Exports`; **Import…** adds the styles in one. | |

### Base styles settings

See [Base styles](#base-styles).

| Setting | What it does |
|---|---|
| *Header row*, *Rows*, *Every other row* | Font, size, colors and row height, each any CSS value. Each color has a swatch beside it to pick one. |
| **Export and import base styles** | **Export** writes them to a file in `Exports`; **Import…** replaces them with a file's, after asking. |

### Inline glyphs settings

See [Inline glyphs](#inline-glyphs).

| Setting | What it does |
|---|---|
| **New inline glyph…** | Button: make a new glyph. |
| **Import icon library…** | Button: unpack a zip of pictures into your Anvil folder. |
| Your glyphs | Each glyph's text, what it shows and a preview, with **Edit** and **Delete**. |
| **Export and import inline glyphs** | **Export** writes every glyph to a file in `Exports`; **Import…** adds the glyphs in one. |

### Import fonts settings

See [Import fonts](#import-fonts).

| Setting | What it does |
|---|---|
| **Import fonts…** | Button: choose font files to import. |
| Your fonts | Each family, drawn in its own font, with **Edit** and **Delete**. |
| **Export and import fonts** | **Export…** packs the families you choose into a zip; **Import…** brings in a zip made by Export fonts, or any zip of font files. |

### Export base views settings

See [Export base views](#export-base-views).

| Setting | What it does | Default |
|---|---|---|
| **Folder for new bases** | Where a view saved as a new base goes. | Empty (beside the base or note it's from) |
| **Open a new base once it's saved** | Opens it in a new tab. | On |

### Fold properties settings

See [Fold properties](#fold-properties).

| Setting | What it does | Default |
|---|---|---|
| **Fold in** | Which view a note must open in to fold: **Reading and editing**, **Reading view only** or **Editing view only**. | Reading and editing |
| *By folder and tag* | | |
| **Only in these folders** | Fold only notes in these folders and their subfolders. | Empty (everywhere) |
| **Never in these folders** | Notes here always open unfolded. | Empty |
| **Only with these tags** | Fold only notes with one of these tags. | Empty (any note) |
| **Never with these tags** | Notes with one of these tags always open unfolded. | Empty |
| *By property* | | |
| **Only with these properties** | Fold only notes with one of these properties, as `name` or `name: value`. | Empty (any note) |
| **Never with these properties** | Notes with one of these always open unfolded. | Empty |
| **Only with at least this many properties** | Notes with fewer properties stay unfolded. | 1 |
| *By the note itself* | | |
| **Let a note decide with a property** | A note's own property overrules every other setting. Its name is under [Note properties](#note-properties). | On |
| **Leave new notes open** | A note made in the last minute opens unfolded. | On |
| **Leave notes with a layout open** | Notes with an Anvil-Layouts layout open unfolded. | Off |
| **Export and import fold rules** | **Export** writes the folders, tags and properties above to a file in `Exports`; **Import…** adds those in one, taking none away. | |

### Hidden properties settings

See [Hidden properties](#hidden-properties).

| Setting | What it does | Default |
|---|---|---|
| **Show or hide hidden properties** | Button: shows hidden properties, faded, until you press it again. | |
| **Properties to hide** | Property names to hide, with commas between them. | Empty |
| **Hide the properties other tools read** | Also hides the properties Fold properties and Note view read (`anv-fold-properties`, `anv-default-view` and `anv-locked`, unless renamed) while they're on. | On |
| **Still show them in the Properties sidebar** | The sidebar's Properties view still shows every property. | On |
| **Hide the panel when all its properties are hidden** | A note with nothing left to show has no properties panel. | On |
| **Export and import hidden properties** | **Export** writes the names you hide to a file in `Exports`; **Import…** adds the names in one. | |

### Property links settings

See [Property links](#property-links).

| Setting | What it does | Default |
|---|---|---|
| **In bases** | Draws links and formatting in every base's table, cards and list. | On |
| **In notes' properties** | Draws them in the properties at the top of a note, and in the Properties sidebar. | On |

### Note view settings

See [Note view](#note-view).

| Setting | What it does | Default |
|---|---|---|
| *By folder and tag* | | |
| **Reading view in these folders** | Notes here open in Reading view. | Empty |
| **Reading view with these tags** | Notes with these tags open in Reading view. | Empty |
| **Editing view in these folders** | Notes here open for editing. Wins over the Reading settings. | Empty |
| **Editing view with these tags** | Notes with these tags open for editing. | Empty |
| *By the note itself* | | |
| **Let a note decide with a property** | A note's own property chooses its view, whatever the other settings say. | On |
| **Lock notes with a property** | A note whose lock property is true stays in Reading view. | On |
| **Leave new notes alone** | A note made in the last minute stays in the view it opened in. | On |
| **Export and import note view rules** | **Export** writes the folders and tags above to a file in `Exports`; **Import…** adds those in one, taking none away. | |

The two properties' names are under [Note properties](#note-properties) (**View** and **Lock**).

### Tab tidy settings

See [Tab tidy](#tab-tidy).

| Setting | What it does | Default |
|---|---|---|
| **Close duplicate tabs** | Button: closes tabs showing a note another tab shows. | |
| **Allow the same note in a split** | A note can be open once in each group of tabs. | On |

### Vault backup settings

*Desktop only.* See [Vault backup](#vault-backup).

| Setting | What it does | Default |
|---|---|---|
| **Backup folder** | Where backups go, on this computer. **Choose…**, **Use the vault's folder** and **Show**. | The folder your vault is in |
| **Last backup** | When the last backup on this computer was made. | |
| **Back up now** | Button: makes a backup at once. | |
| **Back up automatically** | **On demand**, **When Obsidian starts**, **Once a day** or **Every 6 hours**. | On demand |
| **Backups to keep** | How many backups of this vault to keep, 1 to 99. | 3 |
| **Include Obsidian's settings** | Back up settings, hotkeys, plugins, themes and snippets. | On |
| **Leave out Obsidian's trash** | Leave the `.trash` folder out. | On |
| **Leave out these folders** | Folders to leave out, with commas between them. | Empty |

### Trash manager settings

See [Trash manager](#trash-manager).

| Setting | What it does | Default |
|---|---|---|
| **Open trash…** | Button: see what's in the trash, and restore or delete it. | |
| **Empty trash…** | Button: deletes everything in the trash for good, after asking. | |
| **Empty automatically after** | Days an item stays in the trash before it's deleted for good, up to 3650. 0 never empties it. | 0 |

### Spelling list settings

*Desktop only.* See [Spelling list](#spelling-list).

| Setting | What it does | Default |
|---|---|---|
| **Save the dictionary to the spelling list** | Button: writes the dictionary's words to the note, replacing its list. | |
| **Add the spelling list's words to the dictionary** | Button: adds the note's words to the dictionary. | |
| **Keep in step automatically** | Keeps the dictionary and the note matching without you asking. | On |
| *The note* | | |
| **Folder** | The folder the spelling list is kept in. | `Dictionary` inside the Anvil folder |
| **Note name** | The spelling list's name. | `word-list` |
| **Backups to keep** | How many earlier versions of the note to keep, 0 to 99. | 5 |
| **Export and import spelling list** | **Export** writes the dictionary's words to a file in `Exports`; **Import…** adds the words in one. | |

### Colors

The named colors every Anvil plugin's color pickers offer, the same list in each plugin's settings. Rename, recolor or delete a color in place, or add one with **+**. **Export and import colors** takes the palette to another vault; colors you have already are skipped. Changing a color here changes it everywhere it's used. Deleting one changes nothing that uses it: each keeps the color it had, and Anvil-Tools writes that color into its base styles, note styles and glyphs in place of the deleted one.

### Note properties

The properties the tools read from a note. A box is empty, with the default name in gray, until you give the property a name of its own; empty it again for the default. Each name is taken when you leave its box or press Enter.

| Setting | What it does | Default |
|---|---|---|
| **Prefix** | What the properties the tools own start with, as in every Anvil plugin. Left empty, it's `anv-`. A property named with the old prefix takes the new one; one you named yourself keeps its name. | `anv-` |
| **Note style** | A note's own style, by name. Shown while Note styles is on. | `anv-note-style` |
| **Fold** | Folds a note's properties, or opens them. Shown while Fold properties is on. | `anv-fold-properties` |
| **View** | The view a note opens in. Shown while Note view is on. | `anv-default-view` |
| **Lock** | Keeps a note in Reading view. Shown while Note view is on. | `anv-locked` |

Renaming a property, by its prefix or by its own name, doesn't leave notes behind: a note that uses a name it had still works, for as long as any note uses that name. The command **Anvil-Tools: Rename old tool properties** gives those notes, and your bases, the names in use. It asks first, and lists what it will rename. A name another property has, or one with spaces, quotes or `: # [ ] { } ,`, isn't taken, and the row says why.

### Samples

**Install samples** (**Install…**) writes a few notes from the Reach, a made-up campaign setting, into a folder you choose, by default `Samples/Tools` in your Anvil folder. Each shows a tool, and says which to turn on:

- **The Harbor Ledger**: a harbormaster's ledger in the sample style Parchment, named by its own property.
- **Corin of Greyford**: a character's actions, with action symbols such as `:two-actions:`, colored icons such as `:shield:` and status badges such as `:ready:`, all shown as glyphs.
- **Who's who in the Reach**: a base listing the samples, to try base styles on.
- **Edda Voss**, **Rumors at the Gull and Lantern** and **The Harbor Charter**: notes whose own properties fold them, open them in Reading view, or lock them.

Installing adds the note style Parchment and the twelve glyphs to your settings, unless you have a style of that name or glyphs for that text already. Nothing is replaced: a file already in the folder is kept. The notes use your property names as they are when you install them. Delete the folder, the style and the glyphs when you're done with them.

### Files

| Setting | What it does | Default |
|---|---|---|
| **Anvil folder** | Where the files the tools make are kept, each kind in its own folder inside it: `Backups`, `Dictionary`, `Exports`, `Fonts`, `Palettes`, `Raster`, `Samples`, `Vectors`. Changing it moves them, the colors and Anvil-Tools' samples too. Files you put elsewhere stay there. The other Anvil plugins use this folder too. | `Anvil` |

## Commands

Open the command palette (Ctrl+P, or Cmd+P on a Mac) and type `Anvil-Tools` to see these. A tool's commands only appear while that tool is on. You can give any of them a hotkey in **Settings → Hotkeys**.

| Tool | Command | What it does |
|---|---|---|
| Any | Anvil-Tools: Rename old tool properties | Gives notes and bases that use a name one of the tools' properties had the name in use. Asks first. Always there. |
| Fold properties | Anvil-Tools: Export fold rules | Saves the folders, tags and properties that decide folding to a file for another vault. |
| Fold properties | Anvil-Tools: Import fold rules | Adds the rules in an exported file. |
| Base styles | Anvil-Tools: Export base styles | Saves your base styles to a file for another vault. |
| Base styles | Anvil-Tools: Import base styles | Replaces your base styles with a file's, after asking. |
| Export base views | Anvil-Tools: Save this base view as a new base | Saves the view you're looking at as a base of its own. |
| Export base views | Anvil-Tools: Copy this base view as a code block | Copies the view you're looking at, to paste into a note. |
| Hidden properties | Anvil-Tools: Show or hide hidden properties | Shows hidden properties, faded, or hides them again. |
| Hidden properties | Anvil-Tools: Export hidden properties | Saves the names you hide to a file. |
| Hidden properties | Anvil-Tools: Import hidden properties | Adds the names in an exported file. |
| Import fonts | Anvil-Tools: Import fonts | Choose font files to import. |
| Import fonts | Anvil-Tools: Import font package | Bring in a zip of fonts. |
| Import fonts | Anvil-Tools: Export fonts | Pack fonts into a zip for another vault. |
| Inline glyphs | Anvil-Tools: New inline glyph | Opens the **New inline glyph** window. |
| Inline glyphs | Anvil-Tools: Import icon library | Unpack a zip of pictures into your Anvil folder. |
| Inline glyphs | Anvil-Tools: Export inline glyphs | Saves every glyph to a file for another vault. |
| Inline glyphs | Anvil-Tools: Import inline glyphs | Adds the glyphs in an exported file. |
| Note styles | Anvil-Tools: Choose this note's style | Names a style in the note's property, or takes it off. |
| Note styles | Anvil-Tools: Edit this note's style | Opens the style the note has, to change it. |
| Note styles | Anvil-Tools: New note style | Opens a new style's window. |
| Note styles | Anvil-Tools: Export note styles | Saves every note style to a file for another vault. |
| Note styles | Anvil-Tools: Import note styles | Adds the styles in an exported file. |
| Note view | Anvil-Tools: Lock this note | Locks the open note, and shows it in Reading view. |
| Note view | Anvil-Tools: Unlock this note until it's closed | Lets you edit a locked note until its tab shows another note or closes. |
| Note view | Anvil-Tools: Delete this note's lock | Takes the lock off the open note for good. |
| Note view | Anvil-Tools: Export note view rules | Saves the folders and tags that choose a view to a file for another vault. |
| Note view | Anvil-Tools: Import note view rules | Adds the rules in an exported file. |
| Spelling list | Anvil-Tools: Sync the spelling list and the dictionary | Makes the dictionary and the note match, and says what changed. |
| Spelling list | Anvil-Tools: Save the dictionary to the spelling list | Writes the dictionary's words to the note, replacing its list. |
| Spelling list | Anvil-Tools: Add the spelling list's words to the dictionary | Adds the note's words to the dictionary. |
| Spelling list | Anvil-Tools: Open the spelling list | Opens the note. |
| Spelling list | Anvil-Tools: Export spelling list | Saves the dictionary's words to a file for another vault. |
| Spelling list | Anvil-Tools: Import spelling list | Adds the words in an exported file. |
| Tab tidy | Anvil-Tools: Close duplicate tabs | Closes tabs showing a note another tab shows. |
| Trash manager | Anvil-Tools: Open Obsidian's trash | Opens the **Obsidian's trash** window. |
| Trash manager | Anvil-Tools: Empty Obsidian's trash | Deletes everything in the trash for good, after asking. |
| Vault backup | Anvil-Tools: Back up the vault now | Makes a backup at once. |
| Vault backup | Anvil-Tools: Show vault backups | Opens the backup folder. |
| All | Show Anvil sidebar | Opens the [Anvil sidebar](#the-anvil-sidebar). It's offered by one Anvil plugin at a time, so its name starts with whichever that is. Also the anvil button in the left ribbon. |

## Using it with the other Anvil plugins

Anvil-Tools is one of three Anvil plugins by the same author. Each works on its own; together they share a style, a folder and some tools.

- [Anvil-Layouts](https://github.com/Aventhar/anvil-layouts): design a page once and reuse it across notes, filled in from each note's properties.
- [Anvil-Landmarks](https://github.com/Aventhar/anvil-landmarks): an image and map viewer. Turn any picture into a scene you can zoom and explore, with layers, measuring and landmarks that link to notes.

What they share:

- **One sidebar.** The [Anvil sidebar](#the-anvil-sidebar) has a section from each plugin for the note you're reading.
- **One Anvil folder.** Everything the plugins make goes in one folder of your choosing, each kind in its own folder inside it. Anvil-Tools holds this setting (**Anvil folder**, under [Files](#files)). The other plugins follow it unless you tell them not to in their own settings, and changing it in any of them changes it for all.
- **Your fonts, everywhere.** Fonts you bring in with [Import fonts](#import-fonts) appear in the font pickers of the other Anvil plugins, and they follow along when you rename one. Anvil-Layouts hands over the fonts it used to keep itself, so they're installed here like any other.
- **The same pickers.** Choosing a font, or a glyph (a font character, an emoji, an icon or a picture), opens the same window in every Anvil plugin. The glyph picker remembers its size, folder and skin tone across them. In Anvil-Landmarks, for example, it chooses landmark icons.
- **A shared color palette.** Every Anvil plugin shares one palette of named colors, listed under [Colors](#colors) in each one's settings. Glyph, note style and base style colors are picked from it, and changing a color there changes it everywhere it's used. It's kept in the `Palettes` folder inside the Anvil folder, and moves with it.
- **One plugin per job.** Where two plugins could do the same thing, only one does it. Folding a note's properties as it opens belongs to Fold properties; turn on **Leave notes with a layout open** if you want notes with an Anvil-Layouts layout left unfolded.
- **Glyphs inside layouts.** Inline glyphs also show inside Anvil-Layouts layouts, so a game statblock can show action symbols from an icon font.

You can install one, two or all three, in any order.

## On phones and tablets

Anvil-Tools installs and runs on phones and tablets. Most tools work the same as on a computer.

These work on computers only, and say **Desktop only** in settings:

- **Spelling list.** Phones and tablets don't let plugins reach the spell-check dictionary. The note still syncs, and the next computer to open the vault takes in any words added to it.
- **Vault backup.** Phones and tablets don't let plugins write outside the vault. Its settings say "Not available here".

Also on computers only:

- **Show my computer's fonts…** in the font picker, and browsing the characters of fonts installed on your computer.

Anvil-Tools is tested mainly on computers. If something goes wrong on a phone or tablet, please [report it](#getting-help).

## Troubleshooting

**A tool's settings or commands are missing.**
Turn the tool on first: its settings and commands only appear while its **Turn on** switch is on.

**A note's properties don't fold.**
Check that the note has at least as many properties as **Only with at least this many properties**, and isn't caught by a "Never" setting. A note made in the last minute stays open while **Leave new notes open** is on. The note may also have its own `anv-fold-properties` property set to false. Once you unfold a note, it stays open until you open it again; switching tabs doesn't fold it.

**A note still opens folded after I turned Fold properties off.**
Obsidian remembers each note's fold itself. Unfold it once and it stays unfolded.

**A note keeps jumping back to Reading view.**
It's locked: it has an `anv-locked` property set to true. Run **Anvil-Tools: Unlock this note until it's closed** to edit it, or **Anvil-Tools: Delete this note's lock** to unlock it for good.

**"Turn on Lock notes with a property in Note view's settings first."**
The lock commands need **Lock notes with a property** turned on in Note view's settings.

**A glyph doesn't show.**
Check that the text in the note matches **Text to match** exactly, capitals included. Glyphs aren't drawn in Source mode, inside code, math, links, tags or web addresses, or where the cursor touches them.

**"Another glyph already matches …"**
Each piece of text can have one glyph. Edit the existing glyph instead, or choose different text.

**A picture glyph shows as a solid square.**
It has a **Color**, and the picture has no see-through parts (JPEG and BMP never do). Unset **Color** to show the picture as it is.

**I can't browse a font's characters in the glyph picker.**
The picker couldn't find the font's file. Import the font with [Import fonts](#import-fonts), or type the character's code, such as `U+E001`, in **Character**.

**"… has no pictures in it" when importing an icon library.**
The zip holds no SVG, PNG, JPEG, GIF, WebP, AVIF or BMP files. Check that you downloaded the icons themselves, not the source code.

**"Give … a family name first."**
A font file had no family name in it. Type one in **Family** before importing.

**A font from a font package wasn't imported.**
A different font with the same name is already in this vault. Anvil-Tools never writes over it. Rename one of them with its pencil (**Edit**), then try again.

**Words I deleted from the spelling list came back.**
More than 20 words went at once, so they were kept in case it was a mistake. Delete them a few at a time.

**The spelling list does nothing on my phone.**
Spelling list is desktop only. The list syncs to your phone, but only a computer can update the dictionary.

**Trash manager says deleted files go to the system trash.**
In **Settings → Files and links**, set **Deleted files** to **Move to Obsidian trash**. Until then, only files put in the vault's trash earlier are listed.

**A restored file has a number after its name.**
A file with that name was already there, so the restore made a new name instead of writing over it.

**"A backup is already being made."**
Wait for the one in progress to finish. A notice tells you when it's done.

**A scheduled backup didn't happen.**
Scheduled backups only run while Obsidian is open, and are skipped when nothing in the vault has changed since the last one.

**"Vault backup failed: …"**
The rest of the message says why. Often the backup folder is missing or can't be written to. Select **Choose…** beside **Backup folder** and pick another.

**"These settings were saved by a newer version of the plugin."**
You use a newer Anvil-Tools on another device. Update the plugin here too, under **Settings → Community plugins**.

## What it changes in your vault

Anvil-Tools changes nothing until you turn a tool on. Here is what each tool writes:

- **Base styles** only changes what's on screen. It never changes your bases or notes.
- **Export base views** saves new bases, beside the one they're from or in the folder you choose, and copies code blocks to the clipboard. It never changes a base you have.
- **Fold properties** only changes what's on screen. It folds the properties panel as you would, and Obsidian remembers the fold. It never changes your notes.
- **Hidden properties** only changes what's on screen. It never changes your notes.
- **Import fonts** saves font files in `Fonts` and font packages in `Exports`, inside your Anvil folder.
- **Inline glyphs** only changes what's on screen, unless a glyph is set to **Replace as you type**; then it writes that character into your note as you type. **Import icon library** saves pictures in `Vectors` or `Raster` inside your Anvil folder.
- **Note view** only changes which view a note is shown in. Its lock commands add or delete the note's `anv-locked` property.
- **Property links** only changes what's on screen. It never changes your notes or bases.
- **Spelling list** writes its note (in `Dictionary`) and that note's backups (in `Backups`), and adds words to and removes words from Obsidian's spell-check dictionary. On macOS, Obsidian may also pass words to the system's own spelling list. Backups past the number kept go to the trash.
- **Tab tidy** moves between tabs and closes duplicate tabs. It never changes files.
- **Trash manager** moves items out of the vault's `.trash` folder when you restore them, and deletes items there for good only when you ask, or when you set it to empty automatically.
- **Install samples** writes its notes into the folder you choose, and adds a note style and three glyphs to your settings if you don't have them.
- **Vault backup** reads every file in the vault and writes only to the backup folder, outside your vault. Older backups it deletes go to your system's trash.

A few things are remembered on each device rather than in your vault: the backup folder and time of the last backup, where trashed files came from, the spelling list's last agreed words, and the glyph picker's size, folder and filters. The plugin's own settings are kept in its folder inside your vault's hidden `.obsidian` folder.

**Internet:** Anvil-Tools sends nothing about you or your vault anywhere, and has no tracking. It goes online in one case only: if you browse the characters of a font that your theme or a CSS snippet loads from a web address, the glyph picker downloads that font file to read it.

## Getting help

Found a problem, or have an idea? [Open an issue](https://github.com/Aventhar/anvil-tools/issues/new/choose) on GitHub. You need a free GitHub account. First, check the [open issues](https://github.com/Aventhar/anvil-tools/issues) in case it's already there.

Please include:

- which tool it is;
- what happened, and the steps that make it happen;
- your Anvil-Tools version (**Settings → Community plugins**) and Obsidian version (**Settings → General**);
- your device: Windows, macOS, Linux, iPhone or iPad, or Android.

Leave anything private out of screenshots and sample notes.

## More

- [Reference](docs/REFERENCE.md): every tool in depth, and notes for developers.
- [Design notes](DESIGN.md): how the plugin works, and what's planned.
- [Contributing](CONTRIBUTING.md): how to help.
- [License](LICENSE): MIT. See also [third-party notices](THIRD-PARTY-NOTICES.md).
- [Anvil-Layouts](https://github.com/Aventhar/anvil-layouts) and [Anvil-Landmarks](https://github.com/Aventhar/anvil-landmarks), the other Anvil plugins.
