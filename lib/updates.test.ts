import { describe, expect, it } from "vitest";
import { weeklyDates } from "./recurrence";
import { platformNameKey, platformStyle, validatePlatform, type Platform } from "./platforms";

const platforms: Platform[] = [{ id: "one", name: "School Name", color: "#bc7854", created_at: "2026-10-22" }];
describe("weekly recurrence", () => {
  it("repeats on the same weekday through the inclusive end date", () => {
    expect(weeklyDates("2027-07-18", "2027-08-08")).toEqual(["2027-07-18", "2027-07-25", "2027-08-01", "2027-08-08"]);
    expect(weeklyDates("2027-07-18", "2027-08-07")).toEqual(["2027-07-18", "2027-07-25", "2027-08-01"]);
  });
  it("rejects end dates before the session", () => {
    expect(() => weeklyDates("2027-07-18", "2027-07-17")).toThrow();
  });
});
describe("saved platforms", () => {
  it("allows custom names without a predefined list", () => {
    expect(validatePlatform("Custom School", "#ab7890", platforms)).toBeNull();
  });
  it("keeps each platform name unique irrespective of case", () => {
    expect(platformNameKey(" School Name ")).toBe("school name");
    expect(validatePlatform("school name", "#ab7890", platforms)).not.toBeNull();
  });
  it("requires a distinct custom color for every platform", () => {
    expect(validatePlatform("Teams", "#BC7854", platforms)).not.toBeNull();
  });
  it("uses the exact saved badge color every time", () => {
    expect(platformStyle(platforms[0]?.color)).toHaveProperty("--platform-color", "#bc7854");
    expect(platformStyle(platforms[0]?.color)).toEqual(platformStyle("#bc7854"));
  });
});