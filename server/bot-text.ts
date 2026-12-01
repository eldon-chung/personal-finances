// What the bot reads from Eldon's messages, and what it says back. Pure, so it's tested alone.
// The wording is plain until the design session gives the replies their voice.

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

/** "$255.80 left in Food" or "$12.00 over in Food"; spending so far when there's no cap. */
export function leftLine(s: Spent): string {
  if (s.cap == null) return `${money(s.spent)} on ${s.name} this month`;
  return s.left! >= 0 ? `${money(s.left!)} left in ${s.name}` : `${money(-s.left!)} over in ${s.name}`;
}

export function leftView(spent: Spent[], which: string): string {
  const shown = which === "all" ? spent.filter((s) => s.capped) : spent.filter((s) => s.category === which);
  if (!shown.length) return "No caps set yet.";
  return shown.map(leftLine).join("\n");
}

export const HELP = [
  "<b>Finances</b>",
  "Share UOB's texts here as they come, and log what they don't cover:",
  "<code>12.50 chicken rice</code> (PayLah), <code>4.20 kopi cash</code>",
  "",
  "/left: what's left under each cap",
  "<code>left food</code>: just one",
].join("\n");
