// E · pieces from A's book: wear, pencil and ink, the tick, the ruling-off, figures that ink in.

import { gsap } from "gsap";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { centsOf, dollarsOf, fig } from "./util.ts";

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

/** Wear for a page: a thumbed corner, toned edges, a little foxing. */
export function wear(seed: string): CSSProperties {
  const r = seeded(seed);
  return {
    ["--thumb-x" as string]: `${88 + r() * 8}%`,
    ["--thumb-y" as string]: `${90 + r() * 7}%`,
    ["--thumb-r" as string]: `${150 + r() * 90}px`,
    ["--thumb-a" as string]: (0.05 + r() * 0.05).toFixed(3),
    ["--tone" as string]: (0.1 + r() * 0.08).toFixed(3),
    ["--fox-x" as string]: `${10 + r() * 70}%`,
    ["--fox-y" as string]: `${10 + r() * 70}%`,
  };
}

export type Hand = "pencil" | "ink" | "red";

/** The pen going over a figure, left to right. */
export function inkIn(el: Element | null, delay = 0) {
  if (!el || reduced()) return;
  gsap.fromTo(el, { clipPath: "inset(-40% 100% -40% 0)" }, { clipPath: "inset(-40% 0% -40% 0)", duration: 0.32, delay, ease: "power1.inOut" });
}

/**
 * A figure in whole dollars, written in a hand. When its value changes after it was first
 * written (a payee posted into it), it's inked in again.
 */
export function Fig({ cents, hand, cents2 = false, paren = false, className = "" }: { cents: number; hand: Hand; cents2?: boolean; paren?: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const was = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (was.current != null && was.current !== cents && hand !== "pencil") inkIn(ref.current);
    was.current = cents;
  }, [cents, hand]);
  const t = fig(cents, cents2);
  return (
    <span ref={ref} className={`fig ${hand} ${className}`}>
      {paren ? `(${t})` : t}
    </span>
  );
}

/** A money column's figure: dollars, the red rule, cents (no point, as ledgers write). */
export function Money({ cents, hand }: { cents: number; hand: Hand }) {
  return (
    <span className={`money ${hand}`}>
      <span className="d">{dollarsOf(cents)}</span>
      <span className="c">{centsOf(cents)}</span>
    </span>
  );
}

/** The clerk's tick in the margin, drawn as it appears. */
export function Tick({ draw = false }: { draw?: boolean }) {
  const ref = useRef<SVGPathElement>(null);
  useLayoutEffect(() => {
    if (!draw || reduced() || !ref.current) return;
    const t = gsap.fromTo(ref.current, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.2, delay: 0.22, ease: "power2.out" });
    return () => {
      t.progress(1).kill();
    };
  }, [draw]);
  return (
    <svg className="tick" viewBox="0 0 16 14" aria-hidden>
      <path ref={ref} d="M1.6 7.6 C3.4 8.6 4.6 10.2 5.6 12.2 C7.6 7.4 10.6 3.6 14.6 1.4" pathLength={1} />
    </svg>
  );
}

/** The day book ruled off when nothing is left to post: a double rule, and a diagonal through the rest. */
export function RuleOff({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!animate || reduced() || !ref.current) return;
    const els = ref.current.querySelectorAll(".ro");
    const t = gsap.fromTo(els, { clipPath: "inset(-6px 100% -6px 0)" }, { clipPath: "inset(-6px 0% -6px 0)", duration: 0.55, stagger: 0.24, ease: "power2.inOut", delay: 0.15 });
    return () => {
      t.progress(1).kill();
    };
  }, [animate]);
  return (
    <div ref={ref} className="rule-off" aria-hidden>
      <span className="ro dbl-a" />
      <span className="ro dbl-b" />
      <svg className="ro diag" viewBox="0 0 100 100" preserveAspectRatio="none">
        <line x1="0.5" y1="97" x2="99.5" y2="8" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

/** Printed matter: the stationer's green, small caps. */
export function Printed({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`printed ${className}`}>{children}</span>;
}
