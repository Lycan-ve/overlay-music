# Overlay Music

Independent, local-first music overlay for OBS. It reads playback metadata from YouTube / YouTube Music (via the bundled Chrome/Edge extension) or from TikFinity's local Event API, displays it in a compact, transparent browser source, and lets your TikTok audience request songs that play automatically.

## Features

- Compact 520 × 110 transparent overlay with title, artist, artwork, playback state, progress and equalizer.
- Song requests from TikTok chat (`!sr`), played by a built-in YouTube player with a public queue, a permanent "!sr Artista - Canción" hint, and the request mirrored on the music card.
- Local bridge bound to `127.0.0.1`; track and queue state stay in memory, nothing is sent to a hosted backend.
- Token-protected local endpoint for metadata updates.

## Quick start

```bash
npm install
npm start
```

The bridge listens only on `127.0.0.1:4317` and prints a token (saved to `.music-bridge-token`, excluded from Git).

### Browser extension (YouTube source)

1. Open `chrome://extensions` or `edge://extensions`, enable Developer mode, choose **Load unpacked** and select the `extension/` folder.
2. Open the extension's **Options** page and paste the bridge token.

The extension sends playback metadata only; it never captures or transmits audio.

### OBS

Browser Source: `http://127.0.0.1:4317/overlay`, 520 × 110, transparent background. The card hides when there is no recent playback state.

### Song requests (your audience picks the music)

See [docs/song-requests.md](docs/song-requests.md). In short:

1. Viewers type `!sr <song title or YouTube link>` in the TikTok chat (also `!cancion`, `!solicitar`, `!songrequest`).
2. Add a Browser Source with `http://127.0.0.1:4317/player`: it plays the queue via YouTube's IFrame API, shows "title · requested by @user", the full queue list and the "!sr Artista - Canción" hint; the music card overlay mirrors the request while it plays.
3. Optional env vars: `YOUTUBE_API_KEY` (resolves titles to videos; without it only links work), `REQUEST_COOLDOWN_SECONDS` (default 60), `MAX_QUEUE` (default 30).

### TikFinity (TikTok LIVE)

See [docs/tikfinity-source.md](docs/tikfinity-source.md).

## Development

```bash
npm install
npm test
```

The smoke test covers the overlay assets, authentication, playback updates, CORS, source validation, the TikFinity song-event normalization and the song-request queue. It needs neither OBS, a YouTube login nor a running TikFinity.

## Spotify compatibility

This project does not connect to Spotify's API or scrape the Spotify player; it only reads metadata that the user's own players expose locally, the TikFinity integration only reads events from TikFinity's local WebSocket, and song requests are resolved only through YouTube's official Data API.

## Project layout

```text
overlay-music/
├── server.mjs
├── config.mjs
├── routes.mjs
├── http-utils.mjs        # JSON, token, static files
├── validators.mjs        # URL and number validation
├── track-state.mjs       # now-playing state
├── token.mjs
├── status-route.mjs      # /api/tikfinity/status payload
├── tikfinity.mjs         # TikFinity WebSocket client
├── tikfinity-events.mjs  # song-event normalization
├── request-parser.mjs    # !sr chat command parsing
├── song-queue.mjs        # request queue (cooldown, dedupe, cap)
├── youtube-resolve.mjs   # title → video via YouTube Data API
├── queue-routes.mjs      # /api/queue endpoints
├── overlay.html/.css/.js
├── player.html/.js       # song-request player for OBS
├── scripts/              # smoke test modules
├── docs/                 # per-source documentation
└── extension/
```
