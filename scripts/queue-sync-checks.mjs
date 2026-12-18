import assert from "node:assert/strict";
import { createSongQueue } from "../song-queue.mjs";
import { createQueueSync } from "../queue-sync.mjs";

// Verifica que cada avance de la cola se refleje en el estado now-playing
// (fuente "requests") y que se limpie cuando no hay petición con video.
export function runQueueSyncChecks() {
  const queue = createSongQueue({ cooldownMs: 0 });
  const applied = [];
  const cleared = [];
  const sync = createQueueSync({
    queue,
    applyTrack: (payload) => applied.push(payload),
    clearTrack: (source) => cleared.push(source),
  });

  queue.enqueue({ videoId: "abc12345678", title: "Bad Apple", query: "Bad Apple", requestedBy: "@ana" });
  queue.enqueue({ query: "sin video", requestedBy: "beto" });

  sync.advance();
  assert.equal(applied.length, 1);
  assert.equal(applied[0].source, "requests");
  assert.equal(applied[0].title, "Bad Apple");
  assert.equal(applied[0].artist, "pedido por @ana");
  assert.equal(applied[0].trackUrl, "https://www.youtube.com/watch?v=abc12345678");
  assert.equal(applied[0].isPlaying, true);

  sync.advance(); // la siguiente petición quedó sin video resuelto
  assert.equal(cleared[cleared.length - 1], "requests");

  sync.clear();
  assert.equal(cleared[cleared.length - 1], "requests");
  assert.equal(sync.snapshot().playing, null);
  assert.deepEqual(sync.snapshot().queue, []);
}
