# Contributing to Anvil-Tools

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

## Reporting a bug

Open an [issue](https://github.com/aventhar/anvil-tools/issues) and include:

- your Anvil-Tools and Obsidian versions, and whether you're on desktop or mobile;
- which module, and its settings;
- what you did, what you expected, and what happened instead;
- any errors in the developer console (`Ctrl+Shift+I`, or `Cmd+Opt+I` on macOS) that
  mention Anvil-Tools.

Report a security issue privately, not in a public issue. Use GitHub's
[private vulnerability reporting](https://github.com/aventhar/anvil-tools/security/advisories/new).

## Suggesting a module

Open an issue that describes the annoyance, not only the fix you have in mind.
[DESIGN.md](DESIGN.md) explains what makes a good module and what is left to other
plugins. Read it before proposing something large.

## Pull requests

For anything bigger than a small fix, open an issue first so we can agree on the
approach.

Setup is in the reference under [Development](docs/REFERENCE.md#development). Requires
Node.js 20.19 or later. Before you open the pull request, these must pass:

```
npm run check   # typecheck
npm test        # tests
npm run lint    # Obsidian's plugin review rules, for the code and styles.css
npm run build
```

The release workflow runs the same checks. Some things to keep in mind:

- **minAppVersion is enforced.** Lint fails on any Obsidian API newer than the
  `minAppVersion` in `manifest.json`. Don't raise it without a good reason.
- **Popout windows.** Create elements, timers and type checks against the window
  they're in (`el.doc`, `el.win`), not the global `document` or `window`.
- **Modules start off.** A new module is switched off until the user turns it on,
  and turning it off undoes everything it set up, without a reload.
- **Notes are the user's.** A module writes to notes only when the user asks it to,
  and never loses text it can't parse. Keep it that way; see
  [What it touches](docs/REFERENCE.md#what-it-touches).
- **No network or remote code.** The one request it makes, the glyph picker downloading
  a web font your theme or a snippet loads, happens only when you browse that font.
- **`src/kit/` is generated.** Change it in anvil-kit and sync.
- **Tests.** Logic that runs without Obsidian belongs in `test/`. Add or update
  tests with your change.
- **Docs.** If you change what a user sees or does, update the README (the user manual) and, for syntax and details, docs/REFERENCE.md.

Keep each pull request to one change, and describe in it what you tested inside
Obsidian.

## License

By contributing, you agree that your work is released under the project's
[MIT License](LICENSE).
