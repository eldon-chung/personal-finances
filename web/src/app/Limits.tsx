// The Ledger · Limits: the three caps, set from what he spent, and this month against them in
// figures (his pick, 2026-12-03, of three). The figures open the category's page at its month
// chart, which needs the room.

import { useCallback, useEffect, useRef, useState } from "react";
import type { Ledger } from "../data.ts";
import { monthName } from "../format.ts";
import { capped, dayOf, fig } from "./util.ts";
import { pace, type Pace } from "./series.ts";
import { M } from "./marks.tsx";

/** Whole dollars, set on leaving it. Cleared: null, unless it must have a figure (then it goes back). */
export function Field({ value, placeholder, onSet, label, required = false }: { value: number | null; placeholder: number | null; onSet: (cents: number | null) => void; label?: string; required?: boolean }) {
  const show = (v: number | null) => (v == null ? "" : String(Math.round(v / 100)));
  const [text, setText] = useState(show(value));
  useEffect(() => setText(show(value)), [value]);
  const commit = () => {
    const t = text.replace(/[$,\s]/g, "");
    if (!t) return required ? setText(show(value)) : onSet(null);
    const n = Number(t);
    if (Number.isFinite(n) && n >= 0) onSet(Math.round(n * 100));
    else setText(show(value));
  };
  return (
    <label className="bs-field">
      <span>$</span>
      <input
        inputMode="decimal"
        aria-label={label}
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

/**
 * The width of an element, kept up to date. A callback ref, so an element that's swapped for
 * another (a version switched away and back) is measured afresh rather than left at 0.
 */
export function useWidth<T extends HTMLElement>(): [(el: T | null) => void, number] {
  const [w, setW] = useState(0);
  const ro = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: T | null) => {
    ro.current?.disconnect();
    ro.current = null;
    if (!el) return;
    setW(el.clientWidth);
    ro.current = new ResizeObserver(() => el.isConnected && setW(el.clientWidth));
    ro.current.observe(el);
  }, []);
  return [ref, w];
}

/** "▲12" in red when more than usual, "▼12" in blue when less. */
export function Versus({ now, usual }: { now: number; usual: number }) {
  const d = now - usual;
  if (Math.abs(d) < 50) return <span className="bs-vs">level</span>;
  return (
    <span className={"bs-vs bs-chg " + (d > 0 ? "up" : "down")}>
      {d > 0 ? "▲" : "▼"}
      {fig(Math.abs(d))}
    </span>
  );
}

function Left({ cap, spent }: { cap: number; spent: number }) {
  const left = cap - spent;
  return (
    <span className={"num bs-left" + (left < 0 ? " over" : "")}>
      {fig(Math.abs(left), true)} <small>{left >= 0 ? "left" : "over"}</small>
      <M at="left" />
    </span>
  );
}

const aDay = (cap: number, p: Pace) => Math.max(0, cap - p.spent) / Math.max(1, p.daysLeft);

/** This month in figures; the whole strip opens the category's month chart. */
function NowFigures({ cat, cap, p }: { cat: string; cap: number; p: Pace }) {
  const heading = p.heading;
  return (
    <a className="bs-now bs-now-b" href={`#markets/${cat}/month`}>
      <span className="bs-nf">
        <small>To date</small>
        <b className="num">{fig(p.spent, true)}</b>
      </span>
      <span className="bs-nf">
        <small>Usual by now</small>
        <b className="num">
          {fig(p.usual)} <Versus now={p.spent} usual={p.usual} />
        </b>
        <M at="usual" />
      </span>
      <span className="bs-nf">
        <small>Heading for</small>
        <b className={"num" + (heading > cap ? " bs-red" : "")}>{fig(heading)}</b>
        <M at="heading" />
      </span>
      <span className="bs-nf">
        <small>A day, {p.daysLeft} days</small>
        <b className="num">{fig(aDay(cap, p), true)}</b>
        <M at="aday" />
      </span>
      <span className="bs-nf bs-nf-left">
        <small>{cap - p.spent >= 0 ? "Left" : "Over"}</small>
        <Left cap={cap} spent={p.spent} />
      </span>
      <span className="bs-nf-go" aria-label="The month's chart">
        Chart ›
        <M at="go" />
      </span>
    </a>
  );
}

/** only: one category, for the Guide's specimen. */
export function Limits({ l, today, only }: { l: Ledger; today: string; only?: string }) {
  const now = l.months.find((m) => m.month === l.thisMonth);
  const { day, days } = dayOf(l, today);
  const cats = capped(l.categories).filter((c) => !only || c.key === only);
  const hist0 = cats[0] ? l.history(cats[0].key) : [];
  return (
    <section className="bs-limits" id="limits">
      <header className="bs-head">
        <h2>Limits</h2>
        <span className="bs-head-fig">
          {monthName(l.thisMonth)}, day {day} of {days}
        </span>
      </header>
      <div className="bs-lim bs-lim-cols" aria-hidden>
        <span />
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
        const cap = l.caps[c.key] ?? null;
        const p = pace(l, c.key, day);
        return (
          <div key={c.key} className="bs-lim">
            <a className="bs-lim-name" href={`#markets/${c.key}`}>
              {c.name}
              <M at="name" />
            </a>
            {h.map((x, i) => (
              <span key={x.month} className="num bs-lim-h">
                <small className="bs-lim-m">{monthName(x.month, true)} </small>
                {fig(x.spent)}
                <M at="month" when={i === 0} />
              </span>
            ))}
            <button className="num bs-lim-avg" title="Use as the limit" onClick={() => l.setCap(c.key, l.suggestedCap(c.key))}>
              <small className="bs-lim-m">Avg </small>
              {fig(avg)}
              <M at="avg" />
            </button>
            <span className="bs-field-wrap">
              <M at="limit" />
              <Field value={cap} placeholder={l.suggestedCap(c.key)} onSet={(v) => l.setCap(c.key, v)} />
            </span>
            {cap == null ? <div className="bs-now bs-now-none">No limit set</div> : <NowFigures cat={c.key} cap={cap} p={p} />}
          </div>
        );
      })}
    </section>
  );
}
