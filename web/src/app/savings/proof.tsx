// The Savings tab's directions, for Eldon to compare on the real page: a printer's proof strip at
// the foot picks the look, and whether the pots start in December (as he chose) or, to preview
// them with something in, in October. Kept in the URL (?sv=b&svfrom=2026-10) and remembered here.
// Scaffolding: it goes once he's picked (as round 5's did).

import { useState } from "react";

export const LOOKS = { a: "Ledger book", b: "Appeal", c: "Schedule" } as const;
export type Look = keyof typeof LOOKS;
/** null: his real start (December); a month: a preview */
export type From = string | null;

const KEY = "ledger-savings-proof";
const PREVIEW = "2026-10";

function initial(): { look: Look; from: From } {
  let saved: { look?: string; from?: string | null } = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    saved = {};
  }
  const q = new URLSearchParams(location.search);
  const l = q.get("sv") ?? saved.look;
  const f = q.has("svfrom") ? q.get("svfrom") : saved.from;
  return { look: l === "a" || l === "b" || l === "c" ? l : "a", from: f && /^\d{4}-\d{2}$/.test(f) ? f : null };
}

export function useProof(): [{ look: Look; from: From }, (look: Look, from: From) => void] {
  const [s, setS] = useState(initial);
  const set = (look: Look, from: From) => {
    const n = { look, from };
    localStorage.setItem(KEY, JSON.stringify(n));
    const u = new URL(location.href);
    u.searchParams.set("sv", look);
    if (from) u.searchParams.set("svfrom", from);
    else u.searchParams.delete("svfrom");
    history.replaceState(null, "", u);
    setS(n);
  };
  return [s, set];
}

/** The strip: the three looks, and the start. Folds away. */
export function ProofStrip({ look, from, set }: { look: Look; from: From; set: (look: Look, from: From) => void }) {
  const [open, setOpen] = useState(true);
  return (
    <aside className={"bs-proof" + (open ? "" : " shut")} aria-label="Versions to compare">
      <button className="bs-proof-tag" onClick={() => setOpen(!open)} aria-expanded={open}>
        Proof {open ? "–" : "+"}
      </button>
      {open && (
        <>
          <span className="bs-proof-part">
            <span className="bs-proof-name">Savings</span>
            {(Object.entries(LOOKS) as [Look, string][]).map(([v, name]) => (
              <button key={v} className={look === v ? "on" : ""} onClick={() => set(v, from)} title={name}>
                <b>{v.toUpperCase()}</b>
                <span className="bs-proof-look">{name}</span>
              </button>
            ))}
          </span>
          <span className="bs-proof-part">
            <span className="bs-proof-name">Start</span>
            <button className={from ? "" : "on"} onClick={() => set(look, null)}>
              <span className="bs-proof-look">December</span>
            </button>
            <button className={from ? "on" : ""} onClick={() => set(look, PREVIEW)} title="As if the pots had started in October">
              <span className="bs-proof-look">October (preview)</span>
            </button>
          </span>
        </>
      )}
    </aside>
  );
}
