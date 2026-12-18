import WebSocket from "ws";
import { looksLikeSongEvent, normalizeSongEvent } from "./tikfinity-events.mjs";

export function createTikFinityClient({
  url,
  onSong,
  onChat,
  onStateChange,
  onEventSeen,
  reconnectBaseMs = 1_000,
  reconnectMaxMs = 30_000,
}) {
  let socket = null;
  let attempt = 0;
  let reconnectTimer = null;
  let stopped = false;
  let connected = false;

  function setConnected(value) {
    if (connected === value) return;
    connected = value;
    onStateChange?.(value);
  }

  function scheduleReconnect() {
    if (stopped || reconnectTimer) return;
    const delay = Math.min(reconnectMaxMs, reconnectBaseMs * 2 ** Math.min(attempt, 10));
    attempt += 1;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  }

  function handleRawMessage(raw) {
    let message;
    try {
      message = JSON.parse(String(raw));
    } catch {
      return;
    }
    const eventName = typeof message?.event === "string" ? message.event : "";
    if (!eventName) return;
    onEventSeen?.(eventName);
    // Los comentarios del chat alimentan las peticiones de canciones (!sr).
    if (typeof onChat === "function" && eventName.toLowerCase().includes("chat")) {
      onChat(message.data ?? message);
    }
    if (!looksLikeSongEvent(eventName)) return;
    const song = normalizeSongEvent(message.data ?? message);
    if (!song) return;
    onSong(song);
  }

  function connect() {
    if (stopped) return;
    let nextSocket;
    try {
      nextSocket = new WebSocket(url);
    } catch {
      scheduleReconnect();
      return;
    }
    socket = nextSocket;
    nextSocket.on("open", () => {
      attempt = 0;
      setConnected(true);
    });
    nextSocket.on("message", handleRawMessage);
    // Los errores de conexión terminan en "close", que se encarga de reconectar.
    nextSocket.on("error", () => {});
    nextSocket.on("close", () => {
      if (socket === nextSocket) socket = null;
      setConnected(false);
      scheduleReconnect();
    });
  }

  function stop() {
    stopped = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (socket) {
      try {
        socket.close();
      } catch {
        // El socket ya estaba cerrado.
      }
      socket = null;
    }
    setConnected(false);
  }

  connect();

  return { stop };
}
