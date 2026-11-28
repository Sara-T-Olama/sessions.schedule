import { describe, expect, it } from "vitest";
import { ALARM_LEAD_MS, findDueSession } from "./alarm";
import { egyptToInstant } from "./time";

const session = (id: string, start: string, end: string) => ({
  id,
  session_date: "2026-10-23", // a Friday (weekend) — alarm must still work for emergency sessions
  start_time: start,
  end_time: end,
});

describe("findDueSession", () => {
  const s = session("a", "18:00", "19:00");
  const at = (time: string) => egyptToInstant("2026-10-23", time);

  it("fires exactly 10 minutes before start", () => {
    expect(findDueSession([s], at("17:50"), new Set())?.id).toBe("a");
  });

  it("does not fire 11 minutes before start", () => {
    expect(findDueSession([s], at("17:49"), new Set())).toBeNull();
  });

  it("keeps firing during the session until dismissed", () => {
    expect(findDueSession([s], at("18:30"), new Set())?.id).toBe("a");
    expect(findDueSession([s], at("18:30"), new Set(["a"]))).toBeNull();
  });

  it("stops after the session ends", () => {
    expect(findDueSession([s], at("19:00"), new Set())).toBeNull();
  });

  it("lead time is exactly 10 minutes", () => {
    expect(ALARM_LEAD_MS).toBe(600_000);
  });

  it("skips dismissed sessions and returns the next due one", () => {
    const b = session("b", "18:15", "19:15");
    expect(findDueSession([s, b], at("18:10"), new Set(["a"]))?.id).toBe("b");
  });
});
