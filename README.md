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

- It only ever folds. Unfold the panel and it stays open until you open that note
  again; switching back to a tab doesn't fold it a second time.
- Properties already folded, or not shown at all, are left as they are.
- It works the same in Reading view and Live Preview, and in pop-out windows.

Settings:

- **Only in these folders.** Folder paths, separated by commas or one per line.
  Subfolders count. Leave empty to fold everywhere.
- **Only with at least this many properties.** Notes with fewer are left unfolded.
  Notes with no properties are never touched.

Anvil-Layouts has its own *Fold properties in notes with a layout*. With this module
on, the notes it folds are left to Anvil-Tools, so the two never fold the same note.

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
header as you would. Your notes are not changed.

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
