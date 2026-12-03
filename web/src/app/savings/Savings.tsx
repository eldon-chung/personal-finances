// The Savings tab (docs/product.md, "Planning ahead"): what he kept each month, the set-asides it
// fills first (the holiday, the family visit), then his goals (the wet vacuum, then the washing
// machine), and how much of the UOB balance is spoken for. Three looks to compare (proof.tsx).

import "./savings.css";
import { Appeal } from "./Appeal.tsx";
import { Book } from "./Book.tsx";
import { Schedule } from "./Schedule.tsx";
import { ProofStrip, useProof } from "./proof.tsx";
import { usePlan } from "./plan.ts";

export function Savings() {
  const [{ look, from }, set] = useProof();
  const p = usePlan(from);
  return (
    <div className="sv">
      {!p ? <p className="sv-wait">…</p> : look === "a" ? <Book p={p} /> : look === "b" ? <Appeal p={p} /> : <Schedule p={p} />}
      <ProofStrip look={look} from={from} set={set} />
    </div>
  );
}
