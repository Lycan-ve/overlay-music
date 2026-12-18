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
5. Abre el reproductor como fuente "Enlace" de TikTok LIVE Studio u OBS con
   `http://localtest.me:4317/player` (o `127.0.0.1:4317/player` en OBS):
   reproduce la cola con el IFrame de YouTube, muestra "título · pedido por
   @usuario", el texto fijo de instrucción "Escribe en el chat: !sr Artista -
   Canción" y la lista completa de la cola. Al terminar (o si un video falla)
   avanza sola.
6. Consulta `GET /api/queue` para ver la cola; `DELETE /api/queue` con el token
   la vacía.

## Videos no disponibles

Algunos videos no se pueden reproducir fuera de YouTube (el dueño bloqueó la
inserción, restricción de edad o bloqueo regional). El puente lo atenúa así:

- Al resolver un título se revisan los 3 primeros resultados y se elige el
  primero que sea público y permita inserción (coste extra: 1 unidad de cuota).
- Si ningún resultado sirve, la petición no entra a la cola.
- En reproducción, si un video da error (por ejemplo bloqueo regional
  descubierto tarde), el reproductor lo salta y avanza con la siguiente
  petición; igual con peticiones que quedaron sin video resuelto.

## El overlay y las peticiones

El reproductor y la tarjeta de música quedan sincronizados: cuando `/player`
empieza una petición, el puente la publica como pista de la fuente `requests`,
de modo que `/overlay` también muestra el título con "pedido por @usuario" y la
etiqueta PETICIONES. Los títulos vienen del snippet de la búsqueda de YouTube
(por eso se ven como "Artista - Canción"). Mientras suena una petición, esta
sustituye temporalmente la pista de la extensión o de TikFinity; al vaciarse la
cola, el overlay vuelve a ocultarse.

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
