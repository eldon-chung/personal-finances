// The Ledger · Limits: the three caps, set from what he spent, and this month against them.
// Round 5 tries three ways to show this month (the proof strip picks): A, a chart of the month so
// far against the last three and the limit; B, the pace in figures; C, the bar split by payee.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Ledger } from "../data.ts";
import { monthName } from "../format.ts";
import { capped, code, dayOf, fig } from "./util.ts";
import { biggest, daily, lastFull, pace, running, spentBy, type Pace } from "./series.ts";
import { useLook } from "./proof.tsx";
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

/** The width of an element, kept up to date. */
export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** "▲12" in red when more than usual, "▼12" in blue when less. */
function Versus({ now, usual }: { now: number; usual: number }) {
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

/* ---------- A: the month so far, against the last three and the limit ---------- */

function NowChart({ l, cat, cap, day, p }: { l: Ledger; cat: string; cap: number; day: number; p: Pace }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const days = daily(l, l.thisMonth, cat).length;
  const past = lastFull(l).map((m) => ({ m, run: running(daily(l, m, cat)) }));
  const now = running(daily(l, l.thisMonth, cat)).slice(0, day);
  const H = 112, top = 10, bottom = 16, right = 40;
  const max = Math.max(cap, p.spent, ...past.map((x) => x.run.at(-1) ?? 0), 1) * 1.06;
  const x = (d: number) => (d / days) * (w - right);
  const y = (v: number) => top + (1 - v / max) * (H - top - bottom);
  const line = (run: number[]) => ["0," + y(0), ...run.map((v, i) => `${x(i + 1)},${y(v)}`)].join(" ");
  // At the right edge: the limit, and each past month where its line ends, kept apart
  const ends = [{ key: "cap", text: "Limit", y: y(cap) }, ...past.map((pm) => ({ key: pm.m, text: monthName(pm.m, true), y: y(pm.run.at(-1) ?? 0) }))].sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i]!.y - ends[i - 1]!.y < 11) ends[i]!.y = ends[i - 1]!.y + 11;
  const over = p.spent > cap;
  const last = now.at(-1) ?? 0;
  return (
    <div className="bs-now bs-now-a">
      <div className="bs-chart" ref={ref} aria-hidden>
        {w ? (
          <svg width={w} height={H}>
            <line className="bs-c-axis" x1={0} x2={w - right} y1={y(0)} y2={y(0)} />
            {[1, 10, 20, days].map((d) => (
              <text key={d} className="bs-c-tick" x={x(d)} y={H - 3} textAnchor={d === 1 ? "start" : "middle"}>
                {d}
              </text>
            ))}
            <line className="bs-c-pace" x1={x(0)} y1={y(0)} x2={x(days)} y2={y(cap)} />
            {past.map((pm) => (
              <polyline key={pm.m} className="bs-c-past" points={line(pm.run)} />
            ))}
            <line className="bs-c-cap" x1={0} x2={w - right} y1={y(cap)} y2={y(cap)} />
            {ends.map((e) => (
              <text key={e.key} className={e.key === "cap" ? "bs-c-caplabel" : "bs-c-month"} x={w - right + 5} y={e.y + 3.5}>
                {e.text}
              </text>
            ))}
            <polyline className={"bs-c-now" + (over ? " over" : "")} points={line(now)} />
            <circle className={"bs-c-dot" + (over ? " over" : "")} cx={x(day)} cy={y(last)} r={3.2} />
          </svg>
        ) : null}
        <M at="chart" />
      </div>
      <div className="bs-now-figs">
        <Left cap={cap} spent={p.spent} />
        <span className="bs-now-fig">
          <span className="num">{fig(aDay(cap, p), true)}</span> a day, {p.daysLeft} days
          <M at="aday" />
        </span>
        <span className="bs-now-fig">
          <span className="num">{fig(p.usual)}</span> usual by now <Versus now={p.spent} usual={p.usual} />
          <M at="usual" />
        </span>
      </div>
    </div>
  );
}

/* ---------- B: the pace in figures ---------- */

function NowFigures({ cap, p }: { cap: number; p: Pace }) {
  const heading = p.heading;
  return (
    <div className="bs-now bs-now-b">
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
    </div>
  );
}

/* ---------- C: the bar, split by what it went on ---------- */

const SHADES = 4;

function NowSplit({ l, cat, cap, day, days, p }: { l: Ledger; cat: string; cap: number; day: number; days: number; p: Pace }) {
  // This month's charges in the category, by payee, biggest first
  const by = new Map<string, number>();
  for (const t of biggest(l, l.thisMonth, cat)) by.set(t.name, (by.get(t.name) ?? 0) + spentBy(t));
  const parts = [...by].sort((a, b) => b[1] - a[1]);
  const scale = Math.max(cap, p.spent, 1);
  const pct = (v: number) => `${(v / scale) * 100}%`;
  const named = parts.slice(0, 3);
  const others = parts.slice(3);
  let at = 0;
  return (
    <div className="bs-now bs-now-c">
      <div className="bs-split" aria-hidden>
        <span className="bs-split-track" />
        {parts.map(([name, v], i) => {
          const left = at;
          at += v;
          return <span key={name} className={`bs-seg s${Math.min(i, SHADES - 1)}`} style={{ left: pct(left), width: pct(v) }} title={name} />;
        })}
        {p.spent > cap ? <span className="bs-split-over" style={{ left: pct(cap), width: pct(p.spent - cap) }} /> : null}
        <span className="bs-split-pace" style={{ left: pct((cap * day) / days) }} />
        <span className="bs-split-cap" style={{ left: pct(cap) }} />
        <M at="split" />
      </div>
      <div className="bs-split-key num">
        {named.map(([name, v], i) => (
          <span key={name}>
            <i className={`bs-sw s${i}`} />
            {name} {fig(v, true)}
          </span>
        ))}
        {others.length ? (
          <span>
            <i className={`bs-sw s${SHADES - 1}`} />
            {others.length} more {fig(others.reduce((a, [, v]) => a + v, 0), true)}
          </span>
        ) : null}
        {!parts.length ? <span className="bs-muted">Nothing yet</span> : null}
      </div>
      <div className="bs-now-figs">
        <Left cap={cap} spent={p.spent} />
        <span className="bs-now-fig">
          <span className="num">{fig(aDay(cap, p), true)}</span> a day
          <M at="aday" />
        </span>
      </div>
    </div>
  );
}

/** only: one category, for the Guide's specimen. */
export function Limits({ l, today, only }: { l: Ledger; today: string; only?: string }) {
  const look = useLook("limits");
  const now = l.months.find((m) => m.month === l.thisMonth);
  const { day, days } = dayOf(l, today);
  const cats = capped(l.categories).filter((c) => !only || c.key === only);
  const hist0 = cats[0] ? l.history(cats[0].key) : [];
  return (
    <section className={"bs-limits look-" + look} id="limits">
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
        const s = now?.spending.find((x) => x.category === c.key);
        const p = pace(l, c.key, day);
        return (
          <div key={c.key} className="bs-lim">
            <a className="bs-lim-name" href={`#markets/${c.key}`}>
              <span className="bs-code">{code(c.key)}</span> {c.name}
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
            <div className="bs-lim-now">
              <span className="bs-lim-now-label">
                {monthName(l.thisMonth, true)} to date <b className="num">{fig(s?.spent ?? 0, true)}</b>
                <M at="now" />
              </span>
            </div>
            {cap == null ? (
              <div className="bs-now bs-now-none">No limit set</div>
            ) : look === "a" ? (
              <NowChart l={l} cat={c.key} cap={cap} day={day} p={p} />
            ) : look === "b" ? (
              <NowFigures cap={cap} p={p} />
            ) : (
              <NowSplit l={l} cat={c.key} cap={cap} day={day} days={days} p={p} />
            )}
          </div>
        );
      })}
    </section>
  );
}
