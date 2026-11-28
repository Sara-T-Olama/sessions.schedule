import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { invalidateSchedule } from "./schedule-sync";

describe("calendar syncing", () => {
  it("invalidates every day, public week and teacher reminder after a calendar change", async () => {
    const client = new QueryClient();
    const keys = [["sessions", "2026-12-01"], ["sessions", "2026-12-08"], ["time-off"], ["public-schedule", "2026-11-28", "three-weeks"], ["public-time-off", "2026-11-28"], ["alarm-sessions"], ["prayer-sessions", "2026-12-01"]];
    for (const key of keys) client.setQueryData(key, []);
    client.setQueryData(["platforms"], []);
    await invalidateSchedule(client);
    for (const key of keys) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    expect(client.getQueryState(["platforms"])?.isInvalidated).toBe(false);
    client.clear();
  });
});