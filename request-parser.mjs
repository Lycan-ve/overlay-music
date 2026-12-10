// Comandos de chat que el público usa para pedir canciones en el live.
const COMMAND_PREFIXES = ["!sr", "!solicitar", "!cancion", "!songrequest"];
const YOUTUBE_URL_ID = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/i;
const MAX_QUERY_LENGTH = 120;

export function isRequestCommand(message) {
  const text = String(message || "").trim().toLowerCase();
  return COMMAND_PREFIXES.some((prefix) => text.startsWith(prefix));
}

// Devuelve null si el mensaje no es una petición válida; si trae un link de
// YouTube extrae el videoId directamente (no requiere API key).
export function parseRequest(message) {
  const text = String(message || "").trim();
  const lower = text.toLowerCase();
  const prefix = COMMAND_PREFIXES.find((candidate) => lower.startsWith(candidate));
  if (!prefix) return null;
  const rest = text.slice(prefix.length).trim();
  if (!rest) return null;
  const urlMatch = rest.match(YOUTUBE_URL_ID);
  if (urlMatch) {
    return { videoId: urlMatch[1], query: rest.slice(0, MAX_QUERY_LENGTH) };
  }
  return { videoId: null, query: rest.slice(0, MAX_QUERY_LENGTH) };
}
