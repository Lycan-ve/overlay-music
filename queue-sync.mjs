// Sincroniza la petición en reproducción con el estado now-playing del puente:
// así el overlay (/overlay) muestra también lo que /player reproduce del chat.
// La fuente "requests" solo la escribe este módulo; clearTrack borra únicamente
// si la pista activa es de esa fuente, así no pisa a la extensión ni a TikFinity.
export function createQueueSync({ queue, applyTrack, clearTrack }) {
  function sync() {
    const playing = queue.snapshot().playing;
    if (playing && playing.videoId) {
      applyTrack({
        source: "requests",
        title: playing.title || playing.query,
        artist: "pedido por @" + playing.requestedBy,
        trackUrl: "https://www.youtube.com/watch?v=" + playing.videoId,
        isPlaying: true,
      });
    } else {
      clearTrack("requests");
    }
  }

  return {
    enqueue: (...args) => queue.enqueue(...args),
    advance: (...args) => {
      const item = queue.advance(...args);
      sync();
      return item;
    },
    clear: (...args) => {
      queue.clear(...args);
      sync();
    },
    snapshot: (...args) => queue.snapshot(...args),
  };
}
