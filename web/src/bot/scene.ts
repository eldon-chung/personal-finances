// What the bot's replies are shown on, from his real data: the directions each give the replies
// their own voice, on the same moments. Caps not set yet are shown at the suggested amount.

import type { Category, Ledger, Spent } from "../data.ts";
import { dayDate } from "../format.ts";

export interface BotCharge {
  name: string;
  /** Cents */
  amount: number;
  date: string;
}

export interface BotScene {
  today: string;
  /** The three capped categories this month, caps filled in */
  caps: Spent[];
  categories: Category[];
  /** He shares UOB's text for a payee the rules know */
  shared: BotCharge & { sms: string; category: string; after: Spent };
  /** A charge neither the rules nor Claude can place */
  unsure: BotCharge & { sms: string; guess: string | null };
  /** He logs a PayLah payment */
  logged: BotCharge & { typed: string; category: string; after: Spent };
  /** A charge that takes a cap over */
  over: BotCharge & { category: string; after: Spent };
}

const sms = (c: BotCharge, payee: string) =>
  `A transaction of SGD ${(c.amount / 100).toFixed(2)} was made with your UOB Card ending 4444 on ${c.date.slice(8, 10)}/${c.date.slice(5, 7)}/${c.date.slice(2, 4)} at ${payee}. If unauthorised, call 24/7 Fraud Hotline now`;

export function botScene(l: Ledger): BotScene | null {
  const month = l.months.find((m) => m.month === l.thisMonth) ?? l.months[0];
  const recent = l.months.find((m) => m.spending.some((s) => s.capped && s.spent > 0) && m.month <= l.thisMonth);
  if (!month || !recent) return null;
  // Mid-month numbers read better than the 1st's, so the scene sits in the latest month with spending.
  const scene = month.spending.some((s) => s.capped && s.spent > 0) ? month : recent;
  const capOf = (k: string) => l.caps[k] ?? l.suggestedCap(k) ?? 0;
  const caps = scene.spending.filter((s) => s.capped).map((s) => ({ ...s, cap: capOf(s.category), left: capOf(s.category) - s.spent }));
  const txns = l.monthTxns(scene.month);
  const after = (cat: string, plus: number): Spent => {
    const s = caps.find((c) => c.category === cat)!;
    return { ...s, spent: s.spent + plus, left: s.cap! - s.spent - plus, n: s.n + 1 };
  };
  const food = txns.find((t) => t.category === "food" && t.amount != null && t.account === "card")!;
  const q = l.queue.find((p) => p.mixed || p.n > 5) ?? l.queue[0];
  const u = q?.charges.at(-1);
  // The over-cap example: the capped category closest to its cap, and a real charge from it. If
  // that charge wouldn't take it over, the example's cap sits just under, so it reads as it would.
  const tight = [...caps].sort((a, b) => a.left! - b.left!)[0]!;
  const all = l.months.flatMap((m) => l.monthTxns(m.month));
  const foodAmt = -(food.amount ?? 0);
  const disc = all.find((t) => t.category === tight.category && t.amount != null && t.amount < 0) ?? food;
  const discAmt = -(disc.amount ?? 0);
  const overAfter = after(tight.category, discAmt);
  if (overAfter.left! >= 0) {
    overAfter.cap = overAfter.spent - 1500;
    overAfter.left = -1500;
  }
  return {
    today: scene.month === l.thisMonth ? l.thisMonth : scene.month,
    caps,
    categories: l.categories,
    shared: { name: food.name, amount: foodAmt, date: food.date, sms: sms({ name: food.name, amount: foodAmt, date: food.date }, food.payee.toUpperCase()), category: "food", after: after("food", 0) },
    unsure: u
      ? { name: q!.name, amount: u.amount ?? 0, date: u.date, sms: sms({ name: q!.name, amount: u.amount ?? 0, date: u.date }, q!.payee), guess: u.guess }
      : { name: "Grab", amount: 1840, date: scene.month + "-20", sms: "", guess: "transport" },
    logged: { name: "chicken rice", amount: 450, date: food.date, typed: "4.50 chicken rice", category: "food", after: after("food", 450) },
    over: { name: disc.name, amount: discAmt, date: disc.date, category: tight.category, after: overAfter },
  };
}

export const when = (s: BotScene) => dayDate(s.shared.date);

/** A message from him, and the bot's reply (Telegram HTML: b, i, u, s, code, pre, blockquote). */
export interface Exchange {
  me: string;
  bot: { html: string; buttons?: string[][] }[];
}

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
