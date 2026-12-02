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
  assert.match(r.said().at(-1)!, /^<pre>KOPI CORNER {13}4\.20\n\w{3} \d+ \w{3}<\/pre>\nWhich is it\?$/);
  const food = r.buttons().find((b) => b.text === "Food")!;
  await r.press(food.callback_data);
  assert.match(r.said().at(-1)!, /^<pre>KOPI CORNER {13}4\.20\nFOOD\n-{28}\n░{28}\nLEFT {18}295\.80\nOF {20}300\.00<\/pre>$/);

  // The same text again
  await r.msg(KOPI(ddmmyy(today())));
  assert.match(r.said().at(-1)!, /Already have that one/);
  // Next time at the same place, the rule knows
  await r.msg(KOPI(ddmmyy(today())).replace("4.20", "5.00"));
  assert.match(r.said().at(-1)!, /^<pre>KOPI CORNER {13}5\.00\nFOOD[\s\S]*LEFT {18}290\.80\n/);
});

test("logging PayLah, Claude placing it, then undo", async () => {
  const ask: Ask = async (_s, user) => {
    const items = JSON.parse(user.slice(user.indexOf("["))) as { id: number }[];
    return JSON.stringify({ results: items.map((i) => ({ id: i.id, category: "food", sure: true })) });
  };
  const r = rig(ask);
  await r.msg("12.50 chicken rice");
  assert.match(r.said().at(-1)!, /^<pre>CHICKEN RICE {11}12\.50\nFOOD {18}PAYLAH\n-{28}\nTHIS MONTH {13}12\.50<\/pre>$/);
  const t = r.db.prepare("select * from txns").get() as unknown as Txn;
  assert.deepEqual([t.status, t.category_by, t.amount], ["logged", "claude", -1250]);
  await r.press(r.buttons().find((b) => b.text === "Undo")!.callback_data);
  assert.equal((r.db.prepare("select count(*) as n from txns").get() as { n: number }).n, 0);
});

test("Claude unsure: the charge counts under its guess, and he's still asked", async () => {
  const ask: Ask = async (_s, user) => {
    const items = JSON.parse(user.slice(user.indexOf("["))) as { id: number }[];
    return JSON.stringify({ results: items.map((i) => ({ id: i.id, category: "food", sure: false })) });
  };
  const r = rig(ask);
  await r.msg(KOPI(ddmmyy(today())));
  assert.match(r.said().at(-1)!, /<pre>KOPI CORNER {13}4\.20\n.*\n-{28}\nCLAUDE {18}FOOD<\/pre>\nWhich is it\?$/);
  assert.equal(r.buttons()[0]!.text, "Food");
  const t = r.db.prepare("select * from txns").get() as unknown as Txn;
  assert.deepEqual([t.category, t.category_by, t.guess], ["food", "claude", "food"]);
  await r.press(r.buttons().find((b) => b.text === "Groceries")!.callback_data);
  assert.match(r.said().at(-1)!, /^<pre>KOPI CORNER {13}4\.20\nGROCERIES\n/);
});

test("what's left, and things it doesn't follow", async () => {
  const r = rig();
  r.db.prepare("insert into caps (category, amount) values ('food', 30000), ('groceries', 20000)").run();
  await r.msg("/left");
  assert.match(r.said().at(-1)!, /^<pre>\w{3} \d+ \w{3}\n-{28}\nFOOD {18}300\.00\n░{28}\nGROCERIES {13}200\.00\n░{28}\nDISCRETIONARY {11}0\.00\n {18}THIS MONTH\n={28}\nLEFT IN ALL {11}500\.00<\/pre>$/);
  await r.msg("how much is left in groceries?");
  assert.match(r.said().at(-1)!, /GROCERIES {13}200\.00\n░{28}<\/pre>$/);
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
