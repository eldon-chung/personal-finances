// The finance bot: its own Telegram bot (decided 2026-12-01), answering only Eldon's chat.
//
// It long-polls getUpdates, which is outgoing only, so it works with the servers off the
// internet. Handling is idempotent (a text, an entry or a button pressed twice changes nothing),
// so updates redelivered after a restart are harmless.
// - UOB's texts, shared by hand, become charges (matched to statement lines when those are in).
// - "12.50 chicken rice" logs a PayLah payment; "4.20 kopi cash" a cash one.
// - "/left", "left food", "how much is left in food?" answer from the caps.
// It speaks unasked only when it needs him: a charge neither the rules nor Claude can place.

import type { Db } from "./db.ts";
import { categorise, keyRefused, type Ask } from "./claude.ts";
import { importText, logEntry, monthSpending, payeeName, setCategory, type Txn } from "./ledger.ts";
import { parseUobTexts } from "./parse/uob-sms.ts";
import { HELP, askSlip, chargeSlip, esc, leftView, money, readEntry, readLeft, type SlipCharge } from "./bot-text.ts";
import { thisMonth, today } from "./clock.ts";

interface TgMessage {
  message_id: number;
  chat: { id: number; type?: string };
  from?: { id: number };
  text?: string;
  caption?: string;
  document?: unknown;
}
interface TgCallback {
  id: string;
  from?: { id: number };
  data?: string;
  message?: TgMessage;
}
export interface TgUpdate {
  update_id: number;
  message?: TgMessage;
  callback_query?: TgCallback;
}
/**
 * Only Eldon: his private chat with the bot, and a message or button press sent by him. (In a
 * private chat the chat's id is his user id.) Groups, channels and other people are ignored.
 */
export function fromEldon(u: TgUpdate, me: number): boolean {
  const m = u.message ?? u.callback_query?.message;
  const from = u.message ? u.message.from?.id : u.callback_query?.from?.id;
  return !!m && m.chat.id === me && (m.chat.type ?? "private") === "private" && from === me;
}

type Buttons = { text: string; callback_data: string }[][];

export class Bot {
  private stopped = false;
  /** Said once per run, not on every charge */
  private keyWarned = false;
  private offset: number | undefined;

  private db: Db;
  private token: string;
  private chatId: number;
  private ask: Ask | null;
  private pageUrl: string;

  constructor(db: Db, token: string, chatId: number, ask: Ask | null, pageUrl: string) {
    this.db = db;
    this.token = token;
    this.chatId = chatId;
    this.ask = ask;
    this.pageUrl = pageUrl;
  }

  async tg<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const r = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(70_000),
    });
    const j = (await r.json()) as { ok: boolean; result: T; description?: string };
    // The token is in the URL, so errors carry only Telegram's description.
    if (!j.ok) throw new Error(`Telegram ${method}: ${j.description ?? r.status}`);
    return j.result;
  }

  send(text: string, buttons?: Buttons, replyTo?: number) {
    return this.tg<TgMessage>("sendMessage", {
      chat_id: this.chatId,
      text,
      parse_mode: "HTML",
      ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
      ...(replyTo ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } } : {}),
    });
  }

  async start() {
    await this.tg("setMyCommands", { commands: [{ command: "left", description: "What's left under each cap" }, { command: "help", description: "What I do" }] }).catch((e) => console.error("[bot]", e.message));
    void this.poll();
  }

  stop() {
    this.stopped = true;
  }

  private async poll() {
    while (!this.stopped) {
      try {
        const ups = await this.tg<TgUpdate[]>("getUpdates", { timeout: 50, allowed_updates: ["message", "callback_query"], ...(this.offset ? { offset: this.offset } : {}) });
        for (const u of ups) {
          this.offset = u.update_id + 1;
          if (!fromEldon(u, this.chatId)) continue; // anyone else gets nothing, not even a reply
          try {
            if (u.message) await this.onMessage(u.message);
            else if (u.callback_query) await this.onButton(u.callback_query);
          } catch (e) {
            console.error("[bot]", e);
            await this.send(`Something went wrong: ${esc((e as Error).message)}`).catch(() => undefined);
          }
        }
      } catch (e) {
        if (!this.stopped) {
          console.error("[bot] polling:", (e as Error).message);
          await new Promise((r) => setTimeout(r, 5000));
        }
      }
    }
  }

  private cats() {
    return this.db.prepare("select key, name from categories order by sort").all() as { key: string; name: string }[];
  }

  async onMessage(m: TgMessage) {
    const text = (m.text ?? m.caption ?? "").trim();
    if (m.document) return this.send(`Statements go in on the page: ${esc(this.pageUrl.replace(/\/$/, ""))}/#statements`, undefined, m.message_id);
    if (!text) return;
    if (/^\/(start|help)\b/.test(text)) return this.send(HELP);

    const texts = parseUobTexts(text);
    if (texts.length) {
      for (const t of texts) {
        const r = importText(this.db, t);
        if (r.status === "known") {
          await this.send(`Already have that one: ${esc(t.payee)}, ${money(t.amount)}.`, undefined, m.message_id);
          continue;
        }
        await this.settle(r.txnId, m.message_id);
      }
      return;
    }

    const left = readLeft(text, this.cats());
    if (left) return this.send(leftView(monthSpending(this.db, thisMonth()), left, today()));

    const e = readEntry(text);
    if (e && "error" in e) return this.send(e.error, undefined, m.message_id);
    if (e) {
      const id = logEntry(this.db, { account: e.account, date: today(), amount: e.amount, payee: e.payee, key: `bot:${m.message_id}` });
      return this.settle(id, m.message_id, true);
    }
    return this.send("I didn't follow. /help lists what I do.", undefined, m.message_id);
  }

  /** Gives a new charge its category (rule, then Claude, then Eldon), then says what's left. */
  private async settle(txnId: number, replyTo: number, logged = false) {
    let t = this.txn(txnId);
    let guess: string | undefined;
    if (!t.category && this.ask) {
      try {
        const g = await categorise(this.db, this.ask, [txnId]);
        guess = g[0]?.category;
      } catch (e) {
        console.error("[bot] categorise:", (e as Error).message);
        if (keyRefused(e) && !this.keyWarned) {
          this.keyWarned = true;
          await this.send("Claude's API key was refused, so I'll ask you about each new charge until it's renewed.");
        }
      }
      t = this.txn(txnId);
    }
    const c = this.slipCharge(t);
    // Claude unsure: the charge is filed under its guess and counts, but he's asked all the same.
    const unsure = !t.category || (t.category_by === "claude" && t.guess != null);
    if (unsure) return this.send(askSlip(c, this.catName(t.guess ?? guess)), this.categoryButtons(txnId, t.guess ?? guess ?? undefined, logged), replyTo);
    const s = monthSpending(this.db, t.date.slice(0, 7)).find((x) => x.category === t.category)!;
    return this.send(chargeSlip(c, s), this.afterButtons(txnId, logged), replyTo);
  }

  private txn(id: number) {
    return this.db.prepare("select t.*, a.kind as account from txns t join accounts a on a.id = t.account_id where t.id = ?").get(id) as unknown as Txn & { account: string };
  }

  /** A charge as its slip shows it. */
  private slipCharge(t: Txn & { account: string }): SlipCharge {
    const amount = t.amount == null ? `${t.foreign_currency} ${money(t.foreign_amount!).replace("$", "")}` : money(-t.amount).replace("$", "");
    const via = t.status === "logged" ? (t.account === "cash" ? "CASH" : "PAYLAH") : undefined;
    return { payee: t.status === "logged" ? t.payee : payeeName(t.payee), amount, date: t.date, via };
  }

  private catName(key: string | null | undefined) {
    return key ? this.cats().find((c) => c.key === key)?.name : undefined;
  }

  private categoryButtons(txnId: number, guess: string | undefined, logged: boolean): Buttons {
    const cats = this.cats();
    const first = guess ? [cats.find((c) => c.key === guess)!, ...cats.filter((c) => c.key !== guess)] : cats;
    const rows: Buttons = [];
    for (let i = 0; i < first.length; i += 3) rows.push(first.slice(i, i + 3).map((c) => ({ text: c.name, callback_data: `cat:${txnId}:${c.key}` })));
    if (logged) rows.push([{ text: "Undo", callback_data: `undo:${txnId}` }]);
    return rows;
  }

  private afterButtons(txnId: number, logged: boolean): Buttons {
    return [[{ text: "Change", callback_data: `pick:${txnId}` }, ...(logged ? [{ text: "Undo", callback_data: `undo:${txnId}` }] : [])]];
  }

  async onButton(q: TgCallback) {
    await this.tg("answerCallbackQuery", { callback_query_id: q.id }).catch(() => undefined);
    const [what, idText, key] = (q.data ?? "").split(":");
    const id = Number(idText);
    const msg = q.message;
    const t = this.txn(id);
    if (!t || !msg) return;
    const edit = (text: string, buttons?: Buttons) =>
      this.tg("editMessageText", { chat_id: this.chatId, message_id: msg.message_id, text, parse_mode: "HTML", ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}) });
    const c = this.slipCharge(t);
    const logged = t.status === "logged";

    if (what === "pick") return edit(askSlip(c, this.catName(t.category ?? t.guess)), this.categoryButtons(id, t.category ?? t.guess ?? undefined, logged));
    if (what === "cat" && key) {
      setCategory(this.db, id, key, "eldon");
      const s = monthSpending(this.db, t.date.slice(0, 7)).find((x) => x.category === key)!;
      return edit(chargeSlip(c, s), this.afterButtons(id, logged));
    }
    if (what === "undo" && logged) {
      this.db.prepare("delete from txns where id = ? and status = 'logged'").run(id);
      return edit(`<s>${esc(c.payee)}, ${esc(c.amount)}</s>`);
    }
  }
}
