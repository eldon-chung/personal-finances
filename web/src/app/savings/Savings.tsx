// The Savings tab (docs/product.md, "Planning ahead"): what he kept each month, the set-asides it
// fills first (the holiday, the family visit), then his goals (the wet vacuum, then the washing
// machine), and how much of the UOB balance is spoken for. Laid out as a forward calendar
// (Schedule, his pick of three, 2026-12-03); the pots are changed at its foot.

import { useEffect } from "react";
import { Schedule } from "./Schedule.tsx";
import { usePlan } from "./plan.ts";

export function Savings() {
  const { plan, act, problem, dismiss } = usePlan();
  useEffect(() => {
    if (!problem) return;
    const t = setTimeout(dismiss, 8000);
    return () => clearTimeout(t);
  }, [problem]);
  return (
    <div className="sv">
      {plan ? <Schedule p={plan} act={act} /> : <p className="sv-wait">…</p>}
      {problem ? (
        <div className="bs-problem" role="alert">
          <span>
            <b>Not saved.</b> {problem}
          </span>
          <button className="bs-link" onClick={dismiss}>
            Dismiss
          </button>
        </div>
      ) : null}
    </div>
  );
}
