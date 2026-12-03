// The Ledger · Guide: how-tos, step by step with shots of the page (2026-12-03), then how to read
// each page, on his own figures. Each part is a specimen cut from the page (the page's own
// components, with numbered marks) beside short notes. Explanations live here rather than on the
// pages (Eldon, 2026-12-02), Claude's filing among them.

import type { ReactNode } from "react";
import type { Ledger, Txn } from "../data.ts";
import { unconfirmed } from "../data.ts";
import { HOWTOS, HowTos } from "./HowTo.tsx";
import { MonthChart } from "./MonthChart.tsx";
import { askSlip, chargeSlip, leftView } from "../../../server/bot-text.ts";
import { dayDate } from "../format.ts";
import { Ticker } from "./Ticker.tsx";
import { Choices, filedOf, span } from "./Listing.tsx";
import { Limits } from "./Limits.tsx";
import { Markets } from "./Markets.tsx";
import { Row } from "./Register.tsx";
import { Result } from "./Statements.tsx";
import { Marked, Mk } from "./marks.tsx";
import { capped, dayOf, fig, readDay, readLine, shownMonths, tracked } from "./util.ts";
import { Calendar, StepsKey, Turned } from "./savings/Schedule.tsx";
import { usePlan } from "./savings/plan.ts";

const PARTS: [string, string][] = [
  ["strip", "The strip"],
  ["listing", "Unconfirmed"],
  ["limits", "Limits"],
  ["markets", "Markets"],
  ["category", "A category's page"],
  ["register", "Register"],
  ["add", "Adding a payment"],
  ["savings", "Savings"],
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

/** stacked: the specimen across the page, the notes under it (a wide table). */
function Part({ id, title, spec, stacked = false, children }: { id: string; title: string; spec?: ReactNode; stacked?: boolean; children: ReactNode }) {
  return (
    <section className="bs-guide-part" id={`guide-${id}`}>
      <header className="bs-head">
        <h2>{title}</h2>
      </header>
      <div className={"bs-guide-body" + (spec ? "" : " solo") + (stacked ? " stacked" : "")}>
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
  const { plan } = usePlan();
  const cats = l.categories;
  // Unconfirmed's answers: From savings is one charge at a time, on the Register
  const sortCats = cats.filter((c) => c.key !== "savings");
  const nameOf = (k: string | null | undefined) => cats.find((c) => c.key === k)?.name ?? "";
  const { day, days } = dayOf(l, today);
  const waiting = l.queue.reduce((a, p) => a + p.n, 0);
  const lead = capped(cats)[0];
  const others = tracked(cats);
  const anyUnsorted = l.months.some((m) => m.unsorted.n > 0);

  // Unconfirmed: a payee filed in one place, and one whose guesses split, shown as mixed
  const one = l.queue.find((p) => !p.mixed && p.guesses.length === 1 && p.n > 1) ?? l.queue.find((p) => !p.mixed);
  const split = l.queue.find((p) => p !== one && (p.mixed || p.guesses.length > 1));
  const oneSec = one ? l.queue.filter((p) => !p.mixed && filedOf(p) === filedOf(one)) : [];
  const oneSecN = oneSec.reduce((a, p) => a + p.n, 0);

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
  const guessed = pick((t) => unconfirmed(t) && t.status !== "pending") ?? pick((t) => unconfirmed(t));
  const pending = pick((t) => t.status === "pending" && t !== guessed);
  const refund = pick((t) => t.amount != null && t.amount > 0 && !!t.category) ?? pick((t) => t.amount != null && t.amount > 0);
  const logged: Txn = pick((t) => t.status === "logged") ?? {
    id: -1, date: today, posted: null, amount: -1250, foreign_currency: null, foreign_amount: null,
    payee: "chicken rice", name: "chicken rice", kind: "spend", category: lead?.key ?? null, category_by: "eldon",
    guess: null, status: "logged", pot_id: null, account: "wallet", sources: [{ source: "bot", import_id: null, page: null, file: false }],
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
        <span className="bs-head-fig">How to use the Ledger, and read it</span>
      </header>
      <nav className="bs-guide-toc" aria-label="Parts">
        <div className="bs-filters">
          <b className="bs-toc-head">How to</b>
          {HOWTOS.map(([id, name]) => (
            <a key={id} href={`#guide/${id}`}>
              {name}
            </a>
          ))}
        </div>
        <div className="bs-filters">
          <b className="bs-toc-head">Reading</b>
          {PARTS.map(([id, name]) => (
            <a key={id} href={`#guide/${id}`}>
              {name}
            </a>
          ))}
        </div>
      </nav>

      <HowTos l={l} today={today} plan={plan} />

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
                <span>unconfirmed</span>
              </div>
            </div>
            <Ticker l={l} />
          </Spec>
        }
      >
        <Notes
          items={[
            { n: 1, text: "The day of the month, of its days." },
            { n: 2, text: "Charges Claude filed without being sure, for you to confirm. Tap to go to them." },
            { n: 3, text: `${capped(cats).map((c) => c.name).join(", ")}: the categories with a limit. Tap one for its page.` },
            { n: 4, text: "Spent this month, everything filed there." },
            { n: 5, text: "Left under the limit, or over it in red." },
          ]}
        />
      </Part>

      <Part
        id="listing"
        title="Unconfirmed"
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
                <Choices cats={cats.filter((c) => c.key !== "savings")} guess={one.guesses[0]?.category ?? null} onPick={noop} mixed={false} onMixed={noop} />
              </div>
            ) : null}
            {one ? (
              <div className="bs-sec on">
                <div className="bs-choices bs-sec-bar">
                  <span className="bs-choice guess">
                    <kbd>s</kbd>All {oneSec.length} as {nameOf(filedOf(one))}
                    <Mk n={12} />
                  </span>
                </div>
                <div className="bs-sec-head">
                  <span className="bs-sec-name">
                    {nameOf(filedOf(one))}
                    <Mk n={4} />
                  </span>
                  <span className="num bs-sec-figs">
                    {oneSec.length} payees · {oneSecN} lines · {fig(oneSec.reduce((a, p) => a + p.total, 0), true)}
                  </span>
                </div>
              </div>
            ) : null}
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
                  <span className="bs-guess" />
                </div>
              </div>
            ) : null}
            {split ? (
              <>
                <div className="bs-sec">
                  <div className="bs-sec-head">
                    <span className="bs-sec-name">Mixed</span>
                  </div>
                </div>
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
                      <kbd>a</kbd> As filed ({split.charges.filter((c) => c.guess).length})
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
            {waiting ? (
              <div className="bs-all">
                <span className="bs-all-btn">
                  <kbd>⇧↵</kbd>
                  Confirm all {waiting} as filed
                  <Mk n={11} />
                </span>
              </div>
            ) : null}
          </Spec>
        }
      >
        <Notes
          items={[
            {
              term: "Why it's here:",
              text: "Claude files every new charge. When the payee alone doesn't make it clear (a marketplace, a person, a name it doesn't know), it still files it under its best guess, so every figure counts it, and lists it here for you to confirm.",
            },
            { n: 1, text: "The payee, as you'd say it. Hover for UOB's own words." },
            { n: 2, text: "Its charges to confirm, and their total." },
            { n: 3, text: "The months they're from.", wide: true },
            { n: 4, text: "Where Claude filed them: a section for each category. They count there already." },
            { n: 5, text: "Tap it, or ↵, to confirm them there. Or pick another to move them." },
            { n: 6, text: "Mixed: a payee that's more than one thing, like Grab's rides and food." },
            { n: 7, text: "Filed in two places: Claude thinks it's mixed, and ↵ marks it so." },
            { n: 8, text: "A mixed payee is confirmed line by line." },
            { n: 9, text: "Confirms each line where it's filed." },
            { n: 10, text: "Back to one answer for the payee." },
            { n: 11, text: "Once you've looked through and moved what's wrong: everything left, as filed. A payee filed in two places is marked mixed, each line kept. u takes it all back." },
            { n: 12, text: "Each section's bar confirms the whole section where it's filed, the payees under “more” too. The selected payee's section shows s, which does the same." },
            { text: "Confirming a payee files its later charges too." },
            { text: "On the phone, tap a row: its answers open under it, where it's filed first." },
          ]}
        />
        <table className="bs-table bs-keys">
          <caption>Keys</caption>
          <tbody>
            <tr><th><K>j</K> <K>k</K> or <K>↓</K> <K>↑</K></th><td>Move</td></tr>
            <tr><th><K>↵</K></th><td>Confirm where it's filed</td></tr>
            <tr><th><K>1</K>–<K>{sortCats.length}</K></th><td>{sortCats.map((c) => c.name).join(", ")}</td></tr>
            <tr><th><K>m</K></th><td>Mixed, or one answer again</td></tr>
            <tr><th><K>a</K></th><td>A mixed payee's lines, each where it's filed</td></tr>
            <tr><th><K>s</K></th><td>Its whole section, as filed</td></tr>
            <tr><th><K>⇧</K> <K>↵</K></th><td>All of them, as filed</td></tr>
            <tr><th><K>u</K></th><td>Undo the last</td></tr>
          </tbody>
        </table>
      </Part>

      {lead ? (
        <Part
          id="limits"
          title="Limits"
          spec={
            <Spec
              caption="From the front page"
              marks={{ name: 1, month: 2, avg: 3, limit: 4, usual: 5, heading: 6, aday: 7, left: 8, go: 9 }}
            >
              <Limits l={l} today={today} only={lead.key} />
            </Spec>
          }
        >
          <Notes
            items={[
              { n: 1, text: "Tap a category's name for its own page." },
              { n: 2, text: "The last three full months." },
              { n: 3, text: "Their average. Tap it to make it the limit, up to the next $10." },
              { n: 4, text: "The limit. Type a figure; clear it for none." },
              { n: 5, text: "What the last three months had spent by this day, on average. ▲ in red: you're ahead of them; ▼ in blue: behind." },
              { n: 6, text: "Where the month ends if the rest of it goes as the last three did. In red if that's over the limit." },
              { n: 7, text: "What's left, a day, for the days left. Today counts." },
              { n: 8, text: "Left under the limit, or over it in red." },
              { n: 9, text: "Tap the figures for the month day by day, on the category's page." },
            ]}
          />
        </Part>
      ) : null}

      <Part
        id="markets"
        title="Markets"
        spec={
          <Spec caption="From the front page" marks={{ month: 1, now: 2, fig: 3, name: 4, chg: 5, avg: 6, trend: 7, tracked: 8, unsorted: 9, total: 10 }}>
            <Markets l={l} go={noop} only={[lead?.key ?? "", others[0]?.key ?? ""]} />
          </Spec>
        }
      >
        <Notes
          items={[
            { n: 1, text: "A month. Tap it for that month's Register." },
            { n: 2, text: "This month, to date, in italics." },
            { n: 3, text: "Spending in the category, unconfirmed charges included. Tap a figure for its charges." },
            { n: 4, text: "Tap a category for its own page: its months, its payees, and more." },
            {
              n: 5,
              text: (
                <>
                  The last full month on the one before: <span className="bs-chg up">▲</span> up, <span className="bs-chg down">▼</span> down. No change is in neither colour.
                </>
              ),
            },
            { n: 6, text: "The average of the last three full months.", wide: true },
            { n: 7, text: "The full months as columns, the last one inked; the dashed line is the limit. Tap them for the category's page.", wide: true },
            { n: 8, text: `Tracked, no limit: the other ${others.length}.` },
            ...(anyUnsorted ? [{ n: 9, text: "In no category: only when Claude couldn't file it, or a payment added for later." }] : []),
            { n: 10, text: "Everything out in the month, less what was paid from savings: that's apart, under it." },
            { text: "On the phone: the last two full months and this one." },
          ]}
        />
      </Part>

      {lead ? (
        <Part
          id="category"
          title="A category's page"
          spec={
            <Spec caption={`${lead.name}'s page, the month day by day`} marks={{ chart: 1 }}>
              <MonthChart l={l} cat={lead.key} cap={l.caps[lead.key] ?? null} day={day} />
            </Spec>
          }
        >
          <Notes
            items={[
              { term: "From:", text: "a category's name in Limits or Markets, its columns in Markets, or the figures in Limits, which open it at this chart." },
              { term: "At the top:", text: "its months as columns, with the limit and the three-month average across them; over the limit in red, this month outlined. Tap a column for its Register. Beside it, the largest charges, this month and last." },
              { n: 1, text: "This month, the thick line, adding up day by day, against each of the last three months: the latest solid, then dashed, then dotted. The dark rule is the limit. The scale has a figure every round step, and finer marks between." },
              { text: "Hover, or tap and drag, to read every line by any day in the table beside it. Hover a row to pick its line out. The limit's row is spending it evenly." },
              { term: "Every day:", text: "a row for each month, a cell for each day, in four steps of shade: under half a day's share of the limit, under a day's share, under twice it, and more. The figures are whole dollars." },
              { text: "Hover a day to see what it was. Tap it for only that day's charges, under the table, to check or move one; ‹ › or the arrow keys step through the days. Tap it again, Close, or Esc to go back. A month's name opens its Register. Underlined or darker: Saturdays and Sundays." },
              { term: "Payees:", text: "where the money went, the last full month first, with its change on the month before and its share." },
            ]}
          />
        </Part>
      ) : null}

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
            { n: 3, text: "In brown italics: Claude filed it without being sure; it counts there, and waits in Unconfirmed. Tap to confirm it, or move it." },
            { n: 4, text: "Seen on UOB's text; the statement isn't in yet." },
            { n: 5, text: "Logged on the bot, with how it was paid." },
            { n: 6, text: "For what was logged or added. Tap twice." },
            { n: 7, text: "cr: money back." },
            { term: "Seen on:", text: "Statement · Text, UOB's text shared to the bot · Bot · Added, on this page. A charge seen twice counts once, and lists both." },
            { term: "From savings:", text: "for what the pots paid. Pick it, then which pot paid: the pool, a set-aside (a trip's charges), or a goal it bought. It leaves the month's spending and its limit, and comes out of that pot on Savings. One charge at a time: never a payee's answer." },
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
            { text: `Category ${"1–" + cats.length}, or 0 for Later: it waits in Unconfirmed.` },
            { text: "+ Add, in the tabs, goes straight to it. The bot takes the same lines." },
          ]}
        />
      </Part>

      {plan ? (
        <Part
          id="savings"
          title="Savings"
          stacked
          spec={
            <Spec caption="From the Savings page" marks={{ left: 1, pace: 2, want: 3, cell: 4, due: 5, pool: 6, full: 7, fullat: 8, rest: 9 }}>
              <Calendar p={plan} />
              <Turned p={plan} />
              <StepsKey />
            </Spec>
          }
        >
          <Notes
            items={[
              { n: 1, text: "What stayed in the banks in the month: what came in, less what you spent (PayLah through DBS too), less moomoo. It's what fills the pots.", wide: true },
              { n: 2, text: "Months no bank statement covers yet are worked out at your pace, in italics: the average left in the banks over the last three months that both banks' downloads cover.", wide: true },
              { n: 3, text: "What a set-aside is for, and its month: it's needed then every year." },
              { n: 4, text: "What's in it at the month's end, and what went in. Shaded in four steps of how full." },
              { n: 5, text: "Red underneath: the month a set-aside is needed. It's taken as spent then, and fills again for the next year." },
              { n: 6, text: "The pool for your goals: what's left after the set-asides, up to what the goals cost together." },
              { n: 7, text: "Ready: from this month the pool covers its price. Buy any that's ready, in any order; the rest move on." },
              { n: 8, text: "When each is ready at this pace, or how short a set-aside falls. The pool's: when it covers them all.", wide: true },
              { n: 9, text: "What's left in the month after the pots.", wide: true },
              { term: "Set aside", text: "first: each takes a slice every month, sized to be ready by its month. A month that leaves less is shared between them." },
              { term: "Saving for", text: "one pool, from what's left after. A goal is ready once the pool covers it; once it covers them all, the rest isn't set aside." },
              { text: "A month you spend more than came in puts nothing in, and takes nothing out." },
              { term: "Paid from savings", text: "(From savings, on the Register): “−… paid” under the pot it came out of. A goal bought says Bought, and leaves the pool's list; the pool then fills for the rest." },
              { term: "Below:", text: "what you kept each month the downloads cover, and the banks' balances after them, split into set aside, saving for and not set aside." },
              { term: "Pots,", text: "at the foot: change a name or an amount and it's saved when you leave it. A set-aside's month; Remove, tapped twice; a new one on the last line." },
              { text: "On the phone: months down; the set-asides and the pool across, and the goals that become ready that month." },
            ]}
          />
        </Part>
      ) : null}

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
                    sorted: fromLast.filter((t) => t.category_by === "claude" && !unconfirmed(t)).length, unsure: fromLast.filter((t) => unconfirmed(t)).length, claude: null,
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
            { n: 4, text: "Claude files the new ones. What it isn't sure of is listed in Unconfirmed." },
            { text: "UOB's Account Statement Details, card or bank, as PDFs, and DBS's transaction history (.tsv or .csv). Drop them anywhere on the page." },
            { text: "DBS shows a PayLah payment only as a top-up: the amount and the day. One you logged on the bot meets it; any other comes in as “PayLah”, filed by Claude's guess for you to confirm or move." },
            { text: "The file is kept: open it from the list, or from a charge's “Statement p.3”." },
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
            { n: 3, text: "When Claude isn't sure, it files the charge under its guess, so it counts, and asks you: its guess first." },
            { n: 4, text: "What's left under each limit. “left food” for one." },
            { text: "Over a limit, it says so in bold above the slip: “Food: over by $15.00”." },
            { text: "Change re-sorts that charge; Undo takes back what you logged." },
            { text: "Statements go in on the Statements page, not the bot." },
          ]}
        />
      </Part>

      <Part id="words" title="Words">
        <dl className="bs-words">
          <dt>Unconfirmed</dt>
          <dd>Filed by Claude without being sure. It counts where it's filed until you confirm or move it.</dd>
          <dt>Confirming</dt>
          <dd>Keeping a charge where it's filed, or moving it.</dd>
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
          <dt>Usual by now</dt>
          <dd>What the last three months had spent by this day of the month.</dd>
          <dt>Heading for</dt>
          <dd>Where this month ends if the rest goes as the last three did.</dd>
          <dt>Left in the banks</dt>
          <dd>What came in in a month, less what was spent, less moomoo.</dd>
          <dt>At your pace</dt>
          <dd>Worked out from the average left in the banks over the last three months the downloads cover.</dd>
          <dt>Set aside</dt>
          <dd>Money for something that comes round every year, such as a trip. It fills first.</dd>
          <dt>Saving for</dt>
          <dd>Goals, such as the wet vacuum, sharing one pool filled from what's left.</dd>
          <dt>Ready</dt>
          <dd>A goal the pool covers: buy it whenever you like.</dd>
          <dt>From savings</dt>
          <dd>A charge the pots paid for: not the month's spending, and under no limit.</dd>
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
