# Changelog

All notable changes to **VEA** (formerly GX-ID) are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added

- **Google Cloud Vision Safe Search backend** for media moderation
  (`lib/nsfw.js`). Set `GOOGLE_VISION_API_KEY` to classify images through
  [`SAFE_SEARCH_DETECTION`](https://docs.cloud.google.com/vision/docs/detecting-safe-search);
  it takes precedence over the external API and the on-device model. `adult` is
  always checked at `GOOGLE_VISION_MIN_LIKELIHOOD` (default `POSSIBLE`); add
  `racy`/`violence`/etc. via `GOOGLE_VISION_FLAG_CATEGORIES`. Video, GIF and
  sticker frames are each classified, so cloud backends cover animated media too.
- **Per-feature `public` mode** for `.antinsfw` and `.antiaudio`
  (`.antinsfw public`, `.antiaudio public`). It runs *that* feature in *that*
  group without registration — a granular alternative to the global
  `.antinsfw scope public`.
- **`.antinsfw debug` / `.antiaudio debug`**: a state card showing the active
  backend, thresholds, registration/scope gate, and whether media will actually
  be checked in the group — the fastest way to find why "nothing is detected".
- **Automatic local fallback**: when Google Vision or the external API returns no
  verdict (outage, invalid key, quota), the on-device model classifies the frame
  instead, so a hit is never silently dropped.

### Changed

- `.antinsfw on` / `.antiaudio on` now **require a registered group**
  (`.registergroup`). In an unregistered group the command is refused with a hint
  to register first or switch the feature to `public`.

---

## [2.0.0] — 2026-11-29

The **VEA** release. Rebrands the project from GX-ID to VEA, turns the local
control socket into a full remote-management backend for the Android **VEA
Control Center** app, and adds a batch of owner/ops tooling. Config version had
already been bumped to `2.0.0` via `BOT_VERSION`; this release aligns
`package.json`, the lockfile and in-chat version displays with it.

### Added

- **VEA Control Center companion app.** The bot's local control socket
  (`lib/control-server.js` + `lib/control-ext.js`) now backs a native Android
  remote-management app,
  [`anargya-anubhawa/VEA-Control-Center-Android`](https://github.com/anargya-anubhawa/VEA-Control-Center-Android),
  reached over SSH. Nothing new listens on a public port — the socket stays
  local at `/tmp/vea-console.sock` (override with `CONSOLE_PIPE`).
- **Extended control RPC** (`b911424`, `47e9f89`, `963701e`): remote management
  commands, a `.env` editor, and an `eval` RPC to run JS inside the running bot.
- **Owner & developer info from `.env`** (`c7252b3`): `lib/bot-access.js` is the
  single owner source (`OWNER_NUMBER` + database + bot number). `system-info`
  now returns the real version, developer and owner.
- **Group registry roles** (`c7252b3`): `reg-set-role` marks a group as normal /
  management / log panel. `reg-resolve` accepts `chat.whatsapp.com` links,
  `wa.me` links, JIDs and bare ids. `reg-register` rejects groups the bot is not
  a member of.
- **Modes** (`374dcaa`): `.mode private | group | reggroup`.
- **New diagnostics** (`374dcaa`): `.health`, `.cachestat`, `.getdeleted`
  (replaces `.save`).
- **Deleted-message log** per group/private, showing the removed message's real
  sender name and number (`374dcaa`, fixed in `782b81d`).
- **Multi-platform video downloader** (`45b87d5`): `plugins/download/videodl.js`.
- **Stickers with sound** (`be4e197`, `07459a3`): audio carried via a patched
  `StickerMessage` field, with `lib/boundedStore.js` + `lib/stickerAudioCache.js`
  to keep the cache bounded.
- **Message parser** (`9f1614d`, `1af5063`): `plugins/utility/parse.js` to inspect
  raw message structure.
- **Full backup** (`114cf98`, `3c1ceb7`): `plugins/owner/backup.js`.

### Changed

- **Rebrand GX-ID → VEA** across the entire codebase, assets and docs
  (`199fd87`, `65484a7`, `d84c54f`, `3e5b8f8`):
  - internal markers `__gxCancel` / `__gxReply` → `__veaCancel` / `__veaReply`
  - temp prefixes `gx-ytdl-*` → `vea-ytdl-*`
  - 21 asset files renamed to `VEA-*`
  - `package.json` description, keywords, `engines` (Node ≥ 22), repository,
    bugs and homepage updated; stray `package.json` dependency dropped
- **Unified usage/help card** (`374dcaa`, `6b652c0`): bare commands share the
  `.help` card layout; group leveling system removed.
- **Silent mode** (`9da0f50`, `172052e`, `374dcaa`): added `super` level, tidied
  help output, filter deletion by number.
- **Version surfaced from `BOT_VERSION`** rather than the placeholder
  `-minus`; in-chat fallbacks now default to `2.0.0`.
- `LICENSE` added as **ISC** (2025, anargya prima anubhawa).

### Fixed

- Mode gate for private chats (`782b81d`): `group` / `reggroup` mode now rejects
  **all** private-chat messages, including from the owner; non-command traffic
  (`#note`, games, filters, XMPP) is skipped in gated modes.
- Bot-online notice sent only once per boot — no more reconnect spam (`374dcaa`).
- Punctuation-only messages such as `.....` are no longer parsed as commands
  (`374dcaa`).
- Silent `on`/`super` output and fallback behaviour (`374dcaa`).
- Bot auto-restarting when a backup starts (`dacf8a3`).

### Security

- `.gitignore` hardened:
  - `.env.*` variants ignored while `.env.example` stays tracked
  - `*.pem`, `*.key`, `*.p12`, `*.pfx` ignored
  - `PARSESTIKER/` ignored — its raw event log contains real JIDs and phone
    numbers

---

## [1.0.0] — 2025

Initial public structure of the GX-ID bot (later rebranded to VEA).

- Plugin + case architecture on Baileys multi-device (pure ESM, no build step).
- Group management: members, admins, welcome/goodbye, anti-link / anti-virtex /
  anti-NSFW / anti-bot guards.
- Group-scoped notes (`#name`) and regex auto-reply filters with cooldowns.
- Media tooling: stickers (image/video/animated), sticker→image, video→audio,
  HD upscaling, view-once and deleted-message recovery.
- Downloads: YouTube (`play`, `ytdl`, `yts`), TikTok, Instagram, generic
  video/music.
- Documents: local **document → PDF** and
  **PDF → DOCX/TXT/MD/HTML/RTF/PNG/JPG** (nothing uploaded).
- Games: inline chess, tic-tac-toe, snakes & ladders, werewolf, Minecraft-themed
  adventure, ~40 quiz families.
- Ops: built-in supervisor, single-instance lock, hot reload, live control
  console, in-chat stats, self-update from GitHub.
- Extras: WhatsApp ⇄ Minecraft XMPP bridge, BMKG earthquake info, scheduled
  messages, federation between bot instances.

---

[2.0.0]: https://github.com/anargya-anubhawa/bot-wangsaff/compare/199fd87...HEAD
[1.0.0]: https://github.com/anargya-anubhawa/bot-wangsaff/tree/e9e5ed7
