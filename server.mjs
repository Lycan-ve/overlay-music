import http from "node:http";
import {
  HOST,
  MAX_QUEUE_LENGTH,
  PORT,
  REQUEST_COOLDOWN_MS,
  TIKFINITY_ENABLED,
  TIKFINITY_WS_URL,
  YOUTUBE_API_KEY,
} from "./config.mjs";
import { loadToken } from "./token.mjs";
import { createTikFinityClient } from "./tikfinity.mjs";
import { parseRequest } from "./request-parser.mjs";
import { resolveVideo } from "./youtube-resolve.mjs";
import { createSongQueue } from "./song-queue.mjs";
import { createQueueSync } from "./queue-sync.mjs";
import { applyTrackPayload, clearTrack } from "./track-state.mjs";
import { createRequestHandler } from "./routes.mjs";

async function main() {
  const token = await loadToken();
  const queue = createSongQueue({ cooldownMs: REQUEST_COOLDOWN_MS, maxLength: MAX_QUEUE_LENGTH });

  // Envuelve la cola para que cada avance se publique en /api/now-playing:
  // así el overlay (/overlay) también muestra la canción que pidió el chat.
  const queueSync = createQueueSync({ queue, applyTrackPayload, clearTrack });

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
      onChat: async (data) => {
        const parsed = parseRequest(String(data?.comment ?? data?.message ?? ""));
        if (!parsed) return;
        const user = String(data?.uniqueId || data?.nickname || "anon");
        let videoId = parsed.videoId;
        if (!videoId && YOUTUBE_API_KEY) {
          const resolved = await resolveVideo(YOUTUBE_API_KEY, parsed.query);
          if (resolved) {
            videoId = resolved.videoId;
            parsed.title = resolved.title;
          }
        }
        queue.enqueue({ videoId, title: parsed.title || "", query: parsed.query, requestedBy: user });
      },
      onStateChange: (connected) => {
        tikfinityState.connected = connected;
        if (!connected) clearTrack("tikfinity");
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

  const server = http.createServer(
    createRequestHandler({ token, tikfinityState, tikfinityEvents, queue: queueSync })
  );

  server.listen(PORT, HOST, () => {
    console.log("");
    console.log("Overlay Music Bridge listo.");
    console.log("Overlay de OBS: http://" + HOST + ":" + PORT + "/overlay");
    console.log("Reproductor de peticiones: http://" + HOST + ":" + PORT + "/player");
    console.log("Vista de prueba: http://" + HOST + ":" + PORT + "/overlay?demo=1");
    console.log("Token para la extensión (guárdalo en sus opciones):");
    console.log(token);
    console.log("");
    console.log("Peticiones del público: !sr <canción o link de YouTube> en el chat.");
    console.log("Cola actual: http://" + HOST + ":" + PORT + "/api/queue");
    if (!YOUTUBE_API_KEY) {
      console.log("Sin YOUTUBE_API_KEY solo se aceptan peticiones con link de YouTube.");
    }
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
