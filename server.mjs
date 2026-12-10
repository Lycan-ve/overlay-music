import http from "node:http";
import { HOST, PORT, TIKFINITY_ENABLED, TIKFINITY_WS_URL } from "./config.mjs";
import { loadToken } from "./token.mjs";
import { createTikFinityClient } from "./tikfinity.mjs";
import { applyTrackPayload, clearTrack } from "./track-state.mjs";
import { createRequestHandler } from "./routes.mjs";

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
    createRequestHandler({ token, tikfinityState, tikfinityEvents })
  );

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
