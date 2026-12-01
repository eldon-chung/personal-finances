// C · Broadsheet: the markets pages of a salmon financial paper. The quiet direction, a tool:
// style from type, colour and rules. Sorting is listing, spending is the markets tables, caps
// are limits.

import "@fontsource-variable/source-serif-4/opsz.css";
import "@fontsource-variable/source-serif-4/opsz-italic.css";
import "@fontsource-variable/libre-franklin/wght.css";
import "@fontsource-variable/libre-franklin/wght-italic.css";
import "./styles.css";
import { useEffect, useState } from "react";
import type { Ledger, Spent } from "../../data.ts";
import { today as todayOf } from "../../clock.ts";
import { botScene, esc, type BotScene, type Exchange } from "../../bot/scene.ts";
import { Thread } from "../../bot/Thread.tsx";
import { Listing } from "./Listing.tsx";
import { Markets, Register, type Open } from "./Markets.tsx";
import { Limits } from "./Limits.tsx";
import { capped, code, dateline, dayOf, fig, fullMonths } from "./util.ts";

export default function Page({ ledger: l }: { ledger: Ledger }) {
  useEffect(() => {
    const prev = document.documentElement.style.background;
    document.documentElement.style.background = "oklch(0.955 0.024 62)";
    return () => {
      document.documentElement.style.background = prev;
    };
  }, []);
  const today = todayOf();
  const now = l.months.find((m) => m.month === l.thisMonth);
  // The register is open on a wide screen (this month once it has some lines, else the last full
  // month), and opens from the tables on a phone.
  const [open, setOpenState] = useState<Open>(() =>
    matchMedia("(max-width: 760px)").matches
      ? null
      : { month: (now?.spending.reduce((a, s) => a + s.n, 0) ?? 0) + (now?.unsorted.n ?? 0) >= 10 ? l.thisMonth : (fullMonths(l).at(-1)?.month ?? l.thisMonth), cat: null },
  );
  const setOpen = (o: Open) => {
    setOpenState(o);
    if (o) requestAnimationFrame(() => document.getElementById("register")?.scrollIntoView({ block: "nearest" }));
  };
  const { day, days } = dayOf(l, today);
  const scene = botScene(l);
  const waiting = l.queue.reduce((a, p) => a + p.n, 0);

  return (
    <div className="dir-broadsheet">
      <header className="bs-mast">
        <div className="bs-ear">
          <b className="num">Day {day}</b>
          <span>of {days}</span>
        </div>
        <h1>The Ledger</h1>
        <a className="bs-ear bs-ear-r" href="#listing">
          <b className="num">{waiting || "None"}</b>
          <span>awaiting listing</span>
        </a>
      </header>
      <div className="bs-dateline">
        <span>{dateline(today)}</span>
        <nav>
          <a href="#listing">Listing</a>
          <a href="#limits">Limits</a>
          <a href="#markets">Markets</a>
          <a href="#bot">Bot</a>
        </nav>
      </div>
      <Ticker l={l} />
      <div className="bs-grid">
        <div className="bs-col bs-col-a">
          <Listing l={l} />
          <section className="bs-bot" id="bot">
            <header className="bs-head">
              <h2>On the bot</h2>
            </header>
            {scene ? <Thread exchanges={replies(scene)} /> : null}
          </section>
        </div>
        <div className="bs-col bs-col-b">
          <Limits l={l} today={today} />
          <Markets l={l} open={open} setOpen={setOpen} />
        </div>
        <Register l={l} open={open} setOpen={setOpen} />
      </div>
    </div>
  );
}

/** The index strip under the masthead: this month, by limit. */
function Ticker({ l }: { l: Ledger }) {
  const now = l.months.find((m) => m.month === l.thisMonth);
  return (
    <div className="bs-ticker">
      {capped(l.categories).map((c) => {
        const s = now?.spending.find((x) => x.category === c.key);
        const cap = l.caps[c.key] ?? null;
        const left = cap == null ? null : cap - (s?.spent ?? 0);
        return (
          <span key={c.key} className="bs-tick">
            <b>{code(c.key)}</b>
            <span className="num">{fig(s?.spent ?? 0, true)}</span>
            {left == null ? <span className="bs-tick-sub">no limit</span> : left >= 0 ? <span className="bs-tick-sub num">{fig(left)} left</span> : <span className="bs-tick-sub num over">{fig(-left)} over</span>}
          </span>
        );
      })}
    </div>
  );
}

/* ---------- the bot, in ticker lines ---------- */

const amt = (c: number) => fig(c, true);
const pre = (rows: string[][]) => {
  const w = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)));
  return "<pre>" + rows.map((r) => r.map((x, i) => (i === 0 ? x.padEnd(w[i]!) : x.padStart(w[i]!))).join("  ")).join("\n") + "</pre>";
};
const status = (s: Spent, plus: number) =>
  pre([
    [code(s.category), amt(s.spent), `▲${amt(plus)}`],
    s.left! >= 0 ? ["LEFT", amt(s.left!), `/${fig(s.cap!)}`] : ["OVER", amt(-s.left!), `/${fig(s.cap!)}`],
  ]);
const uobText = (name: string, cents: number, date: string) =>
  `A transaction of SGD ${(cents / 100).toFixed(2)} was made with your UOB Card ending 4444 on ${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(2, 4)} at ${name.toUpperCase()}. If unauthorised, call 24/7 Fraud Hotline now`;

export function replies(s: BotScene): Exchange[] {
  const name = (k: string | null) => s.categories.find((c) => c.key === k)?.name ?? "";
  const others = s.categories.filter((c) => c.key !== s.unsure.guess).map((c) => c.name);
  const rows: string[][] = [];
  for (let i = 0; i < others.length; i += 3) rows.push(others.slice(i, i + 3));
  return [
    {
      me: s.shared.sms,
      bot: [{ html: `<b>${esc(s.shared.name)}</b> ${amt(s.shared.amount)} · ${name(s.shared.category)}\n${status(s.shared.after, s.shared.amount)}`, buttons: [["Change"]] }],
    },
    {
      me: s.unsure.sms,
      bot: [
        {
          html: `<b>${esc(s.unsure.name)}</b> ${amt(s.unsure.amount)} · unlisted${s.unsure.guess ? `\n<code>CLAUDE  ${code(s.unsure.guess)}?</code>` : ""}`,
          buttons: [...(s.unsure.guess ? [[name(s.unsure.guess)]] : []), ...rows],
        },
      ],
    },
    {
      me: s.logged.typed,
      bot: [{ html: `PayLah · <b>${esc(s.logged.name)}</b> ${amt(s.logged.amount)} · ${name(s.logged.category)}\n${status(s.logged.after, s.logged.amount)}`, buttons: [["Change", "Undo"]] }],
    },
    {
      me: "/left",
      bot: [{ html: pre([["", "SPENT", "LEFT"], ...s.caps.map((c) => [code(c.category), amt(c.spent), (c.left! < 0 ? "−" : "") + amt(Math.abs(c.left!))])]) }],
    },
    {
      me: uobText(s.over.name, s.over.amount, s.over.date),
      bot: [{ html: `<b>${esc(s.over.name)}</b> ${amt(s.over.amount)} · ${name(s.over.category)}\n${status(s.over.after, s.over.amount)}`, buttons: [["Change"]] }],
    },
  ];
}
