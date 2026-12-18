// Resolución de canciones a videos de YouTube. Solo se usa la API oficial de
// datos de YouTube con YOUTUBE_API_KEY; nunca se scrapea ni se llama a Spotify.
const SEARCH_URL = "https://www.googleapis.com/youtube/v3/search";
const VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos";

export function extractVideoId(text) {
  const match = String(text || "").match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/i
  );
  return match ? match[1] : null;
}

// Busca los 3 mejores resultados y devuelve el primero que se pueda insertar
// en el reproductor (público y sin inserción bloqueada). Devuelve null si no
// hay key, falla la red o ninguno sirve, para que el viewer pida otro video.
export async function resolveVideo(apiKey, query) {
  if (!apiKey) return null;
  const url = new URL(SEARCH_URL);
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("maxResults", "3");
  url.searchParams.set("q", query);
  url.searchParams.set("key", apiKey);
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();
    // Conserva también el título del snippet: es el "Artista - Canción" que
    // muestran la cola y el overlay.
    const ids = [];
    const titles = new Map();
    for (const item of data?.items || []) {
      const videoId = item?.id?.videoId;
      if (!videoId) continue;
      ids.push(videoId);
      titles.set(videoId, String(item?.snippet?.title || ""));
    }
    if (ids.length === 0) return null;

    const detailsUrl = new URL(VIDEOS_URL);
    detailsUrl.searchParams.set("part", "status");
    detailsUrl.searchParams.set("id", ids.join(","));
    detailsUrl.searchParams.set("key", apiKey);
    const detailsResponse = await fetch(detailsUrl);
    if (!detailsResponse.ok) {
      return { videoId: ids[0], title: titles.get(ids[0]) || "" };
    }
    const details = await detailsResponse.json();
    const byId = new Map(
      (details?.items || []).map((item) => [item.id, item.status || {}])
    );
    for (const videoId of ids) {
      const status = byId.get(videoId) || {};
      if (status.embeddable === false) continue;
      if (status.privacyStatus && status.privacyStatus !== "public") continue;
      return { videoId, title: titles.get(videoId) || "" };
    }
    return null;
  } catch {
    return null;
  }
}
