// How money and dates are written (docs/designing-for-eldon.md: "Wed 25 Nov", plain words).

/** Cents as "$1,234.50"; with whole: "$1,235". Negative is written with a real minus. */
export function money(cents: number, opts: { whole?: boolean; sign?: boolean } = {}): string {
  const v = Math.abs(cents) / 100;
  const s = opts.whole
    ? Math.round(v).toLocaleString("en-SG")
    : v.toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sign = cents < 0 ? "−" : opts.sign && cents > 0 ? "+" : "";
  return `${sign}$${s}`;
}

/** Cents as a bare figure, "1,234.50" or "1,235", for columns that carry their own $. */
export function figure(cents: number, whole = false): string {
  return money(cents, { whole }).replace("$", "");
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "2026-11" as "November"; short: "Nov". */
export function monthName(month: string, short = false): string {
  const n = MONTHS[Number(month.slice(5, 7)) - 1]!;
  return short ? n.slice(0, 3) : n;
}

/** "2026-11-25" as "Wed 25 Nov". */
export function dayDate(date: string, withDay = true): string {
  const d = new Date(date + "T00:00:00Z");
  const s = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]!.slice(0, 3)}`;
  return withDay ? `${DAYS[d.getUTCDay()]} ${s}` : s;
}

/** A charge's amount as it was paid: SGD cents, or the foreign amount while it's known only from a text. */
export function chargeAmount(c: { amount: number | null; foreign_currency: string | null; foreign_amount: number | null }): string {
  if (c.amount != null) return money(c.amount);
  return `${c.foreign_currency} ${(Math.abs(c.foreign_amount ?? 0) / 100).toFixed(2)}`;
}
