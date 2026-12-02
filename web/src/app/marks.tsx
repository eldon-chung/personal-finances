// The Guide's numbered marks. A page puts <M at="chg"/> where the Guide may point; the mark shows
// only inside a Guide specimen, which says which spots get which numbers. Elsewhere it's nothing.

import { createContext, useContext, type ReactNode } from "react";

const Marks = createContext<Record<string, number> | null>(null);

export function Marked({ marks, children }: { marks: Record<string, number>; children: ReactNode }) {
  return <Marks.Provider value={marks}>{children}</Marks.Provider>;
}

/** A numbered mark at this spot, when the Guide asks for one (and `when` holds: one row of many). */
export function M({ at, when = true }: { at: string; when?: boolean }) {
  const n = useContext(Marks)?.[at];
  return n && when ? <Mk n={n} /> : null;
}

export const Mk = ({ n }: { n: number }) => (
  <span className="bs-mk" aria-hidden>
    {n}
  </span>
);
