// The Savings tab, as a paper's forward calendar (his pick, 2026-12-03, of three). Each pot is a
// row, each month a column: what's in it at the month's end, what went in, and a shade in four
// clear steps of how full it is (as the Steps table). Months from statements are set upright;
// months at his pace, in italic. On a phone the table turns: months down, pots across.

import "./savings.css";
import { fig } from "../util.ts";
import { M } from "../marks.tsx";
import { Bank, Kept } from "./parts.tsx";
import { Pots } from "./Pots.tsx";
import { goals, mon, monYear, setAsides, type Plan, type PlanMonth, type PotActions, type PotState } from "./plan.ts";

/** The step of how full: none, under a quarter, under half, under full, full. */
const stepOf = (c: number, target: number) => (c <= 0 ? "" : c >= target ? "b4" : c >= target / 2 ? "b3" : c >= target / 4 ? "b2" : "b1");

export function Schedule({ p, act }: { p: Plan; act: PotActions }) {
  return (
    <div className="sv-sched">
      <section>
        <header className="bs-head">
          <h2>The months ahead</h2>
          <span className="bs-head-fig num">{p.pace != null ? <>At your pace: {fig(p.pace)} a month left in the banks</> : "No bank statement yet"}</span>
        </header>
        <Calendar p={p} />
        <Turned p={p} />
        <StepsKey />
      </section>
      <div className="sv-two">
        <Kept p={p} />
        <Bank p={p} />
      </div>
      <Pots p={p} act={act} />
    </div>
  );
}

export function StepsKey() {
  return (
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
  );
}

/** "Both" or "All 3", for the goals together. */
export const allOf = (n: number) => (n === 2 ? "both" : `all ${n}`);

/** The wide calendar. cut: only the first so many months (the Guide's specimen). */
export function Calendar({ p, cut }: { p: Plan; cut?: number }) {
  const months = cut ? p.schedule.slice(0, cut) : p.schedule;
  const firstProjected = months.findIndex((m) => m.projected);
  const sets = setAsides(p);
  const gs = goals(p);
  const firstSet = sets[0];
  const firstGoal = gs[0];
  const toBuy = gs.filter((g) => !g.bought);
  const span = months.length + 3;

  const setCell = (x: PotState, m: PlanMonth, i: number) => {
    const v = m.balance[x.key] ?? 0;
    const put = m.put[x.key] ?? 0;
    const full = x.full === m.month;
    const due = x.due === m.month;
    return (
      <td key={m.month} className={"num sv-c " + (!v && !put ? "sv-after" : stepOf(v, x.target)) + (m.projected ? " sv-proj" : "") + (due ? " sv-due" : "")}>
        {!v && !put ? (
          <span className="sv-c-v sv-nil">–</span>
        ) : (
          <>
            <span className="sv-c-v">{fig(v)}</span>
            <span className="sv-c-put">{put ? `+${fig(put)}` : full ? "" : "+0"}</span>
            {m.spent[x.key] ? <span className="sv-c-put sv-c-out">−{fig(m.spent[x.key]!)} paid</span> : null}
            {full && <span className="sv-c-full">Full</span>}
          </>
        )}
        <M at="cell" when={x === firstSet && i === 0} />
        <M at="due" when={x === firstSet && due} />
      </td>
    );
  };

  const poolCell = (m: PlanMonth) => {
    const full = p.pool.all === m.month;
    return (
      <td key={m.month} className={"num sv-c " + (!m.pool && !m.toPool && !m.fromPool ? "sv-after" : stepOf(m.pool, m.poolCap)) + (m.projected ? " sv-proj" : "")}>
        {!m.pool && !m.toPool && !m.fromPool ? (
          <span className="sv-c-v sv-nil">–</span>
        ) : (
          <>
            <span className={"sv-c-v" + (m.pool < 0 ? " sv-neg" : "")}>
              {m.pool < 0 ? "−" : ""}
              {fig(m.pool)}
            </span>
            <span className="sv-c-put">{m.toPool ? `+${fig(m.toPool)}` : full || m.pool >= m.poolCap ? "" : "+0"}</span>
            {m.fromPool ? <span className="sv-c-put sv-c-out">−{fig(m.fromPool)} paid</span> : null}
            {full && <span className="sv-c-full">All ready</span>}
          </>
        )}
      </td>
    );
  };

  /** A goal's month: blank until the pool covers it; "Ready" the first month it does, shaded after.
   *  "Bought" the month a charge from savings bought it, and nothing after. */
  const goalCell = (x: PotState, m: PlanMonth, i: number) => {
    if (x.bought && x.bought <= m.month)
      return (
        <td key={m.month} className={"num sv-c sv-goal " + (x.bought === m.month ? "b4" : "sv-gone") + (m.projected ? " sv-proj" : "")}>
          {x.bought === m.month ? <span className="sv-c-full">Bought</span> : null}
        </td>
      );
    const ready = m.ready.includes(x.key);
    const first = ready && !months[i - 1]?.ready.includes(x.key);
    return (
      <td key={m.month} className={"num sv-c sv-goal " + (ready ? (first ? "b4" : "b1") : "sv-after") + (m.projected ? " sv-proj" : "")}>
        {first ? <span className="sv-c-full">Ready</span> : ready ? "" : <span className="sv-c-v sv-nil">–</span>}
        <M at="full" when={x === firstGoal && first} />
      </td>
    );
  };

  const readyAt = (x: PotState) =>
    x.bought ? (
      <span>Bought {monYear(x.bought)}</span>
    ) : x.kind === "set-aside" && x.short > 0 ? (
      <span className="sv-neg">Short {fig(x.short)}</span>
    ) : x.full ? (
      <span className={x.fullProjected ? "sv-proj" : ""}>{monYear(x.full)}</span>
    ) : (
      <span className="sv-neg">Not at this pace</span>
    );

  return (
    <div className="sv-wide">
      <table className="bs-table sv-cal">
        <thead>
          {firstProjected >= 0 && (
            <tr className="sv-band">
              <th colSpan={2 + Math.max(0, firstProjected)} />
              <th colSpan={months.length - firstProjected} className="sv-band-proj">
                At your pace
                <M at="pace" />
              </th>
              <th />
            </tr>
          )}
          <tr>
            <th />
            <th className="num">Wanted</th>
            {months.map((m, i) => (
              <th key={m.month} className={"num" + (m.projected ? " sv-proj" : "")}>
                {mon(m.month)}
                {m.month.endsWith("-01") || i === 0 ? <small>{m.month.slice(0, 4)}</small> : <small>&nbsp;</small>}
              </th>
            ))}
            <th className="num">Ready</th>
          </tr>
        </thead>
        <tbody>
          <tr className="sv-left">
            <th scope="row">
              Left in the banks
              <M at="left" />
            </th>
            <td />
            {months.map((m) => (
              <td key={m.month} className={"num" + (m.projected ? " sv-proj" : "") + (m.left < 0 ? " sv-neg" : "")}>
                {m.left < 0 ? "−" : ""}
                {fig(m.left)}
              </td>
            ))}
            <td />
          </tr>
          {sets.length > 0 && (
            <>
              <tr className="sv-grp">
                <th colSpan={span}>Set aside</th>
              </tr>
              {sets.map((x) => (
                <tr key={x.key} className="sv-pot">
                  <th scope="row">{x.name}</th>
                  <td className="num sv-want">
                    {fig(x.target)}
                    {x.due && <small>by {mon(x.due)}</small>}
                    <M at="want" when={x === firstSet} />
                  </td>
                  {months.map((m, i) => setCell(x, m, i))}
                  <td className="num sv-fullat">
                    {readyAt(x)}
                    <M at="fullat" when={x === firstSet} />
                  </td>
                </tr>
              ))}
            </>
          )}
          {gs.length > 0 && (
            <>
              <tr className="sv-grp">
                <th colSpan={span}>Saving for</th>
              </tr>
              <tr className="sv-pot sv-pool">
                <th scope="row">
                  Pool
                  <small>{toBuy.length > 1 ? `For ${allOf(toBuy.length)}` : toBuy.length === 1 && gs.length > 1 ? `For the ${toBuy[0]!.name.toLowerCase()}` : null}</small>
                  <M at="pool" />
                </th>
                <td className="num sv-want">{fig(p.pool.target)}</td>
                {months.map((m) => poolCell(m))}
                <td className="num sv-fullat">
                  {p.pool.all ? <span className={p.pool.allProjected ? "sv-proj" : ""}>{monYear(p.pool.all)}</span> : <span className="sv-neg">Not at this pace</span>}
                </td>
              </tr>
              {gs.map((x) => (
                <tr key={x.key} className="sv-pot sv-item">
                  <th scope="row">{x.name}</th>
                  <td className="num sv-want">{fig(x.target)}</td>
                  {months.map((m, i) => goalCell(x, m, i))}
                  <td className="num sv-fullat">{readyAt(x)}</td>
                </tr>
              ))}
            </>
          )}
          <tr className="sv-rest">
            <th scope="row">
              Not set aside
              <M at="rest" />
            </th>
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
  );
}

/** On a phone: months down; the set-asides and the pool across, then the goals ready that month. */
export function Turned({ p, cut }: { p: Plan; cut?: number }) {
  const sets = setAsides(p);
  const gs = goals(p);
  const toBuy = gs.filter((g) => !g.bought);
  const months = cut ? p.schedule.slice(0, cut) : p.schedule;
  const firstGoal = gs[0]?.key;
  return (
    <table className="bs-table sv-cal sv-turned">
      <thead>
        <tr>
          <th />
          {sets.map((x, j) => (
            <th key={x.key} className="num">
              {j === 0 && <M at="want" />}
              <span className="sv-turned-name">{x.name}</span>
              <small>{fig(x.target)}</small>
              {x.due ? <small>by {mon(x.due)}</small> : null}
            </th>
          ))}
          {gs.length > 0 && (
            <>
              <th className="num">
                <M at="pool" />
                <span className="sv-turned-name">Pool</span>
                <small>{fig(p.pool.target)}</small>
              </th>
              <th className="sv-turned-ready">Ready</th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {months.map((m, i) => {
          const fresh = gs.filter((g) => m.ready.includes(g.key) && !months[i - 1]?.ready.includes(g.key));
          const bought = gs.filter((g) => g.bought === m.month);
          return (
            <tr key={m.month}>
              <th scope="row" className={m.projected ? "sv-proj" : ""}>
                {mon(m.month)}
                {i === 0 || m.month.endsWith("-01") ? <small>{m.month.slice(0, 4)}</small> : null}
              </th>
              {sets.map((x, j) => {
                const v = m.balance[x.key] ?? 0;
                const empty = !v && !m.put[x.key];
                return (
                  <td key={x.key} className={"num sv-c " + (empty ? "sv-after" : stepOf(v, x.target)) + (m.projected ? " sv-proj" : "") + (x.due === m.month ? " sv-due" : "")}>
                    {empty ? <span className="sv-c-v sv-nil">–</span> : fig(v)}
                    {x.full === m.month && <span className="sv-c-full">Full</span>}
                    <M at="cell" when={j === 0 && i === 0} />
                    <M at="due" when={j === 0 && x.due === m.month} />
                  </td>
                );
              })}
              {gs.length > 0 && (
                <>
                  <td className={"num sv-c " + (!m.pool ? "sv-after" : stepOf(m.pool, m.poolCap)) + (m.projected ? " sv-proj" : "")}>
                    {!m.pool ? <span className="sv-c-v sv-nil">–</span> : (m.pool < 0 ? "−" : "") + fig(m.pool)}
                    {m.fromPool ? <span className="sv-c-put sv-c-out">−{fig(m.fromPool)}</span> : null}
                  </td>
                  <td className={"sv-turned-ready" + (m.projected ? " sv-proj" : "")}>
                    {bought.map((g) => (
                      <span key={g.key} className="sv-bought">
                        Bought: {g.name}
                      </span>
                    ))}
                    {p.pool.all === m.month && toBuy.length > 1 ? <b>All ready</b> : fresh.map((g) => <span key={g.key}>{g.name}</span>)}
                    <M at="full" when={fresh.some((g) => g.key === firstGoal)} />
                  </td>
                </>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
