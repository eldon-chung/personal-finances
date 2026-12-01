// Thermal paper: glossy white that yellows, grey dot print that fades, torn by the printer's bar
// at both ends, curling where it was torn. `age` is 0 for fresh paper, 1 for months old.

import { forwardRef, useMemo, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { rng, tornClip } from "./seed.ts";

export function ageStyle(seed: string, age: number): CSSProperties {
  const r = rng(seed + ":age");
  const a = Math.max(0, Math.min(1, age + (r() - 0.5) * 0.12));
  // Paper warms toward yellow; the print loses density.
  const paperL = 0.975 - a * 0.03;
  const paperC = 0.006 + a * 0.032;
  const ink = 0.3 + a * 0.26;
  return {
    "--paper": `oklch(${paperL.toFixed(3)} ${paperC.toFixed(3)} 92)`,
    "--paper-edge": `oklch(${(paperL - 0.07).toFixed(3)} ${(paperC + 0.01).toFixed(3)} 88)`,
    "--ink": `oklch(${ink.toFixed(3)} 0.012 260)`,
    "--ink-faint": `oklch(${Math.min(0.62, ink + 0.2).toFixed(3)} 0.01 260)`,
    "--red": `oklch(${(0.5 + a * 0.12).toFixed(3)} ${(0.17 - a * 0.06).toFixed(3)} 25)`,
    "--tilt": `${((r() - 0.5) * 1.6).toFixed(2)}deg`,
  } as CSSProperties;
}

interface Props extends HTMLAttributes<HTMLDivElement> {
  seed: string;
  age?: number;
  teeth?: number;
  tilt?: boolean;
  children: ReactNode;
}

export const Paper = forwardRef<HTMLDivElement, Props>(function Paper({ seed, age = 0, teeth = 40, tilt = true, className = "", style, children, ...rest }, ref) {
  const clip = useMemo(() => tornClip(seed, teeth), [seed, teeth]);
  return (
    <div ref={ref} className={`sp-paperwrap ${tilt ? "sp-tilt" : ""} ${className}`} style={{ ...ageStyle(seed, age), ...style }} {...rest}>
      <div className="sp-curl" aria-hidden />
      <div className="sp-shadowed">
        <div className="sp-paper" style={{ clipPath: clip }}>
          {children}
        </div>
      </div>
    </div>
  );
});

/** A line of print: a label at the left, figures at the right. */
export function Row({ l, r, className = "" }: { l: ReactNode; r?: ReactNode; className?: string }) {
  return (
    <div className={`sp-row ${className}`}>
      <span className="sp-l">{l}</span>
      {r != null && <span className="sp-r">{r}</span>}
    </div>
  );
}

export const Dash = ({ double }: { double?: boolean }) => <div className={double ? "sp-dash sp-dash2" : "sp-dash"} aria-hidden />;
