// The directions side by side: each screen at phone width, and each one's bot replies (scaffolding).

import { useEffect, useState } from "react";
import { DIRECTIONS } from "./directions.ts";
import { useLedger } from "./data.ts";
import { botScene, type Exchange } from "./bot/scene.ts";
import { Thread } from "./bot/Thread.tsx";

export function Compare() {
  const ledger = useLedger();
  const [replies, setReplies] = useState<Record<string, Exchange[]>>({});
  const scene = ledger.loading ? null : botScene(ledger);
  useEffect(() => {
    if (!scene) return;
    for (const d of DIRECTIONS) d.load().then((m) => setReplies((r) => ({ ...r, [d.id]: m.replies(scene) }))).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!scene]);
  const qs = (id: string, extra = "") => {
    const p = new URLSearchParams(location.search);
    p.set("d", id);
    return `?${p.toString()}${extra}`;
  };
  return (
    <div style={{ background: "#202022", color: "#ddd", minHeight: "100vh", padding: "20px 16px 60px", font: "14px/1.4 system-ui, sans-serif" }}>
      <h1 style={{ font: "600 18px system-ui", margin: "0 0 16px" }}>The slice's screen: four directions</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(330px, 1fr))", gap: 20 }}>
        {DIRECTIONS.map((d) => (
          <section key={d.id}>
            <h2 style={{ font: "600 15px system-ui", margin: "0 0 4px" }}>
              <a href={qs(d.id)} style={{ color: "#fff" }}>
                {d.id.toUpperCase()} · {d.name}
              </a>
            </h2>
            <p style={{ margin: "0 0 10px", color: "#aaa", minHeight: 40 }}>{d.idea}</p>
            <div style={{ width: 330, height: 715, overflow: "hidden", background: "#000" }}>
              <iframe title={d.name} src={qs(d.id, "&embed=1")} style={{ width: 390, height: 844, border: 0, transform: "scale(0.846)", transformOrigin: "0 0" }} />
            </div>
            <h3 style={{ font: "600 13px system-ui", margin: "18px 0 8px", color: "#aaa" }}>On the bot</h3>
            {replies[d.id] ? <Thread exchanges={replies[d.id]!} /> : null}
          </section>
        ))}
      </div>
    </div>
  );
}
