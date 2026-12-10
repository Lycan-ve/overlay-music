// TikFinity no documenta aún un evento de canción: tratamos como canción
// cualquier evento cuyo nombre contenga una de estas pistas.
const SONG_EVENT_HINTS = ["song", "track", "nowplaying", "spotify"];

export function looksLikeSongEvent(eventName) {
  const name = String(eventName || "").toLowerCase();
  return SONG_EVENT_HINTS.some((hint) => name.includes(hint));
}

// Duraciones a veces en segundos y a veces en ms: < 3600 se lee como segundos.
export function normalizeDurationValue(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return 0;
  return number < 3600 ? Math.round(number * 1000) : Math.round(number);
}

function pickString(source, keys, maxLength = 180) {
  if (!source || typeof source !== "object") return "";
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim().slice(0, maxLength);
    }
  }
  return "";
}

export function normalizeSongEvent(message) {
  const candidates = [];
  const push = (value) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      candidates.push(value);
    }
  };
  push(message);
  push(message?.data);
  push(message?.data?.song);
  push(message?.data?.track);
  push(message?.song);
  push(message?.track);

  for (const candidate of candidates) {
    const title = pickString(candidate, ["title", "name", "trackName", "songTitle"]);
    if (!title) continue;

    const rawState = String(candidate.state ?? candidate.status ?? "").toLowerCase();
    return {
      title,
      artist: pickString(candidate, ["artist", "artistName", "creator", "author", "channel"]),
      artworkUrl: pickString(candidate, ["artworkUrl", "coverArt", "cover", "albumArt", "imageUrl", "image"], 500),
      trackUrl: pickString(candidate, ["trackUrl", "spotifyUrl", "url", "link"], 500),
      durationMs: normalizeDurationValue(candidate.durationMs ?? candidate.duration ?? candidate.lengthMs ?? candidate.length),
      progressMs: normalizeDurationValue(candidate.progressMs ?? candidate.progress ?? candidate.elapsedMs ?? candidate.elapsed),
      isPlaying: typeof candidate.isPlaying === "boolean"
        ? candidate.isPlaying
        : !["paused", "pause", "stopped"].includes(rawState),
    };
  }
  return null;
}
