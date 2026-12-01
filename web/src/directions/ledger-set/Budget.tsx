// E · the budget (C's limits, in the book): each capped account's last three months, sorted in
// ink and Claude's guesses still unposted in pencil; the average that sets it; the budget, typed;
// then this month to date against it, over in red ink.

import { useEffect, useState } from "react";
import type { Ledger } from "../../data.ts";
import { monthName } from "../../format.ts";
import { Fig, Printed } from "./parts.tsx";
import { capped, dayOf, fig } from "./util.ts";

function Field({ value, placeholder, onSet }: { value: number | null; placeholder: number | null; onSet: (cents: number | null) => void }) {
  const show = (v: number | null) => (v == null ? "" : Math.round(v / 100).toLocaleString("en-SG"));
  const [text, setText] = useState(show(value));
  useEffect(() => setText(show(value)), [value]);
  const commit = () => {
    const t = text.replace(/[$,\s]/g, "");
    if (!t) return onSet(null);
    const n = Number(t);
    if (Number.isFinite(n) && n >= 0) onSet(Math.round(n * 100));
    else setText(show(value));
  };
  return (
    <label className={"bg-field" + (value == null ? " empty" : "")}>
      <span>$</span>
      <input
        inputMode="decimal"
        value={text}
        placeholder={placeholder == null ? "" : Math.round(placeholder / 100).toLocaleString("en-SG")}
        onChange={(e) => setText(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") {
            setText(show(value));
            (e.target as HTMLInputElement).blur();
          }
        }}
      />
    </label>
  );
}

/** This month against the budget, ruled in ink: the cap a stroke, the day's pace pencilled. */
function Gauge({ spent, cap, pace }: { spent: number; cap: number; pace: number | null }) {
  const scale = Math.max(cap * 1.25, spent, 1);
  const pct = (v: number) => `${(Math.min(v, scale) / scale) * 100}%`;
  return (
    <div className="bg-gauge" aria-hidden>
      <span className="g-track" />
      <span className="g-fill" style={{ width: pct(Math.min(spent, cap)) }} />
      {spent > cap ? <span className="g-over" style={{ left: pct(cap), width: `calc(${pct(spent)} - ${pct(cap)})` }} /> : null}
      {pace != null ? <span className="g-pace" style={{ left: pct(pace) }} /> : null}
      <span className="g-cap" style={{ left: pct(cap) }} />
    </div>
  );
}

export function Budget({ l, today }: { l: Ledger; today: string }) {
  const now = l.months.find((m) => m.month === l.thisMonth);
  const { day, days } = dayOf(l, today);
  const cats = capped(l.categories);
  const hist0 = cats[0] ? l.history(cats[0].key) : [];
  return (
    <section className="budget" id="budget">
      <header className="page-head">
        <h2>Budget</h2>
        <div className="page-sub">
          <span className="ink">{monthName(l.thisMonth)}</span> <span className="printed">day</span> <span className="num">{day}</span> <span className="printed">of</span> <span className="num">{days}</span>
        </div>
      </header>
      <div className="bg-row bg-heads">
        <Printed>Account</Printed>
        {hist0.map((h) => (
          <Printed key={h.month} className="r">
            {monthName(h.month, true)}
          </Printed>
        ))}
        <Printed className="r">Avg.</Printed>
        <Printed className="r red">Budget</Printed>
      </div>
      {cats.map((c) => {
        const h = l.history(c.key);
        const avg = h.length ? h.reduce((a, x) => a + x.spent, 0) / h.length : 0;
        const avgWait = h.length ? h.reduce((a, x) => a + x.waiting, 0) / h.length : 0;
        const cap = l.caps[c.key] ?? null;
        const s = now?.spending.find((x) => x.category === c.key);
        const spent = s?.spent ?? 0;
        const left = cap == null ? null : cap - spent;
        const waits = h.some((x) => x.waiting > 0) || avgWait >= 50;
        return (
          <div key={c.key} className={"bg-acct" + (waits ? " waits" : "")}>
            <div className="bg-row bg-l1">
              <span className="bg-name">{c.name}</span>
              {h.map((x) => (
                <span key={x.month} className="bg-h">
                  <small className="bg-m printed">{monthName(x.month, true)}</small>
                  <Fig cents={x.spent} hand={cap != null && x.spent > cap ? "red" : "ink"} />
                </span>
              ))}
              <button className="bg-avg" title="Use as the budget" onClick={() => l.setCap(c.key, l.suggestedCap(c.key))}>
                <small className="bg-m printed">Avg.</small>
                <Fig cents={avg} hand="ink" />
              </button>
              <Field value={cap} placeholder={l.suggestedCap(c.key)} onSet={(v) => l.setCap(c.key, v)} />
            </div>
            {waits ? (
              <div className="bg-row bg-l2" aria-label="still unposted, by Claude's guess">
                <span />
                {h.map((x) => (
                  <span key={x.month} className="bg-h">
                    {x.waiting > 0 ? <span className="fig pencil hint">+{fig(x.waiting)}</span> : null}
                  </span>
                ))}
                <span className="bg-h">{avgWait >= 50 ? <span className="fig pencil hint">+{fig(avgWait)}</span> : null}</span>
                <span />
              </div>
            ) : null}
            <div className="bg-now">
              <span className="bg-now-label">
                <Printed>{monthName(l.thisMonth, true)} to date</Printed> <Fig cents={spent} hand={left != null && left < 0 ? "red" : "ink"} cents2 />
              </span>
              {cap != null ? <Gauge spent={spent} cap={cap} pace={(cap * day) / days} /> : <span className="bg-gauge-none" />}
              <span className={"bg-left" + (left != null && left < 0 ? " over" : "")}>
                {left == null ? null : left >= 0 ? (
                  <>
                    <Fig cents={left} hand="ink" cents2 /> <Printed>left</Printed>
                  </>
                ) : (
                  <>
                    <Fig cents={-left} hand="red" cents2 /> <Printed className="red">over</Printed>
                  </>
                )}
              </span>
            </div>
          </div>
        );
      })}
    </section>
  );
}
