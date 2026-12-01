// Security-print line work, generated: guilloche rosettes and borders, underprint, fibres and
// perforations. Every pattern is seeded, so a month's note looks the same on every visit.

/** A seeded random source (mulberry32 over a string hash). */
export function rng(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => (Math.round(n * 10) / 10).toString();

function poly(pts: [number, number][], close = true): string {
  let d = `M${f(pts[0]![0])} ${f(pts[0]![1])}`;
  for (let i = 1; i < pts.length; i++) d += `L${f(pts[i]![0])} ${f(pts[i]![1])}`;
  return close ? d + "Z" : d;
}

/**
 * A rosette of wavy rings: each ring's radius swings with two harmonics, and each ring is turned a
 * little from the last, so the rings interlace into the moiré of a guilloche medallion.
 */
export function rosette(o: { cx: number; cy: number; r0: number; r1: number; rings: number; lobes: number; amp: number; twist: number; lobes2?: number; amp2?: number; steps?: number }): string {
  const steps = o.steps ?? 360;
  let d = "";
  for (let k = 0; k < o.rings; k++) {
    const rr = o.r0 + ((o.r1 - o.r0) * k) / Math.max(1, o.rings - 1);
    const pts: [number, number][] = [];
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const r = rr + o.amp * Math.sin(o.lobes * t + k * o.twist) + (o.amp2 ?? 0) * Math.sin((o.lobes2 ?? 0) * t - k * o.twist * 0.6);
      pts.push([o.cx + r * Math.cos(t), o.cy + r * Math.sin(t)]);
    }
    d += poly(pts);
  }
  return d;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** A hypotrochoid (the spirograph curve): R and r whole numbers, so it closes. */
export function trochoid(o: { cx: number; cy: number; R: number; r: number; d: number; scale: number; rot?: number; steps?: number }): string {
  const loops = o.r / gcd(o.R, o.r);
  const steps = o.steps ?? 1400;
  const pts: [number, number][] = [];
  const k = (o.R - o.r) / o.r;
  const rot = o.rot ?? 0;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2 * loops;
    const x = (o.R - o.r) * Math.cos(t) + o.d * Math.cos(k * t);
    const y = (o.R - o.r) * Math.sin(t) - o.d * Math.sin(k * t);
    const c = Math.cos(rot), s = Math.sin(rot);
    pts.push([o.cx + o.scale * (x * c - y * s), o.cy + o.scale * (x * s + y * c)]);
  }
  return poly(pts);
}

/** A braided band along a straight run: phase-shifted sine lines between two edges. */
export function band(o: { x0: number; y0: number; x1: number; y1: number; width: number; lines: number; wave: number; phase: number; steps?: number }): string {
  const len = Math.hypot(o.x1 - o.x0, o.y1 - o.y0);
  const ux = (o.x1 - o.x0) / len, uy = (o.y1 - o.y0) / len;
  const nx = -uy, ny = ux;
  const steps = o.steps ?? Math.ceil(len / 3);
  let d = "";
  for (let k = 0; k < o.lines; k++) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const s = (i / steps) * len;
      const off = (o.width / 2) * Math.sin((s / o.wave) * Math.PI * 2 + k * o.phase);
      pts.push([o.x0 + ux * s + nx * off, o.y0 + uy * s + ny * off]);
    }
    d += poly(pts, false);
  }
  return d;
}

/** The frame: a braided band on all four sides of a rectangle, inset from its edge. */
export function frame(w: number, h: number, inset: number, width: number, lines: number, wave: number, phase: number): string {
  const a = inset + width / 2;
  return [
    band({ x0: a, y0: a, x1: w - a, y1: a, width, lines, wave, phase }),
    band({ x0: w - a, y0: a, x1: w - a, y1: h - a, width, lines, wave, phase }),
    band({ x0: w - a, y0: h - a, x1: a, y1: h - a, width, lines, wave, phase }),
    band({ x0: a, y0: h - a, x1: a, y1: a, width, lines, wave, phase }),
  ].join("");
}

/** Underprint: fine wavy lines across a field, the ground every note is printed on. */
export function underprint(o: { x: number; y: number; w: number; h: number; gap: number; amp: number; wave: number; drift: number }): string {
  let d = "";
  for (let y = o.y; y <= o.y + o.h; y += o.gap) {
    const pts: [number, number][] = [];
    const k = (y - o.y) / o.gap;
    for (let x = o.x; x <= o.x + o.w; x += 6) pts.push([x, y + o.amp * Math.sin((x / o.wave) * Math.PI * 2 + k * o.drift)]);
    d += poly(pts, false);
  }
  return d;
}

/** Security fibres: short curved threads in the paper, in a few inks. */
export function fibres(rand: () => number, w: number, h: number, n: number): { d: string; ink: number }[] {
  const out: { d: string; ink: number }[] = [];
  for (let i = 0; i < n; i++) {
    const x = rand() * w, y = rand() * h;
    const a = rand() * Math.PI * 2, len = 8 + rand() * 14, bend = (rand() - 0.5) * 10;
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    const mx = (x + x2) / 2 - Math.sin(a) * bend, my = (y + y2) / 2 + Math.cos(a) * bend;
    out.push({ d: `M${f(x)} ${f(y)}Q${f(mx)} ${f(my)} ${f(x2)} ${f(y2)}`, ink: Math.floor(rand() * 3) });
  }
  return out;
}

/** Punched holes over the left part of a note: the spent part, cancelled. */
export function punches(w: number, h: number, frac: number, gap: number, margin: number): [number, number][] {
  const out: [number, number][] = [];
  const until = Math.min(1, Math.max(0, frac)) * w;
  for (let x = margin; x <= until && x <= w - margin; x += gap)
    for (let y = margin, row = 0; y <= h - margin; y += gap * 0.866, row++) {
      const xx = x + (row % 2 ? gap / 2 : 0);
      if (xx <= until && xx <= w - margin) out.push([xx, y]);
    }
  return out;
}

// A 5×7 dot font for "SPECIMEN", punched as holes, as specimen notes are.
const DOTS: Record<string, string[]> = {
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
};

/** Hole centres spelling a word in the dot font, its left edge at x and top at y. */
export function dotWord(word: string, x: number, y: number, pitch: number): [number, number][] {
  const out: [number, number][] = [];
  [...word].forEach((ch, i) => {
    const g = DOTS[ch];
    if (!g) return;
    g.forEach((row, r) => [...row].forEach((on, c) => on === "1" && out.push([x + (i * 6 + c) * pitch, y + r * pitch])));
  });
  return out;
}

/** A stamp's perforated edge: hole centres along all four sides. */
export function perforation(w: number, h: number, gap: number): [number, number][] {
  const out: [number, number][] = [];
  const nx = Math.round(w / gap), ny = Math.round(h / gap);
  for (let i = 0; i <= nx; i++) out.push([(i * w) / nx, 0], [(i * w) / nx, h]);
  for (let j = 1; j < ny; j++) out.push([0, (j * h) / ny], [w, (j * h) / ny]);
  return out;
}
