// The Ledger · a category's own page, like a paper's page for one stock: reached from its name in
// Limits or Markets (#markets/food). Round 5 tries three leads (the proof strip picks): A, the
// tearsheet, its months as columns against the limit; B, the movers, the payees that changed it
// most; C, the days, every day of every month as a shaded table. All three list its payees.

import { useState } from "react";
import type { Ledger } from "../data.ts";
import { dayDate, monthName } from "../format.ts";
import { today as todayOf } from "../clock.ts";
import { change, chgClass, code, fig, fullMonths, shownMonths, spentIn } from "./util.ts";
import { biggest, daily, payees, spentBy } from "./series.ts";
import { useLook } from "./proof.tsx";
import { Columns, type Go } from "./Markets.tsx";
import { useWidth } from "./Limits.tsx";
import { M } from "./marks.tsx";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weekday = (date: string) => (new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7;

export function Category({ l, cat, go }: { l: Ledger; cat: string; go: Go }) {
  const look = useLook("page");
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
    <div className={"bs-cat look-" + look}>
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
        {look !== "a" ? (
          <span className="bs-quote-cols">
            <Columns values={vals} cap={cap} w={120} h={34} />
          </span>
        ) : null}
      </div>

      {look === "a" ? (
        <>
          <div className="bs-cat-row">
            <ByMonth l={l} cat={cat} cap={cap} avg={avg} go={go} />
            <Largest l={l} cat={cat} />
          </div>
          <div className="bs-cat-row solo">
            <Payees l={l} cat={cat} />
          </div>
        </>
      ) : look === "b" ? (
        <div className="bs-cat-row solo">
          <Movers l={l} cat={cat} />
          <Payees l={l} cat={cat} />
        </div>
      ) : (
        <>
          <div className="bs-cat-row solo">
            <Days l={l} cat={cat} go={go} />
          </div>
          <div className="bs-cat-row">
            <Payees l={l} cat={cat} />
            <Weekdays l={l} cat={cat} />
          </div>
        </>
      )}
      <p className="bs-cat-foot">
        <a className="bs-link" href={`#register/${last?.month ?? l.thisMonth}/${cat}`}>
          Every charge, in the Register
        </a>
      </p>
    </div>
  );
}

/* ---------- A: the months as columns ---------- */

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

/* ---------- B: the payees that moved it ---------- */

function Movers({ l, cat }: { l: Ledger; cat: string }) {
  const full = fullMonths(l);
  const [prev, last] = [full.at(-2), full.at(-1)];
  if (!prev || !last) return null;
  const rows = payees(l, cat, [prev.month, last.month])
    .map((r) => ({ ...r, d: r.by[1]! - r.by[0]! }))
    .filter((r) => Math.abs(r.d) >= 100)
    .sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  const top = rows.slice(0, 12);
  const rest = rows.slice(12).reduce((a, r) => a + r.d, 0);
  const max = Math.max(...top.map((r) => Math.abs(r.d)), 1);
  const total = spentIn(last, cat) - spentIn(prev, cat);
  return (
    <section className="bs-cat-part">
      <h3 className="bs-sub-head">
        Movers, {monthName(last.month)} on {monthName(prev.month)}
        <span className={"num bs-chg " + (total > 0 ? "up" : total < 0 ? "down" : "")}>
          {" "}
          {total > 0 ? "▲" : total < 0 ? "▼" : ""}
          {fig(Math.abs(total))}
        </span>
      </h3>
      <div className="bs-movers">
        <div className="bs-mv bs-mv-cols" aria-hidden>
          <span>Payee</span>
          <span className="r">{monthName(prev.month, true)}</span>
          <span className="r">{monthName(last.month, true)}</span>
          <span className="c">Down · Up</span>
          <span className="r">Chg</span>
        </div>
        {top.map((r) => (
          <div key={r.name} className="bs-mv">
            <span className="bs-mv-name">
              {r.name}
              {r.by[0] === 0 ? <i className="bs-mv-tag"> new</i> : r.by[1] === 0 ? <i className="bs-mv-tag"> none</i> : null}
            </span>
            <span className="r num bs-mv-was">{r.by[0] ? fig(r.by[0]) : "–"}</span>
            <span className="r num">{r.by[1] ? fig(r.by[1]) : "–"}</span>
            <span className="bs-mv-bars" aria-hidden>
              <span className="bs-mv-axis" />
              {r.d < 0 ? <span className="bs-mv-bar down" style={{ right: "50%", width: `${(Math.abs(r.d) / max) * 50}%` }} /> : <span className="bs-mv-bar up" style={{ left: "50%", width: `${(r.d / max) * 50}%` }} />}
            </span>
            <span className={"r num bs-chg " + (r.d > 0 ? "up" : "down")}>
              {r.d > 0 ? "▲" : "▼"}
              {fig(Math.abs(r.d))}
            </span>
          </div>
        ))}
        {rows.length > top.length ? (
          <div className="bs-mv bs-mv-rest">
            <span className="bs-mv-name">{rows.length - top.length} more</span>
            <span />
            <span />
            <span />
            <span className={"r num bs-chg " + (rest > 0 ? "up" : "down")}>
              {rest > 0 ? "▲" : "▼"}
              {fig(Math.abs(rest))}
            </span>
          </div>
        ) : null}
        <M at="movers" />
      </div>
    </section>
  );
}

/* ---------- C: every day, shaded ---------- */

function Days({ l, cat, go }: { l: Ledger; cat: string; go: Go }) {
  const months = shownMonths(l);
  const rows = months.map((m) => ({ m: m.month, d: daily(l, m.month, cat) }));
  const max = Math.max(...rows.flatMap((r) => r.d), 1);
  const [ref, w] = useWidth<HTMLDivElement>();
  const figs = w > 900;
  const today = todayOf();
  return (
    <section className="bs-cat-part">
      <h3 className="bs-sub-head">Every day</h3>
      <div className="bs-days" ref={ref}>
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
            {Array.from({ length: 31 }, (_, i) => {
              const v = r.d[i];
              if (v == null) return <span key={i} className="bs-dcell none" />;
              const date = `${r.m}-${String(i + 1).padStart(2, "0")}`;
              const k = v > 0 ? 10 + 82 * Math.sqrt(v / max) : 0;
              const we = weekday(date) >= 5;
              const future = date > today;
              return (
                <span
                  key={i}
                  className={"bs-dcell" + (we ? " we" : "") + (k > 52 ? " dark" : "") + (future ? " future" : "")}
                  style={k ? { background: `color-mix(in oklch, var(--ink) ${k}%, var(--paper))` } : undefined}
                  title={`${dayDate(date)}: ${fig(v, true)}`}
                >
                  {figs && v >= 100 ? <span className="num">{fig(v)}</span> : null}
                </span>
              );
            })}
            <span className="r num bs-days-total">{fig(r.d.reduce((a, x) => a + x, 0))}</span>
          </div>
        ))}
        <M at="days" />
      </div>
      <p className="bs-days-key num" aria-hidden>
        <span className="bs-dcell we" /> Sat, Sun
        <span className="bs-days-scale">
          <span style={{ background: "color-mix(in oklch, var(--ink) 10%, var(--paper))" }} />
          <span style={{ background: "color-mix(in oklch, var(--ink) 40%, var(--paper))" }} />
          <span style={{ background: "color-mix(in oklch, var(--ink) 70%, var(--paper))" }} />
          <span style={{ background: "color-mix(in oklch, var(--ink) 92%, var(--paper))" }} />
          up to {fig(max)} a day
        </span>
      </p>
    </section>
  );
}

function Weekdays({ l, cat }: { l: Ledger; cat: string }) {
  const full = fullMonths(l);
  const sums = new Array(7).fill(0), counts = new Array(7).fill(0);
  for (const m of full) {
    const d = daily(l, m.month, cat);
    d.forEach((v, i) => {
      const wd = weekday(`${m.month}-${String(i + 1).padStart(2, "0")}`);
      sums[wd] += v;
      counts[wd]++;
    });
  }
  const avgs = sums.map((s, i) => (counts[i] ? s / counts[i] : 0));
  const max = Math.max(...avgs, 1);
  return (
    <section className="bs-cat-part">
      <h3 className="bs-sub-head">By day of the week, on average</h3>
      <div className="bs-wk">
        {avgs.map((v, i) => (
          <div key={i} className={"bs-wk-col" + (i >= 5 ? " we" : "")}>
            <span className="bs-wk-plot">
              <span className="bs-wk-bar" style={{ height: `${(v / max) * 100}%` }}>
                <span className="num">{fig(v)}</span>
              </span>
            </span>
            <span className="bs-wk-name">{WEEKDAYS[i]}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- its payees, in all three ---------- */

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
