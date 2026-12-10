import WebSocket from "ws";

// TikFinity todavía no documenta un evento de canción en su API de eventos, así
// que el conector trata como canción cualquier evento cuyo nombre contenga una
// de estas pistas y normaliza los nombres de campo más habituales.
const SONG_EVENT_HINTS = ["song", "track", "nowplaying", "spotify"];

export function looksLikeSongEvent(eventName) {
  const name = String(eventName || "").toLowerCase();
  return SONG_EVENT_HINTS.some((hint) => name.includes(hint));
}

// TikFinity y TikTok-Live-Connector entregan las duraciones a veces en segundos
// y a veces en milisegundos. Una canción dura menos de una hora, así que un
// valor menor que 3600 se interpreta como segundos.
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

export function createTikFinityClient({
  url,
  onSong,
  onStateChange,
  onEventSeen,
  reconnectBaseMs = 1_000,
  reconnectMaxMs = 30_000,
}) {
  let socket = null;
  let attempt = 0;
  let reconnectTimer = null;
  let stopped = false;
  let connected = false;

  function setConnected(value) {
    if (connected === value) return;
    connected = value;
    onStateChange?.(value);
  }

  function scheduleReconnect() {
    if (stopped || reconnectTimer) return;
    const delay = Math.min(reconnectMaxMs, reconnectBaseMs * 2 ** Math.min(attempt, 10));
    attempt += 1;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  }

  function handleRawMessage(raw) {
    let message;
    try {
      message = JSON.parse(String(raw));
    } catch {
      return;
    }
    const eventName = typeof message?.event === "string" ? message.event : "";
    if (!eventName) return;
    onEventSeen?.(eventName);
    if (!looksLikeSongEvent(eventName)) return;
    const song = normalizeSongEvent(message.data ?? message);
    if (!song) return;
    onSong(song);
  }

  function connect() {
    if (stopped) return;
    let nextSocket;
    try {
      nextSocket = new WebSocket(url);
    } catch {
      scheduleReconnect();
      return;
    }
    socket = nextSocket;

    nextSocket.on("open", () => {
      attempt = 0;
      setConnected(true);
    });
    nextSocket.on("message", handleRawMessage);
    // Los errores de conexión terminan en "close", que se encarga de reconectar.
    nextSocket.on("error", () => {});
    nextSocket.on("close", () => {
      if (socket === nextSocket) socket = null;
      setConnected(false);
      scheduleReconnect();
    });
  }

  function stop() {
    stopped = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (socket) {
      try {
        socket.close();
      } catch {
        // El socket ya estaba cerrado.
      }
      socket = null;
    }
    setConnected(false);
  }

  connect();

  return {
    getStatus: () => ({ url, connected, stopped }),
    stop,
  };
}
