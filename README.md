# Anvil-Tools

Small quality-of-life utilities for [Obsidian](https://obsidian.md), each switched on
when you want it.

Every utility is a module, and every module starts switched off. Turn on the ones you
want under Settings → Anvil-Tools; the rest do nothing at all.

> **Status: 0.1.** One module so far, Fold properties on open. More are planned; see
> [DESIGN.md](DESIGN.md).

Anvil-Tools is part of the Anvil suite, with
[Anvil-Layouts](https://github.com/Aventhar/anvil-layouts). The plugins look alike,
and where two of them could do the same job, one leaves it to the other.

## Contents

- [Installing](#installing)
- [Modules](#modules)
  - [Fold properties on open](#fold-properties-on-open)
- [Settings](#settings)
- [What it touches](#what-it-touches)
- [Development](#development)

---

## Installing

Requires Obsidian 1.14.0 or newer.

> **Mobile support is untested.** Anvil-Tools can be installed on phones and
> tablets, but so far it has been tested on desktop only. Please report anything
> that goes wrong there.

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

### Fold properties on open

A note's properties panel starts folded, so the note itself is what you see first.

- Unfold the panel and it stays open until you open that note again; switching back
  to a tab doesn't fold it a second time.
- Obsidian remembers each note's fold, so a note folded once also opens folded with
  the module off, until you unfold it.
- It works the same in Reading view and Live Preview, and in pop-out windows.

**A note can decide for itself.** Add the property `fold-properties: false` to a note
to have it always open unfolded (if it was folded, it's unfolded), or
`fold-properties: true` to have it always fold, whatever the settings say. `yes` and
`no` work too. The property's name can be changed, or this switched off, in settings.

Settings, in three groups:

*Where to fold*

- **Only in these folders.** Folder paths, separated by commas. Subfolders count.
  Leave empty to fold everywhere.
- **Never in these folders.** Folders whose notes always open unfolded, such as
  `Templates`. Wins over the folders above.
- **Only with these tags.** Tags, with or without `#`, separated by commas. Nested
  tags count: `project` covers `project/active`. Leave empty for any note.
- **Never with these tags.** Notes with one of these tags open unfolded.

*Which notes to fold*

- **Let a note decide with a property.** On by default: the note's own property,
  above, overrules every other setting. Off, it is an ordinary property.
- **Property that decides.** Its name, `fold-properties` unless you change it.
- **Only with these properties.** Property names, separated by commas. Give a value
  to match it too, as `type: character`. Names and values are matched ignoring case,
  and a property holding a list matches if any item does. Leave empty for any note.
- **Never with these properties.** Notes matching one of these, by name or
  `name: value`, open unfolded. `status: draft` keeps drafts open.
- **Only with at least this many properties.** Not counting the property that decides. Notes with fewer are left unfolded.
  Notes with no properties are never touched.
- **Leave new notes open.** On by default. A note made in the last minute opens with
  its properties showing, ready to fill in.
- **Leave notes with a layout open.** Off by default. On, notes holding an
  [Anvil-Layouts](https://github.com/Aventhar/anvil-layouts) layout block open with
  their properties showing.

*When to fold*

- **Fold in.** Reading and editing views, or only one of them: the view a note opens
  in. Switching views afterwards changes nothing.

The rules apply in this order: the note's own `fold-properties`; then *Leave notes
with a layout open*; then anything that says never (skipped folders, tags and
properties, new notes); then everything that says only (folders, tags, properties,
number of properties, view).

---

## Settings

Settings → Anvil-Tools lists one group per module: a **Turn on** switch, and the
module's own settings beneath it once it's on. Turning a module off stops it at once;
nothing needs reloading.

## What it touches

Anvil-Tools makes no network requests, has no telemetry and no remote code, and
writes nothing to your notes. Its only file is its own settings, in
`.obsidian/plugins/anvil-tools/data.json`.

Fold properties on open changes only what's on screen: it clicks the properties
header as you would, and Obsidian remembers that fold as it would yours. It reads
your notes' properties, tags and text, and changes none of them.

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
modules planned next are in [DESIGN.md](DESIGN.md).

## License

MIT — see [LICENSE](LICENSE).
