// The Ledger · a category's own page, like a paper's page for one stock: reached from its name in
// Limits or Markets (#markets/food), or from Limits' figures, at its month chart
// (#markets/food/month). Eldon's picks (2026-12-03): the tearsheet leads, its months as columns
// against the limit, with the largest charges; then the month day by day, every day, and its
// payees, which "shows where my spending went".

import { useEffect, useState } from "react";
import type { Ledger } from "../data.ts";
import { dayDate, monthName } from "../format.ts";
import { daysIn } from "../clock.ts";
import { change, chgClass, code, fig, fullMonths, shownMonths, spentIn } from "./util.ts";
import { biggest, payees, spentBy } from "./series.ts";
import type { Go } from "./Markets.tsx";
import { MonthChart } from "./MonthChart.tsx";
import { Days } from "./Days.tsx";

export function Category({ l, cat, at, day, go }: { l: Ledger; cat: string; at?: string; day: number; go: Go }) {
  // Opened at a part: there, once it's drawn
  useEffect(() => {
    if (!at) return;
    const t = setTimeout(() => document.getElementById(`cat-${at}`)?.scrollIntoView({ block: "start" }), 60);
    return () => clearTimeout(t);
  }, [cat, at]);
  const c = l.categories.find((x) => x.key === cat);
  if (!c) return <p className="bs-empty">No such category.</p>;
  const months = shownMonths(l);
  const full = fullMonths(l);
  const [prev, last] = [full.at(-2), full.at(-1)];
  const cap = c.capped ? (l.caps[cat] ?? null) : null;
  const now = months.find((m) => m.month === l.thisMonth);
  const recent = full.slice(-3);
  const avg = recent.length ? recent.reduce((a, m) => a + spentIn(m, cat), 0) / recent.length : 0;
  const ch = prev && last ? change(spentIn(prev, cat), spentIn(last, cat)) : null;
  const vals = full.map((m) => spentIn(m, cat));
  const hi = full.length ? full[vals.indexOf(Math.max(...vals))]! : null;
  const lo = full.length ? full[vals.indexOf(Math.min(...vals))]! : null;

  return (
    <div className="bs-cat">
      <header className="bs-head bs-cat-head">
        <h2>
          <span className="bs-code">{code(cat)}</span> {c.name}
        </h2>
        <span className="bs-head-fig">{c.capped ? "Limited" : "Tracked, no limit"}</span>
      </header>
      <div className="bs-quote num">
        <span>
          <small>{monthName(l.thisMonth, true)} to date</small>
          <b>{fig(spentIn(now, cat), true)}</b>
        </span>
        {cap != null ? (
          <span>
            <small>Limit</small>
            <b>{fig(cap)}</b>
          </span>
        ) : null}
        <span>
          <small>Avg, {recent.length} mo</small>
          <b>{fig(avg)}</b>
        </span>
        {last ? (
          <span>
            <small>{monthName(last.month, true)} on {prev ? monthName(prev.month, true) : "–"}</small>
            <b className={"bs-chg " + chgClass(ch)}>{ch?.text ?? "–"}</b>
          </span>
        ) : null}
        {hi && lo && full.length > 1 ? (
          <span>
            <small>High · low</small>
            <b>
              {fig(spentIn(hi, cat))} <i>{monthName(hi.month, true)}</i> · {fig(spentIn(lo, cat))} <i>{monthName(lo.month, true)}</i>
            </b>
          </span>
        ) : null}
      </div>

      <div className="bs-cat-row">
        <ByMonth l={l} cat={cat} cap={cap} avg={avg} go={go} />
        <Largest l={l} cat={cat} />
      </div>
      <MonthChart l={l} cat={cat} cap={cap} day={day} />
      <Days l={l} cat={cat} base={(cap ?? avg) / daysIn(l.thisMonth)} go={go} />
      <Payees l={l} cat={cat} />
      <p className="bs-cat-foot">
        <a className="bs-link" href={`#register/${last?.month ?? l.thisMonth}/${cat}`}>
          Every charge, in the Register
        </a>
      </p>
    </div>
  );
}

/* ---------- the tearsheet: the months as columns, and the largest charges ---------- */

function ByMonth({ l, cat, cap, avg, go }: { l: Ledger; cat: string; cap: number | null; avg: number; go: Go }) {
  const months = shownMonths(l);
  const max = Math.max(...months.map((m) => spentIn(m, cat)), cap ?? 0, avg, 1) * 1.08;
  const y = (v: number) => `${(v / max) * 100}%`;
  return (
    <section className="bs-cat-part">
      <h3 className="bs-sub-head">By month</h3>
      <div className="bs-months">
        <div className="bs-months-plot">
          {cap != null ? (
            <span className="bs-months-rule cap" style={{ bottom: y(cap) }}>
              <i>Limit {fig(cap)}</i>
            </span>
          ) : null}
          <span className="bs-months-rule avg" style={{ bottom: y(avg) }}>
            <i>Avg {fig(avg)}</i>
          </span>
          {months.map((m) => {
            const v = spentIn(m, cat);
            const isNow = m.month === l.thisMonth;
            return (
              <button key={m.month} className={"bs-mcol" + (isNow ? " now" : "") + (cap != null && v > cap ? " over" : "")} onClick={() => go(m.month, cat)}>
                <span className="bs-mcol-bar" style={{ height: y(v) }}>
                  <span className="bs-mcol-fig num">{fig(v)}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="bs-months-axis">
          {months.map((m) => (
            <span key={m.month}>
              {monthName(m.month, true)}
              {m.month === l.thisMonth ? <small> to date</small> : null}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function Largest({ l, cat }: { l: Ledger; cat: string }) {
  const full = fullMonths(l);
  const show = [l.thisMonth, full.at(-1)?.month].filter((m): m is string => !!m);
  return (
    <section className="bs-cat-part">
      {show.map((m) => {
        const ts = biggest(l, m, cat).slice(0, 6);
        return (
          <div key={m} className="bs-largest">
            <h3 className="bs-sub-head">Largest, {monthName(m)}{m === l.thisMonth ? " to date" : ""}</h3>
            {ts.length ? (
              <table className="bs-table bs-largest-t">
                <tbody>
                  {ts.map((t) => (
                    <tr key={t.id}>
                      <td className="bs-lg-day num">{dayDate(t.date)}</td>
                      <th scope="row">{t.name}</th>
                      <td className="num">{fig(spentBy(t), true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="bs-empty">Nothing yet.</p>
            )}
          </div>
        );
      })}
    </section>
  );
}

/* ---------- its payees ---------- */

function Payees({ l, cat }: { l: Ledger; cat: string }) {
  const [all, setAll] = useState(false);
  const months = shownMonths(l).slice(-4);
  // The last full month leads: the one before this month
  const nowIdx = months.findIndex((m) => m.month === l.thisMonth);
  const li = nowIdx > 0 ? nowIdx - 1 : months.length - 1;
  const rows = payees(l, cat, months.map((m) => m.month), li);
  const shown = all ? rows : rows.slice(0, 12);
  const lastTotal = rows.reduce((a, r) => a + r.by[li]!, 0);
  return (
    <section className="bs-cat-part">
      <h3 className="bs-sub-head">Payees</h3>
      <table className="bs-table bs-payees">
        <thead>
          <tr>
            <th />
            {months.map((m, i) => (
              <th key={m.month} className={"num" + (i < months.length - 3 ? " old" : "")}>
                {monthName(m.month, true)}
                {m.month === l.thisMonth ? <small>to date</small> : null}
              </th>
            ))}
            <th className="num">Chg</th>
            <th className="num bs-share">Share</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => {
            const ch = li > 0 ? change(r.by[li - 1]!, r.by[li]!) : null;
            return (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                {r.by.map((v, i) => (
                  <td key={i} className={"num" + (i < months.length - 3 ? " old" : "") + (months[i]!.month === l.thisMonth ? " now" : "")}>
                    {v ? fig(v) : "–"}
                  </td>
                ))}
                <td className={"num bs-chg " + (r.by[li] ? chgClass(ch) : "")}>
                  {li > 0 && r.by[li]! > 0 && !r.by[li - 1] ? <i className="bs-mv-tag">new</i> : li > 0 && !r.by[li] && r.by[li - 1]! > 0 ? <i className="bs-mv-tag">none</i> : (ch?.text ?? "")}
                </td>
                <td className="num bs-share">{lastTotal && r.by[li] ? `${Math.max(1, Math.round((r.by[li]! / lastTotal) * 100))}%` : "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.length > shown.length ? (
        <button className="bs-more" onClick={() => setAll(true)}>
          {rows.length - shown.length} more payees
        </button>
      ) : null}
    </section>
  );
}
