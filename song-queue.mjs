// Cola de peticiones del público: entrada por comando de chat, con cooldown
// por usuario, deduplicación y tope de longitud. Todo en memoria del puente.
export function createSongQueue({ cooldownMs = 60_000, maxLength = 30, now = () => Date.now() } = {}) {
  let playing = null;
  let nextId = 1;
  const items = [];
  const lastRequestAt = new Map();
  const stats = { accepted: 0, rejected: 0 };

  function reject(reason) {
    stats.rejected += 1;
    return { ok: false, reason };
  }

  function sameKey(item, videoId, query) {
    if (videoId) return item.videoId === videoId;
    return !item.videoId && item.query.toLowerCase() === query.toLowerCase();
  }

  function enqueue({ videoId = null, title = "", query, requestedBy }) {
    const user = String(requestedBy || "anon").replace(/^@/, "").slice(0, 40);
    if (!query) return reject("empty");
    const elapsed = now() - (lastRequestAt.get(user) || 0);
    if (cooldownMs > 0 && elapsed < cooldownMs) return reject("cooldown");
    if (playing && sameKey(playing, videoId, query)) return reject("duplicate");
    if (items.some((item) => sameKey(item, videoId, query))) return reject("duplicate");
    if (items.length >= maxLength) return reject("full");
    lastRequestAt.set(user, now());
    const item = {
      id: nextId,
      videoId,
      title: String(title || "").slice(0, 180),
      query,
      requestedBy: user,
      requestedAt: now(),
    };
    nextId += 1;
    items.push(item);
    stats.accepted += 1;
    return { ok: true, item };
  }

  function advance() {
    playing = items.shift() || null;
    return playing;
  }

  function clear() {
    items.length = 0;
    playing = null;
  }

  function snapshot() {
    return {
      playing,
      queue: items.map((item) => ({ ...item })),
      stats: { ...stats },
    };
  }

  return { enqueue, advance, clear, snapshot };
}
