// B · Spike: thermal till receipts and steel desk spindles, on a battleship-linoleum desk.
// Unsorted receipts lie in the in-tray, stapled by payee; sorting spikes them. A capped
// category's spindle is cut to its cap, so the stack shows what's spent against it at a glance.

import "@fontsource/dotgothic16/400.css";
import "@fontsource/saira-extra-condensed/600.css";
import "@fontsource/saira-extra-condensed/700.css";
import "./styles.css";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import type { Ledger, Spent } from "../../data.ts";
import { botScene, esc, type BotScene, type Exchange } from "../../bot/scene.ts";
import { Thread } from "../../bot/Thread.tsx";
import { daysIn, today } from "../../clock.ts";
import { dayDate, figure, monthName } from "../../format.ts";
import { Dymo, DymoButton, tapeOf } from "./Dymo.tsx";
import { Dash, Paper, Row } from "./Paper.tsx";
import { Spindle, stackTop } from "./Spindle.tsx";
import { Tray } from "./Tray.tsx";
import { Months } from "./Months.tsx";
import { rng } from "./seed.ts";

const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Page({ ledger }: { ledger: Ledger }) {
  const root = useRef<HTMLDivElement>(null);
  const [month, setMonth] = useState(ledger.thisMonth);
  const [open, setOpen] = useState<string | null>(null);
  const [fresh, setFresh] = useState<Set<number>>(new Set());

  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.background;
    html.style.background = "oklch(0.44 0.03 170)";
    return () => void (html.style.background = prev);
  }, []);

  // One scale for every month, so a spindle is the same length whichever month is on it.
  const scale = useMemo(() => {
    let max = 0;
    for (const m of ledger.months)
      for (const s of m.spending) if (s.capped) max = Math.max(max, s.spent + (m.waiting[s.category] ?? 0), s.cap ?? 0, ledger.suggestedCap(s.category) ?? 0);
    return Math.max(20000, Math.ceil((max * 1.06) / 10000) * 10000);
  }, [ledger]);

  // The authored moment: the receipt in hand lifts, flies to its spindle, folds flat and is impaled.
  const onSpike = (from: HTMLElement, category: string, ids: number[]) => {
    setFresh(new Set(ids));
    if (reduced() || !root.current) return;
    const box = root.current;
    const fr = from.getBoundingClientRect();
    const el = from.cloneNode(true) as HTMLElement;
    el.classList.add("sp-flyer");
    el.removeAttribute("style");
    Object.assign(el.style, { left: `${fr.left}px`, top: `${fr.top}px`, width: `${fr.width}px`, height: `${fr.height}px` });
    box.appendChild(el);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const t = box.querySelector<HTMLElement>(`[data-spindle="${category}"]`);
        if (!t) return void el.remove();
        const tr = t.getBoundingClientRect();
        const ty = tr.top + Number(t.dataset.frac ?? 0.5) * tr.height;
        const tx = tr.left + tr.width / 2;
        const k = Math.min(tr.width * 0.7, 112) / fr.width;
        const dx = tx - (fr.left + fr.width / 2);
        const dy = ty - (fr.top + fr.height / 2);
        const spin = (rng(ids.join(","))() - 0.5) * 16;
        gsap
          .timeline({ onComplete: () => el.remove() })
          .to(el, { duration: 0.12, scale: 1.025, y: -6, ease: "power1.out" })
          .to(el, { duration: 0.5, x: dx, y: dy, scaleX: k, scaleY: k, rotate: spin, ease: "power3.in" })
          .to(el, { duration: 0.16, scaleY: k * 0.06, rotate: 0, y: dy + 2, ease: "power2.in" }, "-=0.14")
          .to(el, { duration: 0.12, opacity: 0 });
        const stack = t.querySelector(".sp-stack, .sp-clipped");
        if (stack) gsap.fromTo(stack, { y: 0 }, { y: 3, duration: 0.06, delay: 0.66, yoyo: true, repeat: 1, ease: "power1.out" });
      }),
    );
  };

  const scene = botScene(ledger);

  return (
    <div className="dir-spike" ref={root}>
      <header className="sp-head">
        <Dymo text="Ledger" tape="black" size="lg" />
        <span className="sp-today">{dayDate(today()).toUpperCase()}</span>
      </header>

      <main className="sp-desk">
        <Tray ledger={ledger} onSpike={onSpike} />
        <Rack ledger={ledger} month={month} fresh={fresh} scale={scale} onThisMonth={() => (setMonth(ledger.thisMonth), setOpen(null))} />
      </main>

      <Months
        ledger={ledger}
        selected={month}
        open={open}
        onPick={(m) => {
          setMonth(m);
          setOpen((o) => (o === m ? null : m));
        }}
      />

      {scene && (
        <section className="sp-bot">
          <Dymo text="On the bot" tape="black" size="md" />
          <Thread exchanges={replies(scene)} />
        </section>
      )}
    </div>
  );
}

/* ---------- the spindles ---------- */

function Rack({ ledger, month, fresh, scale, onThisMonth }: { ledger: Ledger; month: string; fresh: Set<number>; scale: number; onThisMonth: () => void }) {
  const mo = ledger.months.find((m) => m.month === month) ?? ledger.months[0];
  if (!mo) return null;
  const txns = ledger.monthTxns(mo.month);
  const now = mo.month === ledger.thisMonth;
  const day = Number(today().slice(8, 10));
  return (
    <section className="sp-rack" aria-label={monthName(mo.month)}>
      <div className="sp-rack-head">
        <Dymo text={monthName(mo.month)} tape="black" size="md" />
        <span className="sp-deskprint">{now ? `DAY ${day} OF ${daysIn(mo.month)}` : mo.month.slice(0, 4)}</span>
        {!now && <DymoButton text="Back to now" tape="black" size="sm" onClick={onThisMonth} />}
      </div>
      <div className="sp-rack-body">
        <div className="sp-spikes">
          {mo.spending
            .filter((s) => s.capped)
            .map((s) => (
              <CapSpindle key={s.category} s={s} ledger={ledger} txns={txns} waiting={mo.waiting[s.category] ?? 0} scale={scale} fresh={fresh} />
            ))}
        </div>
        <div className="sp-clips">
          {mo.spending
            .filter((s) => !s.capped)
            .map((s) => (
              <Clip key={s.category} s={s} month={mo.month} fresh={fresh} />
            ))}
        </div>
      </div>
    </section>
  );
}

function CapSpindle({ s, ledger, txns, waiting, scale, fresh }: { s: Spent; ledger: Ledger; txns: ReturnType<Ledger["monthTxns"]>; waiting: number; scale: number; fresh: Set<number> }) {
  const cap = ledger.caps[s.category] ?? null;
  const suggested = ledger.suggestedCap(s.category);
  const hist = ledger.history(s.category);
  const [focus, setFocus] = useState(false);
  const [text, setText] = useState(cap == null ? "" : String(cap / 100));
  useEffect(() => {
    if (!focus) setText(cap == null ? "" : String(Math.round(cap / 100)));
  }, [cap, focus]);
  const slips = useMemo(
    () =>
      txns
        .filter((t) => t.category === s.category && t.amount != null && t.amount < 0)
        .map((t) => ({ id: t.id, amount: -t.amount! }))
        .reverse(),
    [txns, s.category],
  );
  const commit = (v: string) => {
    const n = Number(v.replace(/[$,\s]/g, ""));
    if (v.trim() === "") ledger.setCap(s.category, null);
    else if (Number.isFinite(n) && n >= 0) ledger.setCap(s.category, Math.round(n * 100));
  };
  const marks = hist.map((h) => ({ label: monthName(h.month, true).toUpperCase(), value: h.spent + h.waiting, approx: h.waiting > 0 }));
  const over = cap != null && s.spent > cap;
  return (
    <div className="sp-unit">
      <div className="sp-svwrap" data-spindle={s.category} data-frac={stackTop(s.spent, scale).toFixed(4)}>
        <Spindle category={s.category} slips={slips} spent={s.spent} cap={cap} suggested={suggested} waiting={waiting} marks={marks} showMarks={cap == null || focus} scale={scale} fresh={fresh} onCap={(c) => ledger.setCap(s.category, c)} />
      </div>
      <Dymo text={s.name} tape={tapeOf(s.category)} size="md" className="sp-unit-label" />
      <Paper seed={"cap:" + s.category} className={`sp-receipt sp-capslip ${over ? "sp-capslip--over" : ""}`} teeth={18}>
        <Row l="SPENT" r={figure(s.spent)} />
        {cap != null && (over ? <Row className="sp-redline" l="OVER" r={figure(s.spent - cap)} /> : <Row l="LEFT" r={figure(cap - s.spent)} />)}
        {waiting > 0 && <Row className="sp-faint" l="IN TRAY?" r={figure(waiting)} />}
        <Dash />
        {(cap == null || focus) &&
          hist.map((h) => (
            <Row key={h.month} className="sp-faint" l={monthName(h.month, true).toUpperCase()} r={figure(h.spent + h.waiting, true) + (h.waiting ? "?" : "")} />
          ))}
        <label className="sp-row sp-capline">
          <span className="sp-l">CAP</span>
          <span className="sp-r">
            <input
              className="sp-capin"
              inputMode="decimal"
              value={text}
              placeholder={suggested != null ? figure(suggested, true) : ""}
              onChange={(e) => setText(e.target.value)}
              onFocus={() => setFocus(true)}
              onBlur={(e) => (setFocus(false), commit(e.target.value))}
              onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
              aria-label={`${s.name} cap`}
            />
          </span>
        </label>
        {cap == null && suggested != null && (
          <button type="button" className="sp-use" onMouseDown={(e) => e.preventDefault()} onClick={() => ledger.setCap(s.category, suggested)}>
            USE {figure(suggested, true)}
          </button>
        )}
      </Paper>
    </div>
  );
}

/** An uncapped category: its receipts clipped together with a bulldog clip, lying flat. */
function Clip({ s, month }: { s: Spent; month: string; fresh: Set<number> }) {
  const sheets = Math.min(4, Math.ceil(s.n / 8));
  const r = rng("clip:" + s.category + month);
  return (
    <div className="sp-clipunit" data-spindle={s.category} data-frac="0.3">
      {s.n === 0 ? (
        // nothing to hold: the clip lies empty on the desk
        <div className="sp-clipped sp-clipped--empty">
          <Bulldog />
        </div>
      ) : (
        <div className="sp-clipped" style={{ transform: `rotate(${((r() - 0.5) * 4).toFixed(2)}deg)` }}>
          {Array.from({ length: sheets }, (_, i) => (
            <Paper key={i} seed={`clipback:${s.category}:${i}`} tilt={false} className="sp-receipt sp-back" style={{ transform: `translate(${(r() - 0.5) * 8}px, ${-(i + 1) * 3}px) rotate(${((r() - 0.5) * 3).toFixed(2)}deg)`, zIndex: -1 - i }} teeth={16}>
              <div />
            </Paper>
          ))}
          <Paper seed={"clip:" + s.category + month} tilt={false} className="sp-receipt sp-clipslip" teeth={16}>
            <div className="sp-clipfig">{figure(s.spent)}</div>
            <Row className="sp-faint" l={`${s.n} ${s.n === 1 ? "RECEIPT" : "RECEIPTS"}`} />
          </Paper>
          <Bulldog />
        </div>
      )}
      <Dymo text={s.name} tape="black" size="sm" className="sp-unit-label" />
    </div>
  );
}

function Bulldog() {
  return (
    <svg className="sp-bulldog" viewBox="0 0 64 44" aria-hidden>
      <defs>
        <linearGradient id="bd-body" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="oklch(0.34 0.005 250)" />
          <stop offset="0.35" stopColor="oklch(0.2 0.005 250)" />
          <stop offset="1" stopColor="oklch(0.13 0.005 250)" />
        </linearGradient>
        <linearGradient id="bd-wire" x1="0" x2="1">
          <stop offset="0" stopColor="oklch(0.55 0.005 250)" />
          <stop offset="0.5" stopColor="oklch(0.92 0.003 250)" />
          <stop offset="1" stopColor="oklch(0.5 0.005 250)" />
        </linearGradient>
      </defs>
      {/* the wire handles, folded flat over the paper */}
      <path d="M13 22 L10 4 Q10 1 13 1 L22 1 Q25 1 25 4 L23 22" fill="none" stroke="url(#bd-wire)" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M41 22 L39 4 Q39 1 42 1 L51 1 Q54 1 54 4 L51 22" fill="none" stroke="url(#bd-wire)" strokeWidth="2.2" strokeLinejoin="round" />
      {/* the black steel jaw, its rolled spine catching the light */}
      <path d="M4 20 Q4 17 7 17 L57 17 Q60 17 60 20 L58 38 Q32 42 6 38 Z" fill="url(#bd-body)" />
      <path d="M6 19.5 Q32 17.6 58 19.5" fill="none" stroke="oklch(0.72 0.005 250 / 0.75)" strokeWidth="1.3" />
      <path d="M8 24 Q32 22.5 56 24" fill="none" stroke="oklch(0.55 0.005 250 / 0.35)" strokeWidth="2.5" />
      {/* the pivots where the wires go into the spine */}
      <circle cx="12.5" cy="20" r="1.8" fill="oklch(0.85 0.003 250)" />
      <circle cx="23.5" cy="20" r="1.8" fill="oklch(0.85 0.003 250)" />
      <circle cx="40.5" cy="20" r="1.8" fill="oklch(0.85 0.003 250)" />
      <circle cx="51.5" cy="20" r="1.8" fill="oklch(0.85 0.003 250)" />
    </svg>
  );
}

/* ---------- the bot ---------- */

const W = 28;
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const line = (l: string, r = "") => cut(l, W - r.length - 1).padEnd(W - r.length) + r;
const rule = (c = "-") => c.repeat(W);
const big = (cents: number) => figure(cents);

function leftLines(s: Spent): string[] {
  if (s.cap == null) return [line("SPENT", big(s.spent))];
  if (s.left! >= 0) return [line("LEFT", big(s.left!)), line("OF", big(s.cap))];
  return [line("*** OVER", big(-s.left!)), line("OF", big(s.cap))];
}

const pre = (lines: string[]) => `<pre>${esc(lines.join("\n"))}</pre>`;

/** The bot prints slips: a few lines, the figures aligned. */
export function replies(s: BotScene): Exchange[] {
  const name = (k: string) => s.categories.find((c) => c.key === k)?.name ?? k;
  const guess = s.unsure.guess;
  const order = guess ? [guess, ...s.categories.map((c) => c.key).filter((k) => k !== guess)] : s.categories.map((c) => c.key);
  const rows: string[][] = [];
  for (let i = 0; i < order.length; i += 3) rows.push(order.slice(i, i + 3).map(name));
  const overSms = `A transaction of SGD ${(s.over.amount / 100).toFixed(2)} was made with your UOB Card ending 4444 on ${s.over.date.slice(8, 10)}/${s.over.date.slice(5, 7)}/${s.over.date.slice(2, 4)} at ${s.over.name.toUpperCase()}. If unauthorised, call 24/7 Fraud Hotline now`;
  return [
    {
      me: s.shared.sms,
      bot: [{ html: pre([line(s.shared.name.toUpperCase(), big(s.shared.amount)), name(s.shared.category).toUpperCase(), rule(), ...leftLines(s.shared.after)]), buttons: [["Change"]] }],
    },
    {
      me: s.unsure.sms,
      bot: [{ html: pre([line(s.unsure.name.toUpperCase(), big(s.unsure.amount)), dayDate(s.unsure.date).toUpperCase(), rule(), ...(guess ? [line("CLAUDE", name(guess).toUpperCase())] : [])]) + "\nWhich spindle?", buttons: rows }],
    },
    {
      me: s.logged.typed,
      bot: [{ html: pre([line(s.logged.name.toUpperCase(), big(s.logged.amount)), line(name(s.logged.category).toUpperCase(), "PAYLAH"), rule(), ...leftLines(s.logged.after)]), buttons: [["Change", "Undo"]] }],
    },
    {
      me: "/left",
      bot: [
        {
          html: pre([
            dayDate(s.shared.date).toUpperCase(),
            rule(),
            ...s.caps.map((c) => (c.left! >= 0 ? line(c.name.toUpperCase(), big(c.left!)) : line(c.name.toUpperCase(), "-" + big(-c.left!)))),
            rule("="),
            line("LEFT IN ALL", big(s.caps.reduce((a, c) => a + Math.max(0, c.left!), 0))),
          ]),
        },
      ],
    },
    {
      me: overSms,
      bot: [{ html: pre([line(s.over.name.toUpperCase(), big(s.over.amount)), name(s.over.category).toUpperCase(), rule("="), ...leftLines(s.over.after)]), buttons: [["Change"]] }],
    },
  ];
}
