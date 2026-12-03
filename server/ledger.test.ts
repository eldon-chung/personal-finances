import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb, type Db } from "./db.ts";
import { confirm, imports, importStatement, importText, logEntry, monthSpending, payeeKey, payeeName, payeeOf, removeEntry, setCategory, setMixed, sortPayee, sortQueue, sources, unsort, type Txn } from "./ledger.ts";
import { parseUobStatement } from "./parse/uob-statement.ts";
import { parseUobText } from "./parse/uob-sms.ts";
import { BANK, CARD } from "./parse/fixtures.ts";

const fresh = () => openDb(":memory:");
const txns = (db: Db) => db.prepare("select * from txns order by id").all() as unknown as Txn[];
const byPayee = (db: Db, p: string) => txns(db).filter((t) => t.payee.startsWith(p));
const text = (db: Db, raw: string) => importText(db, parseUobText(raw)!);
const cardText = (amount: string, date: string, at: string) =>
  `A transaction of SGD ${amount} was made with your UOB Card ending 4444 on ${date} at ${at}. If unauthorised, call 24/7 Fraud Hotline now`;
const paynowText = (amount: string, to: string, when: string) =>
  `You made a PayNow transfer of SGD ${amount} to ${to} (UEN ending 123A) on your a/c ending 7890 at 9:41PM SGT, ${when}. If unauthorised, call UOB 24/7 Fraud Hotline.`;

test("payee names and keys", () => {
  assert.equal(payeeOf("KOPI CORNER Singapore SG"), "KOPI CORNER");
  assert.equal(payeeOf("TEST GROCER PTE LTD SINGAPORE SG"), "TEST GROCER PTE LTD");
  assert.equal(payeeOf("WEBSHOP.COM WEBSHOP.COM US"), "WEBSHOP.COM WEBSHOP.COM");
  assert.equal(payeeOf("THE COFFEE CO"), "THE COFFEE CO");
  assert.equal(payeeKey("BUS/MRT 123456789 Singapore SG"), payeeKey("BUS/MRT 987654321 SINGAPORE SG"));
  assert.equal(payeeKey("GRAB* A-8C12XYZ Singapore SG"), "GRAB");
});

test("a card download: kinds, and importing it again changes nothing", () => {
  const db = fresh();
  const r = importStatement(db, parseUobStatement(CARD));
  assert.deepEqual([r.added, r.matched, r.known], [10, 0, 0]);
  const kinds = Object.fromEntries(txns(db).map((t) => [t.payee.split(" ")[0], t.kind]));
  assert.equal(kinds.KOPI, "spend");
  assert.equal(kinds.PAYMT, "transfer");
  assert.equal(kinds.TEST === "spend" || kinds.TEST === "refund", true);
  assert.equal(byPayee(db, "TEST REFUND")[0]!.kind, "refund");
  assert.equal(byPayee(db, "KOPI")[0]!.status, "pending");
  assert.equal(byPayee(db, "TEST GROCER")[0]!.status, "posted");
  const again = importStatement(db, parseUobStatement(CARD));
  assert.deepEqual([again.added, again.matched, again.known], [0, 0, 10]);
  assert.equal(txns(db).length, 10);
});

test("a text shared first, then its statement line: one charge", () => {
  const db = fresh();
  const t = text(db, cardText("56.70", "27/11/26", "TEST GROCER PTE LTD"));
  assert.equal(t.status, "added");
  const r = importStatement(db, parseUobStatement(CARD));
  assert.deepEqual([r.added, r.matched], [9, 1]);
  const g = byPayee(db, "TEST GROCER");
  assert.equal(g.length, 1);
  assert.deepEqual([g[0]!.id, g[0]!.status, g[0]!.posted, g[0]!.payee], [t.txnId, "posted", "2026-11-28", "TEST GROCER PTE LTD"]);
});

test("a statement first, then the text: one charge; the same text again is known", () => {
  const db = fresh();
  importStatement(db, parseUobStatement(CARD));
  const raw = cardText("4.20", "29/11/26", "KOPI CORNER");
  assert.equal(text(db, raw).status, "matched");
  assert.equal(text(db, raw).status, "known");
  assert.equal(byPayee(db, "KOPI").length, 1);
  assert.equal(txns(db).length, 10);
});

test("a text a day off still matches; another merchant or amount doesn't", () => {
  const db = fresh();
  importStatement(db, parseUobStatement(CARD));
  assert.equal(text(db, cardText("56.70", "26/11/26", "TEST GROCER PTE LTD")).status, "matched");
  assert.equal(text(db, cardText("7.50", "02/10/26", "OTHER NOODLES")).status, "added");
  assert.equal(text(db, cardText("7.60", "02/10/26", "NOODLE HOUSE")).status, "added");
});

test("a pending charge becomes posted when a later download has it", () => {
  const db = fresh();
  importStatement(db, parseUobStatement(CARD));
  const later = CARD.replace(
    "29 November                     KOPI CORNER Singapore SG                                      SGD                    4.20\n2026\n",
    "29 November     30 November     KOPI CORNER Singapore SG                                      SGD                    4.20\n2026            2026            Ref No: 12345678901234567890200\n",
  );
  const r = importStatement(db, parseUobStatement(later));
  assert.deepEqual([r.added, r.matched, r.known], [0, 1, 9]);
  const k = byPayee(db, "KOPI");
  assert.equal(k.length, 1);
  assert.deepEqual([k[0]!.status, k[0]!.posted], ["posted", "2026-11-30"]);
});

test("the same charge twice on one statement stays two charges, and re-importing keeps two", () => {
  const db = fresh();
  const twice = CARD.replace(
    "02 Oct 2026       03 Oct 2026      NOODLE HOUSE",
    "02 Oct 2026       03 Oct 2026      NOODLE HOUSE Singapore SG                                     SGD                    7.50\n                                   Ref No: 12345678901234567890127\n02 Oct 2026       03 Oct 2026      NOODLE HOUSE",
  );
  importStatement(db, parseUobStatement(twice));
  assert.equal(byPayee(db, "NOODLE").length, 2);
  importStatement(db, parseUobStatement(twice));
  assert.equal(byPayee(db, "NOODLE").length, 2);
});

test("the bank: kinds, and a PayNow text matched to its line", () => {
  const db = fresh();
  assert.equal(text(db, paynowText("40.00", "SOME SHOP PTE LTD", "28 Nov 26")).status, "added");
  const r = importStatement(db, parseUobStatement(BANK));
  assert.deepEqual([r.added, r.matched], [3, 1]);
  const all = txns(db);
  assert.equal(all.length, 4);
  const pn = all.find((t) => t.payee === "SOME SHOP PTE LTD")!;
  assert.deepEqual([pn.kind, pn.amount, pn.status], ["spend", -4000, "posted"]);
  assert.equal(all.find((t) => t.description.startsWith("Bill Payment"))!.kind, "transfer");
  assert.equal(all.find((t) => t.description.includes("Salary Payment"))!.kind, "income");
  assert.equal(all.find((t) => t.description.startsWith("Interest"))!.kind, "income");
});

test("moomoo's direct debit is investing", () => {
  const db = fresh();
  const s = parseUobStatement(BANK.replace("Bill Payment Card payment mBK-UOB                 1,000.00", "Direct Debit-FAST                                 1,000.00").replace("Card 4111222233334444", "MOOMOO FINANCIAL SG"));
  importStatement(db, s);
  assert.equal(txns(db).find((t) => t.description.startsWith("Direct Debit"))!.kind, "invest");
});

test("categories: Eldon's choice teaches the payee, Claude can't overrule him", () => {
  const db = fresh();
  importStatement(db, parseUobStatement(CARD));
  const g = byPayee(db, "TEST GROCER")[0]!;
  setCategory(db, g.id, "groceries", "eldon");
  // A new charge at the same grocer gets the rule
  const t = text(db, cardText("12.00", "30/11/26", "TEST GROCER PTE LTD"));
  const n = txns(db).find((x) => x.id === t.txnId)!;
  assert.deepEqual([n.category, n.category_by], ["groceries", "rule"]);
  // Claude's opinion doesn't replace his
  assert.equal(setCategory(db, g.id, "food", "claude"), 0);
  assert.equal(txns(db).find((x) => x.id === g.id)!.category, "groceries");
});

test("what's left under a cap this month, refunds taken off", () => {
  const db = fresh();
  importStatement(db, parseUobStatement(CARD));
  db.prepare("insert into caps (category, amount) values ('food', 30000)").run();
  for (const p of ["KOPI", "NOODLE", "TEST REFUND"]) setCategory(db, byPayee(db, p)[0]!.id, "food", "eldon");
  logEntry(db, { account: "wallet", date: "2026-11-30", amount: 1250, payee: "chicken rice", category: "food", key: "bot:1" });
  logEntry(db, { account: "wallet", date: "2026-11-30", amount: 1250, payee: "chicken rice", category: "food", key: "bot:1" });
  const nov = monthSpending(db, "2026-11").find((x) => x.category === "food")!;
  assert.deepEqual([nov.spent, nov.cap, nov.left], [420 + 1250, 30000, 30000 - 1670]);
  const oct = monthSpending(db, "2026-10").find((x) => x.category === "food")!;
  assert.equal(oct.spent, 750 - 1200);
});

test("sorting by payee: one answer sorts all its charges, and a mixed payee is sorted one by one", () => {
  const db = fresh();
  for (const [amount, date] of [["12.40", "02/11/26"], ["18.90", "03/11/26"], ["9.80", "04/11/26"]] as const) text(db, cardText(amount, date, "GRAB* A-8C12XYZ"));
  text(db, cardText("4.20", "05/11/26", "KOPI CORNER"));
  text(db, cardText("3.80", "06/11/26", "KOPI CORNER"));
  let q = sortQueue(db);
  assert.deepEqual(q.map((g) => [g.name, g.n, g.total]), [["Grab", 3, 4110], ["Kopi Corner", 2, 800]]);

  // Grab is rides and food: marked mixed, each charge is its own answer and teaches nothing.
  setMixed(db, "GRAB", true);
  const grab = sortQueue(db).find((g) => g.key === "GRAB")!;
  assert.equal(grab.mixed, true);
  assert.equal(setCategory(db, grab.charges[0]!.id, "transport", "eldon"), 1);
  assert.equal(sortQueue(db).find((g) => g.key === "GRAB")!.n, 2);
  const later = text(db, cardText("22.00", "07/11/26", "GRAB* A-9ZZ"));
  assert.equal(txns(db).find((t) => t.id === later.txnId)!.category, null);

  // One answer for Kopi Corner sorts both, and the next one too.
  assert.equal(sortPayee(db, "KOPI CORNER", "food"), 2);
  q = sortQueue(db);
  assert.deepEqual(q.map((g) => g.key), ["GRAB"]);
  const next = text(db, cardText("4.50", "08/11/26", "KOPI CORNER"));
  assert.deepEqual([txns(db).find((t) => t.id === next.txnId)!.category, txns(db).find((t) => t.id === next.txnId)!.category_by], ["food", "rule"]);
});

test("payee names", () => {
  assert.equal(payeeName("Grab* A-9M56PGHGWSHRAV"), "Grab");
  assert.equal(payeeName("SP COWPRESSO COFFEE"), "Cowpresso Coffee");
  assert.equal(payeeName("SHOPEE SG MP"), "Shopee");
  assert.equal(payeeName("DESAA PTE. LTD."), "Desaa");
  assert.equal(payeeName("TOAST BOX - BEDOK MALL"), "Toast Box · Bedok Mall");
  assert.equal(payeeName("MCDONALD'S (BDML)"), "McDonald's");
  assert.equal(payeeName("PAYNOW-FAST OTHR 3UWr9G1Lp9UT3itU19YXFMnx PI STRIPE PAYMENTS SIN"), "PayNow: Pi Stripe Payments");
  assert.equal(payeeName("Inward DR - GIRO Income Tax TAXS S1234567Z IRAS"), "GIRO: Income Tax IRAS");
  assert.equal(payeeName("HAINANAIR 00000002IHBCMSINGAPORE"), "Hainanair");
  assert.equal(payeeName("KFC VIVO 573"), "KFC Vivo 573");
});

test("statements keep their file: charges link to its page, and a re-import links older ones", () => {
  const db = fresh();
  // Imported once before PDFs were kept
  importStatement(db, parseUobStatement(CARD));
  const refund = byPayee(db, "TEST REFUND")[0]!;
  assert.deepEqual(sources(db, [refund.id]).get(refund.id), [{ source: "card-download", import_id: 1, page: 2, file: false }]);
  // The same download again, now kept: nothing new, and the old lines point at it
  const r = importStatement(db, parseUobStatement(CARD), { sha: "abc", name: "card.pdf" });
  assert.deepEqual([r.added, r.known], [0, 10]);
  assert.deepEqual(sources(db, [refund.id]).get(refund.id), [{ source: "card-download", import_id: r.importId, page: 2, file: true }]);
  assert.deepEqual(imports(db).map((i) => [i.id, i.name, i.file, i.account]), [[2, "card.pdf", true, "UOB card"], [1, null, false, "UOB card"]]);
  // An entry he added on the page is told apart from the bot's
  const id = logEntry(db, { account: "cash", date: "2026-11-30", amount: 420, payee: "kopi", category: "food", key: "page:x" });
  assert.equal(sources(db, [id]).get(id)![0]!.source, "page");
});

test("undo puts charges back, and takes back his answer for the payee; only his entries can be removed", () => {
  const db = fresh();
  text(db, cardText("4.20", "05/11/26", "KOPI CORNER"));
  text(db, cardText("3.80", "06/11/26", "KOPI CORNER"));
  assert.equal(sortPayee(db, "KOPI CORNER", "food"), 2);
  const ids = byPayee(db, "KOPI").map((t) => t.id);
  assert.equal(unsort(db, ids, "KOPI CORNER"), 2);
  assert.deepEqual(sortQueue(db).map((g) => [g.key, g.n]), [["KOPI CORNER", 2]]);
  // His answer is gone, so the next charge isn't sorted by it
  const next = text(db, cardText("4.50", "08/11/26", "KOPI CORNER"));
  assert.equal(txns(db).find((t) => t.id === next.txnId)!.category, null);

  assert.equal(removeEntry(db, ids[0]!), false);
  const mine = logEntry(db, { account: "wallet", date: "2026-11-30", amount: 1250, payee: "chicken rice", key: "page:y" });
  assert.equal(removeEntry(db, mine), true);
  assert.equal(txns(db).some((t) => t.id === mine), false);
});

test("a charge Claude was unsure of counts where it filed it, until he confirms or moves it; undo puts it back", () => {
  const db = fresh();
  const a = text(db, cardText("30.00", "05/11/26", "TANGS AT VIVOCITY")).txnId;
  const b = text(db, cardText("12.00", "06/11/26", "TANGS AT VIVOCITY")).txnId;
  const fileUnsure = (id: number, cat: string) => db.prepare("update txns set category = ?, category_by = 'claude', guess = ? where id = ?").run(cat, cat, id);
  fileUnsure(a, "discretionary");
  fileUnsure(b, "discretionary");
  const spent = (cat: string) => monthSpending(db, "2026-11").find((s) => s.category === cat)!.spent;
  assert.equal(spent("discretionary"), 4200);
  assert.deepEqual(sortQueue(db).map((g) => [g.key, g.n]), [["TANGS AT VIVOCITY", 2]]);

  // He moves one in the Register: it teaches the payee, and the other unconfirmed one follows
  setCategory(db, a, "groceries", "eldon");
  assert.equal(spent("groceries"), 4200);
  assert.deepEqual(sortQueue(db), []);

  // Undo: back where Claude filed them, unconfirmed
  assert.equal(unsort(db, [a, b], "TANGS AT VIVOCITY"), 2);
  assert.equal(spent("discretionary"), 4200);
  assert.deepEqual(txns(db).filter((t) => t.id === a || t.id === b).map((t) => [t.category, t.category_by]), [["discretionary", "claude"], ["discretionary", "claude"]]);

  // Confirming the payee confirms both
  assert.equal(sortPayee(db, "TANGS AT VIVOCITY", "discretionary"), 2);
  assert.deepEqual(sortQueue(db), []);
});

test("confirm all: every payee as filed in one go, the split ones line by line, and undone in one go", () => {
  const db = fresh();
  const tangs = text(db, cardText("30.00", "05/11/26", "TANGS AT VIVOCITY")).txnId!;
  const grab1 = text(db, cardText("12.00", "06/11/26", "GRAB SINGAPORE")).txnId!;
  const grab2 = text(db, cardText("8.00", "07/11/26", "GRAB SINGAPORE")).txnId!;
  const fileUnsure = (id: number, cat: string) => db.prepare("update txns set category = ?, category_by = 'claude', guess = ? where id = ?").run(cat, cat, id);
  fileUnsure(tangs, "discretionary");
  fileUnsure(grab1, "transport");
  fileUnsure(grab2, "food");
  const grab = sortQueue(db).find((g) => g.payee.startsWith("GRAB"))!;
  assert.equal(grab.guesses.length, 2);

  // What the page sends: one answer for Tangs; Grab, filed two ways, marked mixed and each line kept
  const n = confirm(db, {
    payees: [{ key: "TANGS AT VIVOCITY", category: "discretionary" }],
    charges: [{ id: grab1, category: "transport" }, { id: grab2, category: "food" }],
    mixed: [grab.key],
  });
  assert.equal(n, 3);
  assert.deepEqual(sortQueue(db), []);
  assert.deepEqual(txns(db).filter((t) => [tangs, grab1, grab2].includes(t.id)).map((t) => [t.category, t.category_by]), [["discretionary", "eldon"], ["transport", "eldon"], ["food", "eldon"]]);
  // Tangs is learnt; Grab, mixed, is asked about each time
  const later = text(db, cardText("9.00", "09/11/26", "TANGS AT VIVOCITY")).txnId!;
  assert.equal(txns(db).find((t) => t.id === later)!.category, "discretionary");

  // Undo, in one go: back as Claude filed them, Tangs unlearnt and Grab not mixed
  assert.equal(unsort(db, [tangs, grab1, grab2], ["TANGS AT VIVOCITY"], [grab.key]), 3);
  assert.deepEqual(sortQueue(db).map((g) => [g.n, g.mixed]).sort(), [[1, false], [2, false]]);
});

test("opening a database from before: Claude's guesses are filed, unconfirmed", () => {
  const dir = mkdtempSync(join(tmpdir(), "ledger-"));
  try {
    const path = join(dir, "old.db");
    let db = openDb(path);
    const id = text(db, cardText("30.00", "05/11/26", "TANGS AT VIVOCITY")).txnId;
    // As it was before: a guess, no category
    db.prepare("update txns set category = null, category_by = null, guess = 'discretionary' where id = ?").run(id);
    db.exec("drop table pots; alter table imports drop column balance; alter table txns drop column pot_id; delete from categories where key = 'savings'; pragma user_version = 3");
    db.close();
    db = openDb(path);
    const t = txns(db).find((x) => x.id === id)!;
    assert.deepEqual([t.category, t.category_by, t.guess], ["discretionary", "claude", "discretionary"]);
    assert.equal(sortQueue(db)[0]!.n, 1);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("From savings: one charge at a time, his only, never a payee's rule", () => {
  const db = fresh();
  const a = logEntry(db, { account: "wallet", date: "2026-12-01", amount: 9000, payee: "headphones", key: "bot:a" });
  const b = logEntry(db, { account: "wallet", date: "2026-12-02", amount: 3000, payee: "headphones", key: "bot:b" });
  assert.equal(setCategory(db, a, "savings", "eldon", null), 1);
  const t = (id: number) => db.prepare("select category, pot_id from txns where id = ?").get(id) as { category: string | null; pot_id: number | null };
  assert.deepEqual({ ...t(a) }, { category: "savings", pot_id: null });
  assert.equal(t(b).category, null);
  assert.equal(db.prepare("select count(*) as n from payee_rules").get()!.n, 0);
  // Claude never files there, and a payee-wide answer can't be it.
  assert.equal(setCategory(db, b, "savings", "claude"), 0);
  assert.throws(() => sortPayee(db, payeeKey("headphones"), "savings"), /one charge at a time/);
  // Moved back out: no pot.
  setCategory(db, a, "discretionary", "eldon");
  assert.deepEqual({ ...t(a) }, { category: "discretionary", pot_id: null });
  // Not spending against a limit while it's from savings: Discretionary has only the other
  // charge, which followed the payee's rule his answer taught.
  setCategory(db, a, "savings", "eldon", null);
  assert.equal(monthSpending(db, "2026-12").find((s) => s.category === "discretionary")!.spent, 3000);
  assert.equal(monthSpending(db, "2026-12").find((s) => s.category === "savings")!.spent, 9000);
});
