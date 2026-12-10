# Overlay Music

Independent, local-first music overlay for OBS. It reads playback metadata from YouTube / YouTube Music (via the bundled Chrome/Edge extension) or from TikFinity's local Event API, and displays it in a compact, transparent browser source.

## Features

- Compact 520 × 110 transparent overlay with title, artist, artwork, playback state, progress and equalizer.
- Local bridge bound to `127.0.0.1`; track state stays in memory, nothing is sent to a hosted backend.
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

### TikFinity (TikTok LIVE)

See [docs/tikfinity-source.md](docs/tikfinity-source.md).

## Development

```bash
npm install
npm test
```

The smoke test covers the overlay assets, authentication, playback updates, CORS, source validation and the TikFinity song-event normalization. It needs neither OBS, a YouTube login nor a running TikFinity.

## Spotify compatibility

This project does not connect to Spotify's API or scrape the Spotify player; it only reads metadata that the user's own players expose locally, and the TikFinity integration only reads events from TikFinity's local WebSocket.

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
├── overlay.html/.css/.js
├── scripts/              # smoke test modules
├── docs/                 # per-source documentation
└── extension/
```
