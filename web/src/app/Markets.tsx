// The Ledger · Markets: spending by month and category, listed like stocks. A figure opens that
// month's charges in the Register; a category's name, or its columns, open its own page.

import type { Ledger, Month } from "../data.ts";
import { monthName } from "../format.ts";
import { capped, change, chgClass, fig, fullMonths, savingsCat, shownMonths, spentIn, tracked } from "./util.ts";
import { M } from "./marks.tsx";

/** The full months as small columns, the last one inked, with the limit as a hairline. */
export function Columns({ values, cap, w = 64, h = 22 }: { values: number[]; cap?: number | null; w?: number; h?: number }) {
  if (!values.length) return null;
  const max = Math.max(...values, cap ?? 0, 1);
  const gap = 2, bw = (w - gap * (values.length - 1)) / values.length;
  return (
    <svg className="bs-cols" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      {values.map((v, i) => {
        const bh = Math.max(v > 0 ? 1 : 0, (v / max) * (h - 1));
        return <rect key={i} className={i === values.length - 1 ? "last" : ""} x={i * (bw + gap)} y={h - bh} width={bw} height={bh} />;
      })}
      {cap ? <line x1={0} x2={w} y1={h - (cap / max) * (h - 1)} y2={h - (cap / max) * (h - 1)} /> : null}
    </svg>
  );
}

/** Opens the Register at a month, and a category ("unsorted" for what isn't sorted). */
export type Go = (month: string, cat: string | null) => void;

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
  // On a phone only the last two full months and this one fit.
  const old = (i: number) => i < months.length - 3;

  const cell = (m: Month, i: number, cat: string, marked: boolean) => {
    const v = spentIn(m, cat);
    return (
      <td key={m.month} className={"num" + (old(i) ? " old" : "") + (m.month === l.thisMonth ? " now" : "")}>
        <button className="bs-cell" onClick={() => go(m.month, cat)}>
          {v ? fig(v) : "–"}
          <M at="fig" when={marked && m === prev} />
        </button>
      </td>
    );
  };

  const row = (c: { key: string; name: string; capped: boolean }, quiet: boolean) => {
    const marked = !quiet;
    const ch = prev && last ? change(spentIn(prev, c.key), spentIn(last, c.key)) : null;
    return (
      <tr key={c.key} className={quiet ? "quiet" : ""}>
        <th scope="row">
          <a href={`#markets/${c.key}`} className="bs-catlink">
            {c.name}
          </a>
          <M at="name" when={marked} />
        </th>
        {months.map((m, i) => cell(m, i, c.key, marked))}
        <td className={"num bs-chg " + chgClass(ch)}>
          {ch?.text ?? ""}
          <M at="chg" when={marked} />
        </td>
        <td className="num bs-avg">
          {fig(avgOf(c.key))}
          <M at="avg" when={marked} />
        </td>
        <td className="bs-trend">
          <a href={`#markets/${c.key}`} aria-label={`${c.name}, by month`}>
            <Columns values={full.map((m) => spentIn(m, c.key))} cap={c.capped ? l.caps[c.key] : null} />
          </a>
          <M at="trend" when={marked} />
        </td>
      </tr>
    );
  };
  const anyUnsorted = months.some((m) => m.unsorted.n > 0);
  const totalChg = prev && last ? change(prev.total, last.total) : null;

  return (
    <section className="bs-markets" id="markets">
      <header className="bs-head">
        <h2>Markets</h2>
        <span className="bs-head-fig">Spending by month, $</span>
      </header>
      <table className="bs-table">
        <thead>
          <tr>
            <th />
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
          {anyUnsorted ? (
            <tr className="bs-unsorted">
              <th scope="row">
                Unsorted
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
          ) : null}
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
            <td className={"num bs-chg " + chgClass(totalChg)}>{totalChg?.text ?? ""}</td>
            <td className="num bs-avg">{fig(full.slice(-3).reduce((a, m) => a + m.total, 0) / Math.max(1, full.slice(-3).length))}</td>
            <td className="bs-trend">
              <Columns values={full.map((m) => m.total)} />
            </td>
          </tr>
        </tbody>
        {savingsCat(l.categories).filter(shows).filter((c) => months.some((m) => spentIn(m, c.key))).length ? (
          <tbody className="bs-tracked bs-fromsav">
            <tr className="bs-sub">
              <th colSpan={months.length + 4}>
                Paid from savings, not in the spending above
              </th>
            </tr>
            {savingsCat(l.categories).filter(shows).map((c) => row(c, true))}
          </tbody>
        ) : null}
      </table>
    </section>
  );
}
