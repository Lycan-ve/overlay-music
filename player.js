// Reproductor de peticiones: consume la cola del puente y reproduce los videos
// con el reproductor IFrame de YouTube. Avanza solo al terminar o fallar.
(() => {
  const nowTitle = document.getElementById("now-title");
  const nowBy = document.getElementById("now-by");
  const queueList = document.getElementById("queue");
  let player = null;
  let ready = false;
  let apiLoaded = false;
  let currentVideoId = null;

  function render(snapshot) {
    const playing = snapshot.playing;
    if (playing) {
      nowTitle.textContent = playing.title || playing.query;
      nowBy.textContent = "🎵 pedido por @" + playing.requestedBy;
    } else {
      nowTitle.textContent = "Esperando peticiones…";
      nowBy.textContent = "La cola está vacía";
    }
    queueList.innerHTML = "";
    if (snapshot.queue.length === 0) {
      const li = document.createElement("li");
      li.id = "queue-empty";
      li.textContent = "Sin peticiones todavía";
      queueList.appendChild(li);
      return;
    }
    snapshot.queue.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = (item.title || item.query) + " · @" + item.requestedBy;
      queueList.appendChild(li);
    });
  }

  async function advance() {
    currentVideoId = null;
    try {
      await fetch("/api/queue/advance", { method: "POST" });
    } catch {
      // Sin respuesta del puente; el siguiente ciclo reintenta.
    }
    await refresh();
  }

  async function refresh() {
    try {
      const response = await fetch("/api/queue");
      const snapshot = await response.json();
      render(snapshot);
      // Si no suena nada y hay cola, promueve la primera petición.
      if (!snapshot.playing && snapshot.queue.length > 0) {
        await advance();
        return;
      }
      // Petición sin video resuelto (sin API key o sin resultados útiles): se salta.
      if (snapshot.playing && !snapshot.playing.videoId) {
        await advance();
        return;
      }
      const videoId = snapshot.playing && snapshot.playing.videoId;
      if (videoId && videoId !== currentVideoId && ready) {
        currentVideoId = videoId;
        player.loadVideoById(videoId);
      }
    } catch {
      // El puente local no responde; se reintenta en el siguiente ciclo.
    }
  }

  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player("video", {
      width: "100%",
      height: "100%",
      playerVars: { autoplay: 1, controls: 0, rel: 0, modestbranding: 1 },
      events: {
        onReady: () => { ready = true; refresh(); },
        onStateChange: (event) => {
          if (event.data === YT.PlayerState.ENDED) advance();
        },
        onError: () => advance(),
      },
    });
  };

  function loadApi() {
    if (apiLoaded) return;
    apiLoaded = true;
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }

  loadApi();
  setInterval(refresh, 2000);
  refresh();
})();
