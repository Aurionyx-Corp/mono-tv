# Telegram Serverless — Mono TV bot foundation

This folder contains the first Telegram Serverless handler for `@MonoTV_app_Bot`.

## What is prepared

- `tgcloud/handlers/message.js` handles private-chat messages.
- `/start`, `/help`, `/about`, and `/open` have explicit responses.
- The **Открыть Mono TV** Mini App button is included on start/help/open and fallback replies.
- `/about` is a plain informational reply.
- Unknown commands and ordinary text receive a short, safe help response.
- No bot token, CLI access token, or other secret is stored in this repository.
- The existing GitHub Pages Mini App URL remains unchanged for this first stage.

## Owner-side activation and safe test

The source is prepared in GitHub, but it is **not deployed**. To activate Telegram Serverless, the bot owner must open this bot in @BotFather → **Serverless** and enable the feature. This unlocks a **CLI Access token**, which is separate from the normal Bot API token.

The current official workflow requires Node.js 18 or newer and the Telegram CLI:

```bash
npm create @tgcloud/bot .
npx tgcloud login
npx tgcloud run handlers/message '{ chat: { id: 1, type: "private" }, text: "/start" }'
npx tgcloud run handlers/message '{ chat: { id: 1, type: "private" }, text: "/help" }'
npx tgcloud status
npx tgcloud diff
```

Run these commands from a fresh clone of this repository. The project creator adds the CLI project files to an existing front-end folder without overwriting existing files. `npx tgcloud login` asks for the separate Serverless CLI Access token and stores it locally in `.tgcloud/`, which is git-ignored. Never paste either token into chat, issues, commits, source files, screenshots, or logs.

Review the local diff and test output. The `run` command tests a handler without deploying. A real `npx tgcloud push` is a separate publishing action and must only happen after the owner confirms the correct bot and reviews the complete diff. No database migration is needed for this first handler.

For future CI, the CLI supports a `TGCLOUD_TOKEN` environment variable. That is not configured here; do not add a workflow that exposes secrets to pull-request code. A GitHub Actions secret is only available to eligible workflows and does not automatically configure the Telegram bot.

## Mini App hosting remains separate

The current Mini App stays at:

`https://aurionyx-corp.github.io/mono-tv/`

Telegram Serverless can also host a Mini App from the same project at a Telegram-managed `tgcloud.ai` address. That is a separate migration: it changes the Mini App URL and requires a deliberate BotFather menu-button update plus real-device testing. This first bot-handler stage does not switch hosting or alter the existing public site.

## Local checks

Run:

```bash
node --check tgcloud/lib/messages.js
node --check tgcloud/handlers/message.js
node scripts/test-telegram-serverless.mjs
```

The automated test covers command parsing and response selection only. A real Telegram test is still required to verify BotFather enablement, Mini App button rendering, and actual message delivery.
