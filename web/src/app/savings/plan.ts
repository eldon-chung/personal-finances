// The Savings tab's data: what he kept each month and what it fills (server/plan.ts), and his
// pots, changed on the page. Every change answers with the plan as it then stands.
// ?dry keeps changes off the server (for screenshots).

import { useCallback, useEffect, useState } from "react";
import type { MonthSaved, Plan, PlanMonth, PotChange, PotKind, PotState } from "../../../../server/plan.ts";

export type { MonthSaved, Plan, PlanMonth, PotChange, PotKind, PotState };

const dry = typeof location !== "undefined" && new URLSearchParams(location.search).has("dry");

export interface PotActions {
  add: (kind: PotKind, name: string, target: number, month?: number) => Promise<boolean>;
  change: (key: string, c: PotChange) => void;
  up: (key: string) => void;
  remove: (key: string) => void;
}

/** The plan, and the changes to his pots. problem: the last change that didn't save. */
export function usePlan(): { plan: Plan | null; act: PotActions; problem: string | null; dismiss: () => void } {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/plan");
    if (r.ok) setPlan((await r.json()) as Plan);
  }, []);
  useEffect(() => {
    load().catch(() => setPlan(null));
  }, [load]);

  /** Sends a change; the plan it answers with replaces the page's. On a refusal, says why and reloads. */
  const send = useCallback(
    async (method: string, url: string, body?: unknown): Promise<boolean> => {
      if (dry) return true;
      try {
        const r = await fetch(url, { method, headers: body === undefined ? {} : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
        const j = (await r.json().catch(() => ({}))) as Plan & { error?: string };
        if (!r.ok) throw new Error(j.error ?? String(r.status));
        setPlan(j);
        return true;
      } catch (e) {
        setProblem((e as Error).message);
        await load().catch(() => {});
        return false;
      }
    },
    [load],
  );

  const act: PotActions = {
    add: (kind, name, target, month) => send("POST", "/api/pots", { kind, name, target, ...(kind === "set-aside" ? { month } : {}) }),
    change: (key, c) => void send("PUT", `/api/pots/${key}`, c),
    up: (key) => void send("POST", `/api/pots/${key}/up`, {}),
    remove: (key) => void send("DELETE", `/api/pots/${key}`),
  };
  return { plan, act, problem, dismiss: () => setProblem(null) };
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Dec" */
export const mon = (m: string) => MON[Number(m.slice(5, 7)) - 1]!;
/** "Dec 2026" */
export const monYear = (m: string) => `${mon(m)} ${m.slice(0, 4)}`;
/** "30 Nov" */
export const dayMon = (d: string) => `${Number(d.slice(8, 10))} ${mon(d)}`;

export const setAsides = (p: Plan) => p.pots.filter((x) => x.kind === "set-aside");
export const goals = (p: Plan) => p.pots.filter((x) => x.kind === "goal");
