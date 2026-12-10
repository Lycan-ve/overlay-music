import { sendJson, tokenMatches } from "./http-utils.mjs";

// Rutas de la cola de peticiones. La cola vive en memoria del puente local:
// GET /api/queue es público para el overlay, POST /api/queue/advance lo llama
// el propio player desde localhost, y DELETE /api/queue exige token.
export function handleQueueRoutes({ request, response, pathname, method, queue, token }) {
  if (pathname === "/api/queue") {
    if (method === "GET") {
      sendJson(response, 200, queue.snapshot());
      return true;
    }
    if (method === "DELETE") {
      if (!tokenMatches(request, token)) {
        sendJson(response, 401, { error: "unauthorized" });
        return true;
      }
      queue.clear();
      sendJson(response, 200, queue.snapshot());
      return true;
    }
  }
  if (pathname === "/api/queue/advance" && method === "POST") {
    queue.advance();
    sendJson(response, 200, queue.snapshot());
    return true;
  }
  return false;
}
