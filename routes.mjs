import { HOST } from "./config.mjs";
import { readJson, sendJson, serveStatic, tokenMatches } from "./http-utils.mjs";
import { applyTrackPayload, getFreshTrack } from "./track-state.mjs";
import { tikfinityStatusPayload } from "./status-route.mjs";
import { handleQueueRoutes } from "./queue-routes.mjs";

export function createRequestHandler({ token, tikfinityState, tikfinityEvents, queue }) {
  return async (request, response) => {
    const url = new URL(request.url || "/", "http://" + HOST);

    if (request.method === "OPTIONS") {
      response.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS, DELETE",
        "Access-Control-Allow-Headers": "Authorization, Content-Type",
        "Cache-Control": "no-store",
      });
      response.end();
      return;
    }

    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/overlay")) {
      await serveStatic(response, "overlay.html", "text/html; charset=utf-8");
      return;
    }
    if (request.method === "GET" && url.pathname === "/overlay.css") {
      await serveStatic(response, "overlay.css", "text/css; charset=utf-8");
      return;
    }
    if (request.method === "GET" && url.pathname === "/overlay.js") {
      await serveStatic(response, "overlay.js", "text/javascript; charset=utf-8");
      return;
    }

    // Reproductor de peticiones del público.
    if (request.method === "GET" && url.pathname === "/player") {
      await serveStatic(response, "player.html", "text/html; charset=utf-8");
      return;
    }
    if (request.method === "GET" && url.pathname === "/player.js") {
      await serveStatic(response, "player.js", "text/javascript; charset=utf-8");
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/now-playing") {
      sendJson(response, 200, { track: getFreshTrack() });
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/tikfinity/status") {
      sendJson(response, 200, tikfinityStatusPayload(tikfinityState, tikfinityEvents));
      return;
    }

    if (handleQueueRoutes({
      request,
      response,
      pathname: url.pathname,
      method: request.method,
      queue,
      token,
    })) {
      return;
    }

    if (url.pathname === "/api/now-playing" && request.method === "POST") {
      if (!tokenMatches(request, token)) {
        sendJson(response, 401, { error: "unauthorized" });
        return;
      }

      let payload;
      try {
        payload = await readJson(request);
      } catch (error) {
        sendJson(response, error.message === "body_too_large" ? 413 : 400, { error: error.message });
        return;
      }

      const result = applyTrackPayload(payload);
      if (result.error) {
        sendJson(response, 400, { error: result.error });
        return;
      }

      sendJson(response, 200, result);
      return;
    }

    sendJson(response, 404, { error: "not_found" });
  };
}
