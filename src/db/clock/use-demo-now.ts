"use client";

import { useSyncExternalStore } from "react";

import { demoStamp, SEED_NOW } from "./demo-clock";

const TICK_MS = 30_000;

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, TICK_MS);
  return () => clearInterval(timer);
}

/**
 * The demo's current time as "YYYY-MM-DD HH:mm", moving with the real clock.
 * The server and the hydration render get SEED_NOW, so the HTML always matches the first client render.
 */
export function useDemoNow(): string {
  return useSyncExternalStore(subscribe, () => demoStamp(), () => SEED_NOW);
}
