// The finance app: the API, the built screen (web/), and the bot, in one process.

import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import { readdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { mkdirSync } from "node:fs";
import { api } from "./api.ts";
import { Bot } from "./bot.ts";
import { apiAsk } from "./claude.ts";
import { config } from "./config.ts";
import { openDb } from "./db.ts";
import { today } from "./clock.ts";

const db = openDb(join(config.dataDir, "finances.db"));
const ask = apiAsk();
const app = Fastify({ logger: { level: "warn" } });

api(app, db, ask, join(config.dataDir, "documents"));
// The screen, built by Vite (npm run build). In development Vite serves it instead.
if (config.webDist) {
  await app.register(fastifyStatic, { root: resolve(config.webDist), wildcard: false });
  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith("/api/")) return reply.code(404).send({ error: "Not found" });
    return reply.sendFile("index.html");
  });
}
app.get("/api/health", async () => ({ ok: true, bot: !!bot, claude: !!ask }));

const bot = config.bot.enabled && config.bot.token && config.bot.chatId ? new Bot(db, config.bot.token, config.bot.chatId, ask, config.pageUrl) : null;
if (bot) await bot.start();
else console.warn(config.bot.enabled ? "[bot] off: set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID" : "[bot] off (BOT=off)");
if (!ask) console.warn("[claude] off: set ANTHROPIC_API_KEY");

/** A clean copy of the database each day (VACUUM INTO), keeping the last few. */
async function backup() {
  const dir = join(config.dataDir, "backups");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `finances-${today()}.db`);
  await rm(file, { force: true });
  db.exec(`vacuum into '${file.replaceAll("'", "''")}'`);
  const old = (await readdir(dir)).filter((f) => /^finances-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort().slice(0, -config.keepBackups);
  for (const f of old) await rm(join(dir, f));
}
const backups = setInterval(() => void backup().catch((e) => console.error("[backup]", e.message)), 864e5);
void backup().catch((e) => console.error("[backup]", e.message));

await app.listen({ host: config.host, port: config.port });
console.log(`[app] listening on ${config.host}:${config.port}`);

const shutdown = async () => {
  clearInterval(backups);
  bot?.stop();
  await app.close();
  db.close();
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
