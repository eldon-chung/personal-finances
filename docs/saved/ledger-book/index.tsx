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

// The bot's replies are shared now (Eldon picked the printed slips, with bars).
import { replies } from "../../bot/replies.ts";
export { replies };
