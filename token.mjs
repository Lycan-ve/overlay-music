import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { TOKEN_FILE } from "./config.mjs";

export async function loadToken() {
  if (process.env.MUSIC_BRIDGE_TOKEN?.trim()) {
    return process.env.MUSIC_BRIDGE_TOKEN.trim();
  }

  try {
    return (await readFile(TOKEN_FILE, "utf8")).trim();
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }

  const generated = randomBytes(32).toString("hex");
  try {
    await writeFile(TOKEN_FILE, generated + "\n", { flag: "wx", mode: 0o600 });
    return generated;
  } catch (error) {
    if (error?.code !== "EEXIST") throw error;
    return (await readFile(TOKEN_FILE, "utf8")).trim();
  }
}
