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

All `src` and `poster` paths should be relative URLs beginning with `./` or valid HTTPS URLs. Episode HTML should be self-contained and should not rely on local filesystem paths.

## Run locally

Serve the repository over HTTP (for example with VS Code Live Server). Opening `index.html` directly as a `file://` URL will prevent the browser from fetching the JSON catalog.

## GitHub Pages

In repository Settings → Pages, choose **Deploy from a branch**, select `main` and `/(root)`. The app will be available at:

`https://aurionyx-corp.github.io/mono-tv/`

If Pages is not enabled yet, the repository source is still ready.

## Offline mode

- The web app shell is cached by `sw.js`, so an installed/previously opened app can reopen offline after its first successful load.
- Each episode can be saved from its catalog card. The HTML is stored in IndexedDB and can be played from **My downloads** without a network connection.
- Saved episodes can be removed from the downloads library. The app displays an approximate storage total.
- The current web version stores data inside the browser's origin storage. It is not the same as Android's private native app directory and is not a guarantee against access by a technically advanced device owner. Browser storage may also be cleared by the user or the operating system.
- For stronger app-level isolation, encrypted storage, and native download management, the same catalog format can later be used by a dedicated Android app.

For reliable offline playback, episode HTML should be self-contained (inline images/media or package all required resources with the episode). The first Mono News HTML episode is designed around embedded image data and browser speech synthesis.
