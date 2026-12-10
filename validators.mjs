import { ALLOWED_ARTWORK_HOSTS, SOURCE_STALE_AFTER_MS, STALE_AFTER_MS } from "./config.mjs";

export function safeArtworkUrl(value) {
  if (!value) return "";
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && ALLOWED_ARTWORK_HOSTS.has(parsed.hostname) ? parsed.href : "";
  } catch {
    return "";
  }
}

export function safeTrackUrl(value) {
  if (!value) return "";
  try {
    const parsed = new URL(value);
    const allowed = parsed.protocol === "https:" &&
      (parsed.hostname === "youtube.com" ||
       parsed.hostname === "www.youtube.com" ||
       parsed.hostname === "music.youtube.com" ||
       parsed.hostname === "open.spotify.com" ||
       parsed.hostname.endsWith(".youtube.com"));
    return allowed ? parsed.href : "";
  } catch {
    return "";
  }
}

export function boundedNumber(value, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(max, Math.floor(number))) : 0;
}

export function staleAfterMsFor(source) {
  return SOURCE_STALE_AFTER_MS.get(source) ?? STALE_AFTER_MS;
}
