// Stable variation: each receipt's tear, curl and fade are seeded by what it is, so they don't
// change between visits.

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A small seeded generator (mulberry32): numbers in [0, 1). */
export function rng(seed: string | number): () => number {
  let a = typeof seed === "number" ? seed >>> 0 : hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A serrated tear, as the printer's tear bar leaves it, along the top and bottom of a slip. */
export function tornClip(seed: string, teeth = 40, depth = 3.2): string {
  const r = rng(seed + ":tear");
  const top: string[] = [];
  const bottom: string[] = [];
  for (let i = 0; i <= teeth; i++) {
    const x = (i / teeth) * 100;
    const up = i % 2 === 0;
    const jx = i === 0 || i === teeth ? 0 : (r() - 0.5) * (60 / teeth);
    top.push(`${(x + jx).toFixed(2)}% ${(up ? r() * 0.8 : depth * (0.55 + r() * 0.6)).toFixed(2)}px`);
  }
  for (let i = teeth; i >= 0; i--) {
    const x = (i / teeth) * 100;
    const up = i % 2 === 1;
    const jx = i === 0 || i === teeth ? 0 : (r() - 0.5) * (60 / teeth);
    bottom.push(`${(x + jx).toFixed(2)}% calc(100% - ${(up ? r() * 0.8 : depth * (0.55 + r() * 0.6)).toFixed(2)}px)`);
  }
  return `polygon(${[...top, ...bottom].join(", ")})`;
}
