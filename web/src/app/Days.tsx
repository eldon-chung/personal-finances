// The Ledger · a category's every day: a row for each month, a cell for each day, so a heavy week or
// a habit shows at a glance. Tapping a day (or hovering) lists its charges under the table.
//
// Eldon liked round 5's version ("great potential", 2026-12-03) but couldn't tell its shades of
// brown apart. Round 6 keeps the look and tries three ways to read it (the proof strip picks): A,
// four clear steps of shade, tied to round figures from the daily share of the limit, with the
// figures in the cells; B, a dot sized by the money; C, a small column, its height the money.

import { useState } from "react";
import type { Ledger } from "../data.ts";
import { dayDate, monthName } from "../format.ts";
import { today as todayOf } from "../clock.ts";
import { fig, shownMonths } from "./util.ts";
import { daily, spentBy } from "./series.ts";
import { useLook } from "./proof.tsx";
import { useWidth } from "./Limits.tsx";
import { M } from "./marks.tsx";
import type { Go } from "./Markets.tsx";

const weekday = (date: string) => (new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7;

/** The round figure nearest to cents: 1, 2, 2.5 or 5 times a power of ten dollars. */
function round(c: number): number {
  const d = Math.max(c / 100, 1);
  const p = 10 ** Math.floor(Math.log10(d));
  const k = [1, 2, 2.5, 5, 10].reduce((a, k) => (Math.abs(k * p - d) < Math.abs(a * p - d) ? k : a), 1);
  return k * p * 100;
}

/** Whole dollars, short: 46, 120, 1.2k. */
const short = (c: number) => (c >= 100000 ? `${(c / 100000).toFixed(1).replace(/\.0$/, "")}k` : String(Math.round(c / 100)));

/** base: a day's share of the limit (or of the average month, with no limit), in cents. */
export function Days({ l, cat, base, go }: { l: Ledger; cat: string; base: number; go: Go }) {
  const look = useLook("days");
  const [ref, w] = useWidth<HTMLDivElement>();
  const [sel, setSel] = useState<string | null>(null);
  const months = shownMonths(l);
  const rows = months.map((m) => ({ m: m.month, d: daily(l, m.month, cat) }));
  const today = todayOf();
  // Steps: half a day's share, a day's share, twice it, as round figures
  const steps = [round(base / 2), round(base), round(base * 2)].filter((v, i, a) => i === 0 || v > a[i - 1]!);
  const step = (v: number) => (v <= 0 ? 0 : 1 + steps.filter((s) => v >= s).length);
  // B and C: what fills a cell (a dot, twice the top step; a column, the top step); bigger days
  // are drawn full, marked
  const full = (steps.at(-1) ?? base) * (look === "b" ? 2 : 1);
  const figs = look === "a" && w > 860;
  const narrow = w > 0 && w < 520;

  const selTxns = sel ? l.monthTxns(sel.slice(0, 7)).filter((t) => t.date === sel && t.category === cat && spentBy(t) > 0) : [];
  const pick = (date: string) => setSel((s) => (s === date ? null : date));

  const cell = (r: { m: string; d: number[] }, i: number) => {
    const v = r.d[i];
    if (v == null) return <span key={i} className="bs-dcell none" />;
    const date = `${r.m}-${String(i + 1).padStart(2, "0")}`;
    const cls =
      "bs-dcell" +
      (weekday(date) >= 5 ? " we" : "") +
      (date > today ? " future" : "") +
      (sel === date ? " sel" : "") +
      (look === "a" && date <= today ? ` b${step(v)}` : "") +
      (look !== "a" && v > full ? " cut" : "");
    const k = Math.min(v, full) / full;
    return (
      <span
        key={i}
        className={cls}
        title={`${dayDate(date)}: ${fig(v, true)}`}
        onClick={() => pick(date)}
        onPointerEnter={(e) => e.pointerType === "mouse" && v > 0 && setSel(date)}
      >
        {look === "a" && figs && v > 0 ? <span className="num">{short(v)}</span> : null}
        {look === "b" && v > 0 ? <span className="bs-dot" style={{ height: `${Math.max(16, Math.sqrt(k) * 100)}%` }} /> : null}
        {look === "c" && v > 0 ? <span className="bs-dcol" style={{ height: `${Math.max(6, k * 100)}%` }} /> : null}
      </span>
    );
  };

  return (
    <section className={"bs-cat-part bs-every look-" + look}>
      <h3 className="bs-sub-head">Every day</h3>
      <div className="bs-days" ref={ref} onPointerLeave={(e) => e.pointerType === "mouse" && setSel(null)}>
        <div className="bs-days-row bs-days-head num" aria-hidden>
          <span />
          {Array.from({ length: 31 }, (_, i) => (
            <span key={i}>{i === 0 || (i + 1) % 5 === 0 ? i + 1 : ""}</span>
          ))}
          <span className="r">Total</span>
        </div>
        {rows.map((r) => (
          <div key={r.m} className="bs-days-row">
            <button className="bs-days-m" onClick={() => go(r.m, cat)}>
              {monthName(r.m, true)}
            </button>
            {Array.from({ length: 31 }, (_, i) => cell(r, i))}
            <span className="r num bs-days-total">{fig(r.d.reduce((a, x) => a + x, 0))}</span>
          </div>
        ))}
        <M at="days" />
      </div>
      <p className="bs-days-read num" aria-live="polite">
        {sel ? (
          <>
            <b>{dayDate(sel)}</b> {fig(selTxns.reduce((a, t) => a + spentBy(t), 0), true)}
            {selTxns.length ? <span className="bs-days-what"> · {selTxns.map((t) => `${t.name} ${fig(spentBy(t), true)}`).join(" · ")}</span> : null}
          </>
        ) : null}
      </p>
      <p className="bs-days-key num" aria-hidden>
        {look === "a" ? (
          <span className="bs-days-scale">
            {[0, ...steps].map((s, i) => (
              <span key={s} className="bs-days-step">
                <span className={`bs-dcell b${i + 1}`} />
                {i === 0 ? `under ${fig(steps[0]!)}` : i === steps.length ? `${fig(s)} and over` : `${fig(s)}–${fig(steps[i]!)}`}
              </span>
            ))}
          </span>
        ) : look === "b" ? (
          <span className="bs-days-scale">
            {steps.map((s) => (
              <span key={s} className="bs-days-step">
                <span className="bs-dcell">
                  <span className="bs-dot" style={{ height: `${Math.max(16, Math.sqrt(s / full) * 100)}%` }} />
                </span>
                {fig(s)}
              </span>
            ))}
            <span className="bs-days-step">
              <span className="bs-dcell cut">
                <span className="bs-dot" style={{ height: "100%" }} />
              </span>
              {fig(full)} and over
            </span>
          </span>
        ) : (
          <span className="bs-days-scale">
            {steps.slice(0, -1).map((s) => (
              <span key={s} className="bs-days-step">
                <span className="bs-dcell">
                  <span className="bs-dcol" style={{ height: `${(s / full) * 100}%` }} />
                </span>
                {fig(s)}
              </span>
            ))}
            <span className="bs-days-step">
              <span className="bs-dcell cut">
                <span className="bs-dcol" style={{ height: "100%" }} />
              </span>
              {fig(full)} and over
            </span>
          </span>
        )}
        <span className="bs-days-step">
          <span className="bs-dcell we" /> Sat, Sun
        </span>
        {!narrow ? (
          <span className="bs-days-step">
            <span className="bs-dcell future" /> still to come
          </span>
        ) : null}
      </p>
    </section>
  );
}
