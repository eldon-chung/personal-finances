import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb, type Db } from "./db.ts";
import { importDbs, isMixed, logEntry, payeeKey, setCategory, sortQueue, type Txn } from "./ledger.ts";
import { parseDbsHistory } from "./parse/dbs-history.ts";

// Made up, in the layout of DBS digibank's export.
const head = `Account Details For:\tDBS Example Savings Account 012-345678-9
Statement as at:\t03 Dec 2026
Ledger Balance:\tSGD 812.40

Transaction Date\tValue Date\tStatement Code\tDescription\tSupplementary Code\tSupplementary Code Description\tClient Reference\tAdditional Reference\tStatus\tCurrency\tDebit Amount\tCredit Amount
`;
const up = (day: string, amount: string, ref: string) => `${day}\t\tABC\tTOP-UP TO PAYLAH! : 91234567 ${ref}\tTOP-UP TO PAYLAH! :\tOthers\t91234567\t${ref}\tSettled\tSGD\t${amount}\t\n`;
const FILE =
  head +
  up("02 Dec 2026", "5.8", "AB1") +
  up("01 Dec 2026", "12.5", "AB2") +
  `30 Nov 2026\t\tINTRT\t\t\tInterest Earned\t\t\tSettled\tSGD\t\t0.07\n` +
  up("29 Nov 2026", "5.8", "AB3");

const txns = (db: Db) => db.prepare("select * from txns order by id").all() as unknown as Txn[];

test("DBS: each top-up is a PayLah payment, interest is income, and the import covers to its day", () => {
  const db = openDb(":memory:");
  const r = importDbs(db, parseDbsHistory(FILE));
  assert.deepEqual([r.added, r.matched, r.known], [4, 0, 0]);
  const ts = txns(db);
  const pay = ts.filter((t) => t.payee === "PayLah");
  assert.deepEqual(pay.map((t) => [t.date, t.amount, t.kind, t.status]), [["2026-11-29", -580, "spend", "posted"], ["2026-12-01", -1250, "spend", "posted"], ["2026-12-02", -580, "spend", "posted"]]);
  const acct = (id: number) => ({ ...(db.prepare("select kind, name from accounts where id = ?").get(id) as { kind: string; name: string }) });
  assert.deepEqual(acct(pay[0]!.account_id), { kind: "wallet", name: "PayLah" });
  const interest = ts.find((t) => t.kind === "income")!;
  assert.deepEqual([interest.amount, acct(interest.account_id)], [7, { kind: "bank", name: "DBS account" }]);
  // Nothing of his reference goes into what Claude is sent.
  assert.ok(pay.every((t) => t.description === "PayLah payment"));
  const imp = db.prepare("select source, first_date, last_date, balance from imports").get() as { source: string; first_date: string; last_date: string; balance: number };
  assert.deepEqual({ ...imp }, { source: "bank-download", first_date: "2026-11-29", last_date: "2026-12-03", balance: 81240 });
  // The same file again adds nothing.
  const again = importDbs(db, parseDbsHistory(FILE));
  assert.deepEqual([again.added, again.matched, again.known], [0, 0, 4]);
});

test("DBS: PayLah is sorted charge by charge, never by one rule", () => {
  const db = openDb(":memory:");
  importDbs(db, parseDbsHistory(FILE));
  assert.ok(isMixed(db, payeeKey("PayLah")));
  const [a, b] = txns(db).filter((t) => t.payee === "PayLah");
  setCategory(db, a!.id, "food", "claude");
  assert.equal(txns(db).find((t) => t.id === b!.id)!.category, null);
  assert.equal(db.prepare("select count(*) as n from payee_rules").get()!.n, 0);
  assert.ok(sortQueue(db).some((p) => p.mixed));
});

test("DBS: a top-up meets the PayLah payment logged on the bot, a day apart at most", () => {
  const db = openDb(":memory:");
  const chicken = logEntry(db, { account: "wallet", date: "2026-12-01", amount: 1250, payee: "chicken rice", category: "food", key: "bot:1" });
  const kopi = logEntry(db, { account: "wallet", date: "2026-11-27", amount: 580, payee: "kopi", category: "food", key: "bot:2" });
  const r = importDbs(db, parseDbsHistory(FILE));
  assert.deepEqual([r.added, r.matched], [3, 1]);
  const t = txns(db).find((x) => x.id === chicken)!;
  assert.deepEqual([t.payee, t.status, t.category], ["chicken rice", "posted", "food"]);
  // Two days off: not the same payment.
  assert.equal(txns(db).find((x) => x.id === kopi)!.status, "logged");
});
