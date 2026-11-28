import { AsyncLocalStorage } from "node:async_hooks";
type Ctx = { waitUntil?: (p: Promise<unknown>) => void };
export const requestCtx = new AsyncLocalStorage<Ctx>();
/** Keeps work alive after the response is sent (Cloudflare waitUntil). */
export function runInBackground(p: Promise<unknown>) {
  const safe = p.catch((e) => console.error("Background task failed", e));
  requestCtx.getStore()?.waitUntil?.(safe);
}
