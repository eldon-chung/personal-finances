// Planning ahead: what he keeps each month, and what it fills (docs/product.md, "Planning ahead").
//
// The rules, his (2026-12-03):
// - What he kept in a month is what came in (salary, rebates, interest, and money received, such as
//   friends paying him back) less what he spent. The moomoo buys count as kept, but they're the
//   long-term pile: only what stays in the banks (UOB, DBS) fills the pots.
// - The set-asides (the holiday, the family visit) fill first, each by a slice sized to be ready by
//   its month. What's left fills one pool for his goals (the wet vacuum, the washing machine), up
//   to what they cost together. A goal is ready ("redeemable", his word) once the pool covers its
//   price, in no set order. Anything past the pool isn't set aside.
// - A month he kept nothing fills nothing; nothing is taken back out.
// - The pots start empty in his start month (December 2026). Months after the last one a bank
//   statement covers are worked out at his pace: the average of the last three it does cover.
//
// A set-aside comes round every year: at its month the money is taken as spent on the trip.
// A charge he files under From savings (category 'savings') isn't spending for the month: it comes
// out of the pot that paid instead, a set-aside or the goals' pool. One that bought a goal takes
// that goal off the pool's list from then on.
// His pots are kept in the database (table pots) and set on the Savings tab.

import type { Db } from "./db.ts";

export interface Pot {
  key: string;
  name: string;
  /** Cents */
  target: number;
  /** Set-asides: the month it's needed by (YYYY-MM), and how often it comes round, in months */
  due?: string;
  every?: number;
}

export interface PlanSettings {
  /** The first month that fills the pots (YYYY-MM) */
  start: string;
  setAsides: Pot[];
  goals: Pot[];
}

/** The pots fill from what he saves from December 2026 on (his choice, 2026-12-03). */
export const START = "2026-12";

export interface MonthSaved {
  month: string;
  /** Cents that came in: income and money received */
  in: number;
  /** Cents spent, refunds taken off */
  out: number;
  /** in − out: what he kept, the moomoo buys included */
  kept: number;
  /** Cents to moomoo */
  invest: number;
  /** kept − invest: what stayed in UOB, which fills the pots */
  left: number;
  /** A bank statement covers the whole month, so its money in is known */
  full: boolean;
}

/* ---------- months ---------- */

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** Months from a to b: 0 when they're the same. */
export function monthsBetween(a: string, b: string): number {
  const [ya, ma] = a.split("-").map(Number) as [number, number];
  const [yb, mb] = b.split("-").map(Number) as [number, number];
  return (yb - ya) * 12 + (mb - ma);
}

const daysIn = (month: string) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

/** Every month with money in it, oldest first. */
export function monthsSaved(db: Db): MonthSaved[] {
  const rows = db
    .prepare(
      `select substr(date, 1, 7) as month,
         coalesce(sum(amount) filter (where kind in ('income', 'received')), 0) as inn,
         coalesce(-sum(amount) filter (where kind in ('spend', 'refund') and coalesce(category, '') != 'savings'), 0) as out,
         coalesce(-sum(amount) filter (where kind = 'invest'), 0) as invest
       from txns where amount is not null group by month order by month`,
    )
    .all() as { month: string; inn: number; out: number; invest: number }[];
  // A month is whole when, for each bank account (UOB's, DBS's), a download runs from its first
  // week to its last days. (The statement's own period isn't kept yet, so this goes by the first
  // and last entries; DBS's export ends on the day it was made.)
  const banks = db.prepare("select account_id, first_date, last_date from imports where source = 'bank-download' and first_date is not null").all() as { account_id: number; first_date: string; last_date: string }[];
  const accounts = [...new Set(banks.map((b) => b.account_id))];
  const covers = (b: (typeof banks)[0], m: string) => b.first_date <= `${m}-07` && b.last_date >= `${m}-${String(daysIn(m) - 2).padStart(2, "0")}`;
  const full = (m: string) => accounts.length > 0 && accounts.every((a) => banks.some((b) => b.account_id === a && covers(b, m)));
  return rows.map((r) => {
    const kept = r.inn - r.out;
    return { month: r.month, in: r.inn, out: r.out, kept, invest: r.invest, left: kept - r.invest, full: full(r.month) };
  });
}

/** The UOB account's balance after its last entry, and that entry's day. */
export function bankBalance(db: Db): { amount: number; asOf: string } | null {
  const last = db.prepare("select max(date) as d from records where source = 'bank-download' and balance is not null").get() as { d: string | null };
  if (!last.d) return null;
  const day = db.prepare("select amount, balance from records where source = 'bank-download' and balance is not null and date = ?").all(last.d) as { amount: number; balance: number }[];
  // The day's last entry is the one no other entry of the day follows (its balance less its amount).
  const end = day.find((r) => !day.some((o) => o !== r && o.balance - o.amount === r.balance)) ?? day.at(-1)!;
  return { amount: end.balance, asOf: last.d };
}

export interface AccountBalance {
  name: string;
  /** Cents */
  amount: number;
  asOf: string;
}

/** Each bank account's latest balance: UOB's from its running balance, DBS's as its export states it. */
export function bankBalances(db: Db): AccountBalance[] {
  const out: AccountBalance[] = [];
  const uob = bankBalance(db);
  if (uob) {
    const name = (db.prepare("select a.name from records r join txns t on t.id = r.txn_id join accounts a on a.id = t.account_id where r.source = 'bank-download' and r.balance is not null and r.date = ? limit 1").get(uob.asOf) as { name: string } | undefined)?.name;
    out.push({ name: name ?? "UOB account", ...uob });
  }
  const stated = db
    .prepare(
      `select a.name, i.balance as amount, i.last_date as asOf from imports i join accounts a on a.id = i.account_id
       where i.balance is not null and i.id = (select max(j.id) from imports j where j.account_id = i.account_id and j.balance is not null)
       order by a.id`,
    )
    .all() as unknown as AccountBalance[];
  return [...out, ...stated.map((r) => ({ ...r }))];
}

/* ---------- his pots, as set on the page ---------- */

export type PotKind = "set-aside" | "goal";

interface PotRow {
  id: number;
  kind: PotKind;
  name: string;
  target: number;
  month: number | null;
}

/** The first time a month of the year comes round after the start month. */
export function nextAfter(start: string, monthOfYear: number): string {
  for (let i = 1; ; i++) {
    const m = addMonths(start, i);
    if (Number(m.slice(5, 7)) === monthOfYear) return m;
  }
}

/** His pots, in order: set-asides by the month after the start that each first comes round. */
export function planSettings(db: Db, start = START): PlanSettings {
  const rows = db.prepare("select id, kind, name, target, month from pots order by sort, id").all() as unknown as PotRow[];
  return {
    start,
    setAsides: rows.filter((r) => r.kind === "set-aside").map((r) => ({ key: String(r.id), name: r.name, target: r.target, due: nextAfter(start, r.month!), every: 12 })),
    goals: rows.filter((r) => r.kind === "goal").map((r) => ({ key: String(r.id), name: r.name, target: r.target })),
  };
}

export interface PotChange {
  name?: string;
  /** Cents */
  target?: number;
  /** Set-asides: the month of the year it's needed (1–12) */
  month?: number;
}

/** What's wrong with a change, in his words, or null. */
export function potProblem(c: PotChange, kind?: PotKind): string | null {
  if (c.name !== undefined && (typeof c.name !== "string" || !c.name.trim() || c.name.trim().length > 40)) return "Give it a name, up to 40 letters.";
  if (c.target !== undefined && !(Number.isInteger(c.target) && c.target >= 0 && c.target <= 100_000_000)) return "The amount is whole cents, up to $1,000,000.";
  if (c.month !== undefined && (kind !== "set-aside" || !(Number.isInteger(c.month) && c.month >= 1 && c.month <= 12))) return "A set-aside's month is 1 to 12.";
  return null;
}

export function addPot(db: Db, kind: PotKind, c: Required<Pick<PotChange, "name" | "target">> & { month?: number }): number {
  const { next } = db.prepare("select coalesce(max(sort), 0) + 1 as next from pots where kind = ?").get(kind) as { next: number };
  const r = db.prepare("insert into pots (kind, name, target, month, sort) values (?, ?, ?, ?, ?)").run(kind, c.name.trim(), c.target, kind === "set-aside" ? (c.month ?? 6) : null, next);
  return Number(r.lastInsertRowid);
}

export function potKind(db: Db, id: number): PotKind | null {
  return ((db.prepare("select kind from pots where id = ?").get(id) as { kind: PotKind } | undefined)?.kind) ?? null;
}

export function changePot(db: Db, id: number, c: PotChange) {
  if (c.name !== undefined) db.prepare("update pots set name = ?, at = datetime('now') where id = ?").run(c.name.trim(), id);
  if (c.target !== undefined) db.prepare("update pots set target = ?, at = datetime('now') where id = ?").run(c.target, id);
  if (c.month !== undefined) db.prepare("update pots set month = ?, at = datetime('now') where id = ?").run(c.month, id);
}

/** Removes a pot. What it paid for is set back to the pool. */
export function removePot(db: Db, id: number) {
  db.prepare("update txns set pot_id = null where pot_id = ?").run(id);
  db.prepare("delete from pots where id = ?").run(id);
}

export interface FromSavings {
  month: string;
  /** The pot's key, or null for the goals' pool */
  pot: string | null;
  /** Cents paid */
  cents: number;
}

/** What was paid from savings, by month and pot. */
export function fromSavings(db: Db): FromSavings[] {
  return (
    db
      .prepare(
        `select substr(date, 1, 7) as month, pot_id, coalesce(-sum(amount), 0) as cents from txns
         where category = 'savings' and kind in ('spend', 'refund') and amount is not null group by month, pot_id`,
      )
      .all() as { month: string; pot_id: number | null; cents: number }[]
  ).map((r) => ({ month: r.month, pot: r.pot_id == null ? null : String(r.pot_id), cents: r.cents }));
}

/* ---------- filling the pots ---------- */

export interface PotState extends Pot {
  kind: "set-aside" | "goal";
  /** Set-asides: cents in it after the last month a statement covers */
  saved: number;
  /** A set-aside: the month it's full. A goal: the month the pool first covers its price. Null if not at this pace */
  full: string | null;
  fullProjected: boolean;
  /** Set-asides: cents short at the month it's needed, at his pace (0 if it's ready) */
  short: number;
  /** Goals: the month a charge from savings bought it, if one has */
  bought: string | null;
}

export interface PlanMonth {
  month: string;
  /** Worked out at his pace, not from statements */
  projected: boolean;
  /** What stayed in the banks that month (cents) */
  left: number;
  /** Cents put in each set-aside */
  put: Record<string, number>;
  /** Cents in each set-aside at the month's end */
  balance: Record<string, number>;
  /** What the goals still to buy cost together, at the month's end: the most the pool holds */
  poolCap: number;
  /** Cents put in the goals' pool, paid from it, and in it at the month's end */
  toPool: number;
  fromPool: number;
  pool: number;
  /** Cents paid from each set-aside by charges from savings */
  spent: Record<string, number>;
  /** The goals the pool covers at the month's end, each on its own */
  ready: string[];
  /** Kept but not set aside */
  rest: number;
  /** Set-asides taken as spent this month: their trip came round */
  used: string[];
}

export interface Plan {
  settings: PlanSettings;
  months: MonthSaved[];
  /** The last month a bank statement covers, or null */
  lastFull: string | null;
  /** Cents a month that stayed in the banks, on average over the last three whole months; null with none */
  pace: number | null;
  pots: PotState[];
  /** The goals' pool: cents in it after the last month a statement covers, what the goals not yet
   *  bought cost together, and the month it first covers them all */
  pool: { saved: number; target: number; all: string | null; allProjected: boolean };
  /** From the start month, through the statements and on at his pace until every goal is ready */
  schedule: PlanMonth[];
  /** Each bank account's balance, their total, and how much of it is spoken for */
  balance: { accounts: AccountBalance[]; amount: number; setAside: number; goals: number; rest: number } | null;
}

const HORIZON = 72;

export function plan(db: Db, settings: PlanSettings = planSettings(db), paid: FromSavings[] = fromSavings(db)): Plan {
  const months = monthsSaved(db);
  const whole = months.filter((m) => m.full);
  const lastFull = whole.at(-1)?.month ?? null;
  const recent = whole.slice(-3);
  const pace = recent.length ? Math.round(recent.reduce((a, m) => a + m.left, 0) / recent.length) : null;
  const byMonth = new Map(months.map((m) => [m.month, m]));

  const pots: PotState[] = [
    ...settings.setAsides.map((p) => ({ ...p, kind: "set-aside" as const, saved: 0, full: null, fullProjected: false, short: 0, bought: null })),
    ...settings.goals.map((p) => ({ ...p, kind: "goal" as const, saved: 0, full: null, fullProjected: false, short: 0, bought: null })),
  ];
  const setKeys = new Set(settings.setAsides.map((p) => p.key));
  const goalKeys = new Set(settings.goals.map((p) => p.key));
  // The month each goal was bought, if a charge from savings bought it
  const boughtIn: Record<string, string> = {};
  for (const x of [...paid].sort((a, b) => (a.month < b.month ? -1 : 1))) if (x.pot && goalKeys.has(x.pot) && !boughtIn[x.pot]) boughtIn[x.pot] = x.month;
  for (const p of pots) p.bought = boughtIn[p.key] ?? null;
  /** What the goals still to buy cost together, at a month's start or end */
  const capAt = (month: string, after: boolean) => settings.goals.filter((g) => !boughtIn[g.key] || (after ? boughtIn[g.key]! > month : boughtIn[g.key]! >= month)).reduce((a, g) => a + g.target, 0);
  const lastPaid = paid.reduce((a, x) => (x.month > a ? x.month : a), "");
  const saved: Record<string, number> = Object.fromEntries(settings.setAsides.map((p) => [p.key, 0]));
  const due: Record<string, string> = Object.fromEntries(settings.setAsides.map((p) => [p.key, p.due!]));
  const firstDue: Record<string, boolean> = Object.fromEntries(settings.setAsides.map((p) => [p.key, true]));
  const pool = { saved: 0, target: capAt(settings.start, false), all: null as string | null, allProjected: false };
  let inPool = 0;
  const schedule: PlanMonth[] = [];

  const end = lastFull && lastFull >= settings.start ? lastFull : addMonths(settings.start, -1);
  for (let i = 0; i < HORIZON; i++) {
    const month = addMonths(settings.start, i);
    const projected = month > end;
    if (projected && pace == null) break;
    // Stop once the pool covers every goal and each set-aside has come round once (and nothing
    // paid from savings is still to come).
    if (projected && month > lastPaid && inPool >= capAt(month, false) && Object.values(firstDue).every((x) => !x)) break;
    const cap = capAt(month, false);
    const left = projected ? pace! : (byMonth.get(month)?.left ?? 0);
    let avail = Math.max(0, left);
    const put: Record<string, number> = {};

    const slices = settings.setAsides.map((p) => {
      const need = Math.max(0, p.target - saved[p.key]!);
      return Math.ceil(need / Math.max(1, monthsBetween(month, due[p.key]!) + 1));
    });
    const asked = slices.reduce((a, s) => a + s, 0);
    const scale = asked > avail ? avail / asked : 1;
    settings.setAsides.forEach((p, j) => {
      const give = Math.floor(slices[j]! * scale);
      put[p.key] = give;
      saved[p.key]! += give;
      avail -= give;
    });
    const toPool = Math.min(Math.max(0, cap - inPool), avail);
    inPool += toPool;
    avail -= toPool;

    // Paid from savings this month: out of the set-aside that paid, or the pool. A goal bought
    // leaves the pool's list; what the pool then holds past the rest goes back to not set aside.
    const spent: Record<string, number> = {};
    let fromPool = 0;
    for (const x of paid) {
      if (x.month !== month) continue;
      if (x.pot && setKeys.has(x.pot)) {
        spent[x.pot] = (spent[x.pot] ?? 0) + x.cents;
        saved[x.pot]! -= x.cents;
      } else fromPool += x.cents;
    }
    inPool -= fromPool;
    const capAfter = capAt(month, true);
    if (inPool > capAfter) {
      avail += inPool - capAfter;
      inPool = capAfter;
    }

    for (const p of pots) {
      if (p.full != null || (p.bought && p.bought <= month)) continue;
      if (p.kind === "set-aside" ? saved[p.key]! >= p.target : inPool >= p.target) {
        p.full = month;
        p.fullProjected = projected;
      }
    }
    if (pool.all == null && capAfter > 0 && inPool >= capAfter) {
      pool.all = month;
      pool.allProjected = projected;
    }
    const balance = { ...saved };
    const used: string[] = [];
    for (const p of settings.setAsides) {
      if (month !== due[p.key]) continue;
      const st = pots.find((x) => x.key === p.key)!;
      if (firstDue[p.key]) {
        st.short = Math.max(0, p.target - saved[p.key]!);
        firstDue[p.key] = false;
      }
      used.push(p.key);
      saved[p.key] = 0;
      due[p.key] = addMonths(due[p.key]!, p.every ?? 12);
    }
    const ready = settings.goals.filter((g) => !(boughtIn[g.key] && boughtIn[g.key]! <= month) && inPool >= g.target).map((g) => g.key);
    schedule.push({ month, projected, left, put, balance, poolCap: capAfter, toPool, fromPool, pool: inPool, spent, ready, rest: avail, used });
    if (month === end) {
      for (const p of pots) if (p.kind === "set-aside") p.saved = saved[p.key]!;
      pool.saved = inPool;
    }
  }

  // The pool's target: what the goals not yet bought cost together
  pool.target = schedule.at(-1)?.poolCap ?? pool.target;
  const accounts = bankBalances(db);
  const setAside = pots.filter((p) => p.kind === "set-aside").reduce((a, p) => a + p.saved, 0);
  const amount = accounts.reduce((a, b) => a + b.amount, 0);
  return {
    settings,
    months,
    lastFull,
    pace,
    pots,
    pool,
    schedule,
    balance: accounts.length ? { accounts, amount, setAside, goals: pool.saved, rest: amount - setAside - pool.saved } : null,
  };
}
