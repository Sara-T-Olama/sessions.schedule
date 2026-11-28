import { egyptToInstant } from "./time";

export type AlarmSession = {
  id: string;
  session_date: string;
  start_time: string;
  end_time: string;
};

/** How long before a session start the teacher alarm fires. */
export const ALARM_LEAD_MS = 10 * 60 * 1000;

/**
 * Returns the first session whose alarm window contains `now`:
 * from 10 minutes before start until the session ends. Dismissed ids are skipped.
 */
export function findDueSession<T extends AlarmSession>(
  sessions: T[],
  now: Date,
  dismissed: ReadonlySet<string>,
): T | null {
  const t = now.getTime();
  const sorted = [...sessions].sort((a, b) => a.start_time.localeCompare(b.start_time));
  for (const s of sorted) {
    if (dismissed.has(s.id)) continue;
    const start = egyptToInstant(s.session_date, s.start_time.slice(0, 5)).getTime();
    const end = egyptToInstant(s.session_date, s.end_time.slice(0, 5)).getTime();
    if (t >= start - ALARM_LEAD_MS && t < end) return s;
  }
  return null;
}
