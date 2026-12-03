import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb, type Db } from "./db.ts";
import { addMonths, addPot, fromSavings, bankBalance, bankBalances, changePot, monthsBetween, monthsSaved, nextAfter, plan, planSettings, potProblem, removePot, type PlanSettings } from "./plan.ts";

// Every figure here is made up.

function db(): Db {
  const d = openDb(":memory:");
  d.exec(`insert into accounts (id, kind, name, last4) values (1, 'bank', 'UOB account', '0001'), (2, 'card', 'UOB card', '0002')`);
  return d;
}

let n = 0;
function txn(d: Db, account: number, date: string, dollars: number, kind: string) {
  d.prepare("insert into txns (account_id, date, amount, payee, description, kind, status) values (?, ?, ?, ?, ?, ?, 'posted')").run(account, date, Math.round(dollars * 100), `P${++n}`, "x", kind);
}

/** A month of bank and card money: pay in, spending, a moomoo buy. */
function month(d: Db, m: string, pay: number, spent: number, invest: number) {
  txn(d, 1, `${m}-25`, pay, "income");
  txn(d, 2, `${m}-10`, -spent, "spend");
  txn(d, 1, `${m}-12`, -invest, "invest");
}

function bankImport(d: Db, from: string, to: string) {
  d.prepare("insert into imports (source, account_id, first_date, last_date, added, matched, known) values ('bank-download', 1, ?, ?, 0, 0, 0)").run(from, to);
}

const SETTINGS: PlanSettings = {
  start: "2026-10",
  setAsides: [{ key: "trip", name: "Trip", target: 120_000, due: "2027-03", every: 12 }],
  goals: [
    { key: "a", name: "First", target: 50_000 },
    { key: "b", name: "Second", target: 90_000 },
  ],
};

test("months: adding and counting", () => {
  assert.equal(addMonths("2026-11", 2), "2027-01");
  assert.equal(addMonths("2027-01", -1), "2026-12");
  assert.equal(monthsBetween("2026-12", "2027-06"), 6);
  assert.equal(monthsBetween("2026-12", "2026-12"), 0);
});

test("what he kept: money in less spending, moomoo kept but not left in UOB", () => {
  const d = db();
  month(d, "2026-10", 3000, 1800, 200);
  txn(d, 1, "2026-10-20", 40, "received"); // a friend paying back
  txn(d, 2, "2026-10-21", 30, "refund");
  txn(d, 2, "2026-10-22", 500, "transfer"); // paying the card: not counted
  bankImport(d, "2026-10-02", "2026-11-30");
  const [m] = monthsSaved(d);
  assert.deepEqual(m, { month: "2026-10", in: 304000, out: 177000, kept: 127000, invest: 20000, left: 107000, full: true });
});

test("a month is whole only when a bank download covers it", () => {
  const d = db();
  for (const m of ["2026-09", "2026-10", "2026-11", "2026-12"]) month(d, m, 3000, 1000, 0);
  bankImport(d, "2026-10-02", "2026-11-29");
  assert.deepEqual(monthsSaved(d).map((m) => m.full), [false, true, true, false]);
});

test("with two banks, a month is whole only when both downloads cover it", () => {
  const d = db();
  d.exec(`insert into accounts (id, kind, name, last4) values (3, 'bank', 'DBS account', '0003')`);
  for (const m of ["2026-10", "2026-11"]) month(d, m, 3000, 1000, 0);
  bankImport(d, "2026-10-01", "2026-11-30");
  d.prepare("insert into imports (source, account_id, first_date, last_date, added, matched, known) values ('bank-download', 3, '2026-11-02', '2026-12-03', 0, 0, 0)").run();
  assert.deepEqual(monthsSaved(d).map((m) => m.full), [false, true]);
});

test("set-asides fill first, by a slice to be ready on time; the rest fills the goals' pool", () => {
  const d = db();
  month(d, "2026-10", 3000, 2000, 0); // $1,000 left
  bankImport(d, "2026-10-01", "2026-10-31");
  const p = plan(d, SETTINGS);
  const [oct, nov] = p.schedule;
  // $1,200 over Oct–Mar is $200 a month; the other $800 goes in the pool.
  assert.equal(oct!.projected, false);
  assert.deepEqual([oct!.put, oct!.toPool, oct!.pool, oct!.rest], [{ trip: 20000 }, 80000, 80000, 0]);
  // $800 covers the $500 goal but not the $900 one: either can be bought, in no set order.
  assert.deepEqual(oct!.ready, ["a"]);
  assert.equal(p.pots.find((x) => x.key === "a")!.full, "2026-10");
  // November, at his pace: the pool stops at what the goals cost together, $1,400.
  assert.deepEqual([nov!.projected, nov!.toPool, nov!.pool, nov!.rest], [true, 60000, 140000, 20000]);
  assert.deepEqual(nov!.ready, ["a", "b"]);
  assert.deepEqual([p.pots.find((x) => x.key === "b")!.full, p.pots.find((x) => x.key === "b")!.fullProjected], ["2026-11", true]);
  assert.deepEqual(p.pool, { saved: 80000, target: 140000, all: "2026-11", allProjected: true });
  assert.equal(p.pace, 100000);
});

test("a short month shares what's left among the set-asides, and fills no goal", () => {
  const d = db();
  month(d, "2026-10", 3000, 2900, 0); // $100 left, less than the $200 slice
  bankImport(d, "2026-10-01", "2026-10-31");
  const p = plan(d, SETTINGS);
  assert.deepEqual([p.schedule[0]!.put, p.schedule[0]!.toPool], [{ trip: 10000 }, 0]);
  // At $100 a month the trip's $1,200 isn't there by March.
  assert.ok(p.pots.find((x) => x.key === "trip")!.short > 0);
  assert.equal(p.pots.find((x) => x.key === "a")!.full, null);
});

test("a month he spent more than came in fills nothing and takes nothing out", () => {
  const d = db();
  month(d, "2026-10", 3000, 2000, 0);
  month(d, "2026-11", 3000, 3500, 0);
  bankImport(d, "2026-10-01", "2026-11-30");
  const p = plan(d, SETTINGS);
  const nov = p.schedule[1]!;
  assert.equal(nov.left, -50000);
  assert.deepEqual([nov.put, nov.toPool], [{ trip: 0 }, 0]);
  assert.deepEqual([nov.balance, nov.pool], [p.schedule[0]!.balance, p.schedule[0]!.pool]);
});

test("starting after the statements: empty pots, filled at his pace", () => {
  const d = db();
  month(d, "2026-10", 3000, 2000, 0);
  month(d, "2026-11", 3000, 2400, 0);
  bankImport(d, "2026-10-01", "2026-11-30");
  const p = plan(d, { ...SETTINGS, start: "2026-12" });
  assert.equal(p.pace, 80000);
  assert.ok(p.pots.every((x) => x.saved === 0));
  assert.ok(p.schedule.every((m) => m.projected));
  assert.equal(p.schedule[0]!.month, "2026-12");
  // Dec–Mar is four months: $300 a month to the trip, $500 to the pool.
  assert.deepEqual([p.schedule[0]!.put, p.schedule[0]!.toPool], [{ trip: 30000 }, 50000]);
});

test("a set-aside is spent when its month comes round, then starts again for next year", () => {
  const d = db();
  month(d, "2026-10", 3000, 2000, 0);
  bankImport(d, "2026-10-01", "2026-10-31");
  const p = plan(d, SETTINGS);
  const mar = p.schedule.find((m) => m.month === "2027-03")!;
  assert.deepEqual(mar.used, ["trip"]);
  assert.equal(mar.balance.trip, 120000);
  const apr = p.schedule.find((m) => m.month === "2027-04");
  if (apr) assert.equal(apr.balance.trip, 10000); // $1,200 over Apr–Mar
  assert.equal(p.pots.find((x) => x.key === "trip")!.short, 0);
});

test("the bank balance is the day's last entry, whatever order they were stored in", () => {
  const d = db();
  txn(d, 1, "2026-11-30", -10, "spend");
  const id = Number(d.prepare("select max(id) as id from txns").get()!.id);
  const rec = (key: string, amount: number, balance: number) =>
    d.prepare("insert into records (txn_id, source, key, date, amount, text, balance) values (?, 'bank-download', ?, '2026-11-30', ?, 'x', ?)").run(id, key, amount, balance);
  rec("b", -2000, 98000); // after "a"
  rec("a", -1000, 100000);
  rec("z", 5000, 101000); // the day before's chain doesn't matter here
  d.prepare("update records set date = '2026-11-29' where key = 'z'").run();
  assert.deepEqual(bankBalance(d), { amount: 98000, asOf: "2026-11-30" });
  // DBS's balance is as its export states it; the plan adds the two up.
  d.exec(`insert into accounts (id, kind, name, last4) values (3, 'bank', 'DBS account', '0003')`);
  d.prepare("insert into imports (source, account_id, first_date, last_date, added, matched, known, balance) values ('bank-download', 3, '2026-11-02', '2026-12-03', 0, 0, 0, 40000)").run();
  assert.deepEqual(bankBalances(d), [
    { name: "UOB account", amount: 98000, asOf: "2026-11-30" },
    { name: "DBS account", amount: 40000, asOf: "2026-12-03" },
  ]);
  assert.equal(plan(d, SETTINGS).balance!.amount, 138000);
});

test("his pots, as the database starts them: the trips by June 2027, then the vacuum and the washer", () => {
  const s = planSettings(db());
  assert.equal(s.start, "2026-12");
  assert.deepEqual(s.setAsides.map((x) => [x.name, x.target, x.due]), [["Holiday", 300000, "2027-06"], ["Family visit", 300000, "2027-06"]]);
  assert.deepEqual(s.goals.map((x) => [x.name, x.target]), [["Wet vacuum", 200000], ["Washing machine", 200000]]);
});

test("a set-aside's month comes round after the start, never in it", () => {
  assert.equal(nextAfter("2026-12", 6), "2027-06");
  assert.equal(nextAfter("2026-12", 12), "2027-12");
  assert.equal(nextAfter("2026-12", 1), "2027-01");
});

test("changing the pots: add, change, remove", () => {
  const d = db();
  const id = addPot(d, "goal", { name: " Sofa ", target: 80000 });
  let s = planSettings(d);
  assert.deepEqual(s.goals.map((x) => x.name), ["Wet vacuum", "Washing machine", "Sofa"]);
  const holiday = Number(s.setAsides[0]!.key);
  changePot(d, holiday, { target: 250000, month: 12 });
  s = planSettings(d);
  assert.deepEqual([s.setAsides[0]!.target, s.setAsides[0]!.due], [250000, "2027-12"]);
  removePot(d, id);
  assert.deepEqual(planSettings(d).goals.map((x) => x.name), ["Wet vacuum", "Washing machine"]);
  const trip = addPot(d, "set-aside", { name: "Wedding", target: 100000, month: 9 });
  assert.equal(planSettings(d).setAsides.find((x) => x.key === String(trip))!.due, "2027-09");
});

test("what a change can't be", () => {
  assert.equal(potProblem({ name: "  " }), "Give it a name, up to 40 letters.");
  assert.equal(potProblem({ target: 12.5 }), "The amount is whole cents, up to $1,000,000.");
  assert.equal(potProblem({ target: -1 }), "The amount is whole cents, up to $1,000,000.");
  assert.equal(potProblem({ month: 6 }, "goal"), "A set-aside's month is 1 to 12.");
  assert.equal(potProblem({ month: 13 }, "set-aside"), "A set-aside's month is 1 to 12.");
  assert.equal(potProblem({ name: "Sofa", target: 0, month: 6 }, "set-aside"), null);
});

test("paid from savings: out of the pool, not the month's spending; buying a goal takes it off the list", () => {
  const d = db();
  month(d, "2026-10", 3000, 2000, 0); // $1,000 left
  month(d, "2026-11", 3000, 2000, 0);
  bankImport(d, "2026-10-01", "2026-11-30");
  // A $50 treat from the pool in November, and the first goal bought for $450 the same month
  txn(d, 2, "2026-11-15", -50, "spend");
  txn(d, 2, "2026-11-20", -450, "spend");
  const ids = (d.prepare("select id from txns order by id desc limit 2").all() as { id: number }[]).map((r) => r.id);
  d.prepare("update txns set category = 'savings', pot_id = null where id = ?").run(ids[1]!);
  d.prepare("update txns set category = 'savings', pot_id = ? where id = ?").run(0, ids[0]!);
  const paid = fromSavings(d).map((x) => (x.pot === "0" ? { ...x, pot: "a" } : x));
  assert.deepEqual(monthsSaved(d)[1]!.out, 200000); // the $500 from savings isn't November's spending
  const p = plan(d, SETTINGS, paid);
  const [oct, nov, dec] = p.schedule;
  assert.deepEqual([oct!.pool, oct!.ready], [80000, ["a"]]);
  // November: $800 in, $500 out; the first goal is bought, so only the $900 one is left to fill.
  assert.deepEqual([nov!.toPool, nov!.fromPool, nov!.pool, nov!.poolCap, nov!.ready], [60000, 50000, 90000, 90000, ["b"]]);
  assert.equal(p.pots.find((x) => x.key === "a")!.bought, "2026-11");
  assert.equal(p.pool.target, 90000);
  // With the pool full again, December's $800 isn't set aside (less the trip's slice).
  assert.equal(dec?.toPool ?? 0, 0);
});

test("paid from a set-aside: out of it, as the trip's charges", () => {
  const d = db();
  month(d, "2026-10", 3000, 2000, 0);
  bankImport(d, "2026-10-01", "2026-10-31");
  const p = plan(d, SETTINGS, [{ month: "2026-10", pot: "trip", cents: 5000 }]);
  assert.deepEqual([p.schedule[0]!.put.trip, p.schedule[0]!.spent.trip, p.schedule[0]!.balance.trip], [20000, 5000, 15000]);
});
