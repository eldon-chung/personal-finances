// The Ledger · Guide, how-tos: doing something, step by step, each step with a shot of the page
// as it looks then (Eldon asked for them, 2026-12-03). The shots are the pages' own components on
// his figures, inert, so they can't drift from the page and nothing of his lands in the repo.

import type { ReactNode } from "react";
import type { Ledger, Txn } from "../data.ts";
import { SAVINGS, toConfirm } from "../data.ts";
import { AddEntry } from "./Add.tsx";
import { Choices, filedOf, span } from "./Listing.tsx";
import { Limits } from "./Limits.tsx";
import { Row } from "./Register.tsx";
import { Result } from "./Statements.tsx";
import { Marked, Mk } from "./marks.tsx";
import { capped, fig, readLine, shownMonths } from "./util.ts";
import { Pots, noActions } from "./savings/Pots.tsx";
import type { Plan } from "./savings/plan.ts";

export const HOWTOS: [string, string][] = [
  ["confirm", "Confirm what Claude filed"],
  ["move", "Move a charge"],
  ["add", "Add a cash or PayLah payment"],
  ["limit", "Set a limit"],
  ["save", "Save for something new"],
  ["from-savings", "Pay for something from savings"],
  ["upload", "Upload a statement"],
];

const noop = () => {};

/** wide: a shot that needs the whole row (the Register's, the limits'). */
function Step({ n, text, wide = false, children }: { n: number; text: ReactNode; wide?: boolean; children?: ReactNode }) {
  return (
    <li className={"bs-step" + (wide ? " wide" : "")}>
      <p className="bs-step-text">
        <Mk n={n} /> {text}
      </p>
      {children ? (
        <figure className="bs-spec bs-shot">
          <div inert>{children}</div>
        </figure>
      ) : null}
    </li>
  );
}

function HowTo({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="bs-guide-part bs-howto" id={`guide-${id}`}>
      <header className="bs-head">
        <h2>{title}</h2>
        <span className="bs-head-fig">How to</span>
      </header>
      <ol className="bs-steps">{children}</ol>
    </section>
  );
}

export function HowTos({ l, today, plan }: { l: Ledger; today: string; plan: Plan | null }) {
  const cats = l.categories;
  const nameOf = (k: string | null | undefined) => cats.find((c) => c.key === k)?.name ?? "";

  // Confirming: two payees from the list, the first filed under one category
  const one = l.queue.find((p) => !p.mixed && p.guesses.length === 1 && p.n > 1) ?? l.queue.find((p) => !p.mixed);
  const two = l.queue.find((p) => p !== one && !p.mixed && p.guesses.length === 1);
  const listRow = (p: NonNullable<typeof one>, cls = "") => (
    <div className={"bs-item " + cls}>
      <div className="bs-lrow">
        <span className="bs-strike" />
        <span className="bs-name">{p.name}</span>
        <span className="r num">{p.n}</span>
        <span className="r num">{fig(p.total, true)}</span>
        <span className="bs-dates">{span(p)}</span>
        <span className="bs-guess">{nameOf(filedOf(p))}</span>
      </div>
    </div>
  );

  // Moving: a confirmed charge from a statement in the first limited category, to the second
  const [first, second] = capped(cats);
  const recent = [...shownMonths(l)].reverse().flatMap((m) => l.monthTxns(m.month));
  const t = recent.find((x) => x.category === first?.key && !toConfirm(x) && x.status === "posted") ?? recent.find((x) => !!x.category && !toConfirm(x));
  const other = second && second.key !== t?.category ? second : cats.find((c) => c.key !== t?.category);
  const moved: Txn | undefined = t && other ? { ...t, category: other.key, category_by: "eldon" } : undefined;
  // A picture of a charge paid from savings (no id of a real one, so a tap changes nothing)
  const fromSavings: Txn | undefined = t ? { ...t, id: -1, category: SAVINGS, category_by: "eldon", pot_id: null } : undefined;

  const lead = first;
  const last = l.imports[0];
  const typed = readLine("12.50 chicken rice");

  return (
    <>
      {one ? (
        <HowTo id="confirm" title="Confirm what Claude filed">
          <Step n={1} text="On the front page, under Unconfirmed: pick a payee. Tap it, or move with j and k.">
            {listRow(one, "on")}
            {two ? listRow(two) : null}
          </Step>
          <Step n={2} text={<>The inked answer is where Claude filed it. Tap it or press ↵ to confirm. Another, or its number, moves it.</>}>
            <div className="bs-bar">
              <div className="bs-bar-what">
                <b>{one.name}</b>
                <span className="num">
                  {one.n} lines · {fig(one.total, true)}
                </span>
              </div>
              <Choices cats={cats.filter((c) => c.key !== "savings")} guess={filedOf(one)} onPick={noop} mixed={false} onMixed={noop} />
            </div>
          </Step>
          <Step n={3} text="It's struck through and leaves the list. Its later charges go the same way.">
            {listRow(one, "bs-struck")}
            {two ? listRow(two, "on") : null}
          </Step>
          <Step n={4} text="Looked through them all, and moved what was wrong? Confirm all, at the foot of the list (or ⇧↵), keeps the rest where they're filed.">
            <div className="bs-all">
              <span className="bs-all-btn">
                <kbd>⇧↵</kbd>
                Confirm all {l.queue.reduce((a, p) => a + p.n, 0)} as filed
              </span>
            </div>
          </Step>
          <Step n={5} text="Changed your mind? u, or Undo, takes back the last, all of it at once.">
            <div className="bs-last">
              <span className="bs-last-text">
                {one.name} → {nameOf(filedOf(one))} ({one.n})
              </span>
              <span className="bs-link">
                <kbd>u</kbd> Undo
              </span>
            </div>
          </Step>
        </HowTo>
      ) : null}

      {t && moved ? (
        <HowTo id="move" title="Move a charge">
          <Step n={1} wide text="Find it in the Register: tap a month's figure in Markets, or Register in the tabs.">
            <section className="bs-rday">
              <Row l={l} t={t} open={false} setOpen={noop} />
            </section>
          </Step>
          <Step n={2} wide text="Tap its category, then the right one (or its number).">
            <section className="bs-rday">
              <Row l={l} t={t} open={false} shown setOpen={noop} />
            </section>
          </Step>
          <Step n={3} wide text="It moves at once. The payee's other charges that you haven't sorted follow it.">
            <section className="bs-rday">
              <Row l={l} t={moved} open={false} setOpen={noop} />
            </section>
          </Step>
        </HowTo>
      ) : null}

      <HowTo id="add" title="Add a cash or PayLah payment">
        <Step n={1} text="+ Add, at the end of the tabs.">
          <nav className="bs-tabs bs-shot-tabs">
            <span>Front page</span>
            <span>Register</span>
            <span>Savings</span>
            <span>Statements</span>
            <span>Guide</span>
            <span className="bs-tab-add on">+ Add</span>
          </nav>
        </Step>
        <Step n={2} text={<>Type it as you would on the bot: the amount and what it was. Add “cash” if it was cash; PayLah otherwise.</>}>
          <table className="bs-table bs-typed">
            <tbody>
              <tr>
                <th>12.50 chicken rice</th>
                <td className="num">{typed && !("error" in typed) ? `${fig(typed.amount, true)} · ${typed.payee} · PayLah` : ""}</td>
              </tr>
              <tr>
                <th>4.20 kopi cash</th>
                <td className="num">4.20 · kopi · Cash</td>
              </tr>
            </tbody>
          </table>
        </Step>
        <Step n={3} text={<>The day, if it wasn't today (“fri”, “24 nov”), and a category. Then ↵ or Add.</>}>
          <AddEntry l={l} focus={0} />
        </Step>
      </HowTo>

      {lead ? (
        <HowTo id="limit" title="Set a limit">
          <Step n={1} wide text="Limits shows the last three months and their average. Tap the average to make it the limit, rounded up to the next $10.">
            <Marked marks={{ avg: 1, limit: 2 }}>
              <Limits l={l} today={today} only={lead.key} />
            </Marked>
          </Step>
          <Step n={2} text="Or type your own under Limit, and press ↵. Clear it for none." />
          <Step n={3} text="The bot's slips and the strip under the masthead count down from it." />
        </HowTo>
      ) : null}

      {plan ? (
        <HowTo id="save" title="Save for something new">
          <Step n={1} wide text="On Savings, under Pots at the foot: its name and price on the last line of Saving for, then ↵ or Add.">
            <Pots p={plan} act={noActions} only="goal" typed={["Sofa", "800"]} />
          </Step>
          <Step n={2} text="It shares the pool with your other goals. It's ready once the pool covers its price: the calendar shows the month, beside the others'." />
          <Step n={3} text="Something that comes round every year, such as a trip, goes under Set aside instead, with the month it's needed. It takes a slice every month, before the pool." />
        </HowTo>
      ) : null}

      {fromSavings && l.pots.length ? (
        <HowTo id="from-savings" title="Pay for something from savings">
          <Step n={1} wide text={`Find the charge in the Register and tap its category, then From savings (or ${l.categories.findIndex((c) => c.key === SAVINGS) + 1}). Then which pot paid: the pool, a set-aside (a trip's charges), or Bought: the goal it bought.`}>
            <section className="bs-rday">
              <Row l={l} t={fromSavings} open={false} shown setOpen={noop} />
            </section>
          </Step>
          <Step n={2} text="It leaves the month's spending and its limit. On Savings it comes out of that pot that month, and a goal bought leaves the pool's list." />
          <Step n={3} text="Unconfirmed doesn't offer it: it's one charge at a time, never a payee's answer." />
        </HowTo>
      ) : null}

      <HowTo id="upload" title="Upload a statement">
        <Step n={1} text="On UOB's site, download Account Statement Details as a PDF: the card or the account, any dates. For DBS, digibank's transaction history for the account, as it downloads (.tsv, or .csv)." />
        <Step n={2} text="On Statements, Upload, or drop them anywhere on the page. Several at once is fine. On the phone, Upload opens your files.">
          <div className="bs-drop">
            <span className="bs-add-btn bs-up-btn">Upload</span>
            <span className="bs-drop-hint">or drop them here</span>
          </div>
        </Step>
        {last ? (
          <Step n={3} text="Each says what it found. The same file twice adds nothing; Claude files what's new.">
            <Result
              u={{
                n: 0,
                name: last.name ?? last.account,
                state: "done",
                r: { id: last.id, kind: last.source === "bank-download" ? "bank" : "card", lines: last.added + last.matched + last.known, stray: 0, added: last.added, matched: last.matched, known: last.known, sorted: 0, unsure: 0, claude: null },
              }}
            />
          </Step>
        ) : null}
      </HowTo>
    </>
  );
}
