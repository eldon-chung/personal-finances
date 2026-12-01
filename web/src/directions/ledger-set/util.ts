// E · Ledger, set for reading: small helpers for its tables (after C's).

import type { Category, Ledger, Month } from "../../data.ts";
import { daysIn } from "../../clock.ts";

/** Whole dollars, "1,234"; cents only when asked. */
export const fig = (cents: number, withCents = false) =>
  (Math.abs(cents) / 100).toLocaleString("en-SG", withCents ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });

/** Dollars and cents apart, for a money column with its red rule. */
export const dollarsOf = (cents: number) => Math.floor(Math.abs(cents) / 100).toLocaleString("en-SG");
export const centsOf = (cents: number) => String(Math.abs(cents) % 100).padStart(2, "0");

/**
 * Change from a to b as "+12%" / "−4%". Provisional (written in pencil) when either month still has
 * much unposted that Claude thinks is this account's: the figure would move once it's posted.
 */
export function change(a: number, b: number, waitA: number, waitB: number): { up: boolean; text: string; provisional: boolean } | null {
  if (a <= 0 || b < 0) return null;
  const p = ((b - a) / a) * 100;
  const provisional = waitA > a * 0.25 || waitB > b * 0.25;
  const n = Math.abs(p);
  const t = n < 0.5 ? "0%" : `${p > 0 ? "+" : "−"}${n >= 10 ? Math.round(n) : n.toFixed(1)}%`;
  return { up: p > 0.5, text: t, provisional };
}

/** The months the tables show, oldest first: the full months, then this one. */
export function shownMonths(l: Ledger): Month[] {
  return [...l.months].filter((m) => m.month <= l.thisMonth).reverse();
}
export const fullMonths = (l: Ledger) => shownMonths(l).filter((m) => m.month < l.thisMonth);
export const spentIn = (m: Month | undefined, cat: string) => m?.spending.find((s) => s.category === cat)?.spent ?? 0;
export const waitIn = (m: Month | undefined, cat: string) => m?.waiting[cat] ?? 0;

export function dayOf(l: Ledger, today: string) {
  return { day: Number(today.slice(8, 10)), days: daysIn(l.thisMonth) };
}

export const capped = (cs: Category[]) => cs.filter((c) => c.capped);
export const tracked = (cs: Category[]) => cs.filter((c) => !c.capped);

/** Column heads as a stationer prints them, cut down where a column is narrow. */
const SHORT: Record<string, string> = { food: "Food", groceries: "Groc.", discretionary: "Discr.", transport: "Transp.", fixed: "Fixed", health: "Health", tax: "Tax" };
export const short = (key: string, name: string) => SHORT[key] ?? name;

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Tuesday 24 November" */
export function written(day: string): string {
  const d = new Date(day + "T00:00:00Z");
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
