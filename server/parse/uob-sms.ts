// UOB's texts, as Eldon shares them to the bot. Written from scrambled copies.
//
// Card: "A transaction of SGD 12.30 was made with your UOB Card ending 1234 on 05/11/26 at
//   KOPI CORNER. If unauthorised, call 24/7 Fraud Hotline now"
// PayNow: "You made a PayNow transfer of SGD 40.00 to SOME SHOP PTE LTD (UEN ending 123A) on
//   your a/c ending 1234 at 9:41PM SGT, 13 Nov 26. If unauthorised, call UOB 24/7 Fraud Hotline."

import { cents, isoDate, month } from "./text.ts";

export interface UobText {
  kind: "card" | "paynow";
  date: string;
  /** PayNow: when it was sent, 24-hour "HH:MM" */
  time: string | null;
  currency: string;
  /** Cents, positive; both kinds are money out */
  amount: number;
  /** Card: the merchant as the statement gives it, without its location. PayNow: the recipient, cut short by UOB */
  payee: string;
  /** PayNow: what follows the recipient, e.g. "UEN ending 123A" */
  tail: string | null;
  /** The card's or the account's last four digits */
  last4: string;
}

const CARD = /A transaction of ([A-Z]{3}) ([\d,]+\.\d{2}) was made with your UOB Card ending (\d{4}) on (\d{2})\/(\d{2})\/(\d{2}) at (.+?)\.\s+If unauthori[sz]ed/i;
const PAYNOW =
  /You made a PayNow transfer of ([A-Z]{3}) ([\d,]+\.\d{2}) to (.+?)(?:\s+\(([^)]*)\))? on your a\/c ending (\d{4}) at (\d{1,2}):(\d{2})\s*([AP]M)(?:\s+[A-Z]{2,4})?,\s+(\d{1,2}) ([A-Za-z]{3,9}) (\d{2})\b/i;

/** Reads one of UOB's texts, or returns null if it's neither format. */
export function parseUobText(raw: string): UobText | null {
  const t = raw.replace(/\s+/g, " ").trim();
  let m = CARD.exec(t);
  if (m) {
    // Singapore writes day/month/year.
    const date = isoDate(2000 + Number(m[6]), Number(m[5]), Number(m[4]));
    if (!date) return null;
    return { kind: "card", date, time: null, currency: m[1]!.toUpperCase(), amount: cents(m[2]!), payee: m[7]!.trim(), tail: null, last4: m[3]! };
  }
  m = PAYNOW.exec(t);
  if (m) {
    const date = isoDate(2000 + Number(m[11]), month(m[10]!), Number(m[9]));
    let h = Number(m[6]);
    if (!date || h < 1 || h > 12) return null;
    if (m[8]!.toUpperCase() === "PM" && h !== 12) h += 12;
    if (m[8]!.toUpperCase() === "AM" && h === 12) h = 0;
    const time = `${String(h).padStart(2, "0")}:${m[7]}`;
    return { kind: "paynow", date, time, currency: m[1]!.toUpperCase(), amount: cents(m[2]!), payee: m[3]!.trim(), tail: m[4] ?? null, last4: m[5]! };
  }
  return null;
}

/** Finds every UOB text in a message, for when several are shared at once. */
export function parseUobTexts(raw: string): UobText[] {
  // Each text starts with one of these; split there and read each piece.
  const pieces = raw.split(/(?=A transaction of [A-Z]{3} )|(?=You made a PayNow transfer )/i);
  return pieces.map(parseUobText).filter((x): x is UobText => x !== null);
}
