// The Ledger · Guide: how to read each page, on his own figures. Each part is a specimen cut from
// the page (the page's own components, with numbered marks) beside short notes. Explanations
// live here rather than on the pages (Eldon, 2026-12-02).

import type { ReactNode } from "react";
import type { Ledger, Txn } from "../data.ts";
import { askSlip, chargeSlip, leftView } from "../../../server/bot-text.ts";
import { dayDate } from "../format.ts";
import { Ticker } from "./Ticker.tsx";
import { Choices, span } from "./Listing.tsx";
import { Limits } from "./Limits.tsx";
import { Markets } from "./Markets.tsx";
import { Row } from "./Register.tsx";
import { Result } from "./Statements.tsx";
import { Marked, Mk } from "./marks.tsx";
import { capped, dayOf, fig, readDay, readLine, shownMonths, tracked } from "./util.ts";

const PARTS: [string, string][] = [
  ["strip", "The strip"],
  ["listing", "Awaiting listing"],
  ["limits", "Limits"],
  ["markets", "Markets"],
  ["register", "Register"],
  ["add", "Adding a payment"],
  ["statements", "Statements"],
  ["bot", "The bot"],
  ["words", "Words"],
];

type Note = { n?: number; term?: ReactNode; text: ReactNode; wide?: boolean };

function Notes({ items }: { items: Note[] }) {
  return (
    <ol className="bs-notes">
      {items.map((x, i) => (
        <li key={i} className={x.wide ? "bs-wide-only" : undefined}>
          <span className="bs-note-n">{x.n ? <Mk n={x.n} /> : "–"}</span>
          <span>
            {x.term ? <b>{x.term} </b> : null}
            {x.text}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Part({ id, title, spec, children }: { id: string; title: string; spec?: ReactNode; children: ReactNode }) {
  return (
    <section className="bs-guide-part" id={`guide-${id}`}>
      <header className="bs-head">
        <h2>{title}</h2>
      </header>
      <div className={"bs-guide-body" + (spec ? "" : " solo")}>
        {spec ? <div className="bs-guide-spec">{spec}</div> : null}
        <div className="bs-guide-notes">{children}</div>
      </div>
    </section>
  );
}

/** A cutting from the page: inert, numbered where marks says. */
function Spec({ caption, marks = {}, className = "", children }: { caption: string; marks?: Record<string, number>; className?: string; children: ReactNode }) {
  return (
    <figure className={"bs-spec " + className}>
      <figcaption>{caption}</figcaption>
      <div inert>
        <Marked marks={marks}>{children}</Marked>
      </div>
    </figure>
  );
}

const K = ({ children }: { children: ReactNode }) => <kbd className="bs-k">{children}</kbd>;
const noop = () => {};

export function Guide({ l, today }: { l: Ledger; today: string }) {
  const cats = l.categories;
  const nameOf = (k: string | null | undefined) => cats.find((c) => c.key === k)?.name ?? "";
  const { day, days } = dayOf(l, today);
  const waiting = l.queue.reduce((a, p) => a + p.n, 0);
  const lead = capped(cats)[0];
  const others = tracked(cats);

  // Awaiting listing: a payee with one guess, and one whose guesses split, shown as mixed
  const one = l.queue.find((p) => !p.mixed && p.guesses.length === 1 && p.n > 1) ?? l.queue.find((p) => !p.mixed);
  const split = l.queue.find((p) => p !== one && (p.mixed || p.guesses.length > 1));

  // The Register: recent charges of each kind
  const recent = [...shownMonths(l)].reverse().flatMap((m) => l.monthTxns(m.month));
  // Each kind a different charge, so no row shows twice
  const used = new Set<number>();
  const pick = (f: (t: Txn) => boolean) => {
    const t = recent.find((x) => !used.has(x.id) && f(x));
    if (t) used.add(t.id);
    return t;
  };
  const download = (t: Txn) => t.sources.some((s) => s.source.endsWith("-download"));
  const fromStatement = pick((t) => !!t.category && t.status === "posted" && t.sources.some((s) => s.page != null)) ?? pick((t) => !!t.category && t.status === "posted" && download(t));
  const guessed = pick((t) => !t.category && !!t.guess && t.status !== "pending") ?? pick((t) => !t.category && !!t.guess);
  const pending = pick((t) => t.status === "pending" && t !== guessed);
  const refund = pick((t) => t.amount != null && t.amount > 0 && !!t.category) ?? pick((t) => t.amount != null && t.amount > 0);
  const logged: Txn = pick((t) => t.status === "logged") ?? {
    id: -1, date: today, posted: null, amount: -1250, foreign_currency: null, foreign_amount: null,
    payee: "chicken rice", name: "chicken rice", kind: "spend", category: lead?.key ?? null, category_by: "eldon",
    guess: null, status: "logged", account: "wallet", sources: [{ source: "bot", import_id: null, page: null, file: false }],
  };
  const regRows: [Txn | undefined, Record<string, number>][] = [
    [fromStatement, { cat: 1, src: 2 }],
    [guessed, { cat: 3 }],
    [pending, { pending: 4 }],
    [logged, { src: 5, remove: 6 }],
    [refund, { amount: 7 }],
  ];

  // The bot: its own slips, from its own code
  const now = l.months.find((m) => m.month === l.thisMonth);
  const leadSpent = now?.spending.find((s) => s.category === lead?.key);
  const charge = recent.find((t) => t.category === lead?.key && t.status !== "logged" && t.amount != null && t.amount < 0);
  const slipOf = (t: Txn) => ({ payee: t.name, amount: t.amount == null ? `${t.foreign_currency} ${fig(t.foreign_amount ?? 0, true)}` : fig(-t.amount, true), date: t.date });
  const spentOf = (cat: string | null, add = 0) => {
    const s = l.months.find((m) => charge && m.month === charge.date.slice(0, 7))?.spending.find((x) => x.category === cat) ?? leadSpent;
    return s ? { ...s, spent: s.spent + add, left: s.left == null ? null : s.left - add } : null;
  };
  const chargeAfter = charge ? spentOf(charge.category) : null;
  const loggedAfter = leadSpent ? { ...leadSpent, spent: leadSpent.spent + 1250, left: leadSpent.left == null ? null : leadSpent.left - 1250 } : null;
  const askOrder = guessed?.guess ? [guessed.guess, ...cats.map((c) => c.key).filter((k) => k !== guessed.guess)] : cats.map((c) => c.key);
  const askRows: string[][] = [];
  for (let i = 0; i < askOrder.length; i += 3) askRows.push(askOrder.slice(i, i + 3).map(nameOf));

  // Adding: what the line and the day read as
  const typed = ["12.50 chicken rice", "4.20 kopi cash", "lunch 8"].map((t) => {
    const r = readLine(t);
    return [t, r && !("error" in r) ? `${fig(r.amount, true)} · ${r.payee} · ${r.account === "cash" ? "Cash" : "PayLah"}` : ""];
  });
  const days_ = ["", "yesterday", "fri", "24 nov", "24/11"].map((t) => [t, readDay(t, today)] as const);

  // The latest upload, and what Claude made of its new charges
  const last = l.imports[0];
  const fromLast = last ? recent.filter((t) => t.sources.some((s) => s.import_id === last.id)) : [];

  return (
    <div className="bs-guide">
      <header className="bs-head">
        <h2>Guide</h2>
        <span className="bs-head-fig">How to read the Ledger</span>
      </header>
      <nav className="bs-filters bs-guide-toc" aria-label="Parts">
        {PARTS.map(([id, name]) => (
          <a key={id} href={`#guide/${id}`}>
            {name}
          </a>
        ))}
      </nav>

      <Part
        id="strip"
        title="The strip"
        spec={
          <Spec caption="Under the masthead" marks={{ code: 3, spent: 4, left: 5 }}>
            <div className="bs-guide-ears">
              <div className="bs-ear">
                <b className="num">
                  Day {day}
                  <Mk n={1} />
                </b>
                <span>of {days}</span>
              </div>
              <div className="bs-ear bs-ear-r">
                <b className="num">
                  {waiting || "None"}
                  <Mk n={2} />
                </b>
                <span>awaiting listing</span>
              </div>
            </div>
            <Ticker l={l} />
          </Spec>
        }
      >
        <Notes
          items={[
            { n: 1, text: "The day of the month, of its days." },
            { n: 2, text: "Charges waiting to be sorted. Tap to go to them." },
            { n: 3, text: `${capped(cats).map((c) => c.name).join(", ")}: the categories with a limit.` },
            { n: 4, text: "Spent this month: sorted charges only." },
            { n: 5, text: "Left under the limit, or over it in red." },
          ]}
        />
      </Part>

      <Part
        id="listing"
        title="Awaiting listing"
        spec={
          <Spec caption="From the front page" className="bs-spec-listing" marks={{ guess: 5, mixed: 6 }}>
            {one ? (
              <div className="bs-bar">
                <div className="bs-bar-what">
                  <b>{one.name}</b>
                  <span className="num">
                    {one.n} lines · {fig(one.total, true)}
                  </span>
                </div>
                <Choices cats={cats} guess={one.guesses[0]?.category ?? null} onPick={noop} mixed={false} onMixed={noop} />
              </div>
            ) : null}
            <div className="bs-lrow bs-lcols">
              <span>Payee</span>
              <span className="r">Lines</span>
              <span className="r">$</span>
              <span className="bs-dates">Dates</span>
              <span>Claude</span>
            </div>
            {one ? (
              <div className="bs-item on">
                <div className="bs-lrow">
                  <span className="bs-name">
                    {one.name}
                    <Mk n={1} />
                  </span>
                  <span className="r num">{one.n}</span>
                  <span className="r num">
                    {fig(one.total, true)}
                    <Mk n={2} />
                  </span>
                  <span className="bs-dates">
                    {span(one)}
                    <Mk n={3} />
                  </span>
                  <span className="bs-guess">
                    {nameOf(one.guesses[0]?.category)}
                    <Mk n={4} />
                  </span>
                </div>
              </div>
            ) : null}
            {split ? (
              <>
                <div className="bs-item">
                  <div className="bs-lrow">
                    <span className="bs-name">{split.name}</span>
                    <span className="r num">{split.n}</span>
                    <span className="r num">{fig(split.total, true)}</span>
                    <span className="bs-dates">{span(split)}</span>
                    <span className="bs-guess">
                      <span className="bs-wide">{split.guesses.slice(0, 2).map((x) => `${nameOf(x.category)} ${x.n}`).join(" · ")}</span>
                      <span className="bs-narrow">Mixed</span>
                      <Mk n={7} />
                    </span>
                  </div>
                </div>
                <div className="bs-spec-gap">… marked mixed:</div>
                <div className="bs-lrow bs-mixhead">
                  <span className="bs-name">
                    {split.name} <i className="bs-mixed">mixed</i>
                    <Mk n={8} />
                  </span>
                  <span className="r num">{split.n}</span>
                  <span className="r num">{fig(split.total, true)}</span>
                  <span className="bs-mixacts">
                    <span className="bs-link">
                      <kbd>a</kbd> Claude's {split.charges.filter((c) => c.guess).length}
                      <Mk n={9} />
                    </span>
                    <span className="bs-link">
                      <kbd>m</kbd> One answer
                      <Mk n={10} />
                    </span>
                  </span>
                </div>
                {split.charges.slice(0, 2).map((c) => (
                  <div key={c.id} className="bs-item bs-line">
                    <div className="bs-lrow">
                      <span className="bs-name bs-day">{dayDate(c.date)}</span>
                      <span className="r num" />
                      <span className="r num">{c.amount == null ? `${c.foreign_currency} ${fig(c.foreign_amount ?? 0, true)}` : fig(c.amount, true)}</span>
                      <span className="bs-dates" />
                      <span className="bs-guess">{nameOf(c.guess)}</span>
                    </div>
                  </div>
                ))}
              </>
            ) : null}
          </Spec>
        }
      >
        <Notes
          items={[
            { n: 1, text: "The payee, as you'd say it. Hover for UOB's own words." },
            { n: 2, text: "Its charges waiting, and their total." },
            { n: 3, text: "The months they're from.", wide: true },
            { n: 4, text: "Claude's guess." },
            { n: 5, text: "Claude's answer, for every line: tap it, or ↵. Or pick another." },
            { n: 6, text: "Mixed: a payee that's more than one thing, like Grab's rides and food." },
            { n: 7, text: "Two guesses: Claude thinks it's mixed, and its answer marks it so." },
            { n: 8, text: "A mixed payee is sorted line by line, each with Claude's guess." },
            { n: 9, text: "Takes Claude's guess for each line." },
            { n: 10, text: "Back to one answer for the payee." },
            { text: "Listing a payee files its later charges too." },
            { text: "On the phone, tap a row: its answers open under it, Claude's first." },
          ]}
        />
        <table className="bs-table bs-keys">
          <caption>Keys</caption>
          <tbody>
            <tr><th><K>j</K> <K>k</K> or <K>↓</K> <K>↑</K></th><td>Move</td></tr>
            <tr><th><K>↵</K></th><td>Claude's guess</td></tr>
            <tr><th><K>1</K>–<K>{cats.length}</K></th><td>{cats.map((c) => c.name).join(", ")}</td></tr>
            <tr><th><K>m</K></th><td>Mixed, or one answer again</td></tr>
            <tr><th><K>a</K></th><td>Claude's guesses, line by line</td></tr>
            <tr><th><K>u</K></th><td>Undo the last</td></tr>
          </tbody>
        </table>
      </Part>

      {lead ? (
        <Part
          id="limits"
          title="Limits"
          spec={
            <Spec caption="From the front page" marks={{ month: 1, wait: 2, avg: 3, limit: 4, now: 5, gauge: 6, left: 7 }}>
              <Limits l={l} today={today} only={lead.key} />
            </Spec>
          }
        >
          <Notes
            items={[
              { n: 1, text: "The last three full months, sorted." },
              { n: 2, text: "+ unsorted: what Claude guesses is this category's, of what isn't sorted yet." },
              { n: 3, text: "Their average. Tap it to make it the limit: the average with Claude's guesses, up to the next $10." },
              { n: 4, text: "The limit. Type a figure; clear it for none." },
              { n: 5, text: "This month so far." },
              { n: 6, text: "The bar is what's spent; the tall mark, the limit; the dashed tick, where spending evenly through the month would be today. Red past the limit." },
              { n: 7, text: "Left under the limit, or over it in red." },
            ]}
          />
        </Part>
      ) : null}

      <Part
        id="markets"
        title="Markets"
        spec={
          <Spec caption="From the front page" marks={{ month: 1, now: 2, fig: 3, wait: 4, chg: 5, avg: 6, trend: 7, tracked: 8, unsorted: 9, total: 10 }}>
            <Markets l={l} go={noop} only={[lead?.key ?? "", others[0]?.key ?? ""]} />
          </Spec>
        }
      >
        <Notes
          items={[
            { n: 1, text: "A month. Tap it for that month's Register." },
            { n: 2, text: "This month, to date, in italics." },
            { n: 3, text: "Spending sorted into the category. Tap a figure for its charges." },
            { n: 4, text: "+ unsorted: what Claude guesses is this category's, of what isn't sorted yet." },
            {
              n: 5,
              text: (
                <>
                  The last full month on the one before: <span className="bs-chg up">▲</span> up, <span className="bs-chg down">▼</span> down. In grey italics while a quarter or more of either month is unsorted, so it may still move.
                </>
              ),
            },
            { n: 6, text: "The average of the last three full months.", wide: true },
            { n: 7, text: "The trend over the full months.", wide: true },
            { n: 8, text: `Tracked, no limit: the other ${others.length}.` },
            { n: 9, text: "Not sorted yet, all categories, and how many lines." },
            { n: 10, text: "Everything out in the month, sorted or not." },
            { text: "On the phone: the last two full months and this one." },
          ]}
        />
      </Part>

      <Part
        id="register"
        title="Register"
        spec={
          <Spec caption="From the Register">
            <section className="bs-rday">
              {regRows.map(([t, marks]) =>
                t ? (
                  <Marked key={t.id} marks={marks}>
                    <Row l={l} t={t} open={false} setOpen={noop} />
                  </Marked>
                ) : null,
              )}
            </section>
          </Spec>
        }
      >
        <Notes
          items={[
            { n: 1, text: `The category. Tap to change it: 1–${cats.length}, or Esc to close.` },
            { n: 2, text: "Where it was seen. “Statement p.3” opens the statement at that page." },
            { n: 3, text: "With a “?”: not sorted yet; Claude's guess. Tap to sort it." },
            { n: 4, text: "Seen on UOB's text; the statement isn't in yet." },
            { n: 5, text: "Logged on the bot, with how it was paid." },
            { n: 6, text: "For what was logged or added. Tap twice." },
            { n: 7, text: "cr: money back." },
            { term: "Seen on:", text: "Statement · Text, UOB's text shared to the bot · Bot · Added, on this page. A charge seen twice counts once, and lists both." },
          ]}
        />
      </Part>

      <Part
        id="add"
        title="Adding a payment"
        spec={
          <figure className="bs-spec">
            <figcaption>Typed, and read as</figcaption>
            <table className="bs-table bs-typed">
              <tbody>
                {typed.map(([t, r]) => (
                  <tr key={t}>
                    <th>{t}</th>
                    <td className="num">{r}</td>
                  </tr>
                ))}
                <tr className="bs-typed-gap">
                  <th colSpan={2}>Day</th>
                </tr>
                {days_.map(([t, d]) => (
                  <tr key={t}>
                    <th>{t || <i className="bs-muted">blank</i>}</th>
                    <td className="num">{d ? dayDate(d) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </figure>
        }
      >
        <Notes
          items={[
            { text: "For what UOB's texts don't cover: PayLah and cash." },
            { text: "PayLah, unless the line says cash." },
            { text: "The day in words; never after today." },
            { text: `Category ${"1–" + cats.length}, or 0 for Later: it waits in Awaiting listing.` },
            { text: "+ Add, in the tabs, goes straight to it. The bot takes the same lines." },
          ]}
        />
      </Part>

      <Part
        id="statements"
        title="Statements"
        spec={
          last ? (
            <Spec caption="An upload's result" marks={{ new: 1, matched: 2, known: 3, sorted: 4 }}>
              <Result
                u={{
                  n: 0,
                  name: last.name ?? last.account,
                  state: "done",
                  r: {
                    id: last.id, kind: last.source === "bank-download" ? "bank" : "card", lines: last.added + last.matched + last.known, stray: 0,
                    added: last.added, matched: last.matched, known: last.known,
                    sorted: fromLast.filter((t) => t.category_by === "claude").length, unsure: fromLast.filter((t) => !t.category).length, claude: null,
                  },
                }}
              />
            </Spec>
          ) : undefined
        }
      >
        <Notes
          items={[
            { n: 1, text: "Charges not seen before." },
            { n: 2, text: "Lines that met a charge already in from UOB's text or the bot. Counted once." },
            { n: 3, text: "Lines from an earlier upload. The same PDF twice adds nothing." },
            { n: 4, text: "Claude sorts the new ones. What it's unsure of waits in Awaiting listing." },
            { text: "UOB's Account Statement Details, card or bank, as PDFs. Drop them anywhere on the page." },
            { text: "The PDF is kept: open it from the list, or from a charge's “Statement p.3”." },
            { text: "“Not kept”: uploaded before PDFs were kept. Upload it again to link its charges." },
          ]}
        />
      </Part>

      <Part
        id="bot"
        title="The bot"
        spec={
          <figure className="bs-spec bs-tg">
            <figcaption>On Telegram</figcaption>
            {charge && chargeAfter ? (
              <Exchange n={1} sent="A UOB text, shared" html={chargeSlip(slipOf(charge), chargeAfter)} keys={[["Change"]]} />
            ) : null}
            {loggedAfter ? (
              <Exchange n={2} sent="12.50 chicken rice" html={chargeSlip({ payee: "chicken rice", amount: "12.50", date: today, via: "PAYLAH" }, loggedAfter)} keys={[["Change", "Undo"]]} />
            ) : null}
            {guessed ? <Exchange n={3} sent="A UOB text it can't place" html={askSlip(slipOf(guessed), nameOf(guessed.guess) || undefined)} keys={askRows} /> : null}
            {now ? <Exchange n={4} sent="/left" html={leftView(now.spending, "all", today)} /> : null}
          </figure>
        }
      >
        <Notes
          items={[
            { n: 1, text: "Share UOB's texts as they come. Each gets a slip: the charge, its category, and that category's month, with a bar filling toward the limit." },
            { n: 2, text: "Log what the texts don't cover: “12.50 chicken rice” is PayLah, “4.20 kopi cash” is cash." },
            { n: 3, text: "When neither your rules nor Claude can place a charge, it asks, Claude's guess first." },
            { n: 4, text: "What's left under each limit. “left food” for one." },
            { text: "Over a limit, it says so in bold above the slip: “Food: over by $15.00”." },
            { text: "Change re-sorts that charge; Undo takes back what you logged." },
            { text: "Statements go in on the Statements page, not the bot." },
          ]}
        />
      </Part>

      <Part id="words" title="Words">
        <dl className="bs-words">
          <dt>Listing</dt>
          <dd>Sorting a charge into a category.</dd>
          <dt>Lines</dt>
          <dd>Charges.</dd>
          <dt>Limits</dt>
          <dd>The caps on {capped(cats).map((c) => c.name).join(", ")}.</dd>
          <dt>Markets</dt>
          <dd>Spending by month and category.</dd>
          <dt>Register</dt>
          <dd>Every charge in a month, by day.</dd>
          <dt>Mixed</dt>
          <dd>A payee that's more than one thing.</dd>
          <dt>Tracked</dt>
          <dd>A category with no limit.</dd>
          <dt>Pending</dt>
          <dd>Seen on a text, not yet on a statement.</dd>
        </dl>
      </Part>
    </div>
  );
}

/** One message to the bot and its reply, as Telegram shows it. */
function Exchange({ n, sent, html, keys }: { n: number; sent: string; html: string; keys?: string[][] }) {
  return (
    <div className="bs-tg-x">
      <div className="bs-tg-sent">
        <Mk n={n} /> {sent}
      </div>
      <div className="bs-tg-msg" dangerouslySetInnerHTML={{ __html: html }} />
      {keys ? (
        <div className="bs-tg-keys">
          {keys.map((row, i) => (
            <div key={i}>
              {row.map((k) => (
                <span key={k}>{k}</span>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
