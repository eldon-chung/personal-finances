// Eldon's days are Singapore's. The dev clock (?today=2026-11-24) shows the screen on another day.

const param = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("today");

/** Today as YYYY-MM-DD in Singapore, or the dev clock's day. */
export function today(): string {
  if (param && /^\d{4}-\d{2}-\d{2}$/.test(param)) return param;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export const thisMonth = () => today().slice(0, 7);

/** Days in a month (YYYY-MM). */
export function daysIn(month: string): number {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The month before (YYYY-MM). */
export function prevMonth(month: string, n = 1): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 - n, 1));
  return d.toISOString().slice(0, 7);
}
