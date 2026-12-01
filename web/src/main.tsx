import { StrictMode, Suspense, lazy, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { DIRECTIONS } from "./directions.ts";
import { useLedger } from "./data.ts";
import { Switcher } from "./Switcher.tsx";
import { Compare } from "./Compare.tsx";
import "./base.css";

const params = new URLSearchParams(location.search);
const d = DIRECTIONS.find((x) => x.id === params.get("d"));

function One() {
  const ledger = useLedger();
  const Page = useMemo(() => lazy(d!.load), []);
  if (ledger.error) return <pre style={{ padding: 16 }}>{ledger.error}</pre>;
  if (ledger.loading) return null;
  return (
    <Suspense fallback={null}>
      <Page ledger={ledger} />
    </Suspense>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {d ? <One /> : <Compare />}
    {params.get("embed") ? null : <Switcher current={d?.id ?? null} />}
  </StrictMode>,
);
