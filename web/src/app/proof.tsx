// Round 5's directions on the real page, for Eldon to compare: a printer's proof strip at the foot
// of the screen picks the version of each part. Kept in the URL (?limits=b) and remembered here.
// Scaffolding: it goes once he's picked.

import { createContext, useContext, useState } from "react";

export const PARTS = {
  listing: { name: "Unconfirmed", looks: { a: "By section", b: "Lead and briefs", c: "With strips" } },
  limits: { name: "Limits", looks: { a: "Chart", b: "Figures", c: "Split bar" } },
  page: { name: "Category page", looks: { a: "Tearsheet", b: "Movers", c: "Days" } },
} as const;

export type Part = keyof typeof PARTS;
export type Look = "a" | "b" | "c";
export type Looks = Record<Part, Look>;

const KEY = "ledger-proof";
const FIRST: Looks = { listing: "a", limits: "a", page: "a" };

function initial(): Looks {
  let saved: Partial<Looks> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    saved = {};
  }
  const q = new URLSearchParams(location.search);
  const looks = { ...FIRST };
  for (const p of Object.keys(PARTS) as Part[]) {
    const v = q.get(p) ?? saved[p];
    if (v === "a" || v === "b" || v === "c") looks[p] = v;
  }
  return looks;
}

export function useLooks(): [Looks, (p: Part, v: Look) => void] {
  const [looks, setLooks] = useState(initial);
  const set = (p: Part, v: Look) =>
    setLooks((l) => {
      const n = { ...l, [p]: v };
      localStorage.setItem(KEY, JSON.stringify(n));
      const u = new URL(location.href);
      u.searchParams.set(p, v);
      history.replaceState(null, "", u);
      return n;
    });
  return [looks, set];
}

const Ctx = createContext<Looks>(FIRST);
export const LooksProvider = Ctx.Provider;
export const useLook = (p: Part) => useContext(Ctx)[p];

/** The strip: each part's versions, the shown one inked. Folds to one line on a phone. */
export function ProofStrip({ looks, set }: { looks: Looks; set: (p: Part, v: Look) => void }) {
  const [open, setOpen] = useState(true);
  return (
    <aside className={"bs-proof" + (open ? "" : " shut")} aria-label="Versions to compare">
      <button className="bs-proof-tag" onClick={() => setOpen(!open)} aria-expanded={open}>
        Proof {open ? "–" : "+"}
      </button>
      {open
        ? (Object.keys(PARTS) as Part[]).map((p) => (
            <span key={p} className="bs-proof-part">
              <span className="bs-proof-name">{PARTS[p].name}</span>
              {(Object.entries(PARTS[p].looks) as [Look, string][]).map(([v, name]) => (
                <button key={v} className={looks[p] === v ? "on" : ""} onClick={() => set(p, v)} title={name}>
                  <b>{v.toUpperCase()}</b>
                  <span className="bs-proof-look">{name}</span>
                </button>
              ))}
            </span>
          ))
        : null}
    </aside>
  );
}
