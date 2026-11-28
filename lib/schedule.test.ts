import { describe, expect, it } from "vitest";
import { availabilityWeeks, buildDayBlocks, validateSessionTime } from "./schedule";
import { egyptToInstant, isWeekendOff } from "./time";

describe("schedule rules", () => {
  it("shows three complete consecutive weeks starting with the current seven-day view", () => {
    const weeks = availabilityWeeks("2026-10-23");
    expect(weeks).toHaveLength(3);
    expect(weeks.map((week) => week.length)).toEqual([7, 7, 7]);
    expect(weeks[0]).toEqual(["2026-10-23", "2026-10-24", "2026-10-25", "2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29"]);
    expect(weeks[1]).toEqual(["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"]);
    expect(weeks[2]).toEqual(["2026-11-06", "2026-11-07", "2026-11-08", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12"]);
  });

  it("converts future-week Egypt sessions using each date's timezone offset", () => {
    expect(egyptToInstant("2026-10-25", "10:00").toISOString()).toBe("2026-10-25T07:00:00.000Z");
    expect(egyptToInstant("2026-11-01", "10:00").toISOString()).toBe("2026-11-01T08:00:00.000Z");
    expect(egyptToInstant("2026-11-08", "10:00").toISOString()).toBe("2026-11-08T08:00:00.000Z");
  });

  it("Friday and Saturday are off", () => {
    expect(isWeekendOff("2026-10-23")).toBe(true); // Friday
    expect(isWeekendOff("2026-10-24")).toBe(true); // Saturday
    expect(isWeekendOff("2026-10-25")).toBe(false); // Sunday
    expect(buildDayBlocks("2026-10-23", [])).toEqual([]);
  });

  it("Sunday hides breaks 15:30-16:00 and 18:00-20:00", () => {
    expect(buildDayBlocks("2026-10-25", [])).toEqual([
      { kind: "available", start: "07:50", end: "15:30" },
      { kind: "available", start: "16:00", end: "18:00" },
      { kind: "available", start: "20:00", end: "22:00" },
    ]);
  });

  it("Monday and Thursday hide only 14:00-16:00", () => {
    for (const d of ["2026-10-26", "2026-10-29"])
      expect(buildDayBlocks(d, [])).toEqual([
        { kind: "available", start: "07:50", end: "14:00" },
        { kind: "available", start: "16:00", end: "22:00" },
      ]);
  });

  it("Tuesday hides 14:00-16:00 and 18:30-20:00", () => {
    expect(buildDayBlocks("2026-10-27", []).map((b) => [b.start, b.end])).toEqual([
      ["07:50", "14:00"],
      ["16:00", "18:30"],
      ["20:00", "22:00"],
    ]);
  });

  it("Wednesday hides 14:00-16:00 and 18:00-20:00", () => {
    expect(buildDayBlocks("2026-10-28", []).map((b) => [b.start, b.end])).toEqual([
      ["07:50", "14:00"],
      ["16:00", "18:00"],
      ["20:00", "22:00"],
    ]);
  });

  it("rejects sessions overlapping a break", () => {
    expect(validateSessionTime("2026-10-25", "15:00", "16:00")).not.toBeNull();
    expect(validateSessionTime("2026-10-25", "16:00", "17:00")).toBeNull();
    expect(validateSessionTime("2026-10-26", "18:00", "19:00")).toBeNull();
    expect(validateSessionTime("2026-10-27", "19:00", "20:00")).not.toBeNull();
    // Tuesday's evening break starts at 18:30, so 18:00-18:30 is still bookable.
    expect(validateSessionTime("2026-10-27", "18:00", "18:30")).toBeNull();
    expect(validateSessionTime("2026-10-27", "18:15", "19:00")).not.toBeNull();
    expect(validateSessionTime("2026-10-25", "07:00", "07:50")).not.toBeNull();
  });

  it("converts Egypt time to UTC", () => {
    // Jan: Egypt is UTC+2
    expect(egyptToInstant("2026-01-10", "10:00").toISOString()).toBe("2026-01-10T08:00:00.000Z");
  });
});

describe("teacher schedule", () => {
  const tuesdayOff = [
    { id: "morning", weekday: 2, start_time: "07:50", end_time: "08:50", from_date: "2026-12-01", to_date: null },
    { id: "afternoon", weekday: 2, start_time: "15:00", end_time: "16:00", from_date: "2026-12-01", to_date: null },
    { id: "evening", weekday: 2, start_time: "19:30", end_time: "22:00", from_date: "2026-12-01", to_date: null },
  ];
  it("shows Tuesday's teacher-authored openings to students instead of old hidden breaks", () => {
    const visible = (teacher: boolean) => buildDayBlocks("2026-12-01", [], tuesdayOff, teacher).filter((b) => b.kind === "available");
    expect(visible(false)).toEqual([
      { kind: "available", start: "08:50", end: "15:00" },
      { kind: "available", start: "16:00", end: "19:30" },
    ]);
    expect(visible(false)).toEqual(visible(true));
  });
  it("only overrides fixed breaks within the saved weekday and date range", () => {
    const period = [{ id: "period", weekday: 2, start_time: "15:00", end_time: "16:00", from_date: "2026-12-01", to_date: "2026-12-01" }];
    expect(buildDayBlocks("2026-12-08", [], period)).toEqual(buildDayBlocks("2026-12-08", []));
    expect(buildDayBlocks("2026-12-02", [], period)).toEqual(buildDayBlocks("2026-12-02", []));
  });
  it("keeps saved sessions unavailable identically in both views", () => {
    const sessions = [{ id: "class", start_time: "14:00:00", end_time: "15:00:00" }];
    expect(buildDayBlocks("2026-12-01", sessions, tuesdayOff).filter((b) => b.kind !== "off"))
      .toEqual(buildDayBlocks("2026-12-01", sessions, tuesdayOff, true).filter((b) => b.kind !== "off"));
  });
  it("teacher sees Tuesday open 7:50 AM-10:00 PM without breaks", () => {
    expect(buildDayBlocks("2026-10-27", [], [], true).map((b) => [b.start, b.end])).toEqual([["07:50", "22:00"]]);
  });
  it("teacher can book 14:00-15:00 on Monday; students cannot", () => {
    expect(validateSessionTime("2026-10-26", "14:00", "15:00", true)).toBeNull();
    expect(validateSessionTime("2026-10-26", "14:00", "15:00")).not.toBeNull();
  });
});
