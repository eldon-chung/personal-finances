// A small switch between the directions, kept out of their way (scaffolding).

import { DIRECTIONS } from "./directions.ts";

const link = (id: string | null) => {
  const p = new URLSearchParams(location.search);
  if (id) p.set("d", id);
  else p.delete("d");
  const s = p.toString();
  return s ? `?${s}` : location.pathname;
};

export function Switcher({ current }: { current: string | null }) {
  return (
    <nav
      style={{
        position: "fixed", right: 8, bottom: 8, zIndex: 9999, display: "flex", gap: 2, padding: 2,
        background: "rgba(20,20,20,.82)", font: "600 12px/1 ui-monospace, monospace", borderRadius: 3,
      }}
    >
      {[...DIRECTIONS.map((d) => [d.id, d.id.toUpperCase()] as const), [null, "all"] as const].map(([id, label]) => (
        <a
          key={label}
          href={link(id)}
          title={DIRECTIONS.find((d) => d.id === id)?.name ?? "All, side by side"}
          style={{ padding: "6px 8px", color: id === current ? "#111" : "#eee", background: id === current ? "#eee" : "transparent", textDecoration: "none", borderRadius: 2 }}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
