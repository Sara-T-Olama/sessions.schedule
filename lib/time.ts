export const EGYPT_TZ = "Africa/Cairo";
export const DAY_START = "07:50";
export const DAY_END = "22:00";
/** Hidden teacher breaks per Egypt weekday (0 = Sunday). */
export const BREAKS: Record<number, [string, string][]> = {
  0: [["15:30", "16:00"], ["18:00", "20:00"]],
  1: [["14:00", "16:00"]],
  2: [["14:00", "16:00"], ["18:30", "20:00"]],
  3: [["14:00", "16:00"], ["18:00", "20:00"]],
  4: [["14:00", "16:00"]],
};
export function breaksFor(date: string): [string, string][] {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  return BREAKS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? [];
}
export const SLOT_MINUTES = 30;

export function toMinutes(t: string): number {
  const [h = 0, m = 0] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}
export function fromMinutes(n: number): string {
  const h = Math.floor(n / 60);
  const m = n % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Offset (ms) of a timezone vs UTC at a given instant. */
export function tzOffsetMs(ts: number, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ts));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
  return asUtc - Math.floor(ts / 1000) * 1000;
}

/** Convert an Egypt wall-clock date + time into a real instant. */
export function egyptToInstant(date: string, time: string): Date {
  const [y = 0, mo = 1, d = 1] = date.split("-").map(Number);
  const [h = 0, mi = 0] = time.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let ts = guess - tzOffsetMs(guess, EGYPT_TZ);
  ts = guess - tzOffsetMs(ts, EGYPT_TZ);
  return new Date(ts);
}

export function formatTime(d: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(d);
}
export function formatDayLabel(d: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).format(d);
}
export function formatEgyptTime(time: string): string {
  const m = toMinutes(time);
  const h = Math.floor(m / 60);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m % 60).padStart(2, "0")} ${suffix}`;
}

/** Today's date in Egypt as YYYY-MM-DD. */
export function egyptToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: EGYPT_TZ }).format(now);
}
export function addDays(date: string, n: number): string {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}
export function weekdayOf(date: string): number {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 Sun .. 5 Fri, 6 Sat
}
export function weekdayName(date: string): string {
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][weekdayOf(date)] ?? "";
}
export function isWeekendOff(date: string): boolean {
  const w = weekdayOf(date);
  return w === 5 || w === 6;
}

export function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || EGYPT_TZ;
  } catch {
    return EGYPT_TZ;
  }
}

export const TIMEZONE_OPTIONS: { tz: string; label: string }[] = [
  { tz: "Africa/Cairo", label: "Egypt (Cairo)" },
  { tz: "Asia/Riyadh", label: "Saudi Arabia (Riyadh)" },
  { tz: "Asia/Dubai", label: "UAE (Dubai)" },
  { tz: "Asia/Kuwait", label: "Kuwait" },
  { tz: "Asia/Qatar", label: "Qatar (Doha)" },
  { tz: "Asia/Bahrain", label: "Bahrain" },
  { tz: "Asia/Muscat", label: "Oman (Muscat)" },
  { tz: "Asia/Amman", label: "Jordan (Amman)" },
  { tz: "Africa/Algiers", label: "Algeria (Algiers)" },
  { tz: "Indian/Comoro", label: "Comoros (Moroni)" },
  { tz: "Africa/Djibouti", label: "Djibouti" },
  { tz: "Asia/Baghdad", label: "Iraq (Baghdad)" },
  { tz: "Asia/Beirut", label: "Lebanon (Beirut)" },
  { tz: "Africa/Tripoli", label: "Libya (Tripoli)" },
  { tz: "Africa/Nouakchott", label: "Mauritania (Nouakchott)" },
  { tz: "Africa/Casablanca", label: "Morocco (Casablanca)" },
  { tz: "Asia/Hebron", label: "Palestine (Hebron)" },
  { tz: "Africa/Mogadishu", label: "Somalia (Mogadishu)" },
  { tz: "Africa/Khartoum", label: "Sudan (Khartoum)" },
  { tz: "Asia/Damascus", label: "Syria (Damascus)" },
  { tz: "Africa/Tunis", label: "Tunisia (Tunis)" },
  { tz: "Asia/Aden", label: "Yemen (Aden)" },
  { tz: "Europe/Oslo", label: "Norway (Oslo)" },
  { tz: "Europe/London", label: "United Kingdom (London)" },
  { tz: "Europe/Berlin", label: "Germany (Berlin)" },
  { tz: "Europe/Paris", label: "France (Paris)" },
  { tz: "Europe/Istanbul", label: "Türkiye (Istanbul)" },
  { tz: "America/New_York", label: "USA East (New York)" },
  { tz: "America/Chicago", label: "USA Central (Chicago)" },
  { tz: "America/Los_Angeles", label: "USA West (Los Angeles)" },
  { tz: "America/Toronto", label: "Canada (Toronto)" },
  { tz: "Australia/Sydney", label: "Australia (Sydney)" },
  { tz: "Asia/Kolkata", label: "India" },
  { tz: "Asia/Karachi", label: "Pakistan" },
  { tz: "Asia/Kuala_Lumpur", label: "Malaysia" },
];
