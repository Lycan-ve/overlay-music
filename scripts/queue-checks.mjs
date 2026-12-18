import assert from "node:assert/strict";
import { parseRequest } from "../request-parser.mjs";
import { createSongQueue } from "../song-queue.mjs";

// Verificaciones de la cola de peticiones: parseo del comando, cooldown,
// deduplicación, avance y tope de longitud.
export function runQueueChecks() {
  assert.deepEqual(parseRequest("!sr Bad Apple"), { videoId: null, query: "Bad Apple" });
  assert.deepEqual(
    parseRequest("!cancion https://youtu.be/dQw4w9WgXcQ"),
    { videoId: "dQw4w9WgXcQ", query: "https://youtu.be/dQw4w9WgXcQ" }
  );
  assert.equal(parseRequest("!sr"), null);
  assert.equal(parseRequest("hola mundo"), null);

  let clock = 1_000;
  const queue = createSongQueue({ cooldownMs: 60_000, maxLength: 3, now: () => clock });
  assert.equal(queue.enqueue({ query: "A", requestedBy: "ana" }).ok, true);
  assert.equal(queue.enqueue({ query: "B", requestedBy: "ana" }).reason, "cooldown");
  clock += 61_000;
  assert.equal(queue.enqueue({ query: "B", requestedBy: "ana" }).ok, true);
  assert.equal(queue.enqueue({ query: "A", requestedBy: "beto" }).reason, "duplicate");
  assert.equal(queue.enqueue({ query: "C", requestedBy: "beto" }).ok, true);
  assert.equal(queue.enqueue({ query: "D", requestedBy: "beto" }).reason, "full");

  const advanced = queue.advance();
  assert.equal(advanced.query, "A");
  assert.equal(queue.snapshot().playing.query, "A");
  assert.equal(queue.snapshot().queue.length, 2);

  queue.clear();
  assert.equal(queue.snapshot().playing, null);
  assert.equal(queue.snapshot().queue.length, 0);
}
