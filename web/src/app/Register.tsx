// The Ledger · Register: every charge in a month, by day: its category (tap to change), where it
// came from (the statement's page, UOB's text, the bot, or added here), and payments he adds.

import { useEffect, useState } from "react";
import type { Ledger, Txn } from "../data.ts";
import { SAVINGS, statementLink, unconfirmed } from "../data.ts";
import { dayDate, monthName } from "../format.ts";
import { Choices } from "./Listing.tsx";
import { AddEntry } from "./Add.tsx";
import { SOURCE, fig, shownMonths } from "./util.ts";
import { M } from "./marks.tsx";

export const UNSORTED = "unsorted";

/** The month the Register opens at: this month once it has some lines, else the last full month. */
export function defaultMonth(l: Ledger): string {
  const now = l.monthTxns(l.thisMonth).length;
  const full = shownMonths(l).filter((m) => m.month < l.thisMonth);
  return now >= 10 || !full.length ? l.thisMonth : full.at(-1)!.month;
}

function Sources({ t }: { t: Txn }) {
  // A statement first (with its page), then UOB's text, the bot, or added here; each once.
  const order = ["card-download", "bank-download", "card-text", "paynow-text", "bot", "page"];
  const seen = new Set<string>();
  const out: React.ReactNode[] = [];
  for (const s of [...t.sources].sort((a, b) => order.indexOf(a.source) - order.indexOf(b.source))) {
    const label = SOURCE[s.source] ?? s.source;
    const link = statementLink(s);
    const text = label === "Statement" && s.page ? `${label} p.${s.page}` : label;
    if (seen.has(text)) continue;
    // What he logged says how he paid
    const via = (s.source === "bot" || s.source === "page") && t.status === "logged" ? (t.account === "cash" ? ", cash" : ", PayLah") : "";
    seen.add(text);
    out.push(
      link ? (
        <a key={text} href={link} target="_blank" rel="noopener">
          {text}
        </a>
      ) : (
        <span key={text}>
          {text}
          {via}
        </span>
      ),
    );
  }
  return (
    <span className="bs-src">
      {out.map((x, i) => [i ? <span key={`d${i}`} className="bs-src-dot"> · </span> : null, x])}
      <M at="src" />
    </span>
  );
}

/** Which pot a charge from savings came out of: the goals' pool, a set-aside, or a goal it bought. */
function PotChoices({ l, t }: { l: Ledger; t: Txn }) {
  const pick = (pot: number | null) => l.sortCharge(t.id, SAVINGS, pot);
  const sets = l.pots.filter((p) => p.kind === "set-aside");
  const goals = l.pots.filter((p) => p.kind === "goal" && (!p.bought || p.id === t.pot_id));
  return (
    <div className="bs-choices bs-pots" onClick={(e) => e.stopPropagation()}>
      <span className="bs-pots-q">Paid from</span>
      <button className={"bs-choice" + (t.pot_id == null ? " guess" : "")} onClick={() => pick(null)}>
        The pool
      </button>
      {sets.map((p) => (
        <button key={p.id} className={"bs-choice" + (t.pot_id === p.id ? " guess" : "")} onClick={() => pick(p.id)}>
          {p.name}
        </button>
      ))}
      {goals.map((p) => (
        <button key={p.id} className={"bs-choice" + (t.pot_id === p.id ? " guess" : "")} onClick={() => pick(p.id)} title="Bought it: the pool pays, and it comes off the list">
          Bought: {p.name}
        </button>
      ))}
    </div>
  );
}

/** What paid, for a charge from savings: "The pool", "Holiday", or the goal it bought ("Wet vacuum"). */
export function potLabel(l: Ledger, t: Txn): string {
  const p = l.pots.find((x) => x.id === t.pot_id);
  return !p ? "The pool" : p.name;
}

/** shown: drawn open for the Guide's shots, without taking keys. */
export function Row({ l, t, open, setOpen, shown = false }: { l: Ledger; t: Txn; open: boolean; setOpen: (id: number | null) => void; shown?: boolean }) {
  const [sure, setSure] = useState(false);
  const nameOf = (k: string | null) => l.categories.find((c) => c.key === k)?.name ?? "";
  // While its categories are open: 1–7 pick one, Esc closes.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === "INPUT" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") setOpen(null);
      else if (/^[1-9]$/.test(e.key) && l.categories[Number(e.key) - 1]) {
        const c = l.categories[Number(e.key) - 1]!.key;
        // The same category confirms one Claude filed unsure
        if (c !== t.category || unconfirmed(t)) l.sortCharge(t.id, c);
        // From savings stays open, to say which pot paid
        if (c !== SAVINGS) setOpen(null);
      } else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });
  const amount = t.amount == null ? `${t.foreign_currency} ${fig(t.foreign_amount ?? 0, true)}` : (t.amount > 0 ? "cr " : "") + fig(t.amount, true);
  return (
    <div className={"bs-rrow-wrap" + (open || shown ? " on" : "")}>
      <div className={"bs-rrow" + (t.category ? "" : " unsorted")}>
        <span className="bs-rname" title={t.payee}>
          {t.name}
          {t.status === "pending" ? (
            <small className="bs-pending">
              {" "}
              pending
              <M at="pending" />
            </small>
          ) : null}
        </span>
        <button className="bs-rcat" onClick={() => setOpen(open ? null : t.id)} aria-expanded={open}>
          {t.category ? (
            <>
              <span className={"bs-rcat-name" + (unconfirmed(t) ? " un" : "")}>{nameOf(t.category)}</span>
              {t.category === SAVINGS ? (
                <small className="bs-rcat-pot" title={l.pots.find((x) => x.id === t.pot_id)?.kind === "goal" ? `Bought: ${potLabel(l, t)}` : `Paid from ${potLabel(l, t).replace("The pool", "the pool")}`}>
                  {potLabel(l, t)}
                </small>
              ) : null}
            </>
          ) : t.guess ? (
            <i>{nameOf(t.guess)}?</i>
          ) : (
            <i>Unsorted</i>
          )}
          <M at="cat" />
        </button>
        <span className="bs-rsrc">
          <Sources t={t} />
          {t.status === "logged" ? (
            <button className={"bs-link bs-rx" + (sure ? " bs-sure" : "")} onClick={() => (sure ? void l.removeEntry(t.id) : setSure(true))} onBlur={() => setSure(false)}>
              {sure ? "Sure?" : "Remove"}
            </button>
          ) : null}
          <M at="remove" />
        </span>
        <span className="num bs-ramt">
          {amount}
          <M at="amount" />
        </span>
      </div>
      {open || shown ? (
        <>
          <Choices
            cats={l.categories}
            guess={t.category ?? t.guess}
            onPick={(c) => {
              if (c !== t.category || unconfirmed(t)) l.sortCharge(t.id, c);
              if (c !== SAVINGS) setOpen(null);
            }}
            mixed
          />
          {t.category === SAVINGS ? <PotChoices l={l} t={t} /> : null}
        </>
      ) : null}
    </div>
  );
}

export function Register({ l, month, cat, go, addFocus }: { l: Ledger; month: string; cat: string | null; go: (month: string, cat: string | null) => void; addFocus: number }) {
  const [open, setOpen] = useState<number | null>(null);
  const months = [...shownMonths(l)].reverse();
  const all = l.monthTxns(month);
  // The open row stays while it's open, though its category no longer matches: moved to From
  // savings, it stays to say which pot paid.
  const txns = cat === UNSORTED ? all.filter((t) => !t.category || t.id === open) : cat ? all.filter((t) => t.category === cat || t.id === open) : all;
  const days = new Map<string, Txn[]>();
  for (const t of txns) days.set(t.date, [...(days.get(t.date) ?? []), t]);
  const sum = (ts: Txn[]) => ts.reduce((a, t) => a + (t.amount == null ? 0 : -t.amount), 0);
  const filters: [string | null, string, Txn[]][] = [
    [null, "All", all],
    ...l.categories.map((c) => [c.key, c.name, all.filter((t) => t.category === c.key)] as [string, string, Txn[]]),
    [UNSORTED, "Unsorted", all.filter((t) => !t.category)],
  ];
  const nameOf = (k: string | null) => (k === UNSORTED ? "unsorted" : (l.categories.find((c) => c.key === k)?.name.toLowerCase() ?? ""));

  return (
    <div className="bs-reg">
      <header className="bs-head">
        <h2>
          Register · {monthName(month)}
          {cat ? <span className="bs-head-cat">, {nameOf(cat)}</span> : null}
        </h2>
        <span className="bs-head-fig num">
          {txns.length} {txns.length === 1 ? "line" : "lines"} · ${fig(sum(txns), true)}
        </span>
      </header>
      <nav className="bs-filters bs-reg-months" aria-label="Month">
        {months.map((m) => (
          <button key={m.month} className={month === m.month ? "on" : ""} onClick={() => go(m.month, cat)}>
            {monthName(m.month, true)}
          </button>
        ))}
      </nav>

      <div className="bs-reg-grid">
        <aside className="bs-reg-side">
          <AddEntry
            l={l}
            focus={addFocus}
            onAdded={(date, c) => {
              // Show what was added: its month, and no filter that hides it.
              const m = date.slice(0, 7);
              if (m !== month || (cat && cat !== (c ?? UNSORTED))) go(m, null);
            }}
          />
          <table className="bs-table bs-reg-sum">
            <thead>
              <tr>
                <th>{monthName(month, true)}</th>
                <th className="num">Lines</th>
                <th className="num">$</th>
              </tr>
            </thead>
            <tbody>
              {filters.map(([k, n, ts]) => (
                <tr key={n} className={(cat === k ? "on" : "") + (k === null ? " bs-sum-all" : k === UNSORTED ? " bs-sum-un" : "")}>
                  <th scope="row">
                    <button onClick={() => go(month, k)}>{n}</button>
                  </th>
                  <td className="num">{ts.length || "–"}</td>
                  <td className="num">{ts.length ? fig(sum(ts), true) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </aside>

        <div className="bs-reg-main">
          <nav className="bs-filters bs-reg-cats" aria-label="Category">
            {filters.map(([k, n]) => (
              <button key={n} className={cat === k ? "on" : ""} onClick={() => go(month, k)}>
                {n}
              </button>
            ))}
          </nav>
          {txns.length ? (
            [...days].map(([d, ts]) => (
              <section key={d} className="bs-rday">
                <h4>
                  <span>{dayDate(d)}</span>
                  <span className="num">{fig(sum(ts), true)}</span>
                </h4>
                {ts.map((t) => (
                  <Row key={t.id} l={l} t={t} open={open === t.id} setOpen={setOpen} />
                ))}
              </section>
            ))
          ) : (
            <p className="bs-empty">Nothing here.</p>
          )}
        </div>
      </div>
    </div>
  );
}
