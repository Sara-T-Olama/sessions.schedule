import { breaksFor, DAY_END, DAY_START, SLOT_MINUTES, addDays, fromMinutes, isWeekendOff, toMinutes } from "./time";

/** Preserve the current rolling seven-day view and extend it with two following weeks. */
export function availabilityWeeks(today: string): string[][] {
  return Array.from({ length: 3 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => addDays(today, week * 7 + day)),
  );
}

export type Booked = { id: string; start_time: string; end_time: string };
export type Block =
  | { kind: "available"; start: string; end: string }
  | { kind: "booked"; start: string; end: string; id: string }
  | { kind: "off"; start: string; end: string; id: string };

export type TimeOff = { id: string; weekday: number; start_time: string; end_time: string; from_date: string; to_date: string | null };

/** Time-off rules that apply to a given Egypt date (weekly on the same weekday, within the period). */
export function timeOffFor(date: string, rules: TimeOff[]): TimeOff[] {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return rules.filter((r) => r.weekday === dow && date >= r.from_date && (!r.to_date || date <= r.to_date));
}

/** Build the ordered list of blocks for a single Egypt-time day. Weekends return []. */
export function buildDayBlocks(date: string, booked: Booked[], timeOff: TimeOff[] = [], ignoreBreaks = false): Block[] {
  if (isWeekendOff(date)) return [];
  const start = toMinutes(DAY_START);
  const end = toMinutes(DAY_END);
  const sessions = booked
    .map((b) => ({ id: b.id, s: toMinutes(b.start_time), e: toMinutes(b.end_time) }))
    .sort((a, b) => a.s - b.s);

  const blocks: Block[] = [];
  const pushAvail = (s: number, e: number) => {
    if (e - s < SLOT_MINUTES) return;
    const last = blocks[blocks.length - 1];
    if (last && last.kind === "available" && last.end === fromMinutes(s)) last.end = fromMinutes(e);
    else blocks.push({ kind: "available", start: fromMinutes(s), end: fromMinutes(e) });
  };

  let cursor = start;
  const events = [
    ...sessions.map((s) => ({ ...s, type: "booked" as const })),
    ...timeOffFor(date, timeOff).map((o) => ({ id: o.id, s: toMinutes(o.start_time), e: toMinutes(o.end_time), type: "off" as const })),
    ...(ignoreBreaks || timeOffFor(date, timeOff).length > 0 ? [] : breaksFor(date)).map(([s, e]) => ({ id: "break", s: toMinutes(s), e: toMinutes(e), type: "break" as const })),
  ].sort((a, b) => a.s - b.s);

  for (const ev of events) {
    if (ev.s > cursor) pushAvail(cursor, Math.min(ev.s, end));
    // Breaks are hidden: they only remove time from availability.
    if (ev.type === "off") blocks.push({ kind: "off", id: ev.id, start: fromMinutes(ev.s), end: fromMinutes(ev.e) });
    else if (ev.type !== "break") blocks.push({ kind: "booked", id: ev.id, start: fromMinutes(ev.s), end: fromMinutes(ev.e) });
    cursor = Math.max(cursor, ev.e);
  }
  if (cursor < end) pushAvail(cursor, end);
  return blocks;
}

/** Returns an error message if the session time is not allowed, else null. */
export function validateSessionTime(date: string, startT: string, endT: string, ignoreBreaks = false): string | null {
  const s = toMinutes(startT);
  const e = toMinutes(endT);
  if (e <= s) return "End time must be after start time.";
  if (s < toMinutes(DAY_START) || e > toMinutes(DAY_END)) return "Sessions must be between 7:50 AM and 10:00 PM (Egypt time).";
  if (!ignoreBreaks && breaksFor(date).some(([bs, be]) => s < toMinutes(be) && e > toMinutes(bs))) return "This time is unavailable. Please choose another time.";
  return null;
}

