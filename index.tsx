import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, Clock, Globe, Link2, MoonStar, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/SiteHeader";
import { EmergencyDialog } from "@/components/EmergencyDialog";
import { BookingDialog } from '@/components/BookingDialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { availabilityWeeks, buildDayBlocks } from "@/lib/schedule";
import { scheduleRefreshOptions, useScheduleSync } from "@/lib/schedule-sync";
import {
  EGYPT_TZ, TIMEZONE_OPTIONS, detectTimezone, egyptToInstant, egyptToday,
  formatDayLabel, formatTime, isWeekendOff, weekdayName,
} from "@/lib/time";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Availability & Schedule — Eng. Sara T Olama | Mathematics & Physics" },
      { name: "description", content: "Request Mathematics & Physics sessions with Eng. Sara T Olama: choose available times, session lengths and weekly bookings in your timezone." },
      { property: "og:title", content: "Availability & Schedule — Eng. Sara T Olama | Mathematics & Physics" },
      { property: "og:description", content: "Explore availability and request one-hour, ninety-minute or two-hour Mathematics & Physics sessions with Eng. Sara T Olama." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PublicView,
});

type PublicRow = {
  id: string; session_date: string; start_time: string; end_time: string;
  past_topics: string | null; next_topics: string | null; meeting_link: string | null;
};

function PublicView() {
  const qc = useQueryClient();
  useScheduleSync(qc);
  const [tz, setTz] = useState(EGYPT_TZ);
  const [detected, setDetected] = useState<string | null>(null);
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    const d = detectTimezone();
    setDetected(d);
    setTz(d);
    setToday(egyptToday());
  }, []);

  const [selectedWeek, setSelectedWeek] = useState("0");
  const weeks = useMemo(() => (today ? availabilityWeeks(today) : []), [today]);
  const allDays = weeks.flat();
  const days = weeks[Number(selectedWeek)] ?? [];

  const { data: schedule, isLoading, isError } = useQuery({
    queryKey: ["public-schedule", today, "three-weeks"],
    ...scheduleRefreshOptions,
    enabled: !!today,
    queryFn: async () => {
      const from = allDays[0];
      const to = allDays[20];
      if (!from || !to) return { rows: [], timeOff: [] };
      const [sessions, off] = await Promise.all([
        supabase.rpc("get_public_schedule", { _from: from, _to: to }),
        supabase.rpc("get_public_time_off", { _from: from, _to: to }),
      ]);
      if (sessions.error) throw sessions.error;
      if (off.error) throw off.error;
      return {
        rows: (sessions.data ?? []) as PublicRow[],
        timeOff: (off.data ?? []).map((r) => ({ ...r, start_time: r.start_time.slice(0, 5), end_time: r.end_time.slice(0, 5) })),
      };
    },
  });
  const rows = schedule?.rows ?? [];
  const timeOff = schedule?.timeOff ?? [];
  const weekend = days.filter(isWeekendOff).map((d) => ({ day: weekdayName(d) as "Friday" | "Saturday", date: d }));
  const tzOptions = TIMEZONE_OPTIONS.some((o) => o.tz === tz) ? TIMEZONE_OPTIONS : [{ tz, label: `${tz} (detected)` }, ...TIMEZONE_OPTIONS];
  const t = (date: string, time: string) => formatTime(egyptToInstant(date, time), tz);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <section className="mb-8 grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-end">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
              <Sparkles className="h-3.5 w-3.5" /> Mathematics & Physics with
            </p>
            <h1 className="text-4xl font-semibold md:text-5xl">Eng. Sara T Olama</h1>
            <p className="mt-3 text-xl font-semibold text-primary">Availability & Schedule</p>
            <p className="mt-3 max-w-xl text-muted-foreground">
              All times are shown in your local timezone. Cyan slots are open; booked sessions stay private.
            </p>
          </div>
          <div className="card-surface p-4">
            <label className="mb-2 flex items-center gap-2 text-sm font-semibold"><Globe className="h-4 w-4" /> Your timezone</label>
            <Select value={tz} onValueChange={setTz}>
              <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                {tzOptions.map((o) => <SelectItem key={o.tz} value={o.tz}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="mt-2 text-xs text-muted-foreground">
              {detected ? <>Detected: {detected}. </> : null}Teacher is in Egypt (Cairo time).
            </p>
          </div>
        </section>

        <div className="mb-6 flex flex-wrap gap-3 text-xs">
          <Legend className="bg-available-soft text-available" label="Available slot" />
          <Legend className="bg-busy-soft text-busy" label="Booked / Busy" />
        </div>

        <Tabs value={selectedWeek} onValueChange={setSelectedWeek}>
          <TabsList aria-label="Availability week" className="mb-4 grid h-auto w-full grid-cols-3 sm:w-fit">
            {["This Week", "Next Week", "The Week After"].map((label, index) => (
              <TabsTrigger key={label} value={String(index)} className="min-w-0 whitespace-normal px-2 py-2 data-[state=active]:bg-metallic-gold sm:px-4">{label}</TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={selectedWeek}>
        {isError ? (
          <p role="alert" className="text-destructive">Schedule unavailable right now. Please try again later.</p>
        ) : isLoading || !today ? (
          <p className="text-muted-foreground">Loading schedule…</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {days.map((date) => {
              const dayRows = rows.filter((r) => r.session_date === date);
              const label = formatDayLabel(egyptToInstant(date, "12:00"), EGYPT_TZ);
              if (isWeekendOff(date)) {
                return (
                  <article key={date} className="card-surface flex flex-col p-5">
                    <DayTitle label={label} />
                    <div className="mt-4 flex flex-1 flex-col items-start justify-center gap-3 rounded-xl border border-dashed border-border p-4">
                      <span className="inline-flex items-center gap-2 font-semibold"><MoonStar className="h-4 w-4 text-break" /> OFF · Emergency only</span>
                      <p className="text-sm text-muted-foreground">Need help this weekend? Send a request.</p>
                      {weekend.length > 0 && <EmergencyDialog upcoming={weekend} />}
                    </div>
                  </article>
                );
              }
              const blocks = buildDayBlocks(date, dayRows, timeOff).filter((b) => b.kind !== "off");
              return (
                <article key={date} className="card-surface p-5">
                  <DayTitle label={label} />
                  <ul className="mt-4 space-y-2">
                    {blocks.map((b) => {
                      const range = `${t(date, b.start)} – ${t(date, b.end)}`;
                      if (b.kind === "available")
                        return <li key={b.start}><BookingDialog date={date} start={b.start} end={b.end} tz={tz} /></li>;
                      const r = dayRows.find((x) => x.id === b.id);
                      return (
                        <li key={b.id} className="rounded-lg bg-busy-soft px-3 py-2 text-sm text-busy">
                          <div className="font-medium">{range} · Booked</div>
                          {r && (r.past_topics || r.next_topics || r.meeting_link) && (
                            <details className="mt-1 text-xs">
                              <summary className="cursor-pointer select-none">Class info</summary>
                              <div className="mt-1 space-y-1 text-foreground">
                                {r.past_topics && <p><BookOpen className="mr-1 inline h-3 w-3" /><b>Covered:</b> {r.past_topics}</p>}
                                {r.next_topics && <p><Sparkles className="mr-1 inline h-3 w-3" /><b>Next:</b> {r.next_topics}</p>}
                                {r.meeting_link && <a href={r.meeting_link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary underline"><Link2 className="h-3 w-3" /> Join meeting</a>}
                              </div>
                            </details>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </article>
              );
            })}
          </div>
        )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function DayTitle({ label }: { label: string }) {
  return <h2 className="text-xl font-semibold">{label}</h2>;
}
function Legend({ className, label }: { className: string; label: string }) {
  return <span className={`rounded-full px-3 py-1 font-medium ${className}`}>{label}</span>;
}
