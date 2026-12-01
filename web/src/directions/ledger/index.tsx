// A · Ledger: a clerk's columnar analysis book. Claude's guesses are pencilled in, his answers
// inked over them with a tick, and a figure over its budget is written in red. The day book
// (what's waiting) faces the abstract (each account by month, with the budget at its head).

import "@fontsource/libre-caslon-text/400.css";
import "@fontsource/libre-caslon-text/400-italic.css";
import "@fontsource/libre-caslon-text/700.css";
import "@fontsource-variable/eb-garamond/wght.css";
import "@fontsource-variable/eb-garamond/wght-italic.css";
import "./styles.css";
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import type { Ledger, Spent } from "../../data.ts";
import { botScene, esc, type BotScene, type Exchange } from "../../bot/scene.ts";
import { Thread } from "../../bot/Thread.tsx";
import { dayDate, money, monthName } from "../../format.ts";
import { DayBook } from "./DayBook.tsx";
import { Abstract } from "./Abstract.tsx";
import { Folio } from "./Folio.tsx";
import { Printed, RuleOff, seeded, useNarrow } from "./parts.tsx";

/** Wear for a page, seeded so it's the same every visit: a thumbed corner, toned edges. */
function wear(seed: string): CSSProperties {
  const r = seeded(seed);
  return {
    ["--thumb-x" as string]: `${88 + r() * 8}%`,
    ["--thumb-y" as string]: `${90 + r() * 7}%`,
    ["--thumb-r" as string]: `${150 + r() * 90}px`,
    ["--thumb-a" as string]: (0.05 + r() * 0.05).toFixed(3),
    ["--tone" as string]: (0.1 + r() * 0.08).toFixed(3),
    ["--fox-x" as string]: `${10 + r() * 70}%`,
    ["--fox-y" as string]: `${10 + r() * 70}%`,
  };
}

export default function Page({ ledger }: { ledger: Ledger }) {
  useEffect(() => {
    const el = document.documentElement;
    const was = el.style.background;
    el.style.background = "oklch(0.215 0.014 70)";
    return () => {
      el.style.background = was;
    };
  }, []);
  const narrow = useNarrow();
  const [open, setOpen] = useState<string | null>(null);
  const [balancedAt, setBalancedAt] = useState(0);
  const onBalanced = useCallback(() => setBalancedAt(Date.now()), []);
  const scene = useMemo(() => botScene(ledger), [ledger]);
  const leftWear = useMemo(() => wear("left:" + ledger.thisMonth), [ledger.thisMonth]);
  const rightWear = useMemo(() => wear("right:" + ledger.thisMonth), [ledger.thisMonth]);
  const months = ledger.months.slice().reverse();
  const waiting = ledger.queue.length;

  const turn = (m: string | null) => {
    setOpen(m);
    if (narrow) document.querySelector(".dir-ledger .page.left")?.scrollIntoView({ block: "start" });
  };

  return (
    <div className={`dir-ledger ${narrow ? "is-narrow" : ""}`}>
      <div className="book">
        <span className="corner tl" />
        <span className="corner tr" />
        <span className="corner bl" />
        <span className="corner br" />
        <section className="page left" style={leftWear}>
          <nav className="tabs">
            <button type="button" className={`tab ${open == null ? "on" : ""}`} onClick={() => turn(null)}>
              <Printed>Day Book</Printed>
              {waiting > 0 && <span className="tab-n">{waiting}</span>}
            </button>
            {months.map((m) => (
              <button type="button" key={m.month} className={`tab ${open === m.month ? "on" : ""}`} onClick={() => turn(m.month)}>
                <Printed>{monthName(m.month, true)}</Printed>
              </button>
            ))}
          </nav>
          {open ? <Folio ledger={ledger} month={open} narrow={narrow} /> : <DayBook ledger={ledger} narrow={narrow} onBalanced={onBalanced} />}
          <div className={`filler ${!open && waiting === 0 ? "ruled" : ""}`} aria-hidden>
            {!open && waiting === 0 && <RuleOff animate={Date.now() - balancedAt < 4000} />}
            <span className="margin" />
            <span className="date" />
            <span className="part" />
            {ledger.categories.map((c) => (
              <span key={c.key} className="cell" />
            ))}
          </div>
        </section>
        <section className="page right" style={rightWear}>
          <div className="pinned">
            <Abstract ledger={ledger} narrow={narrow} open={open} onOpen={turn} balancedAt={balancedAt} />
          </div>
          <div className="filler" />
        </section>
      </div>
      {scene && (
        <section className="on-bot">
          <h3>On the bot</h3>
          <Thread exchanges={replies(scene)} />
        </section>
      )}
    </div>
  );
}

/* ---------- the bot: a terse clerk ---------- */

const amt = (c: number) => money(c);
const nameOf = (s: BotScene, key: string) => s.categories.find((c) => c.key === key)?.name ?? key;

/** "Left $212.40 of $700"; over, the excess in bold and what was spent of the budget. */
function standing(s: Spent): string {
  if (s.cap == null) return `<code>${esc(s.name)}  ${amt(s.spent)} this month</code>`;
  if (s.left! >= 0) return `<code>Left ${amt(s.left!)} of ${money(s.cap, { whole: true })}</code>`;
  return `<b>Over by ${amt(-s.left!)}</b>\n<code>Spent ${amt(s.spent)} of ${money(s.cap, { whole: true })}</code>`;
}

const sms = (name: string, cents: number, date: string) =>
  `A transaction of SGD ${(cents / 100).toFixed(2)} was made with your UOB Card ending 4444 on ${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(2, 4)} at ${name.toUpperCase()}. If unauthorised, call 24/7 Fraud Hotline now`;

export function replies(s: BotScene): Exchange[] {
  const keys = s.categories.map((c) => c.key);
  const guess = s.unsure.guess;
  const order = guess ? [guess, ...keys.filter((k) => k !== guess)] : keys;
  const buttons: string[][] = [];
  for (let i = 0; i < order.length; i += 3) buttons.push(order.slice(i, i + 3).map((k) => (k === guess ? `✎ ${nameOf(s, k)}` : nameOf(s, k))));

  const pad = (t: string, n: number) => (t.length > n ? t.slice(0, n) : t + " ".repeat(n - t.length));
  const lpad = (t: string, n: number) => " ".repeat(Math.max(0, n - t.length)) + t;
  const fig = (c: number) => (Math.abs(c) / 100).toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const w = Math.max(...s.caps.map((c) => c.name.length));
  const table = [
    `${pad("", w)}  ${lpad("Left", 9)}  ${lpad("Budget", 6)}`,
    ...s.caps.map((c) => `${pad(c.name, w)}  ${lpad(c.left! < 0 ? `(${fig(-c.left!)})` : fig(c.left!), 9)}  ${lpad(Math.round(c.cap! / 100).toLocaleString("en-SG"), 6)}`),
  ].join("\n");
  const overs = s.caps.filter((c) => c.left! < 0);

  return [
    {
      me: s.shared.sms,
      bot: [{ html: `Posted to <b>${esc(nameOf(s, s.shared.category))}</b> · ${esc(s.shared.name)}, ${amt(s.shared.amount)}\n${standing(s.shared.after)}`, buttons: [["Change"]] }],
    },
    {
      me: s.unsure.sms,
      bot: [{ html: `${esc(s.unsure.name)}, ${amt(s.unsure.amount)} · ${dayDate(s.unsure.date)}\nWhich column?`, buttons }],
    },
    {
      me: s.logged.typed,
      bot: [{ html: `Entered, PayLah · ${esc(s.logged.name)}, ${amt(s.logged.amount)} to <b>${esc(nameOf(s, s.logged.category))}</b>\n${standing(s.logged.after)}`, buttons: [["Change", "Undo"]] }],
    },
    {
      me: "/left",
      bot: [{ html: `<b>${monthName(s.today)}</b>\n<pre>${esc(table)}</pre>${overs.length ? `\n${overs.map((o) => `<b>${esc(o.name)}</b> is over.`).join(" ")}` : ""}` }],
    },
    {
      me: sms(s.over.name, s.over.amount, s.over.date),
      bot: [{ html: `Posted to <b>${esc(nameOf(s, s.over.category))}</b> · ${esc(s.over.name)}, ${amt(s.over.amount)}\n${standing(s.over.after)}`, buttons: [["Change"]] }],
    },
  ];
}
