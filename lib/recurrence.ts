import { addWeeks, format, isValid, parseISO } from "date-fns";

export function weeklyDates(start: string, until: string): string[] {
  const first = parseISO(start);
  const last = parseISO(until);
  if (!isValid(first) || !isValid(last) || last < first) throw new Error("End date must be on or after the session date.");
  const dates: string[] = [];
  for (let date = first; date <= last; date = addWeeks(date, 1)) dates.push(format(date, "yyyy-MM-dd"));
  return dates;
}