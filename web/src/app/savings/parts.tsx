// The Savings tab's other parts: what he kept month by month, and the banks' balances split.

import { fig } from "../util.ts";
import { dayMon, goals, mon, setAsides, type MonthSaved, type Plan } from "./plan.ts";

const ROWS: [string, keyof MonthSaved][] = [
  ["Came in", "in"],
  ["Spent", "out"],
  ["Kept", "kept"],
  ["To moomoo", "invest"],
  ["Left in the banks", "left"],
];

/** The months with a bank statement, as columns, and their average: the pace the pots fill at. */
export function Kept({ p }: { p: Plan }) {
  const ms = p.months.filter((m) => m.full);
  const avg = (k: keyof MonthSaved) => Math.round(ms.reduce((a, m) => a + (m[k] as number), 0) / Math.max(1, ms.length));
  if (!ms.length) return null;
  return (
    <section className="sv-kept">
      <header className="bs-head">
        <h2>Kept</h2>
        <span className="bs-head-fig">From bank statements</span>
      </header>
      <table className="bs-table">
        <thead>
          <tr>
            <th />
            {ms.map((m) => (
              <th key={m.month} className="num">
                {mon(m.month)}
              </th>
            ))}
            <th className="num">Average</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([name, k]) => (
            <tr key={k} className={k === "kept" || k === "left" ? "sv-strong" : ""}>
              <th scope="row">{name}</th>
              {ms.map((m) => {
                const v = m[k] as number;
                return (
                  <td key={m.month} className={"num" + (v < 0 ? " sv-neg" : "")}>
                    {v < 0 ? "−" : ""}
                    {fig(v)}
                  </td>
                );
              })}
              <td className={"num sv-avg" + (avg(k) < 0 ? " sv-neg" : "")}>
                {avg(k) < 0 ? "−" : ""}
                {fig(avg(k))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** The banks' balances after their last downloads, split into what's spoken for and what isn't. */
export function Bank({ p }: { p: Plan }) {
  const b = p.balance;
  if (!b) return null;
  const names = (xs: { name: string }[]) => xs.map((x) => x.name).join(", ");
  return (
    <section className="sv-bank">
      <header className="bs-head">
        <h2>The banks</h2>
        <span className="bs-head-fig">After their last downloads</span>
      </header>
      <table className="bs-table">
        <tbody>
          {b.accounts.map((a) => (
            <tr key={a.name} className="sv-acct">
              <th scope="row">
                {a.name} <small>{dayMon(a.asOf)}</small>
              </th>
              <td className="num">{fig(a.amount)}</td>
            </tr>
          ))}
          <tr className="sv-strong sv-sum">
            <th scope="row">Balance</th>
            <td className="num">{fig(b.amount)}</td>
          </tr>
          <tr>
            <th scope="row">
              Set aside <small>{names(setAsides(p))}</small>
            </th>
            <td className="num">{fig(b.setAside)}</td>
          </tr>
          <tr>
            <th scope="row">
              Saving for <small>The pool: {names(goals(p))}</small>
            </th>
            <td className="num">{fig(b.goals)}</td>
          </tr>
          <tr className="sv-strong sv-total">
            <th scope="row">Not set aside</th>
            <td className={"num" + (b.rest < 0 ? " sv-neg" : "")}>
              {b.rest < 0 ? "−" : ""}
              {fig(b.rest)}
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}
