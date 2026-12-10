# Peticiones del público

Tu audiencia elige la canción: piden por el chat de TikTok y el puente arma una
cola que el reproductor del overlay reproduce sola.

## Flujo

1. El viewer escribe en el chat: `!sr Bad Apple` o `!sr https://youtu.be/...`
   (también valen `!cancion`, `!solicitar` y `!songrequest`).
2. TikFinity entrega el evento de chat al puente por su WebSocket local.
3. `request-parser.mjs` valida el comando; si es un link extrae el `videoId`
   directamente; si es un título y hay `YOUTUBE_API_KEY`, lo resuelve con la
   API oficial de datos de YouTube.
4. `song-queue.mjs` encola la petición con cooldown por usuario (60 s por
   defecto), deduplicación y tope de cola (30 por defecto).
5. Abre `http://127.0.0.1:4317/player` como fuente Navegador en OBS: reproduce
   la cola con el reproductor IFrame de YouTube, muestra "título · pedido por
   @usuario" y las 3 siguientes. Al terminar (o si un video falla) avanza sola.
6. Consulta `GET /api/queue` para ver la cola; `DELETE /api/queue` con el token
   la vacía.

## Variables de entorno

| Variable | Defecto | Uso |
| --- | --- | --- |
| `YOUTUBE_API_KEY` | vacía | Resuelve títulos a videos (API oficial de YouTube Data). Sin key, solo peticiones con link. |
| `REQUEST_COOLDOWN_SECONDS` | 60 | Segundos entre peticiones del mismo usuario. |
| `MAX_QUEUE` | 30 | Máximo de canciones en espera. |

## Límites

- La cola vive en memoria: si reinicias el puente se pierde.
- El reproductor usa el IFrame de YouTube: los videos con restricción de
  inserción no suenan y se saltan automáticamente.
- Esta integración no llama a Spotify ni scrapea ningún reproductor: solo lee
  eventos locales de TikFinity y usa la API oficial de YouTube.
