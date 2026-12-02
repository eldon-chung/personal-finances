// The Ledger · Limits: the three caps, set from what he spent, and this month against them.

import { useEffect, useState } from "react";
import type { Ledger } from "../data.ts";
import { monthName } from "../format.ts";
import { capped, code, dayOf, fig } from "./util.ts";
import { WaitKey } from "./Markets.tsx";
import { M } from "./marks.tsx";

function Field({ value, placeholder, onSet }: { value: number | null; placeholder: number | null; onSet: (cents: number | null) => void }) {
  const show = (v: number | null) => (v == null ? "" : String(Math.round(v / 100)));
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
    <label className="bs-field">
      <span>$</span>
      <input
        inputMode="decimal"
        value={text}
        placeholder={placeholder == null ? "" : String(Math.round(placeholder / 100))}
        onChange={(e) => setText(e.target.value)}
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

function Gauge({ spent, cap, pace }: { spent: number; cap: number; pace: number | null }) {
  const scale = Math.max(cap * 1.25, spent, 1);
  const pct = (v: number) => `${(Math.min(v, scale) / scale) * 100}%`;
  return (
    <div className="bs-gauge" aria-hidden>
      <span className="bs-g-track" />
      <span className="bs-g-fill" style={{ width: pct(Math.min(spent, cap)) }} />
      {spent > cap ? <span className="bs-g-over" style={{ left: pct(cap), width: `calc(${pct(spent)} - ${pct(cap)})` }} /> : null}
      {pace != null ? <span className="bs-g-pace" style={{ left: pct(pace) }} /> : null}
      <span className="bs-g-cap" style={{ left: pct(cap) }} />
      <M at="gauge" />
    </div>
  );
}

/** only: one category, for the Guide's specimen. */
export function Limits({ l, today, only }: { l: Ledger; today: string; only?: string }) {
  const now = l.months.find((m) => m.month === l.thisMonth);
  const { day, days } = dayOf(l, today);
  const cats = capped(l.categories).filter((c) => !only || c.key === only);
  const hist0 = cats[0] ? l.history(cats[0].key) : [];
  const anyWaiting = cats.some((c) => l.history(c.key).some((h) => h.waiting > 0));
  return (
    <section className="bs-limits" id="limits">
      <header className="bs-head">
        <h2>Limits</h2>
        <span className="bs-head-fig">
          {monthName(l.thisMonth)}, day {day} of {days}
        </span>
      </header>
      {anyWaiting ? <WaitKey className="bs-key-line" /> : null}
      <div className="bs-lim bs-lim-cols" aria-hidden>
        <span>{anyWaiting ? <WaitKey /> : null}</span>
        {hist0.map((h) => (
          <span key={h.month} className="r">
            {monthName(h.month, true)}
          </span>
        ))}
        <span className="r">Avg</span>
        <span className="r">Limit</span>
      </div>
      {cats.map((c) => {
        const h = l.history(c.key);
        const avg = h.length ? h.reduce((a, x) => a + x.spent, 0) / h.length : 0;
        const avgWait = h.length ? h.reduce((a, x) => a + x.waiting, 0) / h.length : 0;
        const cap = l.caps[c.key] ?? null;
        const s = now?.spending.find((x) => x.category === c.key);
        const spent = s?.spent ?? 0;
        const left = cap == null ? null : cap - spent;
        return (
          <div key={c.key} className="bs-lim">
            <span className="bs-lim-name">
              <span className="bs-code">{code(c.key)}</span> {c.name}
            </span>
            {h.map((x, i) => (
              <span key={x.month} className="num bs-lim-h">
                <small className="bs-lim-m">{monthName(x.month, true)} </small>
                {fig(x.spent)}
                <M at="month" when={i === 0} />
                {x.waiting > 0 ? (
                  <span className="bs-wait">
                    +{fig(x.waiting)}
                    <M at="wait" when={x === h.find((y) => y.waiting > 0)} />
                  </span>
                ) : null}
              </span>
            ))}
            <button className="num bs-lim-avg" title="Use as the limit" onClick={() => l.setCap(c.key, l.suggestedCap(c.key))}>
              <small className="bs-lim-m">Avg </small>
              {fig(avg)}
              <M at="avg" />
              {avgWait >= 50 ? <span className="bs-wait">+{fig(avgWait)}</span> : null}
            </button>
            <span className="bs-field-wrap">
              <M at="limit" />
              <Field value={cap} placeholder={l.suggestedCap(c.key)} onSet={(v) => l.setCap(c.key, v)} />
            </span>
            <div className="bs-lim-now">
              <span className="bs-lim-now-label">
                {monthName(l.thisMonth, true)} to date <b className="num">{fig(spent, true)}</b>
                <M at="now" />
              </span>
              {cap != null ? <Gauge spent={spent} cap={cap} pace={(cap * day) / days} /> : <span className="bs-gauge-none" />}
              <span className={"num bs-left" + (left != null && left < 0 ? " over" : "")}>
                {left == null ? "" : left >= 0 ? (
                  <>
                    {fig(left, true)} <small>left</small>
                  </>
                ) : (
                  <>
                    {fig(-left, true)} <small>over</small>
                  </>
                )}
                <M at="left" />
              </span>
            </div>
          </div>
        );
      })}
    </section>
  );
}
