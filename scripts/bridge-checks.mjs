import assert from "node:assert/strict";

export async function runBridgeChecks({ baseUrl, token }) {
  const overlayResponse = await fetch(baseUrl + "/overlay");
  assert.equal(overlayResponse.status, 200);
  assert.match(await overlayResponse.text(), /id="music-overlay"/);

  const cssResponse = await fetch(baseUrl + "/overlay.css");
  assert.equal(cssResponse.status, 200);

  const jsResponse = await fetch(baseUrl + "/overlay.js");
  assert.equal(jsResponse.status, 200);

  const unauthorized = await fetch(baseUrl + "/api/now-playing", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source: "youtube", title: "No autorizado" })
  });
  assert.equal(unauthorized.status, 401);

  const payload = {
    source: "youtube_music",
    title: "Prueba de reproducción",
    artist: "Overlay Music",
    artworkUrl: "https://i.ytimg.com/vi/example/hqdefault.jpg",
    trackUrl: "https://music.youtube.com/watch?v=example",
    durationMs: 210000,
    progressMs: 45000,
    isPlaying: true
  };

  const update = await fetch(baseUrl + "/api/now-playing", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + token
    },
    body: JSON.stringify(payload)
  });
  assert.equal(update.status, 200);

  const state = await (await fetch(baseUrl + "/api/now-playing")).json();
  assert.equal(state.track?.title, payload.title);
  assert.equal(state.track?.artist, payload.artist);
  assert.equal(state.track?.source, payload.source);
  assert.equal(state.track?.isPlaying, true);
  assert.equal(state.track?.progressMs, payload.progressMs);

  const invalidSource = await fetch(baseUrl + "/api/now-playing", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + token
    },
    body: JSON.stringify({ source: "unknown", title: "Fuente no soportada" })
  });
  assert.equal(invalidSource.status, 400);

  const preflight = await fetch(baseUrl + "/api/now-playing", {
    method: "OPTIONS",
    headers: {
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "authorization,content-type"
    }
  });
  assert.equal(preflight.status, 204);
}
