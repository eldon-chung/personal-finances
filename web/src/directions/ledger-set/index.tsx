// E · Ledger, set for reading: C's information design (the triage, the budget, the months table,
// a month's register) written in A's book: green-ruled paper, Claude's guesses in pencil, posted
// figures in ink, over a budget in red. The day book faces the budget and the abstract.

import "@fontsource/libre-caslon-text/400.css";
import "@fontsource/libre-caslon-text/400-italic.css";
import "@fontsource/libre-caslon-text/700.css";
import "@fontsource-variable/eb-garamond/wght.css";
import "@fontsource-variable/eb-garamond/wght-italic.css";
import "@fontsource-variable/libre-franklin/wght.css";
import "@fontsource-variable/libre-franklin/wght-italic.css";
import "./styles.css";
import { useEffect, useMemo, useState } from "react";
import type { Ledger } from "../../data.ts";
import type { BotScene, Exchange } from "../../bot/scene.ts";
import { today as todayOf } from "../../clock.ts";
import { monthName } from "../../format.ts";
import { DayBook } from "./DayBook.tsx";
import { Budget } from "./Budget.tsx";
import { Abstract, type Open } from "./Abstract.tsx";
import { Folio } from "./Folio.tsx";
import { Fig, Printed, useNarrow, wear } from "./parts.tsx";
import { capped, shownMonths, written } from "./util.ts";

export default function Page({ ledger: l }: { ledger: Ledger }) {
  useEffect(() => {
    const el = document.documentElement;
    const was = el.style.background;
    el.style.background = "oklch(0.215 0.014 70)";
    return () => {
      el.style.background = was;
    };
  }, []);
  const narrow = useNarrow();
  const today = todayOf();
  const [open, setOpenState] = useState<Open>(null);
  const setOpen = (o: Open) => {
    setOpenState(o);
    if (o && narrow) requestAnimationFrame(() => document.querySelector(".dir-ledger-set .page.left")?.scrollIntoView({ block: "start" }));
  };
  const leftWear = useMemo(() => wear("e-left:" + l.thisMonth + (open?.month ?? "")), [l.thisMonth, open?.month]);
  const rightWear = useMemo(() => wear("e-right:" + l.thisMonth), [l.thisMonth]);
  const months = shownMonths(l);
  const waiting = l.queue.length;

  return (
    <div className={"dir-ledger-set" + (narrow ? " is-narrow" : "")}>
      <div className="book">
        <span className="corner tl" />
        <span className="corner tr" />
        <span className="corner bl" />
        <span className="corner br" />
        <section className="page left" style={leftWear}>
          <nav className="tabs">
            <button type="button" className={"tab" + (open == null ? " on" : "")} onClick={() => setOpen(null)}>
              <Printed>Day Book</Printed>
              {waiting > 0 ? <span className="tab-n num">{waiting}</span> : null}
            </button>
            {months.map((m) => (
              <button type="button" key={m.month} className={"tab" + (open?.month === m.month ? " on" : "")} onClick={() => setOpen({ month: m.month, cat: null })}>
                <Printed>{monthName(m.month, true)}</Printed>
              </button>
            ))}
          </nav>
          <div className="dateline">
            <span className="ink">{written(today)}</span>
          </div>
          {narrow ? <Standing l={l} /> : null}
          {open ? <Folio l={l} open={open} setOpen={setOpen} /> : <DayBook l={l} narrow={narrow} />}
          <div className="filler" />
        </section>
        <section className="page right" style={rightWear}>
          <Budget l={l} today={today} />
          <Abstract l={l} open={open} setOpen={setOpen} narrow={narrow} />
          <div className="filler" />
        </section>
      </div>
    </div>
  );
}

/** What's left under each budget, at the top of the phone's first page. */
function Standing({ l }: { l: Ledger }) {
  const now = l.months.find((m) => m.month === l.thisMonth);
  return (
    <div className="standing">
      {capped(l.categories).map((c) => {
        const spent = now?.spending.find((x) => x.category === c.key)?.spent ?? 0;
        const cap = l.caps[c.key] ?? null;
        const left = cap == null ? null : cap - spent;
        return (
          <div key={c.key} className="st-row">
            <span className="st-name">{c.name}</span>
            <Fig cents={spent} hand={left != null && left < 0 ? "red" : "ink"} cents2 />
            <span className="st-left">
              {left == null ? (
                <Printed>no budget</Printed>
              ) : left >= 0 ? (
                <>
                  <Fig cents={left} hand="ink" /> <Printed>left</Printed>
                </>
              ) : (
                <>
                  <Fig cents={-left} hand="red" /> <Printed className="red">over</Printed>
                </>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** The bot's replies are built apart from the screen in this round. */
export function replies(_s: BotScene): Exchange[] {
  return [];
}
