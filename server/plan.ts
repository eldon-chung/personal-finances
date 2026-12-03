// Planning ahead: what he keeps each month, and what it fills (docs/product.md, "Planning ahead").
//
// The rules, his (2026-12-03):
// - What he kept in a month is what came in (salary, rebates, interest, and money received, such as
//   friends paying him back) less what he spent. The moomoo buys count as kept, but they're the
//   long-term pile: only what stays in UOB fills the pots.
// - The set-asides (the holiday, the family visit) fill first, each by a slice sized to be ready by
//   its month. What's left fills the goals in his order (the wet vacuum, then the washing machine).
//   Anything past that isn't set aside.
// - A month he kept nothing fills nothing; nothing is taken back out.
// - The pots start empty in his start month (December 2026). Months after the last one a bank
//   statement covers are worked out at his pace: the average of the last three it does cover.
//
// A set-aside comes round every year: at its month the money is taken as spent on the trip.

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

/** His, as of 2026-12-03. The trips' $3k may turn out to be for both together (to ask). */
export const PLAN: PlanSettings = {
  start: "2026-12",
  setAsides: [
    { key: "holiday", name: "Holiday", target: 300_000, due: "2027-06", every: 12 },
    { key: "family", name: "Family visit", target: 300_000, due: "2027-06", every: 12 },
  ],
  goals: [
    { key: "vacuum", name: "Wet vacuum", target: 200_000 },
    { key: "washer", name: "Washing machine", target: 200_000 },
  ],
};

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
         coalesce(-sum(amount) filter (where kind in ('spend', 'refund')), 0) as out,
         coalesce(-sum(amount) filter (where kind = 'invest'), 0) as invest
       from txns where amount is not null group by month order by month`,
    )
    .all() as { month: string; inn: number; out: number; invest: number }[];
  // A month is whole when one bank download runs from its first week to its last days. (The
  // statement's own period isn't kept yet, so this goes by the first and last entries.)
  const banks = db.prepare("select first_date, last_date from imports where source = 'bank-download' and first_date is not null").all() as { first_date: string; last_date: string }[];
  const full = (m: string) => banks.some((b) => b.first_date <= `${m}-07` && b.last_date >= `${m}-${String(daysIn(m) - 2).padStart(2, "0")}`);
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

/* ---------- filling the pots ---------- */

export interface PotState extends Pot {
  kind: "set-aside" | "goal";
  /** Cents in it after the last month a statement covers */
  saved: number;
  /** The month it's full, from statements or at his pace; null if it doesn't fill at this pace */
  full: string | null;
  fullProjected: boolean;
  /** Set-asides: cents short at the month it's needed, at his pace (0 if it's ready) */
  short: number;
}

export interface PlanMonth {
  month: string;
  /** Worked out at his pace, not from statements */
  projected: boolean;
  /** What stayed in UOB that month (cents) */
  left: number;
  /** Cents put in each pot */
  put: Record<string, number>;
  /** Cents in each pot at the month's end */
  balance: Record<string, number>;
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
  /** Cents a month that stayed in UOB, on average over the last three whole months; null with none */
  pace: number | null;
  pots: PotState[];
  /** From the start month, through the statements and on at his pace until every goal is full */
  schedule: PlanMonth[];
  balance: { amount: number; asOf: string; setAside: number; goals: number; rest: number } | null;
}

const HORIZON = 72;

export function plan(db: Db, settings: PlanSettings = PLAN): Plan {
  const months = monthsSaved(db);
  const whole = months.filter((m) => m.full);
  const lastFull = whole.at(-1)?.month ?? null;
  const recent = whole.slice(-3);
  const pace = recent.length ? Math.round(recent.reduce((a, m) => a + m.left, 0) / recent.length) : null;
  const byMonth = new Map(months.map((m) => [m.month, m]));

  const pots: PotState[] = [
    ...settings.setAsides.map((p) => ({ ...p, kind: "set-aside" as const, saved: 0, full: null, fullProjected: false, short: 0 })),
    ...settings.goals.map((p) => ({ ...p, kind: "goal" as const, saved: 0, full: null, fullProjected: false, short: 0 })),
  ];
  const saved: Record<string, number> = Object.fromEntries(pots.map((p) => [p.key, 0]));
  const due: Record<string, string> = Object.fromEntries(settings.setAsides.map((p) => [p.key, p.due!]));
  const firstDue: Record<string, boolean> = Object.fromEntries(settings.setAsides.map((p) => [p.key, true]));
  const schedule: PlanMonth[] = [];

  const end = lastFull && lastFull >= settings.start ? lastFull : addMonths(settings.start, -1);
  const goalsFull = () => settings.goals.every((g) => saved[g.key]! >= g.target);
  for (let i = 0; i < HORIZON; i++) {
    const month = addMonths(settings.start, i);
    const projected = month > end;
    if (projected && pace == null) break;
    // Stop once every goal is full and each set-aside has come round once.
    if (projected && goalsFull() && Object.values(firstDue).every((x) => !x)) break;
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
    for (const g of settings.goals) {
      const give = Math.min(Math.max(0, g.target - saved[g.key]!), avail);
      put[g.key] = give;
      saved[g.key]! += give;
      avail -= give;
    }

    for (const p of pots) {
      if (p.full == null && saved[p.key]! >= p.target) {
        p.full = month;
        p.fullProjected = projected;
      }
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
    schedule.push({ month, projected, left, put, balance, rest: avail, used });
    if (month === end) for (const p of pots) p.saved = saved[p.key]!;
  }

  const bal = bankBalance(db);
  const sum = (kind: PotState["kind"]) => pots.filter((p) => p.kind === kind).reduce((a, p) => a + p.saved, 0);
  const setAside = sum("set-aside"), goals = sum("goal");
  return {
    settings,
    months,
    lastFull,
    pace,
    pots,
    schedule,
    balance: bal && { amount: bal.amount, asOf: bal.asOf, setAside, goals, rest: bal.amount - setAside - goals },
  };
}
