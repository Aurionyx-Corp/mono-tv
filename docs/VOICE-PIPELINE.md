# Mono TV — voice and narration pipeline

## Character-based voice casting

Voice identity belongs to a character, not to an entire episode:

- Male characters use the configured Lev voice.
- Female characters use the configured Masha voice.
- Each narration segment declares its character and voice so dialogue can switch speakers naturally.

The current first Mono News episode uses the male presenter character and Lev.

## Source-of-truth files

- `data/voice-cast.json` — provider, locale, voice IDs, playback policy, and per-episode scene assignments.
- `data/narration/<episode-id>.json` — approved text segments and character/voice assignments.
- `audio/<episode-id>/<segment-id>.mp3` — intended pre-rendered audio output.

The audio directory is an output target; the first episode's MP3 files have not yet been generated.

## Playback strategy

Pre-rendered MP3 segments are the reliable target for browser and Telegram Mini App playback. Browser SpeechSynthesis can remain a temporary desktop/browser fallback during testing, but it must not be treated as a guaranteed voice solution inside Telegram's embedded browser.

The player should:
1. Load the voice manifest for the episode.
2. Match the current scene ID to its audio file.
3. Start the audio only after a user gesture when required by browser autoplay rules.
4. Keep scene changes synchronized with audio completion.
5. Stop and release audio when the episode closes or the scene changes.
6. Show a clear fallback state if a segment is unavailable.

## Generation and review

A speech provider must be selected and configured on a protected backend or controlled build pipeline. Credentials must be stored as secrets and never committed to this public repository.

Before publication, review:
- pronunciation of names and place names;
- consistent voice identity across episodes;
- segment timing and scene synchronization;
- audio file availability and format;
- playback in desktop Chrome, Android Chrome, and Telegram Mini App.

No audio file should be marked ready until the MP3 exists and has been tested on the target clients.
