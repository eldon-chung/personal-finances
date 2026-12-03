// The Ledger: small helpers shared by its pages.

import type { Category, Ledger, Month } from "../data.ts";
import { daysIn } from "../clock.ts";

/** Ticker codes, as a markets page lists stocks. */
const CODES: Record<string, string> = { food: "FOOD", groceries: "GROC", discretionary: "DISC", transport: "TRAN", fixed: "FIXD", health: "HLTH", tax: "TAX" };
export const code = (key: string) => CODES[key] ?? key.slice(0, 4).toUpperCase();

/** Whole dollars, "1,234"; cents only when asked. */
export const fig = (cents: number, withCents = false) =>
  (Math.abs(cents) / 100).toLocaleString("en-SG", withCents ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });

/** Change from a to b as "▲12.3%" / "▼4.0%"; null when there's nothing to compare. No change is in neither colour. */
export function change(a: number, b: number): { up: boolean; flat: boolean; text: string } | null {
  if (a <= 0 || b < 0) return null;
  const p = ((b - a) / a) * 100;
  if (Math.abs(p) < 0.05) return { up: false, flat: true, text: "0.0%" };
  return { up: p > 0, flat: false, text: `${p > 0 ? "▲" : "▼"}${Math.abs(p) >= 100 ? Math.round(Math.abs(p)) : Math.abs(p).toFixed(1)}%` };
}

/** The class a change is set in: up in red, down in blue, no change in neither. */
export const chgClass = (c: { up: boolean; flat: boolean } | null) => (!c || c.flat ? "" : c.up ? "up" : "down");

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
/** Tracked with no limit; From savings is apart (it isn't the month's spending). */
export const tracked = (cs: Category[]) => cs.filter((c) => !c.capped && c.key !== "savings");
/** From savings, if there's the category */
export const savingsCat = (cs: Category[]) => cs.filter((c) => c.key === "savings");

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Tuesday 1 December 2026" */
export function dateline(day: string): string {
  const d = new Date(day + "T00:00:00Z");
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- pages ---------- */

/**
 * The pages, in the URL's hash: "" (the front page, or one of its sections), "#markets/food" (a
 * category's own page; "#markets/food/month", at its month chart), "#register/2026-11/food",
 * "#statements", "#guide/markets".
 */
export type Route =
  | { tab: "front"; at?: string }
  | { tab: "category"; cat: string; at?: string }
  | { tab: "register"; month: string | null; cat: string | null }
  | { tab: "statements" }
  | { tab: "savings" }
  | { tab: "guide"; at?: string };

export function readRoute(hash: string): Route {
  const [tab, month, cat] = hash.replace(/^#/, "").split("/");
  if (tab === "markets" && month) return { tab: "category", cat: decodeURIComponent(month), at: cat || undefined };
  if (tab === "register") return { tab, month: month && /^\d{4}-\d{2}$/.test(month) ? month : null, cat: cat ? decodeURIComponent(cat) : null };
  if (tab === "statements") return { tab };
  if (tab === "savings") return { tab };
  if (tab === "guide") return { tab, at: month || undefined };
  return { tab: "front", at: tab || undefined };
}

export function routeHash(r: Route): string {
  if (r.tab === "category") return `#markets/${encodeURIComponent(r.cat)}` + (r.at ? `/${r.at}` : "");
  if (r.tab === "register") return "#register" + (r.month ? `/${r.month}${r.cat ? `/${encodeURIComponent(r.cat)}` : ""}` : "");
  if (r.tab === "statements") return "#statements";
  if (r.tab === "savings") return "#savings";
  if (r.tab === "guide") return "#guide" + (r.at ? `/${r.at}` : "");
  return r.at ? `#${r.at}` : "#";
}

/* ---------- adding an entry ---------- */

const DAY_NAMES = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MON_NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const iso = (d: Date) => d.toISOString().slice(0, 10);

/**
 * A day typed in words, never after today: "", "today", "yesterday", "fri" (the last Friday, or
 * today), "24 nov", "nov 24", "24/11". Null when it can't be read.
 */
export function readDay(text: string, today: string): string | null {
  const t = text.trim().toLowerCase().replace(/[,.]/g, " ").replace(/\s+/g, " ");
  const now = new Date(today + "T00:00:00Z");
  if (!t || t === "today" || t === "tdy") return today;
  if (t === "yesterday" || t === "yday" || t === "ytd") return iso(new Date(now.getTime() - 864e5));
  const wd = DAY_NAMES.findIndex((d) => t.startsWith(d) && /^[a-z]+$/.test(t) && t.length <= 9);
  if (wd >= 0) {
    const back = (now.getUTCDay() - wd + 7) % 7;
    return iso(new Date(now.getTime() - back * 864e5));
  }
  let day: number | undefined, mon: number | undefined;
  let m = /^(\d{1,2}) ?([a-z]{3,9})$/.exec(t) ?? /^([a-z]{3,9}) (\d{1,2})$/.exec(t);
  if (m) {
    const [a, b] = /^\d/.test(m[1]!) ? [m[1]!, m[2]!] : [m[2]!, m[1]!];
    day = Number(a);
    mon = MON_NAMES.findIndex((x) => b.startsWith(x)) + 1 || undefined;
  } else if ((m = /^(\d{1,2})[/-](\d{1,2})$/.exec(t))) {
    day = Number(m[1]);
    mon = Number(m[2]);
  }
  if (!day || !mon || mon > 12) return null;
  let year = now.getUTCFullYear();
  const make = (y: number) => new Date(Date.UTC(y, mon! - 1, day));
  let d = make(year);
  if (d.getUTCDate() !== day) return null;
  if (iso(d) > today) d = make(--year);
  return iso(d);
}

export interface EntryLine {
  /** Cents */
  amount: number;
  payee: string;
  /** Set when the line says so ("cash", "paylah") */
  account: "wallet" | "cash" | null;
}

/** "12.50 chicken rice", "$4.20 kopi cash", "lunch 8": one amount and what it was for, as on the bot. */
export function readLine(text: string): EntryLine | { error: string } | null {
  const t = text.trim();
  if (!t) return null;
  const nums = [...t.matchAll(/(?<![\w.-])\$?(\d{1,6}(?:\.\d{1,2})?)(?![\w.-])/g)];
  if (nums.length === 0) return { error: "How much? Try “12.50 chicken rice”." };
  if (nums.length > 1) return { error: "One amount only." };
  const n = nums[0]!;
  const amount = Math.round(Number(n[1]) * 100);
  if (!amount) return { error: "How much? Try “12.50 chicken rice”." };
  let rest = (t.slice(0, n.index) + " " + t.slice(n.index! + n[0].length)).replace(/\s+/g, " ").trim();
  const account = /\bcash\b/i.test(rest) ? "cash" : /\bpaylah\b/i.test(rest) ? "wallet" : null;
  rest = rest.replace(/\b(paylah|cash)\b/gi, "").replace(/\s+/g, " ").replace(/^[\s,.\-–:]+|[\s,.\-–:]+$/g, "");
  if (!rest) return { error: "What was it for?" };
  return { amount, payee: rest, account };
}

/* ---------- where a charge came from ---------- */

export const SOURCE: Record<string, string> = {
  "card-download": "Statement",
  "bank-download": "Statement",
  "card-text": "Text",
  "paynow-text": "Text",
  bot: "Bot",
  page: "Added",
};

/** "2026-12-01 13:05:00" (UTC) as Singapore's "Tue 1 Dec, 9:05pm". */
export function uploadedAt(at: string): string {
  const d = new Date(at.replace(" ", "T") + "Z");
  const sg = new Date(d.getTime() + 8 * 3600e3);
  const h = sg.getUTCHours(), m = sg.getUTCMinutes();
  const time = `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
  return `${DAY_NAMES[sg.getUTCDay()]![0]!.toUpperCase()}${DAY_NAMES[sg.getUTCDay()]!.slice(1)} ${sg.getUTCDate()} ${MON_NAMES[sg.getUTCMonth()]![0]!.toUpperCase()}${MON_NAMES[sg.getUTCMonth()]!.slice(1)}, ${time}`;
}
