# Telegram Serverless — Mono TV bot foundation

This folder contains the first Telegram Serverless handler for `@MonoTV_app_Bot`.

## What is prepared

- `tgcloud/handlers/message.js` handles private-chat messages.
- `/start`, `/help`, `/about`, and `/open` have explicit responses.
- The bot sends an **Открыть Mono TV** Mini App button.
- Unknown commands and ordinary text receive a short, safe help response.
- No bot token, CLI access token, or other secret is stored in this repository.
- The existing GitHub Pages Mini App URL remains unchanged for this first stage.

## Important deployment boundary

The source is prepared in GitHub, but it is **not deployed**. Early access alone does not deploy code. The bot owner must enable Serverless for this bot in BotFather and authorize the local CLI using the separate **Serverless → CLI Access** token. Never paste that token or the Bot API token into chat, issues, commits, or source files.

Telegram's CLI project creator is designed to add its files to an existing front-end project without overwriting existing files. From a fresh clone of this repository:

```bash
npm create @tgcloud/bot .
npx tgcloud login
npx tgcloud run handlers/message '{ chat: { id: 1, type: "private" }, text: "/start" }'
npx tgcloud run handlers/message '{ chat: { id: 1, type: "private" }, text: "/help" }'
npx tgcloud status
npx tgcloud diff
```

Review the diff and test output before deploying. Only after the owner has confirmed the target bot and reviewed the complete change set should `npx tgcloud push` be run.

The project creator supplies the CLI package, configuration, and local ignored credential state. Keep `.tgcloud/` out of Git. No database migration is needed for this handler.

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

The automated test covers command parsing and response text only. A real Telegram test is still required to verify BotFather enablement, Mini App button rendering, and actual message delivery.
