import http from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { createTikFinityClient } from "./tikfinity.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const HOST = "127.0.0.1";
const PORT = Number(process.env.MUSIC_BRIDGE_PORT || 4317);
const TOKEN_FILE = join(ROOT, ".music-bridge-token");
const STALE_AFTER_MS = 20_000;
// Las fuentes que emiten un solo evento por canción (como TikFinity) no envían
// avances periódicos, así que su estado caduca más despacio.
const SOURCE_STALE_AFTER_MS = new Map([["tikfinity", 10 * 60_000]]);
const MAX_BODY_BYTES = 12 * 1024;
const ALLOWED_SOURCES = new Set(["youtube", "youtube_music", "tikfinity"]);
const ALLOWED_ARTWORK_HOSTS = new Set([
  "i.ytimg.com",
  "yt3.ggpht.com",
  "yt4.ggpht.com",
  "lh3.googleusercontent.com",
  "yt3.googleusercontent.com",
  "i.scdn.co",
  "mosaic.scdn.co",
]);
const TIKFINITY_WS_URL = process.env.TIKFINITY_WS_URL?.trim() || "ws://localhost:21213/";
const TIKFINITY_ENABLED = process.env.TIKFINITY_ENABLED !== "0";

let nowPlaying = null;

async function loadToken() {
  if (process.env.MUSIC_BRIDGE_TOKEN?.trim()) {
    return process.env.MUSIC_BRIDGE_TOKEN.trim();
  }

  try {
    return (await readFile(TOKEN_FILE, "utf8")).trim();
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }

  const generated = randomBytes(32).toString("hex");
  try {
    await writeFile(TOKEN_FILE, generated + "\n", { flag: "wx", mode: 0o600 });
    return generated;
  } catch (error) {
    if (error?.code !== "EEXIST") throw error;
    return (await readFile(TOKEN_FILE, "utf8")).trim();
  }
}

function sendJson(response, status, data) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
  });
  response.end(JSON.stringify(data));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let size = 0;
    let tooLarge = false;
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      size += Buffer.byteLength(chunk, "utf8");
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        return;
      }
      if (!tooLarge) raw += chunk;
    });
    request.on("end", () => {
      if (tooLarge) {
        reject(new Error("body_too_large"));
        return;
      }
      try {
        resolve(JSON.parse(raw || "{}"));
      } catch {
        reject(new Error("invalid_json"));
      }
    });
    request.on("error", reject);
  });
}

function tokenMatches(request, expected) {
  const supplied = (request.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
  if (!supplied || supplied.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
}

function safeArtworkUrl(value) {
  if (!value) return "";
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && ALLOWED_ARTWORK_HOSTS.has(parsed.hostname) ? parsed.href : "";
  } catch {
    return "";
  }
}

function safeTrackUrl(value) {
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

function boundedNumber(value, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(max, Math.floor(number))) : 0;
}

function staleAfterMsFor(source) {
  return SOURCE_STALE_AFTER_MS.get(source) ?? STALE_AFTER_MS;
}

async function serveStatic(response, filename, contentType) {
  try {
    const content = await readFile(join(ROOT, filename));
    response.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
    });
    response.end(content);
  } catch {
    sendJson(response, 500, { error: "asset_unavailable" });
  }
}

function applyTrackPayload(payload) {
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

async function main() {
  const token = await loadToken();

  const tikfinityState = { connected: false, lastEventAt: 0, lastSongAt: 0 };
  const tikfinityEvents = new Map();

  let tikfinity = null;
  if (TIKFINITY_ENABLED) {
    tikfinity = createTikFinityClient({
      url: TIKFINITY_WS_URL,
      onSong: (song) => {
        applyTrackPayload({ source: "tikfinity", ...song });
        tikfinityState.lastSongAt = Date.now();
      },
      onStateChange: (connected) => {
        tikfinityState.connected = connected;
        // Si TikFinity se desconecta, limpiamos su pista para no mostrar
        // metadatos congelados en el overlay.
        if (!connected && nowPlaying?.source === "tikfinity") {
          nowPlaying = null;
        }
      },
      onEventSeen: (eventName) => {
        const seen = tikfinityEvents.get(eventName) ?? { count: 0, lastAt: 0 };
        seen.count += 1;
        seen.lastAt = Date.now();
        tikfinityEvents.set(eventName, seen);
        tikfinityState.lastEventAt = seen.lastAt;
      },
    });
  }

  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url || "/", "http://" + HOST);

    if (request.method === "OPTIONS") {
      response.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Authorization, Content-Type",
        "Cache-Control": "no-store",
      });
      response.end();
      return;
    }

    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/overlay")) {
      await serveStatic(response, "overlay.html", "text/html; charset=utf-8");
      return;
    }
    if (request.method === "GET" && url.pathname === "/overlay.css") {
      await serveStatic(response, "overlay.css", "text/css; charset=utf-8");
      return;
    }
    if (request.method === "GET" && url.pathname === "/overlay.js") {
      await serveStatic(response, "overlay.js", "text/javascript; charset=utf-8");
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/now-playing") {
      const fresh = nowPlaying && Date.now() - nowPlaying.updatedAt <= staleAfterMsFor(nowPlaying.source);
      sendJson(response, 200, { track: fresh ? nowPlaying : null });
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/tikfinity/status") {
      const events = [...tikfinityEvents.entries()]
        .map(([name, seen]) => ({ name, count: seen.count, lastAt: seen.lastAt }))
        .sort((a, b) => b.lastAt - a.lastAt)
        .slice(0, 20);
      sendJson(response, 200, {
        enabled: TIKFINITY_ENABLED,
        url: TIKFINITY_WS_URL,
        connected: tikfinityState.connected,
        lastEventAt: tikfinityState.lastEventAt,
        lastSongAt: tikfinityState.lastSongAt,
        events,
      });
      return;
    }

    if (url.pathname === "/api/now-playing" && request.method === "POST") {
      if (!tokenMatches(request, token)) {
        sendJson(response, 401, { error: "unauthorized" });
        return;
      }

      let payload;
      try {
        payload = await readJson(request);
      } catch (error) {
        sendJson(response, error.message === "body_too_large" ? 413 : 400, { error: error.message });
        return;
      }

      const result = applyTrackPayload(payload);
      if (result.error) {
        sendJson(response, 400, { error: result.error });
        return;
      }

      sendJson(response, 200, result);
      return;
    }

    sendJson(response, 404, { error: "not_found" });
  });

  server.listen(PORT, HOST, () => {
    console.log("");
    console.log("Overlay Music Bridge listo.");
    console.log("Overlay de OBS: http://" + HOST + ":" + PORT + "/overlay");
    console.log("Vista de prueba: http://" + HOST + ":" + PORT + "/overlay?demo=1");
    console.log("Token para la extensión (guárdalo en sus opciones):");
    console.log(token);
    console.log("");
    if (TIKFINITY_ENABLED) {
      console.log("Fuente TikFinity: " + TIKFINITY_WS_URL);
      console.log("Estado de TikFinity: http://" + HOST + ":" + PORT + "/api/tikfinity/status");
    } else {
      console.log("Fuente TikFinity desactivada (TIKFINITY_ENABLED=0).");
    }
    console.log("");
    console.log("El servidor escucha solo en 127.0.0.1. Pulsa Ctrl+C para detenerlo.");
  });

  process.on("SIGTERM", () => {
    tikfinity?.stop();
    server.close(() => process.exit(0));
  });
}

main().catch((error) => {
  console.error("No se pudo iniciar Music Bridge:", error);
  process.exitCode = 1;
});
