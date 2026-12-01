// After Eldon has messaged the new bot once: finds his chat and writes TELEGRAM_CHAT_ID (and
// PAGE_URL) into .env, printing neither the token nor the id.
//
// Usage: node --env-file=.env tools/bot-chat.ts

import { appendFile, readFile } from "node:fs/promises";

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) throw new Error("Put TELEGRAM_BOT_TOKEN in .env first.");
const env = await readFile(".env", "utf8");
const add: string[] = [];

if (!/^TELEGRAM_CHAT_ID=\S/m.test(env)) {
  const r = (await (await fetch(`https://api.telegram.org/bot${token}/getUpdates`)).json()) as {
    ok: boolean;
    result: { message?: { chat: { id: number; type: string } } }[];
  };
  if (!r.ok) throw new Error("Telegram refused the token.");
  const chats = new Set(r.result.flatMap((u) => (u.message?.chat.type === "private" ? [u.message.chat.id] : [])));
  if (chats.size !== 1) throw new Error(chats.size ? "More than one person has messaged the bot; set TELEGRAM_CHAT_ID by hand." : "No messages yet: send the bot anything, then run this again.");
  add.push(`TELEGRAM_CHAT_ID=${[...chats][0]}`);
}
if (!/^PAGE_URL=\S/m.test(env)) add.push("PAGE_URL=https://ledger.lyena.top");

if (add.length) await appendFile(".env", (env.endsWith("\n") || !env ? "" : "\n") + add.join("\n") + "\n");
console.log(add.length ? `Added to .env: ${add.map((l) => l.split("=")[0]).join(", ")}` : "Nothing to add.");
