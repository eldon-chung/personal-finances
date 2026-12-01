// The printed things: a category's note (its cap is the denomination, spending punches it), an
// uncapped category's revenue stamp, and the blank specimen an unsorted payee waits on.

import { memo, useId, useMemo } from "react";
import { band, dotWord, fibres, frame, perforation, punches, rng, rosette, trochoid, underprint } from "./guilloche.ts";
import { PAPER, TABLE, ink, iris, plate } from "./plates.ts";
import { monthName } from "../../format.ts";

const W = 1000, H = 470;

const cleanId = (s: string) => s.replace(/[^a-zA-Z0-9]/g, "");

/** A serial from the category and month: two letters, the month, and a seeded number. */
export function serial(cat: string, month: string): string {
  const r = rng(`serial-${cat}-${month}`);
  return `${cat.slice(0, 2).toUpperCase()} ${month.slice(2, 4)}${month.slice(5, 7)} ${String(Math.floor(r() * 900000) + 100000)}`;
}

interface NoteProps {
  cat: string;
  name: string;
  month: string;
  /** The cap, in cents; null while it's unissued */
  denom: number | null;
  /** Spent over cap; 1 or more is fully cancelled */
  spent: number;
  detail?: "full" | "mini";
  /** Lines that draw themselves in when printed */
  drawClass?: string;
}

/** The note's art: paper, underprint, frame, medallion, numerals, then the punches. */
export const NoteArt = memo(function NoteArt({ cat, name, month, denom, spent, detail = "full", drawClass = "" }: NoteProps) {
  const uid = cleanId(useId());
  const mini = detail === "mini";
  const art = useMemo(() => {
    const r = rng(`note-${cat}-${month}`);
    const lobes = [14, 16, 18, 20, 22][Math.floor(r() * 5)]!;
    const twist = 0.2 + r() * 0.14;
    const R = [60, 64, 70][Math.floor(r() * 3)]!;
    return {
      under: underprint({ x: 40, y: 40, w: W - 80, h: H - 80, gap: mini ? 9 : 5, amp: 3 + r() * 3, wave: 70 + r() * 50, drift: 0.5 + r() * 0.6 }),
      frameA: frame(W, H, 14, 30, mini ? 3 : 6, 40 + Math.floor(r() * 12), 0.9),
      frameB: mini ? "" : frame(W, H, 14, 30, 4, 40 + Math.floor(r() * 12), 2.2 + r()),
      med: rosette({ cx: 520, cy: 292, r0: 46, r1: 126, rings: mini ? 10 : 24, lobes, amp: 9, twist, lobes2: 7, amp2: 4 + r() * 3, steps: mini ? 160 : 300 }),
      ring: rosette({ cx: 520, cy: 292, r0: 106, r1: 134, rings: mini ? 6 : 16, lobes: lobes + 6, amp: 5, twist: twist * 0.8, lobes2: 3, amp2: 3, steps: mini ? 160 : 320 }),
      core: rosette({ cx: 520, cy: 292, r0: 6, r1: 42, rings: mini ? 6 : 14, lobes: lobes / 2, amp: 4, twist: twist * 1.6, steps: mini ? 90 : 160 }),
      troch: mini ? "" : trochoid({ cx: 520, cy: 292, R, r: 22, d: 18 + r() * 4, scale: 128 / (R - 22 + 20), rot: r() * Math.PI, steps: 2400 }),
      cartouche: rosette({ cx: 806, cy: 318, r0: 84, r1: 100, rings: mini ? 4 : 9, lobes: 26, amp: 4, twist: 0.5, steps: mini ? 120 : 260 }),
      fib: fibres(r, W, H, mini ? 14 : 46),
    };
  }, [cat, month, mini]);
  const frac = denom ? spent / denom : 0;
  const holes = useMemo(() => (frac > 0 ? punches(W, H, frac, mini ? 46 : 34, mini ? 22 : 20) : []), [frac, mini]);
  const hr = mini ? 8.5 : 5.4;
  const long = name.length > 9;
  const p = plate(cat);
  const [i1, i2, i3] = iris(cat);
  const figure = denom == null ? "" : Math.round(denom / 100).toLocaleString("en-SG");
  const size = Math.min(150, 250 / Math.max(1, figure.length * 0.62));
  const draw = drawClass ? `${drawClass}` : undefined;

  return (
    <svg className="bn-art" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name} note${denom ? `, ${figure}` : ""}`}>
      <defs>
        <linearGradient id={`iris${uid}`} x1="0" x2="1" y1="0" y2="0.2">
          <stop offset="0" stopColor={i1} />
          <stop offset="0.5" stopColor={i2} />
          <stop offset="1" stopColor={i3} />
        </linearGradient>
        <pattern id={`hatch${uid}`} width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
          <rect width="3.2" height="3.2" fill={ink(cat, 0.82, 0.03)} />
          <line x1="0" y1="0" x2="0" y2="3.2" stroke={p} strokeWidth="2.1" />
        </pattern>
        <mask id={`field${uid}`}>
          <rect width={W} height={H} fill="#fff" />
          <ellipse cx="190" cy="262" rx="104" ry="144" fill="#000" />
          <ellipse cx="806" cy="318" rx="104" ry="104" fill="#000" />
        </mask>
        <radialGradient id={`wm${uid}`}>
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <filter id={`soft${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id={`grain${uid}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={7} />
          <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.3  0 0 0 0 0.22  0 0 0 0.09 0" />
        </filter>
        <clipPath id={`paper${uid}`}>
          <rect width={W} height={H} rx="10" />
        </clipPath>
        <path id={`ring${uid}`} d="M520 150a142 142 0 1 1-.1 0" />
      </defs>
      <g clipPath={`url(#paper${uid})`}>
        <rect width={W} height={H} fill={PAPER} />
        <rect width={W} height={H} fill={ink(cat, 0.955, 0.02)} opacity="0.4" />
        {!mini && <rect width={W} height={H} filter={`url(#grain${uid})`} />}
        {art.fib.map((x, i) => (
          <path key={i} d={x.d} fill="none" stroke={["oklch(0.55 0.15 25)", "oklch(0.5 0.12 250)", "oklch(0.62 0.12 85)"][x.ink]} strokeWidth="1.1" opacity="0.45" />
        ))}
        <g mask={`url(#field${uid})`}>
          <path className={draw} d={art.under} fill="none" stroke={`url(#iris${uid})`} strokeWidth={mini ? 1.1 : 0.7} opacity="0.8" />
        </g>
        {/* watermark: a shadow of the category's initial in the window */}
        <ellipse cx="190" cy="262" rx="104" ry="144" fill={`url(#wm${uid})`} />
        <g filter={`url(#soft${uid})`} opacity="0.32">
          <text x="194" y="330" textAnchor="middle" fontFamily="Bodoni Moda Variable" fontSize="210" fontWeight="700" fill={ink(cat, 0.7, 0.04)}>
            {name[0]}
          </text>
          <text x="186" y="324" textAnchor="middle" fontFamily="Bodoni Moda Variable" fontSize="210" fontWeight="700" fill="#fff">
            {name[0]}
          </text>
        </g>
        <ellipse cx="190" cy="262" rx="104" ry="144" fill="none" stroke={p} strokeWidth="0.7" opacity="0.5" />
        <path className={draw} d={art.frameA} fill="none" stroke={ink(cat, 0.4, 0.12)} strokeWidth={mini ? 1.5 : 0.9} />
        {art.frameB && <path className={draw} d={art.frameB} fill="none" stroke={`url(#iris${uid})`} strokeWidth="0.55" />}
        <rect x="12" y="12" width={W - 24} height={H - 24} rx="4" fill="none" stroke={ink(cat, 0.36, 0.1)} strokeWidth="1.8" />
        <rect x="50" y="50" width={W - 100} height={H - 100} rx="2" fill="none" stroke={ink(cat, 0.36, 0.1)} strokeWidth="1" />
        <path className={draw} d={art.med} fill="none" stroke={ink(cat, 0.42, 0.12)} strokeWidth={mini ? 1.3 : 0.7} />
        <path className={draw} d={art.ring} fill="none" stroke={ink(cat, 0.3, 0.09)} strokeWidth={mini ? 1 : 0.5} />
        {art.troch && <path className={draw} d={art.troch} fill="none" stroke={`url(#iris${uid})`} strokeWidth="0.5" />}
        <path className={draw} d={art.core} fill="none" stroke={ink(cat, 0.3, 0.09)} strokeWidth={mini ? 1.1 : 0.6} />
        <path className={draw} d={art.cartouche} fill="none" stroke={p} strokeWidth={mini ? 1 : 0.5} opacity="0.85" />
        {!mini && (
          <text fontFamily="IBM Plex Mono" fontSize="7.2" fill={p} letterSpacing="0.6">
            <textPath href={`#ring${uid}`}>{`${name.toUpperCase()} · ${monthName(month).toUpperCase()} ${month.slice(0, 4)} · LEDGER · `.repeat(9)}</textPath>
          </text>
        )}
        <text x="520" y="90" textAnchor="middle" fontFamily="Bodoni Moda Variable" fontSize={long ? 34 : 44} fontWeight="650" letterSpacing={long ? 6 : 9} fill={ink(cat, 0.3, 0.09)}>
          {name.toUpperCase()}
        </text>
        <text x="520" y="116" textAnchor="middle" fontFamily="Bodoni Moda Variable" fontSize="17" fontWeight="500" letterSpacing="6" fill={p}>
          {`${monthName(month).toUpperCase()} · ${month.slice(0, 4)}`}
        </text>
        {!mini && (
          <text x="520" y="130" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="5.4" textLength="400" lengthAdjust="spacingAndGlyphs" fill={p} letterSpacing="0.3">
            {`LEDGER${name.toUpperCase()}${month.replace("-", "")}`.repeat(6)}
          </text>
        )}
        <text x="66" y="88" fontFamily="IBM Plex Mono" fontSize="24" fontWeight="500" letterSpacing="2" fill="oklch(0.5 0.17 28)">
          {serial(cat, month)}
        </text>
        {denom != null && (
          <>
            <text x="934" y="96" textAnchor="end" fontFamily="Bodoni Moda Variable" fontSize="54" fontWeight="700" fill={ink(cat, 0.3, 0.09)}>
              {figure}
            </text>
            <text x="66" y="404" fontFamily="Bodoni Moda Variable" fontSize="42" fontWeight="700" fill={p}>
              {figure}
            </text>
            <text x="806" y={318 + size * 0.34} textAnchor="middle" fontFamily="Bodoni Moda Variable" fontSize={size} fontWeight="800" fill={`url(#hatch${uid})`} stroke={ink(cat, 0.28, 0.09)} strokeWidth="1.6" paintOrder="stroke">
              {figure}
            </text>
            <text x="806" y="410" textAnchor="middle" fontFamily="Bodoni Moda Variable" fontSize="15" fontWeight="600" letterSpacing="7" fill={p}>
              DOLLARS
            </text>
          </>
        )}
        {holes.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={hr} fill={TABLE} />
            <path d={`M${x - hr} ${y}a${hr} ${hr} 0 0 0 ${hr * 2} 0`} fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="1.1" />
          </g>
        ))}
      </g>
    </svg>
  );
});

/** A blank specimen: paper and fibres, the plate's frame and medallion pressed blind (no ink), SPECIMEN punched. */
export const SpecimenArt = memo(function SpecimenArt({ seed, small = false }: { seed: string; small?: boolean }) {
  const uid = cleanId(useId());
  const art = useMemo(() => {
    const r = rng(`specimen-${seed}`);
    return {
      frame: frame(W, H, 14, 30, small ? 2 : 4, 44, 1.3),
      med: rosette({ cx: 806, cy: 250, r0: 40, r1: 130, rings: small ? 6 : 14, lobes: 18, amp: 8, twist: 0.26, steps: small ? 120 : 240 }),
      fib: fibres(r, W, H, small ? 10 : 40),
      holes: dotWord("SPECIMEN", small ? 120 : 64, small ? 300 : 330, small ? 16 : 11.5),
    };
  }, [seed, small]);
  return (
    <svg className="bn-art" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <defs>
        <clipPath id={`sp${uid}`}>
          <rect width={W} height={H} rx="10" />
        </clipPath>
        <filter id={`grain${uid}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={3} />
          <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.3  0 0 0 0 0.22  0 0 0 0.1 0" />
        </filter>
      </defs>
      <g clipPath={`url(#sp${uid})`}>
        <rect width={W} height={H} fill={PAPER} />
        {!small && <rect width={W} height={H} filter={`url(#grain${uid})`} />}
        {art.fib.map((x, i) => (
          <path key={i} d={x.d} fill="none" stroke={["oklch(0.55 0.15 25)", "oklch(0.5 0.12 250)", "oklch(0.62 0.12 85)"][x.ink]} strokeWidth="1.1" opacity="0.4" />
        ))}
        {/* blind embossing: a light edge above, a shadow below */}
        <g fill="none" strokeWidth={small ? 1.6 : 0.9}>
          <path d={art.frame} stroke="#fff" opacity="0.9" transform="translate(-1 -1)" />
          <path d={art.frame} stroke="oklch(0.55 0.02 80)" opacity="0.35" transform="translate(1 1)" />
          <path d={art.med} stroke="#fff" opacity="0.9" transform="translate(-1 -1)" />
          <path d={art.med} stroke="oklch(0.55 0.02 80)" opacity="0.3" transform="translate(1 1)" />
        </g>
        <rect x="12" y="12" width={W - 24} height={H - 24} rx="4" fill="none" stroke="oklch(0.6 0.02 80)" strokeWidth="1" opacity="0.5" />
        {!small && (
          <text x="934" y="88" textAnchor="end" fontFamily="IBM Plex Mono" fontSize="24" letterSpacing="2" fill="oklch(0.5 0.17 28)">
            000000
          </text>
        )}
        {art.holes.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={small ? 5.6 : 4.1} fill={TABLE} />
            <path d={`M${x - 4} ${y}a4 4 0 0 0 8 0`} fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="1" />
          </g>
        ))}
      </g>
    </svg>
  );
});

const SW = 300, SH = 360;

/** A revenue stamp for an uncapped category: perforated, its value the month's spending. */
export const StampArt = memo(function StampArt({ cat, name, month, value, mini = false }: { cat: string; name: string; month: string; value: number; mini?: boolean }) {
  const uid = cleanId(useId());
  const art = useMemo(() => {
    const r = rng(`stamp-${cat}-${month}`);
    return {
      ring: rosette({ cx: SW / 2, cy: 146, r0: 20, r1: 86, rings: mini ? 7 : 16, lobes: 12 + Math.floor(r() * 3) * 2, amp: 6, twist: 0.3, steps: mini ? 120 : 220 }),
      edge: band({ x0: 40, y0: 262, x1: SW - 40, y1: 262, width: 14, lines: mini ? 2 : 4, wave: 22, phase: 1.1 }),
      holes: perforation(SW, SH, 24),
    };
  }, [cat, month, mini]);
  const blank = value === 0;
  const p = blank ? "oklch(0.72 0.012 85)" : plate(cat, 0.55);
  const figure = `$${Math.round(value / 100).toLocaleString("en-SG")}`;
  return (
    <svg className="bn-art" viewBox={`0 0 ${SW} ${SH}`} role="img" aria-label={`${name}, ${figure}`}>
      <defs>
        <clipPath id={`st${uid}`}>
          <rect width={SW} height={SH} />
        </clipPath>
      </defs>
      <g clipPath={`url(#st${uid})`}>
        <rect width={SW} height={SH} fill={PAPER} />
        <rect x="22" y="22" width={SW - 44} height={SH - 44} fill={blank ? PAPER : ink(cat, 0.93, 0.02)} stroke={p} strokeWidth="2" />
        <rect x="30" y="30" width={SW - 60} height={SH - 60} fill="none" stroke={p} strokeWidth="0.8" />
        <path d={art.ring} fill="none" stroke={p} strokeWidth={mini ? 1.3 : 0.7} opacity="0.75" />
        <path d={art.edge} fill="none" stroke={p} strokeWidth="0.8" />
        <text x={SW / 2} y="72" textAnchor="middle" fontFamily="Bodoni Moda Variable" fontSize="24" fontWeight="650" letterSpacing="4" fill={blank ? p : ink(cat, 0.32, 0.05)}>
          {name.toUpperCase()}
        </text>
        {!blank && <text x={SW / 2} y="176" textAnchor="middle" fontFamily="Bodoni Moda Variable" fontSize={figure.length > 5 ? 62 : 76} fontWeight="800" fill={ink(cat, 0.3, 0.06)} stroke={PAPER} strokeWidth="6" paintOrder="stroke">
          {figure}
        </text>}
        <text x={SW / 2} y="306" textAnchor="middle" fontFamily="Bodoni Moda Variable" fontSize="17" fontWeight="500" letterSpacing="5" fill={p}>
          {monthName(month, true).toUpperCase()} {month.slice(0, 4)}
        </text>
        {art.holes.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="7.5" fill={TABLE} />
        ))}
      </g>
    </svg>
  );
});
