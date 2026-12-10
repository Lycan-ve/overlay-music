import { ALLOWED_SOURCES } from "./config.mjs";
import { boundedNumber, safeArtworkUrl, safeTrackUrl, staleAfterMsFor } from "./validators.mjs";

let nowPlaying = null;

export function applyTrackPayload(payload) {
  const title = typeof payload.title === "string" ? payload.title.trim().slice(0, 180) : "";
  if (!title) {
    nowPlaying = null;
    return { ok: true, cleared: true };
  }

  const source = typeof payload.source === "string" ? payload.source : "";
  if (!ALLOWED_SOURCES.has(source)) {
    return { error: "unsupported_source" };
  }

  const track = {
    source,
    title,
    artist: typeof payload.artist === "string" ? payload.artist.trim().slice(0, 180) : "",
    artworkUrl: safeArtworkUrl(payload.artworkUrl),
    trackUrl: safeTrackUrl(payload.trackUrl),
    durationMs: boundedNumber(payload.durationMs, 86_400_000),
    progressMs: boundedNumber(payload.progressMs, 86_400_000),
    isPlaying: payload.isPlaying === true,
    updatedAt: Date.now(),
  };

  if (track.durationMs > 0 && track.progressMs > track.durationMs) {
    track.progressMs = track.durationMs;
  }

  nowPlaying = track;
  return { ok: true };
}

export function getFreshTrack() {
  const fresh = nowPlaying && Date.now() - nowPlaying.updatedAt <= staleAfterMsFor(nowPlaying.source);
  return fresh ? nowPlaying : null;
}

// Si una fuente se desconecta, limpiamos su pista para no mostrar metadatos
// congelados en el overlay.
export function clearTrack(source) {
  if (nowPlaying?.source === source) nowPlaying = null;
}
