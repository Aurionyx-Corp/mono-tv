# Mono TV — AURIONYX Media

Mono TV is a responsive media application. Its interface is deployed once; new episodes are added independently through the repository catalog.

## Project structure

- `index.html` — application shell and player.
- `data/manifest.json` — catalog read by the app on every refresh.
- `shows/<show-id>/index.html` — self-contained HTML episodes.
- `assets/` — optional posters and shared media assets.

## Add an episode

1. Create a folder under `shows/`, for example `shows/mono-news-001/`.
2. Upload the episode HTML as `index.html`.
3. Add an entry to `data/manifest.json`:

```json
{
  "version": 1,
  "featured": "mono-news-001",
  "shows": [
    {
      "id": "mono-news-001",
      "title": "MonoNews: все игроки города Бон собрались",
      "description": "Первый выпуск Mono News.",
      "category": "Mono News",
      "date": "12.12.2026",
      "status": "ПРЕМЬЕРА",
      "poster": "",
      "src": "./shows/mono-news-001/index.html"
    }
  ]
}
```

4. Commit the changes. Mono TV will show the episode after the catalog is refreshed.

Episode `src` values must be local paths under `./shows/<episode-id>/` and must match the catalog ID. Poster values may use a local path under `./assets/` or an HTTPS URL. Other protocols, query-string paths, and encoded path segments are rejected by the runtime validator. Episode HTML should be self-contained and should not rely on local filesystem paths.

## Run locally

Serve the repository over HTTP (for example with VS Code Live Server). Opening `index.html` directly as a `file://` URL will prevent the browser from fetching the JSON catalog.

## GitHub Pages

In repository Settings → Pages, choose **Deploy from a branch**, select `main` and `/(root)`. The app will be available at:

`https://aurionyx-corp.github.io/mono-tv/`

If Pages is not enabled yet, the repository source is still ready.

## Offline mode

- The web app shell is cached by `sw.js`, so an installed/previously opened app can reopen offline after its first successful load.
- Each episode can be saved from its catalog card. The HTML and any available, validated MP3 scene tracks are stored together in IndexedDB; audio tracks are embedded into the saved episode so relative paths continue to work from the offline player. The saved episode can then be opened from **My downloads** without a network connection.
- Saved episodes can be removed from the downloads library. The app displays an approximate storage total. A hard 80 MiB total library cap prevents offline saves from growing without bound; each episode HTML download is limited to 5 MiB, each MP3 to 8 MiB, and embedded MP3 audio to 24 MiB per episode.
- The current web version stores data inside the browser's origin storage. It is not the same as Android's private native app directory and is not a guarantee against access by a technically advanced device owner. Browser storage may also be cleared by the user or the operating system.
- For stronger app-level isolation, encrypted storage, and native download management, the same catalog format can later be used by a dedicated Android app.

For reliable offline playback, episode HTML should be self-contained (inline images/media or package all required resources with the episode). The first Mono News HTML episode embeds its visual assets. Its offline save automatically packages generated MP3 scene files when they become available. Reliable voice playback still requires those generated files; browser speech synthesis may vary by browser and is not guaranteed inside Telegram Mini App. The current audio readiness report shows which scene files are still pending.

## Mono AI knowledge archive

- `data/knowledge.json` is the searchable archive used by Mono AI.
- `data/narration/<episode-id>.json` contains approved narration segments for an episode.
- After changing the catalog or narration, regenerate the archive with:

```bash
node scripts/build-knowledge.mjs
```

The generator reads the published catalog and matching narration files. Episodes marked `СКРЫТ` are excluded. If an episode has no narration file yet, its description is indexed as an overview.

## Library validation

Generate episode MP3 files (after configuring a protected Azure Speech resource) with:

```bash
node scripts/generate-audio.mjs mono-news-001
```

The generator reads credentials only from local environment variables `SPEECH_KEY` and `SPEECH_REGION`; do not commit secrets. MP3 files are written beside each episode at `shows/<episode-id>/audio/`, matching the player’s relative audio URLs. Existing audio files are skipped unless `--force` is supplied. Narration segments must match configured voice-cast scenes and are limited to 5,000 characters; streamed MP3 responses are capped at 8 MiB. Check which scenes are ready with `node scripts/report-audio-readiness.mjs`.

Run the checks locally before publishing:

```bash
node scripts/build-knowledge.mjs
node scripts/validate-library.mjs
node scripts/report-audio-readiness.mjs
```

GitHub Actions runs the same checks on pushes to `main` and pull requests. It verifies catalog structure, unique IDs, local episode paths, voice assignments, narration segments, audio paths, and consistency between published episodes and the Mono AI archive. It also reports which narration MP3 assets are still pending, checks that the generated knowledge file is committed, verifies offline-storage and service-worker cache limits, and checks keyboard focus behavior for the application dialogs.

## Current Mono AI capability

Mono AI is currently a client-side archive search with a chat interface and local browser history. It does not call a language model and does not send questions to a server. A real conversational model will require a protected backend; provider credentials must never be placed in this public repository.

## Platform planning documents

- [Editorial platform, roles, security, backups, and API boundary](docs/EDITORIAL-PLATFORM.md)
- [Editorial content contract and controlled publication flow](docs/EDITORIAL-CONTENT-CONTRACT.md)
- [Mono AI protected model backend plan](docs/AI-BACKEND.md)
- [Character voice casting and audio pipeline](docs/VOICE-PIPELINE.md)
