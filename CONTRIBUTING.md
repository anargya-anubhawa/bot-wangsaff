# Contributing to VEA

Thanks for taking a look! This is a personal WhatsApp bot project; small, focused
patches are easiest to review.

## Getting set up

```bash
node -v            # must be >= 22
npm install
cp .env.example .env
npm test           # all suites should pass before you start
```

You do **not** need WhatsApp credentials to run the tests — they use a mock
socket and drive `messageHandler()` directly.

## Before you open a pull request

1. **Run the suite.**

   ```bash
   npm test
   ```

   Each suite is a plain script that prints `✓`/`✗` lines and exits non-zero on
   failure. A single suite can be run directly:

   ```bash
   node test/pipeline.mjs
   ```

2. **Never commit secrets or runtime state.** `.gitignore` covers `.env`,
   `storage/`, `database/`, logs and test reports — but double-check `git status`
   and `git diff` before pushing. A leaked `storage/` folder hands over the whole
   linked WhatsApp account.

3. **Match the existing style.** Pure ESM, no build step, no linter. Keep
   comments purposeful and keep user-facing reply text in Indonesian as the rest
   of the bot does.

## Where things live

| Path | Purpose |
| --- | --- |
| `index.js` | Boot sequence (env → database → assets → plugins → connection) |
| `core/message.js` | The whole message pipeline; **order matters** |
| `lib/` | Services (database, plugins loader, sticker, PDF, XMPP, supervisor …) |
| `plugins/<category>/` | One file per command. Files starting with `_` are not loaded |
| `src/lib/VEA-*.js` | Legacy core shims (game data, `global.db`/`conn`) |
| `test/*.mjs` | Mock-socket test suites |

## Adding a plugin

See the **Creating a Plugin** section of [README.md](README.md). In short:

- Put the file in the right `plugins/<category>/` folder.
- Export `pluginConfig` + `handler` (preferred) or a legacy default-exported
  handler function.
- Use `_`-prefixed filenames (or a subfolder) for shared helpers.
- Commands that legitimately run with no arguments need `helpOnEmpty: false` /
  `runsBare: true`, otherwise a bare call shows the usage card instead.

## Things that are easy to get wrong

- `lib/env.js` **must remain the first import** in `index.js`.
- The `.filter` numbered list is a contract — deletion resolves a bare integer
  against the same sorted order the list prints.
- The case system runs before every plugin and must not finalise a turn it did
  not handle.
- Handler errors are logged with a stack, but the user only ever sees the generic
  template from `lib/error.js`. Do not leak internals into replies.

## Reporting bugs

Open an issue with:

- what you ran (command + prefix),
- what you expected and what happened,
- the relevant log lines **with secrets and phone numbers redacted**.

## License

By contributing you agree that your work is released under the project's
[ISC License](LICENSE).
