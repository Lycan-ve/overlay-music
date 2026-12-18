import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = dirname(fileURLToPath(import.meta.url));
export const HOST = "127.0.0.1";
export const PORT = Number(process.env.MUSIC_BRIDGE_PORT || 4317);
export const TOKEN_FILE = join(ROOT, ".music-bridge-token");
export const STALE_AFTER_MS = 20_000;
// Las fuentes que emiten un solo evento por canción (como TikFinity) no envían
// avances periódicos, así que su estado caduca más despacio.
export const SOURCE_STALE_AFTER_MS = new Map([["tikfinity", 10 * 60_000], ["requests", 15 * 60_000]]);
export const MAX_BODY_BYTES = 12 * 1024;
export const ALLOWED_SOURCES = new Set(["youtube", "youtube_music", "tikfinity", "requests"]);
export const ALLOWED_ARTWORK_HOSTS = new Set([
  "i.ytimg.com",
  "yt3.ggpht.com",
  "yt4.ggpht.com",
  "lh3.googleusercontent.com",
  "yt3.googleusercontent.com",
  "i.scdn.co",
  "mosaic.scdn.co",
]);
export const TIKFINITY_WS_URL = process.env.TIKFINITY_WS_URL?.trim() || "ws://localhost:21213/";
export const TIKFINITY_ENABLED = process.env.TIKFINITY_ENABLED !== "0";

// Peticiones del público: para aceptar pedidos por título (!sr canción) hace
// falta una API key gratuita de YouTube Data; sin key solo funcionan links.
export const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY?.trim() || "AIzaSyArR9KGyXCZNSEYgkAn9DNBJktuQ6GjAhM";
export const REQUEST_COOLDOWN_MS = Math.max(0, Number(process.env.REQUEST_COOLDOWN_SECONDS || 60)) * 1000;
export const MAX_QUEUE_LENGTH = Math.max(1, Number(process.env.MAX_QUEUE || 30));
