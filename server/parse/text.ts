// What every parser needs: PDFs as laid-out text, money as cents, and dates as YYYY-MM-DD.

import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

/**
 * A PDF's text with its columns kept (`pdftotext -layout`), the same text the scrambler masks.
 * Form feeds between pages are dropped, so line numbers match the scrambled copy's.
 */
export async function pdfText(pdf: string | Uint8Array): Promise<string> {
  let dir: string | undefined;
  let path = typeof pdf === "string" ? pdf : "";
  try {
    if (typeof pdf !== "string") {
      dir = await mkdtemp(join(tmpdir(), "pf-"));
      path = join(dir, "in.pdf");
      await writeFile(path, pdf, { mode: 0o600 });
    }
    const { stdout } = await run("pdftotext", ["-layout", path, "-"], { maxBuffer: 64 << 20, encoding: "utf8" });
    return stdout.replaceAll("\f", "");
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true });
  }
}

/** "1,234.50" or "-12.30" → cents. Throws on anything else, so a misread column can't pass as money. */
export function cents(s: string): number {
  const m = /^(-)?([\d,]+)\.(\d{2})$/.exec(s.trim());
  if (!m || !/^\d{1,3}(,\d{3})*$|^\d+$/.test(m[2]!)) throw new Error(`Not an amount: ${s}`);
  const v = Number(m[2]!.replaceAll(",", "")) * 100 + Number(m[3]);
  return m[1] ? -v : v;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const FULL = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/** "Nov", "November", "nov" → 1–12, or 0 if it isn't a month. ("Sept" is accepted too.) */
export function month(name: string): number {
  const n = name.toLowerCase();
  const i = n === "sept" ? 8 : n.length === 3 ? MONTHS.indexOf(n) : FULL.indexOf(n);
  return i + 1;
}

/** A real calendar date as YYYY-MM-DD, or null (31 Feb, month 13, …). */
export function isoDate(year: number, mon: number, day: number): string | null {
  if (!(mon >= 1 && mon <= 12 && day >= 1 && year >= 1900 && year < 2200)) return null;
  const d = new Date(Date.UTC(year, mon - 1, day));
  if (d.getUTCMonth() !== mon - 1) return null;
  return d.toISOString().slice(0, 10);
}

/** Whole days from a to b (YYYY-MM-DD). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
}
