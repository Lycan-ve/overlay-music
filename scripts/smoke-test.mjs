import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { runTikfinityNormalizationChecks, runTikfinityBridgeChecks } from "./tikfinity-checks.mjs";
import { runBridgeChecks } from "./bridge-checks.mjs";
import { runQueueChecks } from "./queue-checks.mjs";
import { runQueueSyncChecks } from "./queue-sync-checks.mjs";

runTikfinityNormalizationChecks();
runQueueChecks();
runQueueSyncChecks();

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const token = "overlay-music-smoke-test-token";
const portProbe = createServer();

portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const address = portProbe.address();
const port = typeof address === "object" && address ? address.port : 0;
await new Promise((resolveClose, rejectClose) => {
  portProbe.close((error) => error ? rejectClose(error) : resolveClose());
});

assert.ok(port > 0, "Debe asignarse un puerto local para la prueba");

const child = spawn(process.execPath, ["server.mjs"], {
  cwd: projectRoot,
  env: {
    ...process.env,
    MUSIC_BRIDGE_TOKEN: token,
    MUSIC_BRIDGE_PORT: String(port),
    TIKFINITY_ENABLED: "0"
  },
  stdio: ["ignore", "pipe", "pipe"]
});

let output = "";
child.stdout.setEncoding("utf8");
child.stderr.setEncoding("utf8");
child.stdout.on("data", (chunk) => { output += chunk; });
child.stderr.on("data", (chunk) => { output += chunk; });

const baseUrl = `http://127.0.0.1:${port}`;

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (child.exitCode !== null) {
      throw new Error("El puente terminó antes de responder:\n" + output);
    }
    try {
      const response = await fetch(baseUrl + "/api/now-playing");
      if (response.ok) return;
    } catch {
      // El servidor aún está arrancando.
    }
    await delay(100);
  }
  throw new Error("El puente no respondió a tiempo:\n" + output);
}

try {
  await waitForServer();
  await runBridgeChecks({ baseUrl, token });
  await runTikfinityBridgeChecks({ baseUrl, token });
  const queueResponse = await fetch(baseUrl + "/api/queue");
  assert.equal(queueResponse.status, 200, "GET /api/queue debe responder 200");
  const queueSnapshot = await queueResponse.json();
  assert.ok(Array.isArray(queueSnapshot.queue), "La cola debe exponer su lista");
  const playerResponse = await fetch(baseUrl + "/player");
  assert.equal(playerResponse.status, 200, "GET /player debe servir el reproductor");
  assert.match(await playerResponse.text(), /!sr/, "El reproductor debe mostrar el comando !sr");
  console.log("OK: overlay, token, actualización, estado, TikFinity y cola de peticiones.");
} finally {
  child.kill("SIGTERM");
  await Promise.race([once(child, "exit"), delay(1500)]);
}
