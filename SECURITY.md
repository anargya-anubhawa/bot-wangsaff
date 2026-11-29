# Security Policy

## Supported versions

This is an actively developed personal project. Only the latest release line is
supported with security fixes.

| Version | Supported |
| --- | --- |
| 2.x (current) | ✅ |
| 1.x | ❌ |

## Reporting a vulnerability

**Please do not open a public issue for a security problem.**

Report it privately via GitHub's
[Security Advisories](https://github.com/anargya-anubhawa/bot-wangsaff/security/advisories/new)
("Report a vulnerability"), or by contacting the maintainer directly at the
address in `package.json` / `git log`.

Please include:

- a description of the issue and its impact,
- steps to reproduce,
- the affected file(s) or command(s),
- any suggested fix.

Secrets and personal data in logs (WhatsApp JIDs, phone numbers, tokens) must be
redacted before sharing.

## Handling secrets

This project interacts with a live WhatsApp account, so mishandling credentials
is the most realistic security risk.

- **`.env` is never committed.** Only `.env.example`, with empty placeholders,
  belongs in the repository.
- **`storage/` holds the live session.** `creds.json` and the key files under
  `storage/<SESSION_FOLDER>/` grant full access to the linked WhatsApp account.
  Never commit, paste or share that folder.
- **`database/` holds user data.** It is gitignored and should be treated as
  private.
- **`PARSESTIKER/`** contains a raw event log with real WhatsApp JIDs and phone
  numbers; it is gitignored.
- If you accidentally expose a token (WhatsApp session, API key, Telegram bot
  token, GitHub PAT), **rotate it immediately** — removing the file from a later
  commit is not enough, git history keeps it.

## Known historical exposure

Some third-party API keys that shipped with the original VEA core were committed
to `.env.example` in older history. They have been removed from the working tree.
If you maintain a fork from before that change, treat those keys as compromised
and rotate them.
