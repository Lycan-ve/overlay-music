import assert from "node:assert/strict";
import { looksLikeSongEvent, normalizeSongEvent } from "../tikfinity-events.mjs";

export function runTikfinityNormalizationChecks() {
  assert.equal(looksLikeSongEvent("gift"), false, "gift no es un evento de canción");
  assert.equal(looksLikeSongEvent("SongChange"), true, "songChange debe detectarse como canción");

  const normalized = normalizeSongEvent({
    event: "song",
    data: {
      title: "Canción de prueba",
      artist: "Artista de prueba",
      coverArt: "https://i.scdn.co/image/abc",
      duration: 214,
      progress: 30,
      state: "playing"
    }
  });
  assert.equal(normalized?.title, "Canción de prueba");
  assert.equal(normalized?.artist, "Artista de prueba");
  assert.equal(normalized?.durationMs, 214000, "la duración en segundos debe convertirse a milisegundos");
  assert.equal(normalized?.progressMs, 30000);
  assert.equal(normalized?.isPlaying, true);
  assert.equal(normalizeSongEvent({ event: "chat", data: { comment: "hola" } }), null);
}

export async function runTikfinityBridgeChecks({ baseUrl, token }) {
  const statusResponse = await fetch(baseUrl + "/api/tikfinity/status");
  assert.equal(statusResponse.status, 200, "El estado de TikFinity debe responder 200");
  const status = await statusResponse.json();
  assert.equal(status.enabled, false, "TikFinity debe estar desactivado en la prueba");

  const update = await fetch(baseUrl + "/api/now-playing", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + token
    },
    body: JSON.stringify({
      source: "tikfinity",
      title: "Solicitud del chat",
      artist: "Artista TikTok",
      artworkUrl: "https://i.scdn.co/image/abc",
      durationMs: 180000,
      progressMs: 0,
      isPlaying: true
    })
  });
  assert.equal(update.status, 200, "El puente debe aceptar la fuente tikfinity");

  const state = await (await fetch(baseUrl + "/api/now-playing")).json();
  assert.equal(state.track?.source, "tikfinity");
  assert.equal(state.track?.title, "Solicitud del chat");
}
