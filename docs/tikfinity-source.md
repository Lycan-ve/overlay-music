# TikFinity song source

TikFinity exposes a local WebSocket endpoint at `ws://localhost:21213/` that re-emits every event of your TikTok LIVE session (see TikFinity's [Event API](https://tikfinity.com/app/es/tools/event-api)). The bridge connects to it automatically on startup and uses song-related events to update the overlay.

## Requirements

- The TikFinity Desktop App must run on the same computer and be connected to your live session.
- If you want the overlay to follow requested songs, make sure Song Requests is enabled in TikFinity.

## Configuration

Optional environment variables:

- `TIKFINITY_WS_URL`: WebSocket URL, defaults to `ws://localhost:21213/`.
- `TIKFINITY_ENABLED=0`: disables the TikFinity source.

## How it works

- TikFinity's Event API documentation does not list a dedicated song event yet. The connector treats any event whose name contains `song`, `track`, `nowplaying` or `spotify` as a song event and normalizes the common payload field names (`title`/`name`, `artist`/`creator`, `coverArt`/`artworkUrl`, `duration`, `progress`, ...).
- While you are live, open `http://127.0.0.1:4317/api/tikfinity/status` to see which events TikFinity is emitting and whether the connector is receiving them. If your TikFinity version sends song data under a different event name or fields, extend the matchers in `tikfinity-events.mjs`.
- When both sources are active, the most recent update wins. When the TikFinity connection drops, its track is cleared so the overlay never shows frozen metadata.

## Policy note

This integration only reads events from TikFinity's local WebSocket. It does not call Spotify's API and does not scrape the Spotify player.
