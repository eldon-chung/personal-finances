// D · Banknote: security printing. Each capped category is this month's note, its cap the
// denomination; spending punches it. Uncapped ones are revenue stamps. Unsorted charges wait as
// blank specimens, and sorting prints a category's plate onto them.

import "@fontsource-variable/bodoni-moda";
import "@fontsource-variable/source-serif-4";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./styles.css";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { gsap } from "gsap";
import type { Category, Ledger, Month, SortCharge, SortPayee, Spent, Txn } from "../../data.ts";
import { botScene, esc, type BotScene, type Exchange } from "../../bot/scene.ts";
import { Thread } from "../../bot/Thread.tsx";
import { chargeAmount, dayDate, money, monthName } from "../../format.ts";
import { today } from "../../clock.ts";
import { NoteArt, SpecimenArt, StampArt } from "./Art.tsx";
import { PAPER, RED, TABLE, plate } from "./plates.ts";
import { rng, rosette } from "./guilloche.ts";

const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const ink = (cat: string | null | undefined) => ({ "--ink": cat ? plate(cat) : "oklch(0.55 0.01 90)" }) as CSSProperties;
const SHORT: Record<string, string> = { discretionary: "Disc.", groceries: "Groc.", transport: "Trans." };

export default function Page({ ledger }: { ledger: Ledger }) {
  useEffect(() => {
    const el = document.documentElement;
    const prev = el.style.background;
    el.style.background = TABLE;
    return () => {
      el.style.background = prev;
    };
  }, []);
  const cur = ledger.months.find((m) => m.month === ledger.thisMonth) ?? ledger.months[0];
  const past = ledger.months.filter((m) => m.month < ledger.thisMonth);
  const scene = botScene(ledger);
  if (!cur) return null;
  return (
    <div className="dir-banknote">
      <Masthead ledger={ledger} />
      <Issue ledger={ledger} month={cur} />
      <Press ledger={ledger} />
      <Sheets ledger={ledger} months={past} />
      {scene && (
        <section className="bn-sec bn-bot">
          <h2 className="bn-h">On the bot</h2>
          <Thread exchanges={replies(scene)} />
        </section>
      )}
    </div>
  );
}

/* ---------- the masthead ---------- */

function longDate(d: string) {
  const x = new Date(d + "T00:00:00Z");
  return `${x.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })} ${x.getUTCDate()} ${monthName(d.slice(0, 7))} ${d.slice(0, 4)}`;
}

function Rule() {
  const d = useMemo(() => {
    let s = "";
    for (let k = 0; k < 5; k++) {
      let p = "";
      for (let x = 0; x <= 1200; x += 4) p += `${x ? "L" : "M"}${x} ${(7 + 6 * Math.sin((x / 34) * Math.PI * 2 + k * 1.25)).toFixed(1)}`;
      s += p;
    }
    return s;
  }, []);
  return (
    <svg className="bn-rule" viewBox="0 0 1200 14" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Masthead({ ledger }: { ledger: Ledger }) {
  const waiting = ledger.queue.reduce((a, p) => a + p.n, 0);
  return (
    <header className="bn-mast">
      <div className="bn-word">Ledger</div>
      <div className="bn-dateline">
        <span className="bn-long">{longDate(today())}</span>
        <span className="bn-short">{dayDate(today())}</span>
        {waiting > 0 && <span>{waiting} to print</span>}
      </div>
      <Rule />
    </header>
  );
}

/* ---------- this month: notes and stamps ---------- */

function Issue({ ledger, month }: { ledger: Ledger; month: Month }) {
  const [open, setOpen] = useState(false);
  const capped = month.spending.filter((s) => s.capped);
  const rest = month.spending.filter((s) => !s.capped);
  const n = month.spending.reduce((a, s) => a + s.n, 0) + month.unsorted.n;
  return (
    <section className="bn-sec bn-issue">
      <h2 className="bn-h">
        In issue <span className="bn-h-sub">{monthName(month.month)}</span>
        <button className="bn-link" onClick={() => setOpen(!open)} aria-expanded={open}>
          {n} {n === 1 ? "charge" : "charges"} {open ? "▴" : "▾"}
        </button>
      </h2>
      <div className="bn-notes">
        {capped.map((s) => (
          <IssuedNote key={s.category} ledger={ledger} month={month.month} s={s} />
        ))}
      </div>
      <div className="bn-stamps">
        {rest.map((s) => (
          <figure key={s.category} className="bn-stamp">
            <StampArt cat={s.category} name={s.name} month={month.month} value={s.spent} />
            <figcaption>
              <span>{s.name}</span>
              <b>{money(s.spent, { whole: true })}</b>
            </figcaption>
          </figure>
        ))}
        {month.unsorted.n > 0 && (
          <figure className="bn-stamp bn-stamp-spec">
            <div className="bn-spec-mini">
              <SpecimenArt seed={`issue-${month.month}`} small />
            </div>
            <figcaption>
              <span>Unsorted · {month.unsorted.n}</span>
              <b>{money(month.unsorted.spent, { whole: true })}</b>
            </figcaption>
          </figure>
        )}
      </div>
      {open && <Register ledger={ledger} month={month.month} />}
    </section>
  );
}

function IssuedNote({ ledger, month, s }: { ledger: Ledger; month: string; s: Spent }) {
  const [editing, setEditing] = useState(false);
  const hist = ledger.history(s.category);
  const sugg = ledger.suggestedCap(s.category);
  const over = s.cap != null && s.spent > s.cap ? s.spent - s.cap : 0;
  return (
    <figure className={`bn-note${s.cap == null ? " is-unissued" : ""}${over ? " is-over" : ""}`} style={ink(s.category)}>
      <div className="bn-note-face">
        <NoteArt cat={s.category} name={s.name} month={month} denom={s.cap} spent={s.spent} />
        {over > 0 && <OverSlip amount={over} seed={`${s.category}-${month}`} />}
      </div>
      <figcaption>
        <div className="bn-cap-row">
          <span className="bn-cat">{s.name}</span>
          {s.cap == null || editing ? (
            <CapField
              initial={s.cap}
              suggested={sugg}
              onDone={(v) => {
                if (v !== undefined) ledger.setCap(s.category, v);
                setEditing(false);
              }}
              editing={editing}
            />
          ) : (
            <button className="bn-denom" onClick={() => setEditing(true)} title="Change the cap">
              {money(s.cap, { whole: true })}
            </button>
          )}
        </div>
        {s.cap != null && (
          <div className="bn-left">
            {over ? (
              <strong className="bn-over">{money(over)} over</strong>
            ) : (
              <span>
                <strong>{money(s.left!)}</strong> left
              </span>
            )}
            <span className="bn-spent">spent {money(s.spent)}</span>
          </div>
        )}
        <dl className="bn-hist">
          {hist.map((h) => (
            <div key={h.month}>
              <dt>{monthName(h.month, true)}</dt>
              <dd>
                {money(h.spent, { whole: true })}
                {h.waiting > 0 && (
                  <span className="bn-wait" title="Unsorted, by Claude's guess">
                    +{money(h.waiting, { whole: true })}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </figcaption>
    </figure>
  );
}

/** The denomination, typed in plain dollars. Enter or Issue sets it; empty Issue takes the suggestion. */
function CapField({ initial, suggested, onDone, editing }: { initial: number | null; suggested: number | null; onDone: (v: number | null | undefined) => void; editing: boolean }) {
  const [text, setText] = useState(initial != null ? String(Math.round(initial / 100)) : "");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) ref.current?.select();
  }, [editing]);
  const commit = () => {
    const v = text.replace(/[$,\s]/g, "");
    if (v === "") return onDone(editing ? null : suggested);
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0) onDone(Math.round(n * 100));
  };
  return (
    <span className="bn-capfield">
      <label>
        <span>$</span>
        <input
          ref={ref}
          inputMode="decimal"
          value={text}
          placeholder={suggested != null ? String(Math.round(suggested / 100)) : ""}
          aria-label="Cap"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") onDone(undefined);
          }}
        />
      </label>
      <button onClick={commit}>{editing ? "Set" : "Issue"}</button>
    </span>
  );
}

/** Over the cap: a torn chit tucked under the note's corner. */
function OverSlip({ amount, seed }: { amount: number; seed: string }) {
  const d = useMemo(() => {
    const r = rng(`slip-${seed}`);
    let p = "M0 14";
    for (let x = 0; x <= 220; x += 9) p += `L${x} ${(4 + r() * 10).toFixed(1)}`;
    return p + "L220 96L0 96Z";
  }, [seed]);
  return (
    <svg className="bn-slip" viewBox="0 0 220 96" aria-hidden="true">
      <path d={d} fill={PAPER} stroke="oklch(0.7 0.03 80)" strokeWidth="0.8" />
      <path d={d} fill="oklch(0.6 0.1 28)" opacity="0.08" />
      <text x="20" y="50" fontFamily="Bodoni Moda Variable" fontSize="17" fontWeight="600" letterSpacing="5" fill={RED}>
        OVER
      </text>
      <text x="20" y="82" fontFamily="Bodoni Moda Variable" fontSize="30" fontWeight="800" fill={RED}>
        {money(amount)}
      </text>
    </svg>
  );
}

/* ---------- the press: sorting ---------- */

interface Last {
  text: string;
  ids: number[];
}

function Press({ ledger }: { ledger: Ledger }) {
  const q = ledger.queue;
  const cats = ledger.categories;
  const [sel, setSel] = useState<string | null>(null);
  const [last, setLast] = useState<Last | null>(null);
  const [ghost, setGhost] = useState<{ id: number; p: SortPayee; cat: string } | null>(null);
  const [all, setAll] = useState(false);
  const cur = q.find((p) => p.key === sel) ?? q[0];
  const guess = cur?.guesses[0]?.category ?? null;
  const order = useMemo(() => (guess ? [cats.find((c) => c.key === guess)!, ...cats.filter((c) => c.key !== guess)] : cats), [cats, guess]);
  const charges = q.reduce((a, p) => a + p.n, 0);
  const total = q.reduce((a, p) => a + p.total, 0);
  const name = (k: string) => cats.find((c) => c.key === k)?.name ?? k;

  // The queue emptying in this visit gets the seal.
  const had = useRef(q.length > 0);
  const [sealNow, setSealNow] = useState(false);
  useEffect(() => {
    if (q.length === 0 && had.current) setSealNow(true);
    if (q.length > 0) had.current = true;
  }, [q.length]);

  const print = (cat: string) => {
    if (!cur) return;
    const ids = cur.charges.map((c) => c.id);
    ledger.sortPayee(cur.key, cat);
    setLast({ text: `${cur.name} → ${name(cat)}`, ids });
    if (!reduced()) setGhost({ id: Date.now(), p: cur, cat });
  };
  const undo = () => {
    if (!last) return;
    ledger.unsort(last.ids);
    setLast(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "u" && last) return undo();
      if (!cur || cur.mixed) return;
      if (e.key === "Enter" && !t.closest("button") && order[0]) print(order[0].key);
      const n = Number(e.key);
      if (n >= 1 && n <= order.length) print(order[n - 1]!.key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!cur)
    return (
      <section className="bn-sec bn-press is-empty">
        <h2 className="bn-h">To print</h2>
        <div className="bn-empty">
          <Seal animate={sealNow} month={ledger.thisMonth} />
          <span>Nothing to print.</span>
          {last && (
            <button className="bn-link" onClick={undo}>
              Undo {last.text}
            </button>
          )}
        </div>
      </section>
    );

  const rest = q.filter((p) => p.key !== cur.key);
  const shown = all ? rest : rest.slice(0, 9);
  return (
    <section className="bn-sec bn-press">
      <h2 className="bn-h">
        To print{" "}
        <span className="bn-h-sub">
          {charges} {charges === 1 ? "charge" : "charges"} · {q.length} {q.length === 1 ? "payee" : "payees"} · {money(total, { whole: true })}
        </span>
      </h2>
      <div className="bn-press-grid">
        <div className="bn-press-main">
          <div className="bn-slot">
            <Specimen p={cur} />
            {ghost && <Ghost key={ghost.id} g={ghost} month={ledger.thisMonth} name={name(ghost.cat)} done={() => setGhost(null)} />}
          </div>
          {cur.guesses.length > 0 && (
            <p className="bn-claude">
              Claude: {cur.guesses.map((g) => `${name(g.category)}${cur.guesses.length > 1 || cur.n > 1 ? ` ${g.n}` : ""}`).join(" · ")}
            </p>
          )}
          {cur.mixed ? (
            <Mixed key={cur.key} p={cur} ledger={ledger} cats={cats} name={name} setLast={setLast} />
          ) : (
            <PlateBar order={order} guessed={!!guess} onPick={print} />
          )}
          <div className="bn-actions">
            {cur.n > 1 && (
              <button className="bn-link" onClick={() => ledger.setMixed(cur.key, !cur.mixed)}>
                {cur.mixed ? "One plate for all" : "Each charge differs"}
              </button>
            )}
            {last && (
              <button className="bn-link bn-undo" onClick={undo}>
                Undo {last.text}
                {last.ids.length > 1 ? ` · ${last.ids.length}` : ""}
              </button>
            )}
          </div>
        </div>
        {rest.length > 0 && (
          <ol className="bn-stack">
            {shown.map((p) => (
              <li key={p.key}>
                <button onClick={() => setSel(p.key)} style={ink(p.guesses[0]?.category)}>
                  <i aria-hidden="true" />
                  <span className="bn-stack-name">{p.name}</span>
                  <span className="bn-stack-n">{p.n}</span>
                  <span className="bn-stack-t">{money(p.total, { whole: true })}</span>
                </button>
              </li>
            ))}
            {rest.length > shown.length && (
              <li>
                <button className="bn-more" onClick={() => setAll(true)}>
                  {rest.length - shown.length} more
                </button>
              </li>
            )}
          </ol>
        )}
      </div>
    </section>
  );
}

function Specimen({ p }: { p: SortPayee }) {
  return (
    <div className="bn-specimen">
      <SpecimenArt seed={p.key} />
      <div className="bn-spec-label">
        <div className="bn-spec-name">{p.name}</div>
        <div className="bn-spec-raw">{p.payee}</div>
        <div className="bn-spec-meta">
          <b>{money(p.total)}</b>
          <span>
            {p.n} {p.n === 1 ? "charge" : "charges"}
          </span>
          <span>{p.first === p.last ? dayDate(p.first) : `${dayDate(p.first, false)} – ${dayDate(p.last, false)}`}</span>
        </div>
      </div>
    </div>
  );
}

/** The printed specimen, drawn in, then lifted off the press. */
function Ghost({ g, month, name, done }: { g: { p: SortPayee; cat: string }; month: string; name: string; done: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // A context, so a remount (StrictMode) starts from the true first state.
    const ctx = gsap.context(() => {
      const paths = [...el.querySelectorAll<SVGPathElement>(".bn-draw")];
      const tl = gsap.timeline({ onComplete: done });
      for (const p of paths) {
        const l = p.getTotalLength();
        tl.fromTo(p, { strokeDasharray: l, strokeDashoffset: l }, { strokeDashoffset: 0, duration: 0.6, ease: "power2.out" }, 0);
      }
      tl.fromTo(el.querySelectorAll("text, .bn-spec-label"), { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.2)
        .to(el, { xPercent: 9, yPercent: -16, rotation: 2.5, opacity: 0, duration: 0.38, ease: "power2.in" }, 0.95);
    }, el);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="bn-ghost" ref={ref} style={ink(g.cat)}>
      <NoteArt cat={g.cat} name={name} month={month} denom={null} spent={0} drawClass="bn-draw" />
      <div className="bn-spec-label is-printed">
        <div className="bn-spec-name">{g.p.name}</div>
      </div>
    </div>
  );
}

/** A printer's colour bar: the guessed plate first and wide, the others joined beside it. */
function PlateBar({ order, guessed, onPick, small = false }: { order: Category[]; guessed: boolean; onPick: (k: string) => void; small?: boolean }) {
  const [first, ...others] = order;
  return (
    <div className={`bn-bar${small ? " is-small" : ""}`} role="group" aria-label="Print as">
      {guessed && first && (
        <button className="bn-patch is-guess" style={ink(first.key)} onClick={() => onPick(first.key)}>
          <span className="bn-reg" aria-hidden="true" />
          {first.name}
          {!small && <kbd>↵</kbd>}
        </button>
      )}
      <div className="bn-patches">
        {(guessed ? others : order).map((c, i) => (
          <button key={c.key} className="bn-patch" style={ink(c.key)} onClick={() => onPick(c.key)}>
            {small ? (SHORT[c.key] ?? c.name) : c.name}
            {!small && <kbd>{i + (guessed ? 2 : 1)}</kbd>}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A mixed payee: each charge its own small specimen, printed one by one (or all as Claude guessed). */
function Mixed({ p, ledger, cats, name, setLast }: { p: SortPayee; ledger: Ledger; cats: Category[]; name: (k: string) => string; setLast: (l: Last) => void }) {
  // The charges as they were when it opened, so printed ones stay in place, printed.
  const [snap] = useState<SortCharge[]>(() => p.charges);
  const guessed = snap.filter((c) => c.guess && !ledger.txn(c.id)?.category);
  const printAll = () => {
    for (const c of guessed) ledger.sortCharge(c.id, c.guess!);
    setLast({ text: `${p.name} as guessed`, ids: guessed.map((c) => c.id) });
  };
  return (
    <div className="bn-mixed">
      {guessed.length > 1 && (
        <button className="bn-patch bn-all" onClick={printAll}>
          <span className="bn-reg" aria-hidden="true" />
          Each as Claude guessed · {guessed.length}
        </button>
      )}
      <ol className="bn-chits">
        {snap.map((c) => {
          const t = ledger.txn(c.id);
          const done = t?.category ?? null;
          const order = c.guess ? [cats.find((x) => x.key === c.guess)!, ...cats.filter((x) => x.key !== c.guess)] : cats;
          return (
            <li key={c.id} className={done ? "is-printed" : ""} style={ink(done ?? c.guess)}>
              <div className="bn-chit-head">
                <span>{dayDate(c.date)}</span>
                <b>{chargeAmount(c)}</b>
                {done && <em>{name(done)}</em>}
              </div>
              <PlateBar
                order={order}
                guessed={!!c.guess}
                small
                onPick={(k) => {
                  ledger.sortCharge(c.id, k);
                  setLast({ text: `${p.name} ${dayDate(c.date, false)} → ${name(k)}`, ids: [c.id] });
                }}
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The queue emptied: the month's seal, pressed blind. */
function Seal({ animate, month }: { animate: boolean; month: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const d = useMemo(() => rosette({ cx: 100, cy: 100, r0: 30, r1: 70, rings: 12, lobes: 16, amp: 5, twist: 0.3, steps: 200 }), []);
  useLayoutEffect(() => {
    if (!animate || reduced() || !ref.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(ref.current, { scale: 1.4, opacity: 0, rotation: -14, transformOrigin: "50% 50%" }, { scale: 1, opacity: 1, rotation: 0, duration: 0.75, ease: "back.out(1.7)" });
    });
    return () => ctx.revert();
  }, [animate]);
  return (
    <svg ref={ref} className="bn-seal" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <path id="bn-seal-ring" d="M100 18a82 82 0 1 1-.1 0" />
      </defs>
      <circle cx="100" cy="100" r="96" fill={PAPER} />
      <circle cx="100" cy="100" r="92" fill="none" stroke="oklch(0.62 0.02 85)" strokeWidth="1.2" />
      <path d={d} fill="none" stroke="#fff" strokeWidth="0.9" transform="translate(-0.8 -0.8)" />
      <path d={d} fill="none" stroke="oklch(0.6 0.02 85)" strokeWidth="0.9" opacity="0.6" transform="translate(0.8 0.8)" />
      <text fontFamily="Bodoni Moda Variable" fontSize="12.5" fontWeight="600" letterSpacing="4.2" fill="oklch(0.5 0.02 85)">
        <textPath href="#bn-seal-ring">{`ALL PRINTED · ${monthName(month).toUpperCase()} ${month.slice(0, 4)} · `.repeat(2)}</textPath>
      </text>
      <text x="100" y="116" textAnchor="middle" fontFamily="Bodoni Moda Variable" fontSize="46" fontWeight="700" fill="oklch(0.55 0.02 85)">
        L
      </text>
    </svg>
  );
}

/* ---------- past months: uncut sheets ---------- */

function Sheets({ ledger, months }: { ledger: Ledger; months: Month[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!months.length) return null;
  return (
    <section className="bn-sec bn-sheets">
      <h2 className="bn-h">Sheets</h2>
      {months.map((m, i) => (
        <Sheet key={m.month} ledger={ledger} m={m} age={i + 1} open={open === m.month} toggle={() => setOpen(open === m.month ? null : m.month)} />
      ))}
    </section>
  );
}

function Sheet({ ledger, m, age, open, toggle }: { ledger: Ledger; m: Month; age: number; open: boolean; toggle: () => void }) {
  const look = useMemo(() => {
    const r = rng(`sheet-${m.month}`);
    return { tilt: (r() - 0.5) * 0.7, foldX: 44 + r() * 12, foldY: 40 + r() * 20 };
  }, [m.month]);
  const capped = m.spending.filter((s) => s.capped);
  const rest = m.spending.filter((s) => !s.capped && s.spent !== 0);
  const n = m.spending.reduce((a, s) => a + s.n, 0) + m.unsorted.n;
  return (
    <article
      className={`bn-sheet age-${Math.min(age, 4)}`}
      style={{ "--tilt": `${look.tilt}deg`, "--fold-x": `${look.foldX}%`, "--fold-y": `${look.foldY}%` } as CSSProperties}
    >
      <div className="bn-sheet-paper">
        <i className="bn-crop tl" />
        <i className="bn-crop tr" />
        <i className="bn-crop bl" />
        <i className="bn-crop br" />
        <header className="bn-sheet-head">
          <h3>
            {monthName(m.month)} <span>{m.month.slice(0, 4)}</span>
          </h3>
          <b>{money(m.total, { whole: true })}</b>
          <button className="bn-link" onClick={toggle} aria-expanded={open}>
            {n} charges {open ? "▴" : "▾"}
          </button>
        </header>
        <div className="bn-sheet-notes">
          {capped.map((s) => (
            <figure key={s.category} style={ink(s.category)}>
              <NoteArt cat={s.category} name={s.name} month={m.month} denom={s.cap} spent={s.spent} detail="mini" />
              <figcaption>
                <span>{s.name}</span>
                <b>{money(s.spent, { whole: true })}</b>
                {s.cap != null && (s.spent > s.cap ? <em className="bn-over">{money(s.spent - s.cap, { whole: true })} over</em> : <em>of {money(s.cap, { whole: true })}</em>)}
                {m.waiting[s.category] ? <span className="bn-wait">+{money(m.waiting[s.category]!, { whole: true })}</span> : null}
              </figcaption>
            </figure>
          ))}
          {m.unsorted.n > 0 && (
            <figure className="bn-sheet-spec">
              <SpecimenArt seed={`sheet-${m.month}`} small />
              <figcaption>
                <span>Unsorted · {m.unsorted.n}</span>
                <b>{money(m.unsorted.spent, { whole: true })}</b>
              </figcaption>
            </figure>
          )}
        </div>
        <div className="bn-sheet-stamps">
          {rest.map((s) => (
            <figure key={s.category}>
              <StampArt cat={s.category} name={s.name} month={m.month} value={s.spent} mini />
              <figcaption>
                <span>{s.name}</span>
                <b>{money(s.spent, { whole: true })}</b>
              </figcaption>
            </figure>
          ))}
        </div>
        <ColourBar cats={ledger.categories} />
      </div>
      {open && <Register ledger={ledger} month={m.month} />}
    </article>
  );
}

/** The printer's control strip along the sheet's foot: every plate, with its tints. */
function ColourBar({ cats }: { cats: Category[] }) {
  return (
    <div className="bn-colourbar" aria-hidden="true">
      {cats.map((c) => (
        <span key={c.key} style={ink(c.key)} />
      ))}
      <span className="bn-colourbar-reg" />
    </div>
  );
}

/* ---------- a month's charges ---------- */

function Register({ ledger, month }: { ledger: Ledger; month: string }) {
  const txns = ledger.monthTxns(month);
  const groups: { key: string | null; name: string; txns: Txn[] }[] = [
    ...ledger.categories.map((c) => ({ key: c.key, name: c.name, txns: txns.filter((t) => t.category === c.key) })),
    { key: null, name: "Unsorted", txns: txns.filter((t) => !t.category) },
  ].filter((g) => g.txns.length);
  const name = (k: string | null) => ledger.categories.find((c) => c.key === k)?.name ?? "";
  return (
    <div className="bn-register">
      {groups.map((g) => {
        const sum = g.txns.reduce((a, t) => a + (t.amount == null ? 0 : -t.amount), 0);
        return (
          <section key={g.key ?? "none"} style={ink(g.key)} className={g.key ? "" : "is-unsorted"}>
            <h4>
              <i aria-hidden="true" />
              <span>{g.name}</span>
              <b>{money(sum)}</b>
              <small>{g.txns.length}</small>
            </h4>
            <ol>
              {g.txns.map((t) => (
                <li key={t.id}>
                  <span className="bn-r-date">{dayDate(t.date)}</span>
                  <span className="bn-r-name">
                    {t.name}
                    {!t.category && t.guess && <em> · {name(t.guess)}?</em>}
                  </span>
                  <span className="bn-r-amt">{t.amount == null ? chargeAmount(t) : money(-t.amount)}</span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

/* ---------- the bot ---------- */

export function replies(s: BotScene): Exchange[] {
  const c = (cents: number) => `<code>${money(cents)}</code>`;
  const name = (k: string) => s.categories.find((x) => x.key === k)?.name ?? k;
  const note = (sp: Spent) =>
    sp.cap == null ? `${sp.name}: ${c(sp.spent)} this month` : sp.left! >= 0 ? `${sp.name} note: ${c(sp.left!)} of ${c(sp.cap)} left` : `${sp.name} note spent · ${c(-sp.left!)} over`;
  const guess = s.unsure.guess;
  const order = guess ? [guess, ...s.categories.map((x) => x.key).filter((k) => k !== guess)] : s.categories.map((x) => x.key);
  const rows: string[][] = [];
  rows.push([name(order[0]!)]);
  for (let i = 1; i < order.length; i += 3) rows.push(order.slice(i, i + 3).map(name));
  const pad = Math.max(...s.caps.map((x) => x.name.length)) + 2;
  const left = s.caps
    .map((x) => (x.left! >= 0 ? `${x.name.padEnd(pad)}${money(x.left!).padStart(9)} of ${money(x.cap!, { whole: true })}` : `${x.name.padEnd(pad)}${money(-x.left!).padStart(9)} over`))
    .join("\n");
  const sms = (amount: number, date: string, payee: string) =>
    `A transaction of SGD ${(amount / 100).toFixed(2)} was made with your UOB Card ending 4444 on ${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(2, 4)} at ${payee.toUpperCase()}. If unauthorised, call 24/7 Fraud Hotline now`;
  return [
    { me: s.shared.sms, bot: [{ html: `${esc(s.shared.name)} · ${c(s.shared.amount)} → <b>${name(s.shared.category)}</b>\n${note(s.shared.after)}`, buttons: [["Change"]] }] },
    { me: s.unsure.sms || sms(s.unsure.amount, s.unsure.date, s.unsure.name), bot: [{ html: `${esc(s.unsure.name)} · ${c(s.unsure.amount)} · ${dayDate(s.unsure.date)}\nWhich plate?`, buttons: rows }] },
    { me: s.logged.typed, bot: [{ html: `${esc(s.logged.name)} · ${c(s.logged.amount)} PayLah → <b>${name(s.logged.category)}</b>\n${note(s.logged.after)}`, buttons: [["Change", "Undo"]] }] },
    { me: "/left", bot: [{ html: `<pre>${esc(left)}</pre>` }] },
    { me: sms(s.over.amount, s.over.date, s.over.name), bot: [{ html: `${esc(s.over.name)} · ${c(s.over.amount)} → <b>${name(s.over.category)}</b>\n${note(s.over.after)}`, buttons: [["Change"]] }] },
  ];
}
