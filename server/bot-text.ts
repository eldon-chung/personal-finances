// What the bot reads from Eldon's messages, and what it says back. Pure, so it's tested alone.
//
// Its replies are printed slips (Eldon picked them in the design session, 2026-12-01): a few
// lines in <pre> with the figures aligned, a bar that fills toward each cap, and "over by" in
// bold above the slip, since Telegram can't bold inside <pre>.

import type { Spent } from "./ledger.ts";

export interface Entry {
  amount: number;
  payee: string;
  account: "wallet" | "cash";
}

/**
 * A payment to log: an amount and what it was for, in either order, with "paylah" or "cash"
 * anywhere ("12.50 chicken rice", "$4.20 kopi cash", "lunch 8"). PayLah unless he says cash.
 */
export function readEntry(text: string): Entry | { error: string } | null {
  const t = text.trim();
  if (t.startsWith("/")) return null;
  const nums = [...t.matchAll(/(?<![\w.-])\$?(\d{1,6}(?:\.\d{1,2})?)(?![\w.-])/g)];
  if (nums.length !== 1) return null;
  const n = nums[0]!;
  const amount = Math.round(Number(n[1]) * 100);
  if (!amount) return null;
  let rest = (t.slice(0, n.index) + " " + t.slice(n.index! + n[0].length)).replace(/\s+/g, " ").trim();
  let account: Entry["account"] = "wallet";
  if (/\bcash\b/i.test(rest)) account = "cash";
  rest = rest.replace(/\b(paylah|cash)\b/gi, "").replace(/\s+/g, " ").replace(/^[\s,.\-–:]+|[\s,.\-–:]+$/g, "");
  if (!rest) return { error: "What was it for? Try <code>12.50 chicken rice</code>." };
  return { amount, payee: rest, account };
}

/** "how much is left in food?", "left food", "/left": a category key, "all", or null if it isn't asking. */
export function readLeft(text: string, cats: { key: string; name: string }[]): string | null {
  const t = text.trim().toLowerCase();
  const cmd = /^\/left(?:@\w+)?\s*(.*)$/.exec(t);
  if (!cmd && !/\bleft\b/.test(t)) return null;
  const rest = cmd ? cmd[1]! : t;
  const hit = cats.find((c) => new RegExp(`\\b(${c.key}|${c.name.toLowerCase()})\\b`).test(rest));
  if (hit) return hit.key;
  // "left" alone, or a question with no category in it
  return cmd || /^(how much|what'?s|what is)?\s*(is\s+)?left\??$/.test(t.replace(/[^a-z' ?]/g, "").trim()) || /\bleft\b/.test(t) ? "all" : null;
}

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Cents as "$1,234.50". */
export function money(c: number): string {
  const s = (Math.abs(c) / 100).toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${c < 0 ? "−" : ""}$${s}`;
}

/** A slip's width in characters: it fits a phone's chat bubble without wrapping. */
export const W = 28;

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, Math.max(1, n - 1)) + "…" : s);
/** A slip line: the label on the left, the figure on the right. */
const line = (l: string, r = "") => (r ? cut(l, W - r.length - 1).padEnd(W - r.length) + r : cut(l, W));
const rule = (c = "-") => c.repeat(W);
/** Cents as a slip figure: "1,234.50", "−4.20". */
const fig = (c: number) => money(c).replace("$", "");
const slip = (lines: string[]) => `<pre>${esc(lines.join("\n"))}</pre>`;

const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
/** "2026-11-24" as "TUE 24 NOV". */
export function slipDate(date: string): string {
  const d = new Date(date + "T00:00:00Z");
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** A bar the slip's width, filled toward the cap; full at the cap and past it. */
export function bar(spent: number, cap: number): string {
  const n = cap <= 0 ? W : Math.max(0, Math.min(W, Math.round((spent / cap) * W)));
  return "█".repeat(n) + "░".repeat(W - n);
}

const over = (s: Spent) => s.cap != null && s.left! < 0;
/** "Food: over by $12.00", bold, above the slip. */
const overLine = (s: Spent) => (over(s) ? `<b>${esc(s.name)}: over by ${money(-s.left!)}</b>\n` : "");

/** Where a category stands: the bar and what's left (or over) of its cap, or what's spent when it has none. */
function standing(s: Spent): string[] {
  if (s.cap == null) return [line("THIS MONTH", fig(s.spent))];
  return [bar(s.spent, s.cap), over(s) ? line("OVER", fig(-s.left!)) : line("LEFT", fig(s.left!)), line("OF", fig(s.cap))];
}

export interface SlipCharge {
  payee: string;
  /** As paid: "15.10", or "USD 15.00" while only its text is in */
  amount: string;
  date: string;
  /** "PAYLAH" or "CASH" for one he logged */
  via?: string;
}

/** A charge with its category, and where that category stands this month. */
export function chargeSlip(c: SlipCharge, s: Spent): string {
  return overLine(s) + slip([line(c.payee.toUpperCase(), c.amount), line(s.name.toUpperCase(), c.via ?? ""), rule(over(s) ? "=" : "-"), ...standing(s)]);
}

/** A charge neither the rules nor Claude could place, with Claude's guess. */
export function askSlip(c: SlipCharge, guess?: string): string {
  return slip([line(c.payee.toUpperCase(), c.amount), line(slipDate(c.date), c.via ?? ""), ...(guess ? [rule(), line("CLAUDE", guess.toUpperCase())] : [])]) + "\nWhich is it?";
}

/** What's left: every cap ("all"), or one category. */
export function leftView(spent: Spent[], which: string, date: string): string {
  const shown = which === "all" ? spent.filter((s) => s.capped) : spent.filter((s) => s.category === which);
  if (!shown.length || (which === "all" && shown.every((s) => s.cap == null))) return "No caps set yet.";
  const lines = [slipDate(date), rule()];
  for (const s of shown) {
    if (s.cap == null) lines.push(line(s.name.toUpperCase(), fig(s.spent)), line("", "THIS MONTH"));
    else lines.push(line(s.name.toUpperCase(), over(s) ? "OVER " + fig(-s.left!) : fig(s.left!)), bar(s.spent, s.cap));
  }
  const capped = shown.filter((s) => s.cap != null);
  if (capped.length > 1) lines.push(rule("="), line("LEFT IN ALL", fig(capped.reduce((a, s) => a + Math.max(0, s.left!), 0))));
  return shown.map(overLine).join("") + slip(lines);
}

export const HELP = [
  "<b>Finances</b>",
  "Share UOB's texts here as they come, and log what they don't cover:",
  "<code>12.50 chicken rice</code> (PayLah), <code>4.20 kopi cash</code>",
  "",
  "/left: what's left under each cap",
  "<code>left food</code>: just one",
].join("\n");
