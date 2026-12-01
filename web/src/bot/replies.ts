// The bot's replies on the scene, made by the bot's own code (server/bot-text.ts), so the page
// shows exactly what it sends: printed slips, bars toward each cap, and over by in bold.

import { askSlip, chargeSlip, leftView } from "../../../server/bot-text.ts";
import type { BotScene, Exchange } from "./scene.ts";

const amt = (c: number) => (c / 100).toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function replies(s: BotScene): Exchange[] {
  const name = (k: string | null) => s.categories.find((c) => c.key === k)?.name;
  const order = s.unsure.guess ? [s.unsure.guess, ...s.categories.map((c) => c.key).filter((k) => k !== s.unsure.guess)] : s.categories.map((c) => c.key);
  const rows: string[][] = [];
  for (let i = 0; i < order.length; i += 3) rows.push(order.slice(i, i + 3).map((k) => name(k)!));
  const overSms = `A transaction of SGD ${amt(s.over.amount)} was made with your UOB Card ending 4444 on ${s.over.date.slice(8, 10)}/${s.over.date.slice(5, 7)}/${s.over.date.slice(2, 4)} at ${s.over.name.toUpperCase()}. If unauthorised, call 24/7 Fraud Hotline now`;
  return [
    { me: s.shared.sms, bot: [{ html: chargeSlip({ payee: s.shared.name, amount: amt(s.shared.amount), date: s.shared.date }, s.shared.after), buttons: [["Change"]] }] },
    { me: s.unsure.sms, bot: [{ html: askSlip({ payee: s.unsure.name, amount: amt(s.unsure.amount), date: s.unsure.date }, name(s.unsure.guess)), buttons: rows }] },
    { me: s.logged.typed, bot: [{ html: chargeSlip({ payee: s.logged.name, amount: amt(s.logged.amount), date: s.logged.date, via: "PAYLAH" }, s.logged.after), buttons: [["Change", "Undo"]] }] },
    { me: "/left", bot: [{ html: leftView(s.caps, "all", s.shared.date) }] },
    { me: overSms, bot: [{ html: chargeSlip({ payee: s.over.name, amount: amt(s.over.amount), date: s.over.date }, s.over.after), buttons: [["Change"]] }] },
  ];
}
