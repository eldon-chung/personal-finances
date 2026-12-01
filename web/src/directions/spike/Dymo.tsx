// Embossed label tape: raised, stress-whitened letters on coloured plastic. Each letter sits a
// little unevenly, as a hand-turned label maker leaves it, seeded by the text.

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { rng } from "./seed.ts";

export type Tape = "red" | "green" | "blue" | "black";

export const TAPE: Record<string, Tape> = { food: "red", groceries: "green", discretionary: "blue" };
export const tapeOf = (category: string): Tape => TAPE[category] ?? "black";

function Letters({ text }: { text: string }) {
  const r = rng("dymo:" + text);
  return (
    <>
      {[...text.toUpperCase()].map((ch, i) => {
        const y = (r() - 0.5) * 1.1;
        const o = 0.84 + r() * 0.16;
        return (
          <span key={i} className={ch === " " ? "sp-dy-sp" : undefined} style={{ transform: `translateY(${y.toFixed(2)}px)`, opacity: o }}>
            {ch === " " ? " " : ch}
          </span>
        );
      })}
    </>
  );
}

export function Dymo({ text, tape = "black", size = "md", className = "", after }: { text: string; tape?: Tape; size?: "sm" | "md" | "lg"; className?: string; after?: ReactNode }) {
  const r = rng("cut:" + text);
  const style = { "--cl": `${(r() * 3).toFixed(1)}px`, "--cr": `${(r() * 3).toFixed(1)}px` } as React.CSSProperties;
  return (
    <span className={`sp-dymo sp-dymo--${tape} sp-dymo--${size} ${className}`} style={style} aria-label={text}>
      <span className="sp-tape">
        <span className="sp-dy-text" aria-hidden>
          <Letters text={text} />
        </span>
        {after}
      </span>
    </span>
  );
}

/** A tape you press. */
export function DymoButton({ text, tape = "black", size = "md", className = "", after, ...rest }: { text: string; tape?: Tape; size?: "sm" | "md" | "lg"; after?: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`sp-tapebtn ${className}`} {...rest}>
      <Dymo text={text} tape={tape} size={size} after={after} />
    </button>
  );
}
