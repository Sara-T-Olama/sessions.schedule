import { describe, expect, it } from "vitest";
import { TIMEZONE_OPTIONS, tzOffsetMs } from "./time";

describe("country time zone coverage", () => {
  it.each([
    ["Egypt", "Africa/Cairo"],
    ["Saudi Arabia", "Asia/Riyadh"],
    ["UAE", "Asia/Dubai"],
    ["Kuwait", "Asia/Kuwait"],
    ["Qatar", "Asia/Qatar"],
    ["Bahrain", "Asia/Bahrain"],
    ["Oman", "Asia/Muscat"],
    ["Jordan", "Asia/Amman"],
    ["Algeria", "Africa/Algiers"],
    ["Comoros", "Indian/Comoro"],
    ["Djibouti", "Africa/Djibouti"],
    ["Iraq", "Asia/Baghdad"],
    ["Lebanon", "Asia/Beirut"],
    ["Libya", "Africa/Tripoli"],
    ["Mauritania", "Africa/Nouakchott"],
    ["Morocco", "Africa/Casablanca"],
    ["Palestine", "Asia/Hebron"],
    ["Somalia", "Africa/Mogadishu"],
    ["Sudan", "Africa/Khartoum"],
    ["Syria", "Asia/Damascus"],
    ["Tunisia", "Africa/Tunis"],
    ["Yemen", "Asia/Aden"],
    ["Norway", "Europe/Oslo"],
  ])("supports %s with its regional time zone", (_, tz) => {
    expect(TIMEZONE_OPTIONS.filter((option) => option.tz === tz)).toHaveLength(1);
    expect(Number.isFinite(tzOffsetMs(Date.UTC(2026, 0, 15, 12), tz))).toBe(true);
  });

  it("uses Norway's seasonal offset for schedule conversion", () => {
    expect(tzOffsetMs(Date.UTC(2026, 0, 15, 12), "Europe/Oslo")).toBe(3600000);
    expect(tzOffsetMs(Date.UTC(2026, 6, 15, 12), "Europe/Oslo")).toBe(7200000);
  });
});