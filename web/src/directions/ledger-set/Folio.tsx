// E · a month's folio (C's register, in the book): every charge by day, its account in ink, or
// Claude's guess pencilled when it's still unposted. Filtered by account.

import type { Ledger, Txn } from "../../data.ts";
import { dayDate, monthName } from "../../format.ts";
import { Money } from "./parts.tsx";
import type { Open } from "./Abstract.tsx";
import { fig, short } from "./util.ts";

export function Folio({ l, open, setOpen }: { l: Ledger; open: NonNullable<Open>; setOpen: (o: Open) => void }) {
  const all = l.monthTxns(open.month);
  const txns = open.cat === "?" ? all.filter((t) => !t.category) : open.cat ? all.filter((t) => t.category === open.cat) : all;
  const days = new Map<string, Txn[]>();
  for (const t of txns) days.set(t.date, [...(days.get(t.date) ?? []), t]);
  const sum = txns.reduce((a, t) => a + (t.amount == null ? 0 : -t.amount), 0);
  const nameOf = (k: string | null) => l.categories.find((c) => c.key === k)?.name ?? "";
  const filters: [string | null, string][] = [[null, "All"], ...l.categories.map((c) => [c.key, short(c.key, c.name)] as [string, string]), ["?", "Unposted"]];
  return (
    <section className="folio" id="folio">
      <header className="page-head">
        <h2>
          {monthName(open.month)}
          {open.cat ? <span className="fo-cat">{open.cat === "?" ? "unposted" : nameOf(open.cat).toLowerCase()}</span> : null}
        </h2>
        <div className="page-sub">
          <span className="num">{txns.length}</span> <span className="printed">lines ·</span> <span className="num">${fig(sum, true)}</span>
        </div>
      </header>
      <nav className="fo-filters">
        {filters.map(([k, n]) => (
          <button key={n} className={open.cat === k ? "on" : ""} onClick={() => setOpen({ month: open.month, cat: k })}>
            {n}
          </button>
        ))}
      </nav>
      {txns.length ? (
        <div className="fo-cols">
          {[...days].map(([d, ts]) => (
            <div key={d} className="fo-day">
              <h4 className="printed">{dayDate(d)}</h4>
              {ts.map((t) => (
                <div key={t.id} className={"fo-row" + (t.category ? "" : " unposted")}>
                  <span className="fo-name" title={t.payee}>
                    {t.name}
                  </span>
                  <span className={"fo-acct " + (t.category ? "ink" : "pencil")}>{t.category ? short(t.category, nameOf(t.category)) : t.guess ? `${short(t.guess, nameOf(t.guess))}?` : "—"}</span>
                  <span className="fo-amt">
                    {t.amount == null ? (
                      <span className="num">{`${t.foreign_currency} ${fig(t.foreign_amount ?? 0, true)}`}</span>
                    ) : t.amount > 0 ? (
                      <span className="money ink cr">
                        <span className="d">cr {Math.floor(t.amount / 100).toLocaleString("en-SG")}</span>
                        <span className="c">{String(t.amount % 100).padStart(2, "0")}</span>
                      </span>
                    ) : (
                      <Money cents={-t.amount} hand="ink" />
                    )}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <p className="fo-empty">Nothing here.</p>
      )}
    </section>
  );
}
