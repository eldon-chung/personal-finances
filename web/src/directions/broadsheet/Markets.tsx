// Broadsheet · Markets: spending by month and category, listed like stocks, and a month's
// register of charges beneath.

import type { Ledger, Month, Txn } from "../../data.ts";
import { dayDate, monthName } from "../../format.ts";
import { capped, change, code, fig, fullMonths, shownMonths, spentIn, tracked } from "./util.ts";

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

export type Open = { month: string; cat: string | null } | null;

export function Markets({ l, open, setOpen }: { l: Ledger; open: Open; setOpen: (o: Open) => void }) {
  const months = shownMonths(l);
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

  const cell = (m: Month, i: number, cat: string) => {
    const v = spentIn(m, cat);
    const w = m.waiting[cat] ?? 0;
    const on = open?.month === m.month;
    return (
      <td key={m.month} className={"num" + (on ? " col-on" : "") + (old(i) ? " old" : "") + (m.month === l.thisMonth ? " now" : "")}>
        <button className="bs-cell" onClick={() => setOpen({ month: m.month, cat })}>
          {v ? fig(v) : "–"}
          {w > 0 ? <span className="bs-wait">+{fig(w)}</span> : null}
        </button>
      </td>
    );
  };

  const row = (c: { key: string; name: string }, quiet: boolean) => {
    const ch = prev && last ? change(spentIn(prev, c.key), spentIn(last, c.key)) : null;
    return (
      <tr key={c.key} className={quiet ? "quiet" : ""}>
        <th scope="row">
          <span className="bs-code">{code(c.key)}</span> {c.name}
        </th>
        {months.map((m, i) => cell(m, i, c.key))}
        <td className={"num bs-chg " + (ch ? (ch.up ? "up" : "down") : "")}>{ch?.text ?? ""}</td>
        <td className="num bs-avg">
          {fig(avgOf(c.key))}
          {avgWait(c.key) >= 50 ? <span className="bs-wait">+{fig(avgWait(c.key))}</span> : null}
        </td>
        <td className="bs-trend">
          <Spark values={full.map((m) => spentIn(m, c.key))} />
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
            <th />
            {months.map((m, i) => (
              <th key={m.month} scope="col" className={"num" + (open?.month === m.month ? " col-on" : "") + (old(i) ? " old" : "")}>
                <button className="bs-colhead" onClick={() => setOpen({ month: m.month, cat: null })}>
                  {monthName(m.month, true)}
                  {m.month === l.thisMonth ? <small>to date</small> : null}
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
        <tbody>{capped(l.categories).map((c) => row(c, false))}</tbody>
        <tbody className="bs-tracked">
          <tr className="bs-sub">
            <th colSpan={months.length + 4}>Tracked, no limit</th>
          </tr>
          {tracked(l.categories).map((c) => row(c, true))}
        </tbody>
        <tbody>
          <tr className="bs-unsorted">
            <th scope="row">
              <span className="bs-code">—</span> Unsorted
            </th>
            {months.map((m, i) => (
              <td key={m.month} className={"num" + (open?.month === m.month ? " col-on" : "") + (old(i) ? " old" : "")}>
                <button className="bs-cell" onClick={() => setOpen({ month: m.month, cat: "?" })}>
                  {m.unsorted.spent ? fig(m.unsorted.spent) : "–"}
                  {m.unsorted.n ? <span className="bs-count">{m.unsorted.n} lines</span> : null}
                </button>
              </td>
            ))}
            <td colSpan={3} />
          </tr>
          <tr className="bs-total">
            <th scope="row">All spending</th>
            {months.map((m, i) => (
              <td key={m.month} className={"num" + (open?.month === m.month ? " col-on" : "") + (old(i) ? " old" : "")}>
                {fig(m.total)}
              </td>
            ))}
            <td className={"num bs-chg " + (() => { const c = prev && last ? change(prev.total, last.total) : null; return c ? (c.up ? "up" : "down") : ""; })()}>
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

export function Register({ l, open, setOpen }: { l: Ledger; open: Open; setOpen: (o: Open) => void }) {
  const months = shownMonths(l);
  if (!open)
    return (
      <section className="bs-register" id="register">
        <header className="bs-subhead">
          <h3>Register</h3>
          <nav className="bs-filters bs-reg-months">
            {[...months].reverse().map((m) => (
              <button key={m.month} onClick={() => setOpen({ month: m.month, cat: null })}>
                {monthName(m.month, true)}
              </button>
            ))}
          </nav>
        </header>
      </section>
    );
  const all = l.monthTxns(open.month);
  const txns = open.cat === "?" ? all.filter((t) => !t.category) : open.cat ? all.filter((t) => t.category === open.cat) : all;
  const days = new Map<string, Txn[]>();
  for (const t of txns) days.set(t.date, [...(days.get(t.date) ?? []), t]);
  const sum = txns.reduce((a, t) => a + (t.amount == null ? 0 : -t.amount), 0);
  const nameOf = (k: string | null) => l.categories.find((c) => c.key === k)?.name ?? "";
  const filters: [string | null, string][] = [[null, "All"], ...l.categories.map((c) => [c.key, c.name] as [string, string]), ["?", "Unsorted"]];
  return (
    <section className="bs-register" id="register">
      <header className="bs-subhead">
        <h3>
          Register · {monthName(open.month)}
          {open.cat ? `, ${open.cat === "?" ? "unsorted" : nameOf(open.cat).toLowerCase()}` : ""}
        </h3>
        <span className="num">
          {txns.length} lines · ${fig(sum, true)}
          <button className="bs-link bs-close" onClick={() => setOpen(null)}>
            Close
          </button>
        </span>
      </header>
      <nav className="bs-filters bs-reg-months">
        {[...months].reverse().map((m) => (
          <button key={m.month} className={open.month === m.month ? "on" : ""} onClick={() => setOpen({ month: m.month, cat: open.cat })}>
            {monthName(m.month, true)}
          </button>
        ))}
      </nav>
      <nav className="bs-filters">
        {filters.map(([k, n]) => (
          <button key={n} className={open.cat === k ? "on" : ""} onClick={() => setOpen({ month: open.month, cat: k })}>
            {n}
          </button>
        ))}
      </nav>
      {txns.length ? (
        <div className="bs-reg-cols">
          {[...days].map(([d, ts]) => (
            <div key={d} className="bs-day">
              <h4>{dayDate(d)}</h4>
              {ts.map((t) => (
                <div key={t.id} className={"bs-reg-row" + (t.category ? "" : " unsorted")}>
                  <span className="bs-reg-name" title={t.payee}>
                    {t.name}
                  </span>
                  <span className="bs-reg-cat">{t.category ? code(t.category) : t.guess ? <i>{code(t.guess)}?</i> : "—"}</span>
                  <span className="num">
                    {t.amount == null ? `${t.foreign_currency} ${fig(t.foreign_amount ?? 0, true)}` : (t.amount > 0 ? "cr " : "") + fig(t.amount, true)}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <p className="bs-empty">Nothing here.</p>
      )}
    </section>
  );
}
