// Settings from the environment (.env in development; deploy/.env on the server).

const env = (k: string, d?: string) => {
  const v = process.env[k];
  if (v !== undefined && v !== "") return v;
  if (d !== undefined) return d;
  throw new Error(`Set ${k}`);
};

export const config = {
  host: env("HOST", "127.0.0.1"),
  port: Number(env("PORT", "3102")),
  /** The database and its nightly copies. On the server, /drive/finances */
  dataDir: env("DATA_DIR", "data"),
  /** The built screen (web/dist), served by the app; empty in development, where Vite serves it */
  webDist: env("WEB_DIST", ""),
  /** Where Eldon opens the app, for the bot's links */
  pageUrl: env("PAGE_URL", "http://127.0.0.1:3102"),
  bot: {
    /** Off for the development server, so it never polls the bot the running app polls */
    enabled: env("BOT", "on") !== "off",
    token: env("TELEGRAM_BOT_TOKEN", ""),
    chatId: Number(env("TELEGRAM_CHAT_ID", "0")),
  },
  /** Copies of the database kept */
  keepBackups: Number(env("KEEP_BACKUPS", "14")),
};
