import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { Session as AuthSession } from "@supabase/supabase-js";
import {
  Check, ChevronLeft, ChevronRight, ExternalLink, FileText, LogOut, MoonStar, Pencil, Phone, Plus, Trash2, X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/SiteHeader";
import { SessionDialog, type Session } from "@/components/SessionDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildDayBlocks } from "@/lib/schedule";
import { notifyScheduleChanged, scheduleRefreshOptions, useScheduleSync } from "@/lib/schedule-sync";
import { PlatformManager, usePlatforms } from "@/components/PlatformManager";
import { SessionAlarm } from "@/components/SessionAlarm";
import { PrayerTimer } from '@/components/PrayerTimer';
import { TimeOffDialog } from "@/components/TimeOffDialog";
import { RequestNotifications } from '@/components/RequestNotifications';
import { platformStyle, platformNameKey, type Platform } from "@/lib/platforms";
import { addDays, egyptToInstant, egyptToday, formatDayLabel, formatEgyptTime, isWeekendOff, EGYPT_TZ } from "@/lib/time";

export const Route = createFileRoute("/teacher")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Teacher Dashboard — Eng. Sara T Olama" },
      { name: "description", content: "Eng. Sara T Olama's private teacher dashboard for booked sessions, breaks and weekend emergency requests." },
      { property: "og:title", content: "Teacher Dashboard — Eng. Sara T Olama" },
      { property: "og:description", content: "Eng. Sara T Olama's private dashboard for managing Mathematics & Physics sessions and requests." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TeacherPage,
});

function TeacherPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const { data: isAdmin, isLoading: roleLoading } = useQuery({
    queryKey: ["is-admin", session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      if (!session) return false;
      const { data, error } = await supabase.rpc("has_role", { _user_id: session.user.id, _role: "admin" });
      if (error) throw error;
      return !!data;
    },
  });

  const signOut = async () => {
    await qc.cancelQueries(); qc.clear(); await supabase.auth.signOut();
  };

  const right = session ? <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sign out"><LogOut className="h-5 w-5" /></Button> : null;

  return (
    <div className="min-h-screen">
      <SiteHeader right={right} />
      <main className="mx-auto max-w-6xl px-4 py-8">
        {!ready || (session && roleLoading) ? <p className="text-muted-foreground">Loading…</p>
          : !session ? <AuthCard />
          : !isAdmin ? (
            <div className="card-surface mx-auto max-w-md p-6 text-center">
              <h1 className="text-2xl font-semibold">Teacher access only</h1>
              <p className="mt-2 text-sm text-muted-foreground">This account isn't the teacher account.</p>
            </div>
          ) : <Dashboard />}
      </main>
    </div>
  );
}

function AuthCard() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) toast.error(error.message);
    } catch { toast.error("Unable to sign in. Please try again."); }
    finally { setBusy(false); }
  };
  return (
    <div className="card-surface mx-auto max-w-md p-6">
      <h1 className="text-3xl font-semibold">Sign In</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div className="space-y-1.5"><Label htmlFor="em">Email</Label><Input id="em" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="pw">Password</Label><Input id="pw" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <Button className="w-full" disabled={busy}>{busy ? "Signing in…" : "Sign In"}</Button>
      </form>
    </div>
  );
}

function Dashboard() {
  const qc = useQueryClient();
  useScheduleSync(qc);
  const platformsQ = usePlatforms();
  const [date, setDate] = useState(egyptToday());
  const [dialog, setDialog] = useState<{ open: boolean; initial: Session | null; preset: { start: string; end: string } | null }>({ open: false, initial: null, preset: null });

  const sessionsQ = useQuery({
    queryKey: ["sessions", date],
    ...scheduleRefreshOptions,
    queryFn: async () => {
      const { data, error } = await supabase.from("sessions").select("*").eq("session_date", date).order("start_time");
      if (error) throw error;
      return data;
    },
  });

  const timeOffQ = useQuery({
    queryKey: ["time-off"],
    ...scheduleRefreshOptions,
    queryFn: async () => {
      const { data, error } = await supabase.from("time_off").select("*");
      if (error) throw error;
      return data.map((r) => ({ ...r, start_time: r.start_time.slice(0, 5), end_time: r.end_time.slice(0, 5) }));
    },
  });
  const [slot, setSlot] = useState<{ start: string; end: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const sessions = sessionsQ.data ?? [];
  const blocks = buildDayBlocks(date, sessions.map((s) => ({ id: s.id, start_time: s.start_time.slice(0, 5), end_time: s.end_time.slice(0, 5) })), timeOffQ.data ?? [], true);
  const current = sessions.find((s) => egyptToInstant(date, s.start_time.slice(0, 5)).getTime() <= now && now < egyptToInstant(date, s.end_time.slice(0, 5)).getTime());
  const removeOff = async (id: string) => {
    if (!confirm("Remove this time off?")) return;
    const { error } = await supabase.from("time_off").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Time off removed"); await notifyScheduleChanged(qc);
  };
  const off = isWeekendOff(date);

  const del = async (s: Session) => {
    if (!confirm("Delete this session?")) return;
    const future = s.recurrence_id && confirm("Also delete future sessions in this weekly series? Cancel deletes only this session.");
    const removal = supabase.from("sessions").delete();
    const { error } = future && s.recurrence_id
      ? await removal.eq("recurrence_id", s.recurrence_id).gte("session_date", s.session_date)
      : await removal.eq("id", s.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Session deleted");
    await notifyScheduleChanged(qc);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="border-b border-border pb-5 lg:col-span-2">
        <h1 className="text-3xl font-semibold">Welcome, Eng. Sara T Olama</h1>
        <p className="mt-2 text-sm text-muted-foreground">Mathematics & Physics · Teacher Dashboard</p>
      </div>
      <SessionAlarm />
      <PrayerTimer />
      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">Daily schedule · Egypt time</p>
            <h2 className="text-3xl font-semibold">{formatDayLabel(egyptToInstant(date, "12:00"), EGYPT_TZ)}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PlatformManager />
            <Button variant="outline" size="icon" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day"><ChevronLeft className="h-4 w-4" /></Button>
            <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="w-auto" />
            <Button variant="outline" size="icon" onClick={() => setDate(addDays(date, 1))} aria-label="Next day"><ChevronRight className="h-4 w-4" /></Button>
            <Button onClick={() => setDialog({ open: true, initial: null, preset: null })} className="gap-1"><Plus className="h-4 w-4" /> Session</Button>
          </div>
        </div>

        {off && (
          <div className="card-surface mb-4 flex items-center gap-3 p-4">
            <MoonStar className="h-5 w-5 text-break" />
            <div><p className="font-semibold">OFF / Emergency only</p><p className="text-sm text-muted-foreground">Fridays and Saturdays are off. You can still add emergency sessions.</p></div>
          </div>
        )}

        {current && (
          <div className="sticky top-0 z-50 -mx-2 mb-4 rounded-2xl bg-background/95 p-2 shadow-xl ring-2 ring-primary backdrop-blur">
            <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-primary">Now in session</p>
            <div className="origin-top text-lg [&_h3]:text-2xl"><SessionCard s={current} platforms={platformsQ.data ?? []} onEdit={() => setDialog({ open: true, initial: current, preset: null })} onDelete={() => del(current)} /></div>
          </div>
        )}
        {(sessionsQ.isError || timeOffQ.isError) ? <p role="alert" className="text-destructive">Schedule unavailable right now. Please try again later.</p> : (sessionsQ.isPending || timeOffQ.isPending) ? <p className="text-muted-foreground">Loading schedule…</p> : <div className="space-y-3">
          {off && sessions.map((s) => <SessionCard key={s.id} s={s} platforms={platformsQ.data ?? []} onEdit={() => setDialog({ open: true, initial: s, preset: null })} onDelete={() => del(s)} />)}
          {!off && blocks.map((b) => {
            const range = `${formatEgyptTime(b.start)} – ${formatEgyptTime(b.end)}`;
            if (b.kind === "available") return (
              <Button variant="outline" key={b.start} onClick={() => setSlot({ start: b.start, end: b.end })}
                className="flex h-auto w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-available/50 bg-available-soft px-4 py-3 text-left text-available transition hover:border-available hover:bg-available-soft">
                <span className="font-medium">{range} · Open</span><span className="inline-flex items-center gap-1 text-sm"><Plus className="h-4 w-4" /> Book</span>
              </Button>
            );
            if (b.kind === "off") return (
              <div key={b.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted px-4 py-3 text-muted-foreground">
                <span className="font-medium">{range} · Time off</span>
                <Button variant="ghost" size="sm" onClick={() => removeOff(b.id)} className="gap-1"><X className="h-4 w-4" /> Remove</Button>
              </div>
            );
            const s = sessions.find((x) => x.id === b.id);
            if (!s) return null;
            return <SessionCard key={b.id} s={s} platforms={platformsQ.data ?? []} onEdit={() => setDialog({ open: true, initial: s, preset: null })} onDelete={() => del(s)} />;
          })}
        </div>}
      </section>

      <RequestNotifications />

      <TimeOffDialog slot={slot} date={date} onClose={() => setSlot(null)} onSaved={() => { void notifyScheduleChanged(qc); }}
        onBook={(p) => setDialog({ open: true, initial: null, preset: p })} />
      <SessionDialog open={dialog.open} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} date={date}
        initial={dialog.initial} preset={dialog.preset} onSaved={() => { void notifyScheduleChanged(qc); }} />
    </div>
  );
}

function SessionCard({ s, platforms, onEdit, onDelete }: { s: Session; platforms: Platform[]; onEdit: () => void; onDelete: () => void }) {
  const platform = platforms.find((p) => platformNameKey(p.name) === platformNameKey(s.platform));
  return (
    <article className="card-surface overflow-hidden" style={platformStyle(platform?.color)}>
      <div className="flex">
        <div className="platform-stripe w-4 shrink-0" />
        <div className="min-w-0 flex-1 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-muted-foreground">{formatEgyptTime(s.start_time)} – {formatEgyptTime(s.end_time)}</p>
              <h3 className="text-lg font-semibold">{s.student_name} {s.grade && <span className="text-sm font-normal text-muted-foreground">· {s.grade}</span>}</h3>
            </div>
            <div className="flex items-center gap-1">
              <span className="platform-badge max-w-full break-words rounded-full px-2.5 py-0.5 text-xs font-semibold">{s.platform}</span>
              <Button variant="ghost" size="icon" onClick={onEdit} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" onClick={onDelete} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
            </div>
          </div>
          <div className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            {s.recurrence_id && <p className="text-xs text-muted-foreground sm:col-span-2">Weekly · until {s.recurrence_until}</p>}
            {s.past_topics && <p><b>Covered:</b> {s.past_topics}</p>}
            {s.next_topics && <p><b>Next:</b> {s.next_topics}</p>}
            {s.notes && <p className="sm:col-span-2 text-muted-foreground"><b className="text-foreground">Notes:</b> {s.notes}</p>}
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-sm">
            {s.contact && <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{s.contact}</span>}
            {s.meeting_link && <a className="inline-flex items-center gap-1 text-primary underline" href={s.meeting_link} target="_blank" rel="noreferrer"><ExternalLink className="h-3.5 w-3.5" />Meeting</a>}
            {s.file_link && <a className="inline-flex items-center gap-1 text-primary underline" href={s.file_link} target="_blank" rel="noreferrer"><FileText className="h-3.5 w-3.5" />File</a>}
          </div>
        </div>
      </div>
    </article>
  );
}
