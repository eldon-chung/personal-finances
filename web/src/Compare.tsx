// The directions side by side, each at phone width, and the bot's replies (scaffolding).

import { DIRECTIONS } from "./directions.ts";
import { useLedger } from "./data.ts";
import { botScene } from "./bot/scene.ts";
import { replies } from "./bot/replies.ts";
import { Thread } from "./bot/Thread.tsx";

export function Compare() {
  const ledger = useLedger();
  const scene = ledger.loading ? null : botScene(ledger);
  const qs = (id: string, extra = "") => {
    const p = new URLSearchParams(location.search);
    p.set("d", id);
    return `?${p.toString()}${extra}`;
  };
  const head = { font: "600 15px system-ui", margin: "0 0 4px" } as const;
  const note = { margin: "0 0 10px", color: "#aaa", minHeight: 40 } as const;
  return (
    <div style={{ background: "#202022", color: "#ddd", minHeight: "100vh", padding: "20px 16px 60px", font: "14px/1.4 system-ui, sans-serif" }}>
      <h1 style={{ font: "600 18px system-ui", margin: "0 0 16px" }}>The slice's screen, round 2</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(330px, 1fr))", gap: 20 }}>
        {DIRECTIONS.map((d) => (
          <section key={d.id}>
            <h2 style={head}>
              <a href={qs(d.id)} style={{ color: "#fff" }}>
                {d.id.toUpperCase()} · {d.name}
              </a>
            </h2>
            <p style={note}>{d.idea}</p>
            <div style={{ width: 330, height: 715, overflow: "hidden", background: "#000" }}>
              <iframe title={d.name} src={qs(d.id, "&embed=1")} style={{ width: 390, height: 844, border: 0, transform: "scale(0.846)", transformOrigin: "0 0" }} />
            </div>
          </section>
        ))}
        <section>
          <h2 style={head}>The bot</h2>
          <p style={note}>B's printed slips, with a bar toward each cap and "over by" in bold.</p>
          {scene ? <Thread exchanges={replies(scene)} /> : null}
        </section>
      </div>
    </div>
  );
}
