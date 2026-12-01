// Small pieces of the Ledger direction: figures written as a ledger writes them (dollars, the
// red rule, cents), pencil and ink, the tick, and the moments that ink them.

import { gsap } from "gsap";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type React from "react";

export const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useNarrow(q = "(max-width: 760px)") {
  const [m, setM] = useState(() => typeof matchMedia !== "undefined" && matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

/** Column heads as a stationer prints them: full, and cut down for a phone's narrow columns. */
const SHORT: Record<string, [string, string]> = {
  food: ["Food", "Food"],
  groceries: ["Groceries", "Groc."],
  discretionary: ["Discret.", "Discr."],
  transport: ["Transport", "Transp."],
  fixed: ["Fixed", "Fixed"],
  health: ["Health", "Health"],
  tax: ["Tax", "Tax"],
};
export const head = (key: string, name: string, narrow: boolean) => SHORT[key]?.[narrow ? 1 : 0] ?? name;

/** A seeded random stream, so a page's wear is the same every visit. */
export function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** Whole dollars with separators. */
export const dollars = (cents: number) => Math.floor(Math.abs(cents) / 100).toLocaleString("en-SG");
export const centsOf = (cents: number) => String(Math.abs(cents) % 100).padStart(2, "0");
/** Rounded whole dollars, for the abstract. */
export const whole = (cents: number) => Math.round(Math.abs(cents) / 100).toLocaleString("en-SG");

// Cells that were just posted ink in once. Freshness is by time, not taken on first read, so
// React's development double-run of effects still plays the moment.
const fresh = new Map<string, number>();
export const markFresh = (...ids: string[]) => ids.forEach((id) => fresh.set(id, performance.now()));
const isFresh = (id: string | undefined) => !!id && performance.now() - (fresh.get(id) ?? -1e9) < 700;

export type Hand = "pencil" | "ink" | "red";

/** The pen going over a figure left to right, with the pencil under it fading. */
function useInk(ref: React.RefObject<HTMLElement | null>, ghost: React.RefObject<HTMLElement | null> | null, id: string | undefined, on: boolean, key: unknown) {
  useLayoutEffect(() => {
    if (!on || !isFresh(id) || reduced() || !ref.current) return;
    const tl = gsap.timeline();
    tl.fromTo(ref.current, { clipPath: "inset(-30% 100% -30% 0)" }, { clipPath: "inset(-30% 0% -30% 0)", duration: 0.34, ease: "power1.inOut" });
    tl.fromTo(ref.current, { filter: "blur(0.6px)" }, { filter: "blur(0px)", duration: 0.5, ease: "power2.out" }, 0.08);
    if (ghost?.current) tl.fromTo(ghost.current, { opacity: 1 }, { opacity: 0, duration: 0.35 }, 0.22);
    return () => {
      tl.progress(1).kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, on, key]);
}

/**
 * A figure in a money column: dollars, then cents past the red rule (no point, as ledgers write).
 * Freshly inked, the pen goes over the pencil left to right.
 */
export function Fig({ cents, hand, id }: { cents: number; hand: Hand; id?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const ghost = useRef<HTMLSpanElement>(null);
  const wet = hand !== "pencil" && isFresh(id);
  useInk(ref, ghost, id, hand !== "pencil", hand);
  const neg = cents < 0;
  const d = (neg ? "−" : "") + dollars(cents);
  return (
    <span className={`fig ${hand}`}>
      {wet && (
        <span ref={ghost} className="fig-ghost pencil" aria-hidden>
          <span className="d">{d}</span>
          <span className="c">{centsOf(cents)}</span>
        </span>
      )}
      <span ref={ref} className="fig-ink">
        <span className="d">{d}</span>
        <span className="c">{centsOf(cents)}</span>
      </span>
    </span>
  );
}

/** A figure written whole, for the abstract; also inks in when fresh. */
export function Whole({ cents, hand, id, paren, className = "" }: { cents: number; hand: Hand; id?: string; paren?: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useInk(ref, null, id, hand !== "pencil", cents);
  return (
    <span ref={ref} className={`whole ${hand} ${className}`}>
      {paren ? `(${whole(cents)})` : whole(cents)}
    </span>
  );
}

/** The clerk's tick in the margin. */
export function Tick({ id }: { id: string }) {
  const ref = useRef<SVGPathElement>(null);
  useLayoutEffect(() => {
    if (!isFresh("t:" + id) || reduced() || !ref.current) return;
    const t = gsap.fromTo(ref.current, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.22, delay: 0.26, ease: "power2.out" });
    return () => {
      t.progress(1).kill();
    };
  }, [id]);
  return (
    <svg className="tick" viewBox="0 0 16 14" aria-hidden>
      <path ref={ref} d="M1.6 7.6 C3.4 8.6 4.6 10.2 5.6 12.2 C7.6 7.4 10.6 3.6 14.6 1.4" pathLength={1} />
    </svg>
  );
}

/** Strikes a figure through in red (a ledger is never erased), then runs `then`. */
export function strike(cell: HTMLElement, then: () => void) {
  if (reduced()) return then();
  const line = document.createElement("span");
  line.className = "strike";
  cell.appendChild(line);
  gsap.fromTo(line, { scaleX: 0 }, { scaleX: 1, duration: 0.18, ease: "power1.in", onComplete: () => setTimeout(() => { line.remove(); then(); }, 120) });
}

/** The page ruled off when nothing is left to post: a double rule, and a diagonal through the rest. */
export function RuleOff({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!animate || reduced() || !ref.current) return;
    const els = ref.current.querySelectorAll(".ro");
    const t = gsap.fromTo(els, { clipPath: "inset(-6px 100% -6px 0)" }, { clipPath: "inset(-6px 0% -6px 0)", duration: 0.55, stagger: 0.22, ease: "power2.inOut", delay: 0.35 });
    return () => {
      t.progress(1).kill();
    };
  }, [animate]);
  return (
    <div ref={ref} className="rule-off" aria-hidden>
      <span className="ro dbl-a" />
      <span className="ro dbl-b" />
      <svg className="ro diag" viewBox="0 0 100 100" preserveAspectRatio="none">
        <line x1="0.5" y1="97" x2="99.5" y2="12" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

/** A printed head: small caps in the stationer's green. */
export function Printed({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`printed ${className}`}>{children}</span>;
}
