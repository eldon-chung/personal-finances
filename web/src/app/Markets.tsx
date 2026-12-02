// The Ledger · Markets: spending by month and category, listed like stocks. A figure opens that
// month's charges in the Register.

import type { Ledger, Month } from "../data.ts";
import { monthName } from "../format.ts";
import { capped, change, code, fig, fullMonths, shownMonths, spentIn, tracked } from "./util.ts";
import { M } from "./marks.tsx";

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const w = 64, h = 18, max = Math.max(...values, 1);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 4) + 2, h - 2 - (v / max) * (h - 4)] as const);
  const last = pts.at(-1)!;
  return (
    <svg className="bs-spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" />
      <circle cx={last[0]} cy={last[1]} r={2} />
    </svg>
  );
}

/** Opens the Register at a month, and a category ("unsorted" for what isn't sorted). */
export type Go = (month: string, cat: string | null) => void;

/** "+ unsorted, Claude's guess": the key to the small italic figures, shown while there are any. It opens the Guide. */
export function WaitKey({ className = "" }: { className?: string }) {
  return (
    <a className={"bs-key " + className} href="#guide/markets">
      <span className="bs-key-plus">+</span> unsorted, Claude's guess
    </a>
  );
}

/** only: some categories, for the Guide's specimen. */
export function Markets({ l, go, only }: { l: Ledger; go: Go; only?: string[] }) {
  const months = shownMonths(l);
  const shows = (c: { key: string }) => !only || only.includes(c.key);
  const full = fullMonths(l);
  const [prev, last] = [full.at(-2), full.at(-1)];
  const avgOf = (cat: string) => {
    const xs = full.slice(-3);
    return xs.length ? xs.reduce((a, m) => a + spentIn(m, cat), 0) / xs.length : 0;
  };
  const avgWait = (cat: string) => {
    const xs = full.slice(-3);
    return xs.length ? xs.reduce((a, m) => a + (m.waiting[cat] ?? 0), 0) / xs.length : 0;
  };
  // On a phone only the last two full months and this one fit.
  const old = (i: number) => i < months.length - 3;

  const anyWaiting = months.some((m) => Object.values(m.waiting).some((w) => w > 0));
  const cell = (m: Month, i: number, cat: string, marked: boolean) => {
    const v = spentIn(m, cat);
    const w = m.waiting[cat] ?? 0;
    return (
      <td key={m.month} className={"num" + (old(i) ? " old" : "") + (m.month === l.thisMonth ? " now" : "")}>
        <button className="bs-cell" onClick={() => go(m.month, cat)}>
          {v ? fig(v) : "–"}
          <M at="fig" when={marked && m === prev} />
          {w > 0 ? (
            <span className="bs-wait">
              +{fig(w)}
              <M at="wait" when={marked && m === last} />
            </span>
          ) : null}
        </button>
      </td>
    );
  };

  const row = (c: { key: string; name: string }, quiet: boolean) => {
    const marked = !quiet;
    const ch = prev && last ? change(spentIn(prev, c.key), spentIn(last, c.key)) : null;
    // While much of either month is unsorted, the change is provisional: set quietly, not in red or blue.
    const shaky = (m: Month) => (m.waiting[c.key] ?? 0) > 0.25 * Math.max(spentIn(m, c.key), 1);
    const prov = !!(prev && last && (shaky(prev) || shaky(last)));
    return (
      <tr key={c.key} className={quiet ? "quiet" : ""}>
        <th scope="row">
          <span className="bs-code">{code(c.key)}</span> {c.name}
        </th>
        {months.map((m, i) => cell(m, i, c.key, marked))}
        <td className={"num bs-chg " + (ch ? (prov ? "prov" : ch.up ? "up" : "down") : "")} title={prov && ch ? "Provisional: much is unsorted" : undefined}>
          {ch?.text ?? ""}
          <M at="chg" when={marked} />
        </td>
        <td className="num bs-avg">
          {fig(avgOf(c.key))}
          <M at="avg" when={marked} />
          {avgWait(c.key) >= 50 ? <span className="bs-wait">+{fig(avgWait(c.key))}</span> : null}
        </td>
        <td className="bs-trend">
          <Spark values={full.map((m) => spentIn(m, c.key))} />
          <M at="trend" when={marked} />
        </td>
      </tr>
    );
  };

  return (
    <section className="bs-markets" id="markets">
      <header className="bs-head">
        <h2>Markets</h2>
        <span className="bs-head-fig">Spending by month, $</span>
      </header>
      <table className="bs-table">
        <thead>
          <tr>
            <th className="bs-keycell">{anyWaiting ? <WaitKey /> : null}</th>
            {months.map((m, i) => (
              <th key={m.month} scope="col" className={"num" + (old(i) ? " old" : "")}>
                <button className="bs-colhead" onClick={() => go(m.month, null)}>
                  {monthName(m.month, true)}
                  <M at="month" when={m === last} />
                  {m.month === l.thisMonth ? (
                    <small>
                      to date
                      <M at="now" />
                    </small>
                  ) : null}
                </button>
              </th>
            ))}
            <th className="num" scope="col">
              Chg<small>{last ? monthName(last.month, true) : ""}</small>
            </th>
            <th className="num bs-avg" scope="col">
              Avg<small>3 mo</small>
            </th>
            <th className="bs-trend" />
          </tr>
        </thead>
        <tbody>{capped(l.categories).filter(shows).map((c) => row(c, false))}</tbody>
        <tbody className="bs-tracked">
          <tr className="bs-sub">
            <th colSpan={months.length + 4}>
              Tracked, no limit
              <M at="tracked" />
            </th>
          </tr>
          {tracked(l.categories).filter(shows).map((c) => row(c, true))}
        </tbody>
        <tbody>
          <tr className="bs-unsorted">
            <th scope="row">
              <span className="bs-code">—</span> Unsorted
              <M at="unsorted" />
            </th>
            {months.map((m, i) => (
              <td key={m.month} className={"num" + (old(i) ? " old" : "")}>
                <button className="bs-cell" onClick={() => go(m.month, "unsorted")}>
                  {m.unsorted.spent ? fig(m.unsorted.spent) : "–"}
                  {m.unsorted.n ? <span className="bs-count">{m.unsorted.n} lines</span> : null}
                </button>
              </td>
            ))}
            <td colSpan={3} />
          </tr>
          <tr className="bs-total">
            <th scope="row">
              All spending
              <M at="total" />
            </th>
            {months.map((m, i) => (
              <td key={m.month} className={"num" + (old(i) ? " old" : "")}>
                {fig(m.total)}
              </td>
            ))}
            <td className={"num bs-chg " + (() => { const c = prev && last ? change(prev.total, last.total) : null; const prov = !!(prev && last && (prev.unsorted.spent > 0.25 * prev.total || last.unsorted.spent > 0.25 * last.total)); return c ? (prov ? "prov" : c.up ? "up" : "down") : ""; })()}>
              {prev && last ? (change(prev.total, last.total)?.text ?? "") : ""}
            </td>
            <td className="num bs-avg">{fig(full.slice(-3).reduce((a, m) => a + m.total, 0) / Math.max(1, full.slice(-3).length))}</td>
            <td className="bs-trend">
              <Spark values={full.map((m) => m.total)} />
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}
