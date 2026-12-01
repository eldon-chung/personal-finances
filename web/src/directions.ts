// The design directions for the slice's screen (scaffolding: deleted when one is built).

import type { ComponentType } from "react";
import type { Ledger } from "./data.ts";
import type { BotScene, Exchange } from "./bot/scene.ts";

export interface Direction {
  id: string;
  name: string;
  /** The idea in a line, for the comparison page */
  idea: string;
  load: () => Promise<{ default: ComponentType<{ ledger: Ledger }>; replies: (s: BotScene) => Exchange[] }>;
}

export const DIRECTIONS: Direction[] = [
  { id: "a", name: "Ledger", idea: "A clerk's columnar ledger: Claude's guesses in pencil, his answers in ink, over a cap in red.", load: () => import("./directions/ledger/index.tsx") },
  { id: "c", name: "Broadsheet", idea: "The markets page of a salmon newspaper: dense tables, movers, limits. The quiet one, a tool.", load: () => import("./directions/broadsheet/index.tsx") },
  { id: "e", name: "Ledger, set for reading", idea: "C's tables, limits and triage, written in A's book: Claude's guesses in pencil, his in ink, over in red.", load: () => import("./directions/ledger-set/index.tsx") },
];
