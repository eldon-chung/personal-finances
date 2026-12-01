// Eldon's days and months are Singapore's, whatever the server's time zone.

const TZ = process.env.TZ_LOCAL ?? "Asia/Singapore";

/** Today as YYYY-MM-DD in Singapore. */
export function today(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** This month as YYYY-MM in Singapore. */
export function thisMonth(now = new Date()): string {
  return today(now).slice(0, 7);
}
