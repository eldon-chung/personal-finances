// The Savings tab's data: what he kept each month and what it fills (server/plan.ts). Read-only
// for now: his pots are set in server/plan.ts until he's picked a look.

import { useEffect, useState } from "react";
import type { MonthSaved, Plan, PlanMonth, PotState } from "../../../../server/plan.ts";

export type { MonthSaved, Plan, PlanMonth, PotState };

/** The plan, from the pots' real start or (previewing) another month. */
export function usePlan(from: string | null): Plan | null {
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/plan${from ? `?from=${from}` : ""}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p: Plan | null) => live && setPlan(p))
      .catch(() => live && setPlan(null));
    return () => {
      live = false;
    };
  }, [from]);
  return plan;
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Dec" */
export const mon = (m: string) => MON[Number(m.slice(5, 7)) - 1]!;
/** "December" */
export const monthOf = (m: string) => MONTH[Number(m.slice(5, 7)) - 1]!;
/** "Dec 2026" */
export const monYear = (m: string) => `${mon(m)} ${m.slice(0, 4)}`;
/** "30 Nov" */
export const dayMon = (d: string) => `${Number(d.slice(8, 10))} ${mon(d)}`;

/** The months with a bank statement, then this month so far (money in isn't known for it yet). */
export function keptMonths(p: Plan, thisMonth: string): MonthSaved[] {
  return p.months.filter((m) => m.full || m.month === thisMonth);
}

export const setAsides = (p: Plan) => p.pots.filter((x) => x.kind === "set-aside");
export const goals = (p: Plan) => p.pots.filter((x) => x.kind === "goal");

/** Cents in a pot at the end of a month of the schedule, or its last before. */
export function inPot(p: Plan, key: string, month: string): number {
  let v = 0;
  for (const m of p.schedule) {
    if (m.month > month) break;
    v = m.balance[key] ?? 0;
  }
  return v;
}

/** What a pot reads at the end of the statements: actual cents, and how full (0–1). */
export const share = (x: PotState, cents = x.saved) => Math.min(1, x.target ? cents / x.target : 0);

/** The month each set-aside is needed by, as "June". */
export const neededBy = (x: PotState) => (x.due ? monthOf(x.due) : null);
