import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "./db.ts";
import { Bot, fromEldon } from "./bot.ts";
import type { Ask } from "./claude.ts";
import type { Txn } from "./ledger.ts";
import { today } from "./clock.ts";

const ME = 42;

function rig(ask: Ask | null = null) {
  const db = openDb(":memory:");
  const bot = new Bot(db, "test-token", ME, ask, "https://money.example");
  const calls: { method: string; params: Record<string, unknown> }[] = [];
  let n = 1000;
  bot.tg = (async (method: string, params: Record<string, unknown> = {}) => {
    calls.push({ method, params });
    return { message_id: n++, chat: { id: ME } };
  }) as Bot["tg"];
  const said = () => calls.filter((c) => c.method === "sendMessage" || c.method === "editMessageText").map((c) => String(c.params.text));
  const buttons = () => {
    const last = calls.filter((c) => c.method === "sendMessage" || c.method === "editMessageText").at(-1)!;
    return ((last.params.reply_markup as { inline_keyboard: { text: string; callback_data: string }[][] })?.inline_keyboard ?? []).flat();
  };
  let mid = 1;
  const msg = (text: string) => bot.onMessage({ message_id: mid++, chat: { id: ME }, text });
  const press = (data: string) => bot.onButton({ id: "q", data, message: { message_id: 999, chat: { id: ME } } });
  return { db, bot, said, buttons, msg, press };
}

const KOPI = (d: string) => `A transaction of SGD 4.20 was made with your UOB Card ending 4444 on ${d} at KOPI CORNER. If unauthorised, call 24/7 Fraud Hotline now`;
const ddmmyy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;

test("a shared text nobody can place: he's asked, picks, and hears what's left", async () => {
  const r = rig();
  r.db.prepare("insert into caps (category, amount) values ('food', 30000)").run();
  await r.msg(KOPI(ddmmyy(today())));
  assert.match(r.said().at(-1)!, /KOPI CORNER, \$4\.20: which is it\?/);
  const food = r.buttons().find((b) => b.text === "Food")!;
  await r.press(food.callback_data);
  assert.match(r.said().at(-1)!, /KOPI CORNER, \$4\.20 · Food\n\$295\.80 left in Food/);

  // The same text again
  await r.msg(KOPI(ddmmyy(today())));
  assert.match(r.said().at(-1)!, /Already have that one/);
  // Next time at the same place, the rule knows
  await r.msg(KOPI(ddmmyy(today())).replace("4.20", "5.00"));
  assert.match(r.said().at(-1)!, /KOPI CORNER, \$5\.00 · Food\n\$290\.80 left in Food/);
});

test("logging PayLah, Claude placing it, then undo", async () => {
  const ask: Ask = async (_s, user) => {
    const items = JSON.parse(user.slice(user.indexOf("["))) as { id: number }[];
    return JSON.stringify({ results: items.map((i) => ({ id: i.id, category: "food", sure: true })) });
  };
  const r = rig(ask);
  await r.msg("12.50 chicken rice");
  assert.match(r.said().at(-1)!, /chicken rice, \$12\.50 · Food\n\$12\.50 on Food this month/);
  const t = r.db.prepare("select * from txns").get() as unknown as Txn;
  assert.deepEqual([t.status, t.category_by, t.amount], ["logged", "claude", -1250]);
  await r.press(r.buttons().find((b) => b.text === "Undo")!.callback_data);
  assert.equal((r.db.prepare("select count(*) as n from txns").get() as { n: number }).n, 0);
});

test("what's left, and things it doesn't follow", async () => {
  const r = rig();
  r.db.prepare("insert into caps (category, amount) values ('food', 30000), ('groceries', 20000)").run();
  await r.msg("/left");
  assert.equal(r.said().at(-1), "$300.00 left in Food\n$200.00 left in Groceries\n$0.00 on Discretionary this month");
  await r.msg("how much is left in groceries?");
  assert.equal(r.said().at(-1), "$200.00 left in Groceries");
  await r.msg("hello");
  assert.match(r.said().at(-1)!, /didn't follow/);
});

test("only Eldon: his private chat, sent by him", () => {
  const msg = (chat: number, from: number | undefined, type = "private") => ({ update_id: 1, message: { message_id: 1, chat: { id: chat, type }, ...(from === undefined ? {} : { from: { id: from } }), text: "/left" } });
  assert.equal(fromEldon(msg(ME, ME), ME), true);
  assert.equal(fromEldon(msg(7, 7), ME), false); // someone else's chat with the bot
  assert.equal(fromEldon(msg(-100, ME, "group"), ME), false); // him, but in a group
  assert.equal(fromEldon(msg(ME, 7), ME), false); // not sent by him
  assert.equal(fromEldon(msg(ME, undefined), ME), false); // no sender
  const press = (from: number) => ({ update_id: 2, callback_query: { id: "q", from: { id: from }, data: "pick:1", message: { message_id: 5, chat: { id: ME, type: "private" } } } });
  assert.equal(fromEldon(press(ME), ME), true);
  assert.equal(fromEldon(press(7), ME), false);
  assert.equal(fromEldon({ update_id: 3 }, ME), false);
});
