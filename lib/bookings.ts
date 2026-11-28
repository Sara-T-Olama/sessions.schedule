import { addDays, fromMinutes, toMinutes, egyptToInstant } from './time';
export const ACADEMIC_YEAR_END = '2027-08-31';
export const BOOKING_DURATIONS = [60, 90, 120] as const;
export type BookingFrequency = 'once' | 'two_weeks' | 'academic_year';
export const FREQUENCY_LABELS: Record<BookingFrequency, string> = { once: 'Once', two_weeks: 'Two consecutive weeks', academic_year: 'Weekly until the end of the academic year' };
export function bookingDates(date: string, frequency: BookingFrequency): string[] {
  const end = frequency === 'once' ? date : frequency === 'two_weeks' ? addDays(date, 7) : ACADEMIC_YEAR_END;
  const dates: string[] = [];
  for (let d = date; d <= end; d = addDays(d, 7)) dates.push(d);
  return dates;
}
export function bookingStarts(date: string, start: string, end: string, duration: number, now = new Date()): string[] {
  const result: string[] = [];
  for (let n = toMinutes(start); n + duration <= toMinutes(end); n += 30) {
    const time = fromMinutes(n);
    if (egyptToInstant(date, time) > now) result.push(time);
  }
  return result;
}