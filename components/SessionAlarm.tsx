import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BellRing, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { findDueSession } from "@/lib/alarm";
import { egyptToday, formatEgyptTime } from "@/lib/time";

/**
 * Teacher-only alarm: polls today's sessions and, from 10 minutes before a
 * session starts until it ends, shows a banner and loops a siren until the
 * teacher explicitly dismisses it. Rendered only inside the admin dashboard.
 */
export function SessionAlarm() {
  const today = egyptToday();
  const sessionsQ = useQuery({
    queryKey: ["alarm-sessions", today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sessions")
        .select("id, session_date, start_time, end_time, student_name, platform")
        .eq("session_date", today)
        .order("start_time");
      if (error) throw error;
      return data;
    },
    refetchInterval: 60_000,
  });

  const [now, setNow] = useState(() => new Date());
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
  const stopSoundRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 5_000);
    return () => clearInterval(t);
  }, []);

  const due = findDueSession(sessionsQ.data ?? [], now, dismissed);

  // Start the looping siren while an alarm is due; stop it otherwise.
  useEffect(() => {
    if (due && !stopSoundRef.current) stopSoundRef.current = startSiren();
    if (!due && stopSoundRef.current) {
      stopSoundRef.current();
      stopSoundRef.current = null;
    }
  }, [due]);

  // Always stop the sound when the dashboard unmounts (sign out, navigation).
  useEffect(() => () => stopSoundRef.current?.(), []);

  if (!due) return null;

  const dismiss = () => {
    stopSoundRef.current?.();
    stopSoundRef.current = null;
    setDismissed((prev) => new Set(prev).add(due.id));
  };

  return (
    <div role="alert" className="fixed inset-x-0 top-16 z-50 flex justify-center px-4">
      <div className="card-surface flex w-full max-w-xl flex-wrap items-center gap-3 border-2 border-destructive p-4 shadow-lg">
        <BellRing className="h-6 w-6 animate-pulse text-destructive" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-destructive">Session starting soon</p>
          <p className="truncate text-sm text-muted-foreground">
            {due.student_name} · {due.platform} · {formatEgyptTime(due.start_time.slice(0, 5))} –{" "}
            {formatEgyptTime(due.end_time.slice(0, 5))}
          </p>
        </div>
        <Button variant="destructive" className="gap-1" onClick={dismiss}>
          <X className="h-4 w-4" /> Stop Alarm
        </Button>
      </div>
    </div>
  );
}

/** Looping two-tone siren via Web Audio. Returns a stop function. */
function startSiren(): () => void {
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return () => {};
  const ctx = new Ctor();
  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.value = 880;
  const lfo = ctx.createOscillator();
  lfo.type = "sine";
  lfo.frequency.value = 2; // two-tone warble
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 220;
  const gain = ctx.createGain();
  gain.gain.value = 0.15;
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  lfo.start();
  // Browsers may block audio before any user gesture; resume on the next click.
  if (ctx.state === "suspended") {
    const resume = () => void ctx.resume();
    document.addEventListener("click", resume, { once: true });
  }
  return () => {
    try {
      osc.stop();
      lfo.stop();
    } catch {
      /* already stopped */
    }
    void ctx.close();
  };
}
