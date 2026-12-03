// C · Schedule: the months ahead as a paper's forward calendar. Each pot is a row, each month a
// column: what's in it at the month's end, what went in, and a shade in four clear steps of how full
// it is (as the Steps table). Months from statements are set upright; months at his pace, in italic.
// On a phone the table turns: months down, pots across.

import { Fragment } from "react";
import { fig } from "../util.ts";
import { Bank, Kept } from "./parts.tsx";
import { goals, mon, monYear, setAsides, type Plan, type PlanMonth, type PotState } from "./plan.ts";

/** The step of how full: none, under a quarter, under half, under full, full. */
const stepOf = (c: number, target: number) => (c <= 0 ? "" : c >= target ? "b4" : c >= target / 2 ? "b3" : c >= target / 4 ? "b2" : "b1");

export function Schedule({ p }: { p: Plan }) {
  const months = p.schedule;
  const groups: [string, PotState[]][] = [
    ["Set aside", setAsides(p)],
    ["Saving for", goals(p)],
  ];
  const firstProjected = months.findIndex((m) => m.projected);
  const due = (x: PotState, m: PlanMonth) => x.due === m.month;
  const fullHere = (x: PotState, m: PlanMonth) => x.full === m.month;

  const cell = (x: PotState, m: PlanMonth) => {
    const v = m.balance[x.key] ?? 0;
    const put = m.put[x.key] ?? 0;
    const was = months[months.indexOf(m) - 1]?.balance[x.key] ?? 0;
    const after = x.kind === "goal" && was >= x.target;
    const empty = !v && !put;
    return (
      <td key={m.month} className={"num sv-c " + (after || empty ? "sv-after" : stepOf(v, x.target)) + (m.projected ? " sv-proj" : "") + (due(x, m) ? " sv-due" : "")}>
        {after ? (
          ""
        ) : empty ? (
          <span className="sv-c-v sv-nil">–</span>
        ) : (
          <>
            <span className="sv-c-v">{fig(v)}</span>
            <span className="sv-c-put">{put ? `+${fig(put)}` : fullHere(x, m) ? "" : "+0"}</span>
            {fullHere(x, m) && <span className="sv-c-full">Full</span>}
          </>
        )}
      </td>
    );
  };

  const fullAt = (x: PotState) =>
    x.kind === "set-aside" && x.short > 0 ? <span className="sv-neg">Short {fig(x.short)}</span> : x.full ? <span className={x.fullProjected ? "sv-proj" : ""}>{monYear(x.full)}</span> : <span className="sv-neg">Not at this pace</span>;

  return (
    <div className="sv-sched">
      <section>
        <header className="bs-head">
          <h2>The months ahead</h2>
          <span className="bs-head-fig num">{p.pace != null ? <>At your pace: {fig(p.pace)} a month left in UOB</> : "No bank statement yet"}</span>
        </header>
        <div className="sv-wide">
          <table className="bs-table sv-cal">
            <thead>
              {firstProjected >= 0 && (
                <tr className="sv-band">
                  <th colSpan={2 + Math.max(0, firstProjected)} />
                  <th colSpan={months.length - firstProjected} className="sv-band-proj">
                    At your pace
                  </th>
                  <th />
                </tr>
              )}
              <tr>
                <th />
                <th className="num">Wanted</th>
                {months.map((m) => (
                  <th key={m.month} className={"num" + (m.projected ? " sv-proj" : "")}>
                    {mon(m.month)}
                    {m.month.endsWith("-01") || m === months[0] ? <small>{m.month.slice(0, 4)}</small> : <small>&nbsp;</small>}
                  </th>
                ))}
                <th className="num">Full</th>
              </tr>
            </thead>
            <tbody>
              <tr className="sv-left">
                <th scope="row">Left in UOB</th>
                <td />
                {months.map((m) => (
                  <td key={m.month} className={"num" + (m.projected ? " sv-proj" : "") + (m.left < 0 ? " sv-neg" : "")}>
                    {m.left < 0 ? "−" : ""}
                    {fig(m.left)}
                  </td>
                ))}
                <td />
              </tr>
              {groups.map(([name, xs]) => (
                <Fragment key={name}>
                  <tr className="sv-grp">
                    <th colSpan={months.length + 3}>{name}</th>
                  </tr>
                  {xs.map((x) => (
                    <tr key={x.key} className="sv-pot">
                      <th scope="row">{x.name}</th>
                      <td className="num sv-want">
                        {fig(x.target)}
                        {x.due && <small>by {mon(x.due)}</small>}
                      </td>
                      {months.map((m) => cell(x, m))}
                      <td className="num sv-fullat">{fullAt(x)}</td>
                    </tr>
                  ))}
                </Fragment>
              ))}
              <tr className="sv-rest">
                <th scope="row">Not set aside</th>
                <td />
                {months.map((m) => (
                  <td key={m.month} className={"num" + (m.projected ? " sv-proj" : "")}>
                    {fig(m.rest)}
                  </td>
                ))}
                <td />
              </tr>
            </tbody>
          </table>
        </div>
        <Turned p={p} />
        <div className="bs-days-key sv-steps">
          <span className="bs-days-scale">
            <span className="bs-days-step">
              <span className="bs-dcell b1" /> Under a quarter
            </span>
            <span className="bs-days-step">
              <span className="bs-dcell b2" /> Under half
            </span>
            <span className="bs-days-step">
              <span className="bs-dcell b3" /> Under full
            </span>
            <span className="bs-days-step">
              <span className="bs-dcell b4" /> Full
            </span>
          </span>
          <span>
            <i>Italic</i>: at your pace
          </span>
        </div>
      </section>
      <div className="sv-two">
        <Kept p={p} />
        <Bank p={p} />
      </div>
    </div>
  );
}

/** On a phone: months down, pots across, what's in each at the month's end. */
function Turned({ p }: { p: Plan }) {
  const xs = [...setAsides(p), ...goals(p)];
  const short: Record<string, string> = { holiday: "Holiday", family: "Family", vacuum: "Vacuum", washer: "Washer" };
  return (
    <table className="bs-table sv-cal sv-turned">
      <thead>
        <tr>
          <th />
          {xs.map((x) => (
            <th key={x.key} className="num">
              {short[x.key] ?? x.name}
              <small>{fig(x.target)}</small>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {p.schedule.map((m, i) => (
          <tr key={m.month}>
            <th scope="row" className={m.projected ? "sv-proj" : ""}>
              {mon(m.month)}
              {i === 0 || m.month.endsWith("-01") ? <small>{m.month.slice(0, 4)}</small> : null}
            </th>
            {xs.map((x) => {
              const v = m.balance[x.key] ?? 0;
              const was = p.schedule[i - 1]?.balance[x.key] ?? 0;
              const after = x.kind === "goal" && was >= x.target;
              const empty = !v && !m.put[x.key];
              return (
                <td key={x.key} className={"num sv-c " + (after || empty ? "sv-after" : stepOf(v, x.target)) + (m.projected ? " sv-proj" : "") + (x.due === m.month ? " sv-due" : "")}>
                  {after ? "" : empty ? <span className="sv-c-v sv-nil">–</span> : fig(v)}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
