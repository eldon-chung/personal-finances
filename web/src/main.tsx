import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { useLedger } from "./data.ts";
import { App } from "./app/index.tsx";
import "./base.css";

function Root() {
  const ledger = useLedger();
  if (ledger.error) return <pre style={{ padding: 16 }}>{ledger.error}</pre>;
  if (ledger.loading) return null;
  return <App ledger={ledger} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
