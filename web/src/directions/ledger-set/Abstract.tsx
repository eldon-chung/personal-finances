// E · the abstract (C's months table, in the book): each account a row, each month a column; this
// month to date. Posted figures in ink, Claude's guesses for what's unposted pencilled under them,
// over a budget in red. A month with nothing left unposted is ruled off with a double line.

import { gsap } from "gsap";
import { useLayoutEffect, useRef } from "react";
import type { Category, Ledger, Month } from "../../data.ts";
import { monthName } from "../../format.ts";
import { Fig, Printed, reduced } from "./parts.tsx";
import { capped, change, fig, fullMonths, shownMonths, spentIn, tracked, waitIn } from "./util.ts";

export type Open = { month: string; cat: string | null } | null;

function Spark({ values, quiet }: { values: number[]; quiet: boolean }) {
  if (values.length < 2) return null;
  const w = 60, h = 18, max = Math.max(...values, 1);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 4) + 2, h - 2 - (v / max) * (h - 5)] as const);
  const last = pts.at(-1)!;
  return (
    <svg className={"spark" + (quiet ? " quiet" : "")} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" />
      <circle cx={last[0]} cy={last[1]} r={1.8} />
    </svg>
  );
}

export function Abstract({ l, open, setOpen, narrow }: { l: Ledger; open: Open; setOpen: (o: Open) => void; narrow: boolean }) {
  const all = shownMonths(l);
  const months = narrow ? all.slice(-3) : all;
  const full = fullMonths(l);
  const [prev, last] = [full.at(-2), full.at(-1)];
  const three = full.slice(-3);
  const avgOf = (cat: string) => (three.length ? three.reduce((a, m) => a + spentIn(m, cat), 0) / three.length : 0);
  const avgWait = (cat: string) => (three.length ? three.reduce((a, m) => a + waitIn(m, cat), 0) / three.length : 0);
  const now = l.thisMonth;
  const closed = (m: Month) => m.month < now && m.unsorted.n === 0;
  const style = { ["--n" as string]: months.length };

  // A month whose last line has just been posted is ruled off.
  const box = useRef<HTMLDivElement>(null);
  const was = useRef<Record<string, number>>({});
  useLayoutEffect(() => {
    const before = was.current;
    const drawn: Element[] = [];
    for (const m of months) if ((before[m.month] ?? 0) > 0 && m.unsorted.n === 0 && m.month < now) {
      const el = box.current?.querySelector(`[data-dbl="${m.month}"]`);
      if (el) drawn.push(el);
    }
    was.current = Object.fromEntries(months.map((m) => [m.month, m.unsorted.n]));
    if (drawn.length && !reduced()) gsap.fromTo(drawn, { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: "power2.inOut", stagger: 0.14, delay: 0.3 });
  });

  const cell = (m: Month, c: Category, two: boolean) => {
    const v = spentIn(m, c.key);
    const w = waitIn(m, c.key);
    const cap = c.capped ? (l.caps[c.key] ?? null) : null;
    const over = cap != null && v > cap;
    return (
      <button key={m.month} className={"ab-cell" + (open?.month === m.month ? " on" : "") + (m.month === now ? " now" : "")} onClick={() => setOpen({ month: m.month, cat: c.key })}>
        <span className="l1">{v ? <Fig cents={v} hand={over ? "red" : "ink"} /> : <span className="nil">—</span>}</span>
        {two ? <span className="l2">{w > 0 ? <span className="fig pencil hint">+{fig(w)}</span> : null}</span> : null}
      </button>
    );
  };

  const row = (c: Category, quiet: boolean) => {
    const two = months.some((m) => waitIn(m, c.key) > 0) || avgWait(c.key) >= 50;
    const ch = prev && last ? change(spentIn(prev, c.key), spentIn(last, c.key), waitIn(prev, c.key), waitIn(last, c.key)) : null;
    return (
      <div key={c.key} className={"ab-row" + (two ? " two" : "") + (quiet ? " quiet" : "")}>
        <span className="ab-acct">{c.name}</span>
        {months.map((m) => cell(m, c, two))}
        <span className="ab-chg">
          <span className="l1">{ch ? <span className={"fig " + (ch.provisional ? "pencil" : ch.up ? "red" : "ink")}>{ch.text}</span> : null}</span>
        </span>
        <span className="ab-avg">
          <span className="l1">
            <Fig cents={avgOf(c.key)} hand="ink" className="soft" />
          </span>
          {two ? <span className="l2">{avgWait(c.key) >= 50 ? <span className="fig pencil hint">+{fig(avgWait(c.key))}</span> : null}</span> : null}
        </span>
        <span className="ab-trend">
          <Spark values={full.map((m) => spentIn(m, c.key))} quiet={quiet} />
        </span>
      </div>
    );
  };

  const tch = prev && last ? change(prev.total, last.total, prev.unsorted.spent, last.unsorted.spent) : null;
  return (
    <section className="abstract" id="abstract" ref={box} style={style}>
      <header className="page-head">
        <h2>Abstract</h2>
        <div className="page-sub">
          <span className="printed">Spending by month, $</span>
        </div>
      </header>
      <div className="ab-row ab-heads">
        <Printed>Account</Printed>
        {months.map((m) => (
          <button key={m.month} className={"ab-colhead" + (open?.month === m.month ? " on" : "")} onClick={() => setOpen({ month: m.month, cat: null })}>
            <Printed>{monthName(m.month, true)}</Printed>
            {m.month === now ? <small className="printed">to date</small> : null}
          </button>
        ))}
        <span className="ab-chg">
          <Printed>Chg.</Printed>
          <small className="printed">{last ? monthName(last.month, true) : ""}</small>
        </span>
        <span className="ab-avg">
          <Printed>Avg.</Printed>
          <small className="printed">3 mo.</small>
        </span>
        <span className="ab-trend" />
      </div>
      {capped(l.categories).map((c) => row(c, false))}
      <div className="ab-row ab-sub">
        <Printed>Tracked, no budget</Printed>
      </div>
      {tracked(l.categories).map((c) => row(c, true))}
      <div className={"ab-row ab-unposted" + (months.some((m) => m.unsorted.n) ? " two" : "")}>
        <span className="ab-acct">Unposted</span>
        {months.map((m) => (
          <button key={m.month} className={"ab-cell" + (open?.month === m.month ? " on" : "")} onClick={() => setOpen({ month: m.month, cat: "?" })}>
            <span className="l1">{m.unsorted.spent ? <span className="fig pencil">{fig(m.unsorted.spent)}</span> : <span className="nil">—</span>}</span>
            {months.some((x) => x.unsorted.n) ? <span className="l2">{m.unsorted.n ? <span className="pencil count">{m.unsorted.n} {m.unsorted.n === 1 ? "line" : "lines"}</span> : null}</span> : null}
          </button>
        ))}
      </div>
      <div className="ab-row ab-total">
        <span className="ab-acct">
          <Printed>Total</Printed>
        </span>
        {months.map((m) => (
          <span key={m.month} className={"ab-cell" + (open?.month === m.month ? " on" : "")}>
            <span className="l1">
              <Fig cents={m.total} hand="ink" />
            </span>
            {closed(m) ? <span className="dbl" data-dbl={m.month} /> : m.month < now ? <span className="dbl single" data-dbl-open={m.month} /> : null}
          </span>
        ))}
        <span className="ab-chg">
          <span className="l1">{tch ? <span className={"fig " + (tch.provisional ? "pencil" : tch.up ? "red" : "ink")}>{tch.text}</span> : null}</span>
        </span>
        <span className="ab-avg">
          <span className="l1">
            <Fig cents={three.length ? three.reduce((a, m) => a + m.total, 0) / three.length : 0} hand="ink" className="soft" />
          </span>
        </span>
        <span className="ab-trend">
          <Spark values={full.map((m) => m.total)} quiet={false} />
        </span>
      </div>
    </section>
  );
}
