// The inks: each category prints from its own plate. OKLCH, so the plates read equally strong.

/** The table the notes lie on, and what shows through a punched hole */
export const TABLE = "oklch(0.235 0.014 245)";
/** Cotton note paper */
export const PAPER = "oklch(0.962 0.013 92)";

const HUE: Record<string, [number, number]> = {
  // hue, chroma
  food: [42, 0.14],
  groceries: [152, 0.11],
  discretionary: [302, 0.13],
  transport: [248, 0.1],
  fixed: [70, 0.05],
  health: [196, 0.09],
  tax: [115, 0.035],
};

const hc = (cat: string) => HUE[cat] ?? [260, 0.02];

/** The plate's ink: dark enough for text on paper (and paper text on it). */
export function plate(cat: string, chromaScale = 1): string {
  const [h, c] = hc(cat);
  return `oklch(0.49 ${(c * chromaScale).toFixed(3)} ${h})`;
}

/** The plate's hue at another lightness and chroma. */
export function ink(cat: string, l: number, c: number): string {
  const [h, base] = hc(cat);
  return `oklch(${l} ${Math.min(c, base * 1.2).toFixed(3)} ${h})`;
}

/** Iris printing: the underprint's colour drifts across the note through neighbouring hues. */
export function iris(cat: string): [string, string, string] {
  const [h, c] = hc(cat);
  const cc = Math.max(0.05, c * 0.85).toFixed(3);
  return [`oklch(0.6 ${cc} ${h - 38})`, `oklch(0.58 ${cc} ${h})`, `oklch(0.62 ${cc} ${h + 52})`];
}

/** Red for a note that's over: the numbering ink. */
export const RED = "oklch(0.52 0.17 28)";
