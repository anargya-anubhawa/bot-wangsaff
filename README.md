# VEA

**Version 2.0** · [Changelog](CHANGELOG.md)

A modular WhatsApp bot built on [Baileys](https://github.com/Whiskeysockets/Baileys)
(**multi-device**). VEA uses a **plugin + case** architecture with group-scoped
notes, group management, sticker/media tooling, an inline chess and RPG game
suite, downloadable media, local PDF ⇄ document conversion, BMKG earthquake info
and an optional WhatsApp ⇄ Minecraft (XMPP) bridge.

Pure ESM, no build step, no linter — Node's test runner is the whole toolchain.

> **Companion app:** control your bot from your phone with
> **[VEA Control Center](https://github.com/anargya-anubhawa/VEA-Control-Center-Android)**
> — a native Android app that drives a running VEA over SSH (terminal, logs,
> remote eval/shell, bot control). See [Control Center](#control-center-android).

---

## Table of Contents

- [Highlights](#highlights)
- [Requirements](#requirements)
- [Installation](#installation)
- [Configuration](#configuration)
- [Authentication](#authentication)
- [Run the Bot](#run-the-bot)
- [Testing](#testing)
- [Commands](#commands)
- [Plugin System](#plugin-system)
- [Creating a Plugin](#creating-a-plugin)
- [Silent mode](#silent-mode)
- [Group links & shared features](#group-links--shared-features)
- [Minecraft bridge (XMPP)](#minecraft-bridge-xmpp)
- [Document ⇄ PDF](#document--pdf)
- [Altheora (document delivery)](#altheora-document-delivery)
- [View-once reader (`.rvo`)](#view-once-reader-rvo)
- [Management panel notices](#management-panel-notices)
- [Database](#database)
- [Control Center (Android)](#control-center-android)
- [Troubleshooting](#troubleshooting)
- [Project Structure](#project-structure)
- [Security notes](#security-notes)
- [Changelog](#changelog)
- [License](#license)

---

## Highlights

| Area | What you get |
| --- | --- |
| **Dispatch** | Multi-prefix parsing, permission gates (owner / admin / group / private / bot-admin), per-command cooldowns, anti-spam, `public`/`self` modes. |
| **Groups** | Member & admin management, welcome/goodbye, anti-link / anti-virtex / anti-NSFW / anti-bot guards, group registry with log panels. |
| **Notes & filters** | Group-scoped notes (`#name` lookup) and auto-reply filters with regex and per-filter cooldowns. |
| **Media** | Stickers (image/video/animated, with sound), sticker→image, video→audio, HD upscaling, view-once recovery, deleted-message recovery. |
| **Downloads** | YouTube (`play`, `ytdl`, `yts`), TikTok, Instagram, generic video/music. |
| **Documents** | Local **document → PDF** and **PDF → DOCX/TXT/MD/HTML/RTF/PNG/JPG** — nothing is uploaded. |
| **Games** | Inline chess, tic-tac-toe, snakes & ladders, werewolf, Minecraft-themed adventure, and ~40 quiz families. |
| **Ops** | Built-in supervisor, single-instance lock, hot reload, live control console, in-chat stats, self-update from GitHub. Remote control from Android via [VEA Control Center](https://github.com/anargya-anubhawa/VEA-Control-Center-Android). |
| **Extras** | WhatsApp ⇄ Minecraft XMPP bridge, BMKG earthquake info, scheduled messages, federation between bot instances. |

Core mechanics:

- Command parsing supports a set of prefixes (`.` by default, owner-managed).
- Every reply is funnelled through a single response transformer, so
  **silent mode** (`.silent off|on|super`) works for all commands without any
  plugin changes.
- Handler errors are logged with a stack trace and the user only ever sees the
  generic template from `lib/error.js` — internals never leak into a chat.
- `#note` lookups are intercepted before command parsing.

---

## Requirements

- **Node.js ≥ 22** — the bot uses the built-in `process.loadEnvFile`.
- npm (or pnpm/yarn).
- **No system `ffmpeg` needed** — the bundled `@ffmpeg-installer/ffmpeg` is used.
- Optional: **LibreOffice** (`soffice`) on `PATH` for Office-file → PDF
  conversion. Auto-detected, never installed; images and text still convert
  without it. Without LibreOffice, the Adobe PDF Services API is used as a
  cloud fallback when `PDF_SERVICES_CLIENT_ID` / `PDF_SERVICES_CLIENT_SECRET`
  are set in `.env` (free credentials from Adobe).
- **yt-dlp** for `.ytdl` / `.viddl`: auto-downloaded once into `tools/` on
  first use (or run `tools/install-ytdlp.sh`); override with `YTDLP_PATH`.
  Node on `PATH` is required — it is passed to yt-dlp as its JS runtime.

---

## Installation

```bash
git clone https://github.com/anargya-anubhawa/bot-wangsaff.git VEA
cd VEA
npm install
```

Create your environment file:

```bash
cp .env.example .env      # Windows: copy .env.example .env
```

Then edit `.env` — at minimum set `OWNER_NUMBER` and your login method (see
[Authentication](#authentication)).

---

## Configuration

All tunables live in two places:

1. **`.env`** — secrets and per-deployment values. **Never committed.**
2. **`config.js`** — structural defaults, messages and feature toggles.

`.env` is read by `lib/env.js`, which **must remain the first import in
`index.js`**, because `config.js` reads `process.env` at module-evaluation time.

### Key environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `BOT_NAME` | `VEA` | Bot display name |
| `BOT_VERSION` | `2.0.0` | Version shown in `.menu`, `.botinfo` and the control panel |
| `OWNER_NAME` | `Owner` | Owner display name |
| `OWNER_NUMBER` | — | Comma-separated owner numbers (digits only, country code) |
| `USE_PAIRING_CODE` | `true` | `true` = pairing code, `false` = QR |
| `PAIRING_NUMBER` | — | Number used to request the pairing code (falls back to `BOT_NUMBER`) |
| `PAIRING_CODE` | — | Optional fixed 8-char pairing code |
| `PRINT_QR` | `true` | Print the QR in the terminal when not pairing |
| `BOT_MODE` | `public` | `public` or `self` |
| `PREFIX` | `.` | Default command prefix |
| `SESSION_FOLDER` | `session` | Session folder under `./storage` |
| `DATABASE_PATH` | `./database/main` | Database directory |
| `ASSET_MENU` / `ASSET_THUMB` | *(auto)* | Menu image / thumbnail (local path or URL) |
| `MENU_BANNER_STYLE` | `photo` | `.menu` banner look: `photo` (image in the header) or `preview` (link-preview card). Either way the banner and buttons ship as one message |
| `CHANNEL_ID` / `CHANNEL_NAME` / `CHANNEL_LINK` | — | Newsletter preview on menu & help |
| `MESSAGES_SILENT` | `false` | Silent-mode default |
| `NODE_ENV` | `production` | `development` enables extra debug logging + hot reload of plugins |
| `GITHUB_REPO` | — | `.update` / `.checkupdate` source (`owner/repo`, `owner/repo#branch`, or full URL) |
| `GITHUB_BRANCH` | — | Branch/tag/sha override |
| `GITHUB_TOKEN` | — | PAT for private repos / rate limits |
| `UPDATE_AUTO_RESTART` | `false` | Restart right after `.update` applies |
| `VEA_SUPERVISE` | auto | `1` forces the built-in supervisor on, `0` disables it |
| `VEA_LOCK_FILE` | `storage/vea.lock` | Override the single-instance lock path |
| `NO_CONSOLE` | — | `1` disables the control socket |
| `CONSOLE_PIPE` | — | Custom control socket path |
| `LIBREOFFICE_PATH` | *(auto)* | Explicit path to the `soffice` binary |
| `PDF_SERVICES_CLIENT_ID` | — | Adobe PDF Services client ID (fallback cloud converter; empty disables it) |
| `PDF_SERVICES_CLIENT_SECRET` | — | Adobe PDF Services client secret |
| `PDF_SERVICES_BASE_URL` | `https://pdf-services.adobe.io` | Adobe region base URL (EU: `https://pdf-services-ew1.adobe.io`) |
| `PDF_MODE` | `auto` | Default `.pdf` engine: `auto` (LibreOffice → Adobe), `libre`, or `cloud`; overridable per call with `.pdf mode …` |
| `PDF_MAX_SIZE_MB` | `25` | Maximum accepted PDF-conversion input size |
| `PDF_TIMEOUT_MS` | `90000` | Conversion timeout |
| `PDF_JOB_TTL_SECONDS` | `900` | How long a PDF→format picker stays valid |
| `PDF_JOB_MAX` | `50` | Pending conversions kept in memory |

See `.env.example` for the full, commented list — including the XMPP, silent
mode, moderation and console blocks.

Missing menu/thumbnail assets fall back to a generated placeholder, so the UI
never breaks even with no media supplied.

### Syncing `.env` after an update (`.syncenv`)

When `.update` brings in new features, `.env.example` may gain keys your `.env`
does not have yet. `.syncenv` (owner only) fills that gap **without ever touching
a value you already set**:

```bash
.syncenv          # add the missing keys and report what changed
.syncenv check    # dry run — list what would be added, write nothing
.syncenv list     # keys that exist only in your .env
```

The rules are deliberately one-way:

- **Existing values are never modified or removed** — not even when the example
  suggests a different default. Your `.env` always wins.
- Missing keys are **appended at the end**, together with the comment block that
  introduces them in `.env.example`, so the new setting is documented where you
  will read it.
- Keys that exist **only in your `.env`** (custom or legacy settings) are left
  alone and reported by `.syncenv list`.
- A **`.env.bak`** backup is written before the first change, and a second run
  is a no-op.

New values take effect after `.restart`.

### API keys

Third-party credentials live in `.env` only. Every key is optional; an empty
value simply disables the feature that depends on it.

| Variable | Used by |
| --- | --- |
| `APIKEY_LOLHUMAN` | legacy `.API()` helper (`api.lolhuman.xyz`) |
| `APIKEY_NEOXR` | sticker `attp` + `smeme-animated` |
| `APIKEY_FGSI` | FGSI API provider |
| `APIKEY_COVENANT` | Covenant API provider |
| `APIKEY_CUKI` | Cuki API provider |
| `APIKEY_TERMAICDN` | image uploader key |
| `TERMAI_CDN_BASE` | image uploader host (default `https://c.termai.cc`) |
| `TELEGRAM_BOT_TOKEN` | `.telestick` (Telegram sticker download) |
| `NSFW_API_URL` / `NSFW_API_KEY` | optional remote NSFW classifier (local model is the default) |

Keys that shipped with the original VEA core but are not read by this code are
kept, **with their values removed**, as comments at the bottom of `.env.example`.

---

## Authentication

VEA supports **two** login methods.

### Pairing code (recommended)

1. Set in `.env`:

   ```env
   USE_PAIRING_CODE=true
   PAIRING_NUMBER=62812xxxxxxx
   ```

2. Start the bot (`npm start`).
3. An 8-character pairing code is printed in the terminal.
4. On your phone: **WhatsApp → Settings → Linked Devices → Link a Device →
   Link with phone number**, then enter the code.

If `PAIRING_NUMBER` is empty, the bot prompts for a number at startup.

### QR code

1. Set in `.env`:

   ```env
   USE_PAIRING_CODE=false
   PRINT_QR=true
   ```

2. Start the bot and scan the terminal QR with WhatsApp.

Session credentials are stored under `./storage/<SESSION_FOLDER>`. **Delete that
folder** to force a fresh login.

---

## Run the Bot

```bash
npm start          # run once (boots an interactive menu first)
npm run dev        # node --watch — supervisor + built-in watcher stand down
npm run console    # interactive control console (in a SECOND terminal)
npm run update     # update from the terminal (same mechanism as `.update`)
npm test           # run every test/*.mjs
```

On a successful boot you will see the banner, database init, asset loading,
plugin registration and then either the pairing code or QR.

### Update from the terminal (`./update.sh`)

`.update` needs a live WhatsApp connection. When the bot is down — or you would
rather not touch WhatsApp at all — run the **same** updater from the VPS shell:

```bash
./update.sh                # check, then apply (asks for confirmation)
./update.sh check          # report new commits only — writes nothing
./update.sh dry            # dry run: list the files that WOULD be written
./update.sh apply          # apply without asking
./update.sh main           # apply from a specific branch/tag/commit
./update.sh status         # repo, baseline and whether the bot is running
./update.sh logs           # tail storage/logs/update.log
./update.sh help           # full usage
```

Flags are forwarded to `update.js` (`-y/--yes`, `--restart`, `--no-restart`,
`--json`), so a cron entry looks like:

```bash
0 4 * * * cd /path/to/bot && ./update.sh --yes --restart >> storage/logs/update.log 2>&1
```

The mechanism is **identical** to the bot command — `update.sh` is a thin bash
wrapper around `update.js`, which calls the same `lib/updater.js`:

- the repository comes from `GITHUB_REPO` / `GITHUB_BRANCH` / `GITHUB_TOKEN` in
  `.env` (loaded exactly like `index.js` does);
- the applied baseline is the same database key (`updateCommit`), so the shell
  and `.update` always agree on what is installed;
- `PROTECTED_ROOTS` (`session/`, `storage/`, `database/`, `node_modules/`,
  `.git/`) and `.env` are never touched, no file is ever deleted, and every
  overwritten file is backed up under `storage/backups/update-<timestamp>/`;
- `UPDATE_AUTO_RESTART=true` (or `--restart`) asks the **running** bot to
  restart over its control socket, so a supervised bot relaunches in place
  instead of being killed. With no bot running the script just says so.

The script always runs from the folder it lives in, so it works from any
working directory (and through a symlink).

### Restart & hot reload (built-in supervisor)

The bot supervises **itself**. The top-level process stays in the foreground
(the terminal / `screen` / `tmux` you started it from) and re-spawns the bot
*in place* whenever it must restart — after `.restart`, a hot reload of
`config.js` / `.env`, an auto-update, or a crash. A restart therefore never
"leaks" into an invisible background process.

```
terminal / screen / tmux
  └── supervisor   ← stays attached, holds the single-instance lock
        └── bot worker   ← restarts here, same terminal
```

The supervisor stands down automatically when something else already owns the
lifecycle — `node --watch` (`npm run dev`), **pm2**, **systemd**, **docker** or
**kubernetes**.

A **single-instance lock** (`storage/vea.lock`) guarantees only one bot ever runs
against a session. A second copy refuses to start and names the process holding
the lock — this is what prevents the "two bots → 440 session conflict → corrupted
credentials" failure.

With `VEA_SUPERVISE=0` and no external supervisor, a restart relaunches a
detached process whose output is appended to `storage/logs/bot.out.log`, so a
backgrounded bot is never invisible.

### Interactive control console

Plain logs always go to the bot's own terminal. To drive it interactively,
open **another** terminal while the bot runs and start the console:

```bash
npm run console
```

It connects over a local control socket (a named pipe on Windows, a unix socket
elsewhere), shows the bot's live log feed plus a persistent status footer
(clock, uptime, ping, memory, groups, connection), and can send or broadcast
messages, restart or stop the bot. Because it is a separate process it never
interferes with the bot's own logging.

### Command usage statistics (`.stats`)

Every dispatched command is counted globally in `stats.json` under
`stats.commands`. Aliases fold into the command's canonical name (`.m`,
`.bantuan` → `menu`), so the leaderboard never fragments.

```text
.stats          → top 10 most-used commands
.stats all      → every command, ranked
.stats reset    → wipe the counters (owner only)
.stats help     → usage card
```

---

## Testing

```bash
npm test                    # runs every test/*.mjs
node test/pipeline.mjs      # run a single suite — the real dev loop
```

Tests are plain scripts, not `node:test` suites: each prints `✓`/`✗` lines,
writes `<name>-report.json` and exits non-zero on failure. They stand up a
**mock socket** (via `extendSocket()` in `lib/socket.js`) and drive
`messageHandler()` from `core/message.js` — **no WhatsApp connection needed**.

The `<name>-report.json` artifacts are gitignored. Test databases are written to
`database/<name>-test/`, which is covered by the ignored `database/` directory.

> Anything importing `lib/sticker.js` or `plugins/sticker/*` needs
> `@ffmpeg-installer/linux-x64/ffmpeg`. If it is missing, the sticker-dependent
> suites fail at import — that is an environment problem, not a regression.

---

## Commands

VEA does not keep a hand-written command list in this document on purpose —
the authoritative source is the plugin tree itself. The bot's `.menu` /
`.allmenu` are generated from the loaded plugins at runtime, and
`grep -r 'name:' plugins/<category>/` is always accurate.

### Category overview

| Category | Folder | Focus |
| --- | --- | --- |
| Main | `plugins/main/` | `menu`, `allmenu`, jadibot (sub-bot) helpers |
| Info | `plugins/info/` | `ping`, `botinfo`, `owner`, `stats`, `health`, `cachestat`, `vpsinfo`, `gempa` (BMKG) |
| Group | `plugins/group/` | `tagall`, `hidetag`, `tagadmin`, `groupinfo`, `linkgc`, `revoke`, `setname`, `setdesc`, `open`, `close`, `promote`, `demote`, `kick`, `add`, join-approval, `groupstats` |
| Group setup | `plugins/group-setup/` | `registergroup`, `unregistergroup`, `regcontrol`, `link`, `unlink`, `links`, `listreg`, `log`, `setgroupalias` |
| Notes | `plugins/notes/` | `note` / `addnote`, `getnote`, list, `del`, global & group modes |
| Filter | `plugins/filter/` | `filter` (`list` / `add` / `del` / `cd` / `global` / `all`) — auto-replies |
| Schedule | `plugins/schedule/` | `schedule`, list, `del`, `share`, `tz` |
| Sticker | `plugins/sticker/` | `sticker`, `toimage`, `brat*`, `attp`, `ttp`, `smeme`, `quotely`, animated, audio, Telegram |
| Media | `plugins/media/` | `tomp3`, `tovideo`, `hd`, `hd2`, `animsticker`, `getdeleted`, `getvo` |
| Download | `plugins/download/` | `play`, `ytdl`, `yts`, `tiktok`, `instagramdl`, `videodl` |
| PDF tools | `plugins/pdf-tools/` | `pdf` (→ PDF), `pdfto` (PDF → format) |
| Altheora | `plugins/altheora/` | `altheora` — native-flow document menu |
| Tools | `plugins/tools/` | `rvo`, `readqr`, `readmore`, `linkid`, `getpp`, `getppgc`, `tempmail`, `ban-wa`, spam helpers |
| Security | `plugins/security/` | `antilink`, `antivirtex`, `antinsfw`, `antiaudio`, `antibot`, `anticulik`, `antijudol`, `blacklist` |
| Cek | `plugins/cek/` | ~48 fun "cek" personality/fortune commands |
| Game | `plugins/game/` | `catur`/`chess`, `tictactoe`, `ulartangga`, `werewolf`, `minecraft`, ~40 quiz families, `akinator` |
| Utility | `plugins/utility/` | `tts`, `translate`, `qr`, `calculator`, `shorten`, `report`, `purge`, `parse` |
| Search | `plugins/search/` | `search` |
| User | `plugins/user/` | `daftar`, `profile` |
| Bot config | `plugins/bot-config/` | `allowadmin`, `whitelist`, `enable`/`disable`, `presence`, `quotelimit`, bulk delay |
| Federation | `plugins/federation/` | `fed` (create/join/list/leave), `fban` |
| Owner | `plugins/owner/` | `mode`, `silent`, `prefix`, `ban`, `unban`, `reload`, `restart`, `update`, `backup`, `syncenv`, `xmpp` |

### Bare-command usage cards

Calling a command with no arguments and no quote replies with a **usage card**
instead of running. Commands that legitimately run bare opt out with
`helpOnEmpty: false` / `runsBare: true`; commands whose `usage` contains `<...>`
opt in automatically. The `game` category is always excluded. See
`lib/command-usage.js`.

---

## Plugin System

Plugins live under `plugins/<category>/<file>.js`. On boot, `lib/plugins.js`
walks that directory, imports each file and registers it in a command / alias /
category store.

- **Files starting with `_` are not loaded** (`_scanner.js`, `_registry.js`) —
  use that prefix for shared helpers.
- **Duplicate names are not an error**: the first registration wins and the
  conflict is logged as a warning. Check the boot log when a plugin "does
  nothing". Registered names are lowercased.

Two plugin shapes are supported.

### 1. Modern (preferred)

```js
export const pluginConfig = {
  name: "ping",
  alias: ["p"],
  category: "info",
  description: "Check latency",
  usage: ".ping",
  example: ".ping",
  isOwner: false,
  isGroup: false,
  isAdmin: false,
  isBotAdmin: false,
  cooldown: 3,
  isEnabled: true,
};

async function handler(m, ctx) {
  await m.reply("pong");
}

export { pluginConfig as config, handler };
```

### 2. Legacy (default export with metadata)

```js
async function handler(m, ctx) {
  await m.reply("pong");
}

handler.command = /^(ping|pong)$/i;
handler.help = ["ping"];
handler.tags = ["info"];
handler.group = false;
handler.admin = false;
export default handler;
```

Legacy plugins may also export `handler.before` / `handler.all` answer loops,
which the pipeline collects and runs.

### Plugin config fields

| Field | Type | Description |
| --- | --- | --- |
| `name` | string | Primary command name (required) |
| `alias` | string[] | Alternative names |
| `category` | string | Menu category |
| `description` | string | Short plain-text description |
| `usage` / `example` | string | Help text (plain text) |
| `isOwner` | boolean | Owner only |
| `isPremium` | boolean | Premium only |
| `isGroup` | boolean | Group only |
| `isPrivate` | boolean | Private only |
| `isAdmin` | boolean | Requires group admin |
| `isBotAdmin` | boolean | Requires the bot to be admin |
| `cooldown` | number | Seconds between uses (per user) |
| `isEnabled` | boolean | Whether the command is active |
| `helpOnEmpty` / `runsBare` | boolean | Skip the bare-command usage card |

### Handler context

Every handler receives `(m, ctx)`:

| Property | Description |
| --- | --- |
| `m` | Serialized message |
| `ctx.sock` | Baileys socket (with VEA extensions) |
| `ctx.args` | Array of arguments |
| `ctx.text` | Argument text after the command |
| `ctx.command` | Matched command name |
| `ctx.prefix` | Prefix used |
| `ctx.config` | Global config |
| `ctx.db` | Database instance |
| `ctx.uptime` | Bot uptime (ms) |
| `ctx.plugins.count` | Number of loaded plugins |

Useful `m` helpers: `m.reply()`, `m.replyImage()`, `m.replyAudio()`,
`m.replySticker()`, `m.replyDocument()`, `m.react()`, `m.download()`,
`m.delete()`, plus the flags `m.isGroup`, `m.isOwner`, `m.isAdmin`,
`m.isBotAdmin`, `m.isQuoted`, `m.quoted`, `m.mentionedJid`.

---

## Creating a Plugin

1. Create `plugins/utility/echo.js`:

   ```js
   export const pluginConfig = {
     name: "echo",
     alias: ["say"],
     category: "utility",
     description: "Repeat your text",
     usage: ".echo <text>",
     example: ".echo hello",
     cooldown: 3,
     isEnabled: true,
   };

   async function handler(m) {
     if (!m.text) return m.reply("Usage: .echo <text>");
     await m.reply(m.text);
   }

   export { pluginConfig as config, handler };
   ```

2. Restart the bot (or use `npm run dev`). The plugin is auto-registered and
   appears under `utility` in `.menu` / `.allmenu`.

**Note:** the pipeline order is `mode → ban → spam → case → plugin lookup →
enabled → permission → bare-command card → cooldown → handler`. The legacy case
system (`case/index.js`) runs **before** every plugin and must not finalise a
turn it did not handle.

---

## Silent mode

The bot's output volume is a single master switch with three levels, settable in
two ways (in order of precedence):

1. **`.silent off|on|super`** — runtime setting, persisted in the database
   (`silentLevel`). Owner-only; `.silent` with no argument reports the level.
2. **`config.messages.silent` / `superSilent`** — config default, optionally
   seeded from `MESSAGES_SILENT` / `MESSAGES_SUPER_SILENT`.

| Level | Gate/refusal notices | Successful output |
| --- | --- | --- |
| `off` | sent | sent |
| `on` | suppressed | sent |
| `super` | suppressed | **one reaction only** |

In `on` mode a suppressed gate notice still reacts with `🔒` by default
(`config.messages.onDisabled: "react"`), so a typo, cooldown or permission denial
never looks like the bot ignored you. Set `onDisabled: "silent"` to send nothing.

**`super` — minimal replies.** A successful command no longer writes a message;
the bot reacts instead: 🟢 success, 🔴 failure, 🟡 undecided.

Plugins can steer the filter with `m.reply(text, { keep: true })`,
`{ silentKind: "ok" | "fail" | "info" }`, or the `ctx.output` helpers
(`done()`, `fail()`, `keep()`, `silent()`). A command that asked a question and
had it declined should `throw cancel()` so it is not reported as a failure.

Command **documentation** is never silenced (`.help`, the bare-command usage
card, `.menu`, `.allmenu`) — it is sent with `{ keep: true }`. Real output, and
the `wait` notice, are always delivered. Set
`config.messages.transformEnabled: false` to disable the transform entirely (the
test suites that assert on raw reply text do this).

---

## Group links & shared features

Groups can be linked so they share data without duplicating it. A link does not
copy anything — it makes the groups resolve to one **scope id**, and the shared
feature is stored under that id.

```text
.link <grup>                      → this chat manages <grup> (control panel)
.link <grup-a> <grup-b>           → peer link (either may manage the other)
.link <fitur> <grup-a> <grup-b>   → share one feature between two groups
.unlink <fitur> <a> <b>           → stop sharing that feature
.links [grup|all]                 → show a group's links (or every link)
```

Shareable features (`SCOPE_FEATURES` in `lib/group-scope.js`):

| Feature | Shared behaviour |
| --- | --- |
| `notes` | One note store for every linked group |
| `filters` | One auto-reply filter set |
| `blacklist` | One blacklist |
| `schedule` | One schedule set — each entry **fires in every linked group** |
| `general` | Reserved general-purpose scope |

### Filters (auto-replies)

A filter answers with saved text or media whenever a member's whole message
equals its trigger. `.filter` drives them all; older names
(`addfilter` / `delfilter` / `filters` / `filtercd`) still work as aliases.

```text
.filter                            → usage card (list/add/del/cd)
.filter list                       → numbered list of this group's filters
.filter add halo Halo juga!        → add a text trigger
.filter add "re:^halo dunia$" Hai  → add a regex trigger (quote patterns with spaces)
.filter add halo                   → add by replying to a message (text or media)
.filter del halo                   → delete by trigger
.filter del 1                      → delete by NUMBER — the position the list shows
.filter del "1"                    → delete a filter literally named "1" (quote it)
.filter cd 30s                     → per-filter cooldown
.filter global                     → global filters (owner)
.filter all                        → every group's filters (owner)
```

The numbered list is a contract: `handleDel` resolves a bare integer against the
same `sortedFilters(...)` ordering `handleList` prints, so `.filter del 1` removes
exactly the first entry shown. A literal numeric trigger is reached by quoting.

### Shared schedules

Linking two groups for the `schedule` feature makes the scheduler fan a schedule
out to **all** groups sharing the scope:

```text
.link schedule kelas-a kelas-b     → share schedules
.schedule 08:00 daily              → reply a message, then create it
# fires at 08:00 in BOTH kelas-a and kelas-b
.unlink schedule kelas-a kelas-b   → stop the fan-out (own-group delivery stays)
```

Shared entries are marked `⇄` in `.schedule list`, which also lists the linked
groups. Deleting a shared schedule is allowed from any group in the scope.

---

## Minecraft bridge (XMPP)

The bot relays text chat two-way between selected WhatsApp groups and a
Minecraft server through **EssentialsXMPP + Prosody**:

```
Minecraft → EssentialsXMPP → Prosody → XMPP → WhatsApp bot → bridge group(s)
```

Only the listed groups are bridged, only **plain text** is relayed (images,
video, audio, voice notes, stickers, GIFs, documents, locations, contacts,
polls, reactions and statuses are ignored), and the bridge never loops back on
itself. If the XMPP server is down the bot keeps running and reconnects with
exponential backoff.

### Setup

1. Copy the `XMPP_*` block from `.env.example` and fill it in:

   ```env
   XMPP_ENABLED=true
   XMPP_HOST=xmpp.example.org
   XMPP_PORT=7777
   XMPP_DOMAIN=xmpp.example.org
   XMPP_USERNAME=minecraft
   XMPP_PASSWORD=your-secret
   # Where Minecraft chat goes: a MUC room (XMPP_ROOM) or a direct JID (XMPP_TO).
   XMPP_ROOM=
   XMPP_TO=
   ```

   All connection settings live in **`config/xmpp.js`** (single source of truth)
   and are read from `.env` — credentials are never hardcoded elsewhere.

2. Start the bot; the XMPP lifecycle is logged on boot (`Connecting → Connected
   → Authenticated`).

3. Choose bridged groups from inside each group:

   ```text
   .xmpp setgroup     # bridge the current group
   .xmpp groups       # list bridge groups
   .xmpp on | off     # enable / disable the bridge (owner)
   .xmpp status       # connection status (never shows the password)
   ```

WhatsApp sender names use `pushName` (falling back to the number). Outgoing text
is sanitised and truncated to `XMPP_MAX_LENGTH`; WhatsApp → Minecraft is rate
limited (`XMPP_RATE_MAX` per `XMPP_RATE_WINDOW_MS`), Minecraft → WhatsApp is
never throttled. The bridge is self-contained in `lib/xmpp/`; a missing
`@xmpp/client` or an unreachable server never blocks WhatsApp.

---

## Document ⇄ PDF

Both directions convert **locally on the host**. Nothing is uploaded.

### → PDF (`.pdf`)

Reply to a document or image with `.pdf` (aliases `topdf`, `convertpdf`,
`jadipdf`):

| Input | Engine | Notes |
| --- | --- | --- |
| Office: `docx` `pptx` `xlsx` `odt` `rtf` `html` … | LibreOffice (headless) | Requires LibreOffice on the host |
| Images: `jpg` `png` `webp` `gif` `tiff` … | Built-in writer | No external dependency |
| Text: `txt` `md` `csv` `json` `log` … | Built-in writer | No external dependency |
| `pdf` | passthrough | Re-sent unchanged |

LibreOffice is **auto-detected, never installed**. Without it, Office files are
rejected with an actionable message while images and text still convert.

### PDF → document (`.pdfto`)

Reply to a PDF with `.pdfto` (aliases `frompdf`, `pdf2`, `pdfconvert`,
`pdf2docx`) and the bot answers with an **interactive button sheet** of target
formats. Tap one and the converted file is sent back.

| Target | Engine | Notes |
| --- | --- | --- |
| `docx` | Built-in | Real OOXML package — opens in Word/LibreOffice/Docs |
| `txt`, `md`, `html`, `rtf` | Built-in | Re-encoded from the extracted text |
| `png`, `jpg` | LibreOffice (headless) | First page rendered as an image |

Pass the format directly to skip the picker (`.pdfto docx`). **Text extraction is
dependency-free** (`lib/pdf-reader.js`): it inflates content streams with `zlib`,
merges object streams, walks the page tree and replays text operators. It handles
born-digital PDFs; a scanned/image-only PDF has no text, so text targets reply
with an actionable message while `png`/`jpg` still rasterise. Encrypted PDFs are
detected and reported.

The picked PDF is downloaded once and held in memory under a short-lived token
(`lib/pdf-jobs.js`) bound to the chat that minted it. Conversion runs only on tap,
so an ignored picker costs nothing.

---

## Altheora (document delivery)

`.altheora` serves documents straight from disk as a WhatsApp **native flow**
(one `single_select` per folder). Nothing is hardcoded: folders under
`assets/altheora/` become categories and files become rows, rebuilt from the
filesystem on every invocation — add a folder or PDF and it appears instantly.

```text
.altheora      → native-flow menu (alias: .al)
```

Row ids are namespaced (`altheora:file:<cat>:<key>`) and resolved server-side
through a path-containment check, so a user can never read outside
`assets/altheora`. See `plugins/altheora/README.md` for the full design.

---

## View-once reader (`.rvo`)

Reply to a view-once message with `.rvo` to reveal and save its media. Two
owner-controlled settings govern access and delivery:

| Command | Effect |
| --- | --- |
| `.rvo owner` | only the owner (or a whitelisted number in a private chat) may use it |
| `.rvo admin` | the owner **or** a group admin may use it |
| `.rvo public` | anyone may use it *(default)* |
| `.rvo private` | deliver the media to the requester's **private chat** |
| `.rvo default` | deliver in the **same chat** *(default)* |
| `.rvo status` | show the current access + delivery settings |

Only the owner can change these, so nobody can raise their own access. A bare
`.rvo` just opens the message and never changes a setting. The older enable scope
still applies on top: with `.log rvo registered`, `.rvo` only works inside
registered groups.

---

## Management panel notices

The bot posts a short lifecycle notice to the **management panel** — the global
default log panel, set once from inside the panel group:

```text
.log default
```

| Event | When | Notice |
| --- | --- | --- |
| Start | WhatsApp reports `connection: open` | 🟢 `BOT AKTIF` with name, version and time |
| Stop | SIGINT / SIGTERM, the control console, or a restart | 🔴 `BOT SHUTTING DOWN` with reason and uptime |

The notice is delivered **before** the socket closes and is time-boxed, so an
unreachable panel can never delay or block a shutdown. When no default panel is
configured nothing is sent. Implementation: `lib/lifecycle-notice.js`, wired from
`index.js` and `lib/restart.js`.

---

## Database

VEA uses [lowdb](https://github.com/typicode/lowdb) with one JSON file per
concern, stored in `DATABASE_PATH` (default `./database/main`):

| File | Contents |
| --- | --- |
| `users.json` | Users, premium/ban flags, cooldowns |
| `groups.json` | Per-group settings |
| `settings.json` | Global settings (mode, prefixes, bans, silent level) |
| `stats.json` | Counters — global totals + per-command usage |
| `notes.json` | Group-scoped notes |

Writes are **atomic** (temp file + rename) and dirty stores are flushed every 5
seconds and on exit. Corrupt files are backed up (`.corrupted.<ts>.bak`) and reset
automatically. The whole `database/` tree is gitignored.

The database API (via `ctx.db`):

```js
db.getUser(jid); db.setUser(jid, { name }); db.getUserCount();
db.checkCooldown(jid, cmd, seconds); db.setCooldown(jid, cmd, seconds);
db.getGroup(jid); db.setGroup(jid, { welcome: true });
db.getNote(scope, name); db.setNote(scope, name, content, by);
db.listNotes(scope); db.deleteNote(scope, name);
db.setting(key, value?); db.incrementStat(key);
db.incrementCommandStat(name); db.getTopCommands(limit); db.getCommandStat(name);
db.getCommandStats(); db.getCommandStatCount(); db.getTotalCommandUsage();
db.resetCommandStats();
```

---

## Control Center (Android)

**VEA Control Center** is a native Android companion app that drives a running
VEA bot on your VPS over **SSH** — no bot port is exposed to the internet.

- **Repository:** [`anargya-anubhawa/VEA-Control-Center-Android`](https://github.com/anargya-anubhawa/VEA-Control-Center-Android)
- Terminal (live PTY), logs (tmux / log file / journald / custom), remote
  shell and JS `eval` inside the running bot, bot restart/stop, and management
  panels.
- Kotlin + Jetpack Compose, Material 3, minSdk 26 / target 35.

### How it connects

```
 VEA Control Center (Android)  ──SSH──▶  VPS
                                    └─ node socket bridge ──▶ /tmp/vea-console.sock
                                                              (lib/control-server.js
                                                               + lib/control-ext.js)
```

The app opens an SSH connection and runs a tiny `node` bridge over an exec
channel (SSH cannot open a Unix socket directly). Requests and responses are
newline-delimited JSON-RPC, answered by `lib/control-ext.js`.

### Bot-side requirements

| Requirement | Notes |
| --- | --- |
| `lib/control-server.js` | Starts the local socket on boot (skipped with `NO_CONSOLE=1`). |
| `lib/control-ext.js` | Implements the extended RPC commands the panels use. |
| `CONSOLE_PIPE` | Socket path; defaults to `/tmp/vea-console.sock`. |
| Restart after deploy | An updated `control-ext.js` only takes effect after a bot restart. |

If the bot is older than the app, panels report `unknown request: <cmd>` and
nothing crashes — redeploy `lib/control-ext.js` and restart to pick up missing
commands.

---

## Troubleshooting

**`npm.ps1` cannot be loaded / execution policy error (Windows)**
Use `npm.cmd` instead of `npm`, or run PowerShell as administrator and set
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

**Bot keeps disconnecting / "Session Conflict" (440)**
Another instance is running with the same session. The single-instance lock
refuses a second start and prints the holder's pid; stop that process first. For
`401`/`loggedOut`, delete `./storage/<SESSION_FOLDER>` and log in again.

**"Bot tidak start" but it is running in the background**
With the built-in supervisor (default) this cannot happen. If you disabled it
(`VEA_SUPERVISE=0`) and no supervisor manages the bot, a restart relaunches a
detached process — check `storage/logs/bot.out.log`. Use `npm start` (supervisor
on) or a real process manager (pm2/systemd) so the bot always has a visible owner.

**Restart seems to do nothing**
`node --watch` or an external supervisor (pm2/systemd) owns the lifecycle. Run
`.restart status` to see which mode is active.

**No QR / pairing code appears**
Check `USE_PAIRING_CODE` and `PRINT_QR`, that the terminal supports ANSI output,
and your internet connection.

**Sticker conversion fails**
The bundled ffmpeg is used automatically; reinstall dependencies (`npm install`)
if it is missing. Video stickers are capped at 6 seconds.

**Office document → PDF fails**
Install LibreOffice, or point `LIBREOFFICE_PATH` at `soffice`. Alternatively
set `PDF_SERVICES_CLIENT_ID` / `PDF_SERVICES_CLIENT_SECRET` in `.env` to use
the Adobe PDF Services API as a cloud fallback (doc/docx/ppt/pptx/xls/xlsx/rtf).
The engine can also be forced per conversion — `.pdf mode libre` (LibreOffice
only), `.pdf mode cloud` (Adobe only), `.pdf mode auto` (default, also settable
via `PDF_MODE`) — an explicit mode never falls back to the other engine.
Images and text files still convert without either.

**Scanned PDF → text produces nothing**
An image-only PDF carries no text. Use `png`/`jpg` targets, which rasterise
instead of reading.

**Menu image missing**
Add `media/menu.png` and `media/thumb.png`, or set `ASSET_MENU` / `ASSET_THUMB`.
If absent, a placeholder is generated automatically.

**`#note` does nothing**
Notes are scoped to the chat: a group note must be looked up in the same group.
In `.silent on`/`super` mode an unknown tag is ignored without a word.

**A command does nothing in a group**
The bot may not be an admin (for admin commands), or it is in `self` mode. Check
with `.botinfo` and `.mode`.

---

## Project Structure

```
VEA/
├── index.js                 # entry point (boot sequence)
├── console.js               # control console launcher (separate terminal)
├── update.js                # terminal updater (same mechanism as `.update`)
├── update.sh                # bash wrapper for update.js (run from the shell)
├── VEA.js                   # legacy core config shim (assets, payment, info)
├── config.js                # global configuration
├── config/
│   └── xmpp.js              # XMPP bridge config (single source of truth)
├── .env.example             # environment template (committed, no secrets)
├── LICENSE
├── core/
│   ├── connection.js        # Baileys socket, auth, reconnect, events
│   └── message.js           # message pipeline & dispatch
├── case/
│   └── index.js             # inline case commands (runs before plugins)
├── lib/                     # services
│   ├── logger.js · error.js · messages.js · reply-transform.js
│   ├── database.js · settings.js · cooldown.js · command-usage.js
│   ├── serialize.js · plugins.js · middleware.js · access.js · bot-access.js
│   ├── flow.js · flow-router.js · flow-context.js · flow-list.js · help.js
│   ├── socket.js · sticker.js · stickerSuara.js · media.js · tts.js
│   ├── asset-manager.js · formatter.js · group-*.js · lid.js · time.js
│   ├── moderation.js · nsfw.js · moderation-log.js · content-detectors.js
│   ├── supervisor.js · instance-lock.js · runtime-mode.js · restart.js
│   ├── control-*.js · log-bus.js · console-*.js · hot-reload.js
│   ├── lifecycle-notice.js · presence.js · recent-messages.js · updater.js
│   ├── scheduler.js · filters.js · view-once.js · federation.js
│   ├── xmpp/                # WhatsApp ↔ Minecraft bridge
│   ├── pdf-convert.js · pdf-writer.js · pdf-reader.js · pdf-export.js
│   ├── pdf-jobs.js · docx-writer.js · zip-writer.js
│   └── env.js               # .env loader (must stay the first import)
├── plugins/
│   ├── main/ altheora/ group/ group-setup/ notes/ filter/ schedule/
│   ├── sticker/ media/ download/ pdf-tools/ tools/ security/ cek/
│   ├── game/ utility/ search/ info/ user/ bot-config/ federation/ owner/
│   └── entertainment/       # empty (reserved)
├── src/
│   ├── lib/VEA-*.js         # decoded legacy core shims (game data, globals)
│   ├── data/*.json          # game question banks
│   ├── scraper/             # scrapers (ig, ytdl, deepseek, …)
│   └── handler.js
├── test/                    # plain-script test suites (node --test)
├── assets/                  # images, audio, fonts, altheora documents
│   ├── image/               # VEA-*.png/jpg game & menu art (singular)
│   ├── images/              # VEA-*.jpg misc art (plural)
│   ├── audio/ · video/ · VEA-font.ttf
│   └── altheora/            # SOP / KALENDER / TATA TERTIB (served by .altheora)
├── media/                   # menu & thumbnail assets
├── database/                # runtime data       (gitignored)
└── storage/                 # session + temp     (gitignored)
```

---

## Security notes

- **`.env` is never committed.** Only `.env.example` is tracked, and it contains
  empty placeholders.
- **Never commit `storage/` or `database/`** — the former holds live WhatsApp
  credentials (`creds.json` + keys) that grant full control of the linked
  account, the latter holds user data.
- `PARSESTIKER/` is gitignored because its raw event log contains real
  WhatsApp JIDs and phone numbers.
- If you fork this repo, **re-check `.env.example` for secrets before opening a
  PR**. Some historical keys that shipped with the original VEA core were
  removed from this file — if you have a fork from before, rotate them.

### Media moderation (`antinsfw` / `antiaudio`)

| Command | Covers | Action |
|---|---|---|
| `.antinsfw` | photos, videos, stickers (static + animated) | delete, or warn when the bot is not admin |
| `.antiaudio` | **audio inside sound stickers**: ear rape + NSFW moaning | `warn` (default) or `del`, per group |

Both are **per group** and off by default:

```
.antinsfw on                        .antiaudio on          # warn mode (safe default)
.antinsfw off                       .antiaudio del         # delete + notify
.antinsfw public                    .antiaudio public      # run WITHOUT registering
.antinsfw scope registered|public   .antiaudio strict on   # NSFW verdict without visual proof
.antinsfw kelas-a on                .antiaudio target all|earrape|nsfw
```

- **Registration gate.** Media moderation only runs in groups **registered** with
  `.registergroup`. Running `.antinsfw on` / `.antiaudio on` in an unregistered
  group is refused with a hint to register first.
- **Per-feature public.** `.antinsfw public` / `.antiaudio public` make *that*
  feature run in *that* group **without** registration — a granular alternative
  to flipping the global scope. The global `.antinsfw scope public` still applies
  to every group at once.
- **Bot not an admin** → the message cannot be deleted, so the bot posts a
  **warning** instead. It never silently ignores a hit and never claims a
  deletion that did not happen.
- `.antiaudio` is **not** governed by the `antinsfw` toggle — it has its own mode.

#### Classifier backends

`antinsfw` and `antiaudio` (for its visual veto) share one classifier, chosen at
runtime in this order:

| Backend | Enabled by | Notes |
|---|---|---|
| **Google Cloud Vision** | `GOOGLE_VISION_API_KEY` | [`SafeSearchAnnotation`](https://docs.cloud.google.com/vision/docs/detecting-safe-search) (`adult`, `racy`, `violence`, …). Flags `adult` at `GOOGLE_VISION_MIN_LIKELIHOOD` (default `POSSIBLE`); add more categories with `GOOGLE_VISION_FLAG_CATEGORIES`. |
| External API | `NSFW_API_URL` | POSTs `{ image: <base64> }`, reads `{ nsfw }`. |
| On-device | `NSFW_LOCAL_MODEL` (default) | `nsfwjs` + TensorFlow.js, fully offline. |

Sampled video/GIF/sticker frames are each classified with the active backend, so
Google Vision and the external API also cover animated media. When a cloud/remote
backend returns **no verdict** (outage, bad key, quota), moderation **falls back
to the on-device model** automatically if `NSFW_LOCAL_MODEL` is enabled — so a hit
is never silently dropped. Diagnose the whole state with `.antinsfw debug` or
`.antiaudio debug`.

#### When nothing seems to happen

Media moderation is intentionally conservative, so a hit can be skipped for
several legitimate reasons. Everything below is logged, so check the console
before assuming the feature is broken:

| Symptom | Cause | Fix |
|---|---|---|
| Nothing at all in a group with the feature on | the group is **not registered** and neither scope nor the feature is `public`. A one-time warning is logged | `.registergroup`, `.antinsfw public` / `.antiaudio public`, or `.antinsfw scope public` |
| Photos are scanned but stickers never are | stale process running older code | `.restart` |
| A clear nude still passes | one class scored below the bar | lower `NSFW_CLASS_THRESHOLD` / `NSFW_THRESHOLD` |
| Sound stickers are never caught | the WhatsApp proto drops `StickerMessage.audioMessage` (field 26) | fixed in this version — make sure `patchStickerAudio()` runs at boot |

Two failure modes were fixed and are worth knowing about, because both made the
features fail **silently**:

- The local NSFW model used to be downloaded from the TensorFlow Hub CDN on
  first use. On a server without outbound internet that fetch failed, every
  classification degraded to "unavailable" and **no rule ever fired**. The
  weights now load from the `nsfwjs` package on disk (no network at all);
  `NSFW_MODEL` chooses `mobilenet_v2` (default) or `inception_v3`.
- The bundled WhatsApp proto has no `audioMessage` field on `StickerMessage`, so
  protobufjs discarded a sound sticker's audio while decoding — before any of
  this code could look at it. `StickerMessage.decode` is now patched to recover
  field 26, which is what makes `.antiaudio` able to see the audio at all.

---

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for release notes. Current release: **2.0.0**.

---

## License

ISC — see [LICENSE](LICENSE). Copyright (c) 2025 anargya prima anubhawa.
