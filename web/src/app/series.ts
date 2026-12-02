// The Ledger: figures by day and by payee, worked out from the charges on the screen, for the
// limits' pace and a category's own page.

import type { Ledger, Txn } from "../data.ts";
import { daysIn, prevMonth } from "../clock.ts";

const out = (t: Txn) => (t.amount == null ? 0 : -t.amount);

/** Cents spent on each day of a month in a category (index 0 is the 1st). */
export function daily(l: Ledger, month: string, cat: string): number[] {
  const d = new Array<number>(daysIn(month)).fill(0);
  for (const t of l.monthTxns(month)) if (t.category === cat) d[Number(t.date.slice(8, 10)) - 1]! += out(t);
  return d;
}

/** Running totals: after day 1, after day 2, … */
export function running(d: number[]): number[] {
  let a = 0;
  return d.map((x) => (a += x));
}

/** The last n full months before this one that have charges, oldest first. */
export function lastFull(l: Ledger, n = 3): string[] {
  const out: string[] = [];
  for (let i = n; i >= 1; i--) {
    const m = prevMonth(l.thisMonth, i);
    if (l.months.some((x) => x.month === m)) out.push(m);
  }
  return out;
}

export interface Pace {
  /** Spent this month so far */
  spent: number;
  /** What the last full months had spent by this day, on average */
  usual: number;
  /** Spent so far, plus what the rest of the month usually costs */
  heading: number;
  /** Days left, counting today */
  daysLeft: number;
}

export function pace(l: Ledger, cat: string, day: number): Pace {
  const days = daysIn(l.thisMonth);
  const spent = daily(l, l.thisMonth, cat).slice(0, day).reduce((a, x) => a + x, 0);
  const past = lastFull(l).map((m) => daily(l, m, cat));
  const avg = (f: (d: number[]) => number) => (past.length ? past.reduce((a, d) => a + f(d), 0) / past.length : 0);
  const usual = avg((d) => d.slice(0, day).reduce((a, x) => a + x, 0));
  // The rest of this month, at the daily rate the past months had after this day
  const sum = (xs: number[]) => xs.reduce((a, x) => a + x, 0);
  const rateAfter = (d: number[]) => (d.length > day ? sum(d.slice(day)) / (d.length - day) : sum(d) / d.length);
  const rest = avg((d) => rateAfter(d) * (days - day));
  return { spent, usual, heading: spent + rest, daysLeft: days - day + 1 };
}

export interface PayeeRow {
  name: string;
  /** Cents by month, in the order asked */
  by: number[];
  n: number;
}

/** A category's payees across months, biggest first in month `by` (an index into months; the last by default), then the months after it, then before. */
export function payees(l: Ledger, cat: string, months: string[], by = months.length - 1): PayeeRow[] {
  const rows = new Map<string, PayeeRow>();
  months.forEach((m, i) => {
    for (const t of l.monthTxns(m)) {
      if (t.category !== cat) continue;
      let r = rows.get(t.name);
      if (!r) rows.set(t.name, (r = { name: t.name, by: months.map(() => 0), n: 0 }));
      r.by[i]! += out(t);
      r.n++;
    }
  });
  const order = [by, ...months.map((_, i) => i).filter((i) => i > by), ...months.map((_, i) => i).filter((i) => i < by).reverse()];
  return [...rows.values()].sort((a, b) => {
    for (const i of order) if (a.by[i] !== b.by[i]) return b.by[i]! - a.by[i]!;
    return 0;
  });
}

/** A month's charges in a category, biggest first. */
export function biggest(l: Ledger, month: string, cat: string): Txn[] {
  return l
    .monthTxns(month)
    .filter((t) => t.category === cat && out(t) > 0)
    .sort((a, b) => out(b) - out(a));
}

export const spentBy = out;
