// Resolución de canciones a videos de YouTube. Solo se usa la API oficial de
// datos de YouTube con YOUTUBE_API_KEY; nunca se scrapea ni se llama a Spotify.
const SEARCH_URL = "https://www.googleapis.com/youtube/v3/search";

export function extractVideoId(text) {
  const match = String(text || "").match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/i
  );
  return match ? match[1] : null;
}

// Devuelve { videoId, title } o null si no hay key, falla la red o no hay resultados.
export async function resolveVideo(apiKey, query) {
  if (!apiKey) return null;
  const url = new URL(SEARCH_URL);
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("maxResults", "1");
  url.searchParams.set("q", query);
  url.searchParams.set("key", apiKey);
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();
    const item = data?.items?.[0];
    const videoId = item?.id?.videoId;
    if (!videoId) return null;
    return { videoId, title: String(item?.snippet?.title || "").slice(0, 140) };
  } catch {
    return null;
  }
}
