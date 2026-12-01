// Broadsheet: small helpers shared by its tables.

import type { Category, Ledger, Month } from "../../data.ts";
import { daysIn } from "../../clock.ts";

/** Ticker codes, as a markets page lists stocks. */
const CODES: Record<string, string> = { food: "FOOD", groceries: "GROC", discretionary: "DISC", transport: "TRAN", fixed: "FIXD", health: "HLTH", tax: "TAX" };
export const code = (key: string) => CODES[key] ?? key.slice(0, 4).toUpperCase();

/** Whole dollars, "1,234"; cents only when asked. */
export const fig = (cents: number, withCents = false) =>
  (Math.abs(cents) / 100).toLocaleString("en-SG", withCents ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });

/** Change from a to b as "▲12.3%" / "▼4.0%"; null when there's nothing to compare. */
export function change(a: number, b: number): { up: boolean; text: string } | null {
  if (a <= 0 || b < 0) return null;
  const p = ((b - a) / a) * 100;
  if (Math.abs(p) < 0.05) return { up: false, text: "0.0%" };
  return { up: p > 0, text: `${p > 0 ? "▲" : "▼"}${Math.abs(p) >= 100 ? Math.round(Math.abs(p)) : Math.abs(p).toFixed(1)}%` };
}

/** The months the tables show, oldest first: the full months, then this one. */
export function shownMonths(l: Ledger): Month[] {
  return [...l.months].filter((m) => m.month <= l.thisMonth).reverse();
}

export const fullMonths = (l: Ledger) => shownMonths(l).filter((m) => m.month < l.thisMonth);

export const spentIn = (m: Month | undefined, cat: string) => m?.spending.find((s) => s.category === cat)?.spent ?? 0;

/** Day of the month and its length, for this month's pace. */
export function dayOf(l: Ledger, today: string) {
  return { day: Number(today.slice(8, 10)), days: daysIn(l.thisMonth) };
}

export const capped = (cs: Category[]) => cs.filter((c) => c.capped);
export const tracked = (cs: Category[]) => cs.filter((c) => !c.capped);

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Tuesday 1 December 2026" */
export function dateline(day: string): string {
  const d = new Date(day + "T00:00:00Z");
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
