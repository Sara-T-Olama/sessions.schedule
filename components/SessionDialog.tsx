import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { validateSessionTime } from "@/lib/schedule";
import { weeklyDates } from "@/lib/recurrence";
import { PlatformManager, usePlatforms } from "@/components/PlatformManager";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { platformStyle } from "@/lib/platforms";

export type Session = Tables<"sessions">;

const empty = (date: string, start = "17:00", end = "18:00") => ({
  session_date: date, start_time: start, end_time: end, student_name: "", platform: "",
  grade: "", past_topics: "", next_topics: "", notes: "", contact: "", meeting_link: "", file_link: "",
});

export function SessionDialog({
  open, onOpenChange, date, initial, preset, onSaved,
}: {
  open: boolean; onOpenChange: (o: boolean) => void; date: string;
  initial?: Session | null; preset?: { start: string; end: string } | null; onSaved: () => void;
}) {
  const [form, setForm] = useState(empty(date));
  const [busy, setBusy] = useState(false);
  const [weekly, setWeekly] = useState(false);
  const [until, setUntil] = useState("");
  const platforms = usePlatforms();

  useEffect(() => {
    if (!open) return;
    setWeekly(!!initial?.recurrence_id);
    setUntil(initial?.recurrence_until ?? "");
    if (initial) {
      setForm({
        session_date: initial.session_date, start_time: initial.start_time.slice(0, 5), end_time: initial.end_time.slice(0, 5),
        student_name: initial.student_name, platform: initial.platform, grade: initial.grade ?? "",
        past_topics: initial.past_topics ?? "", next_topics: initial.next_topics ?? "", notes: initial.notes ?? "",
        contact: initial.contact ?? "", meeting_link: initial.meeting_link ?? "", file_link: initial.file_link ?? "",
      });
    } else setForm(empty(date, preset?.start, preset?.end));
  }, [open, initial, date, preset]);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    const err = validateSessionTime(form.session_date, form.start_time, form.end_time, true);
    if (err) { toast.error(err); return; }
    if (!form.platform) { toast.error("Choose or add a platform."); return; }
    if (weekly) {
      try { weeklyDates(form.session_date, until); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Choose an end date."); return; }
    }
    setBusy(true);
    try {
      const payload = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v === "" ? null : v]));
      const { error } = await supabase.rpc("save_session_series", {
        _session: payload, _weekly: weekly,
        ...(initial ? { _id: initial.id } : {}),
        ...(weekly ? { _until: until } : {}),
      });
      if (error) { toast.error(error.message); return; }
      toast.success(weekly ? "Weekly sessions saved" : initial ? "Session updated" : "Session booked");
      onOpenChange(false);
      onSaved();
    } catch { toast.error("Could not save the session. Please try again."); }
    finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{initial ? "Edit session" : "New session"}</DialogTitle></DialogHeader>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field label="Student name"><Input required value={form.student_name} onChange={set("student_name")} /></Field>
          <Field label="Grade / level"><Input value={form.grade} onChange={set("grade")} placeholder="Grade 11 · IGCSE" /></Field>
          <Field label="Platform / source">
            <div className="flex flex-wrap gap-2">
              <Select value={form.platform} onValueChange={(platform) => setForm((f) => ({ ...f, platform }))}>
                <SelectTrigger className="min-w-0 flex-1" aria-label="Platform / source"><SelectValue placeholder="Choose platform" /></SelectTrigger>
                <SelectContent>{(platforms.data ?? []).map((p) => <SelectItem key={p.id} value={p.name}><span style={platformStyle(p.color)} className="platform-badge rounded-full px-2 py-0.5">{p.name}</span></SelectItem>)}</SelectContent>
              </Select>
              <PlatformManager onAdded={(platform) => setForm((f) => ({ ...f, platform }))} />
            </div>
          </Field>
          <Field label="Date (Egypt)"><Input type="date" required value={form.session_date} onChange={set("session_date")} /></Field>
          <Field label="Start (Egypt time)"><Input type="time" required value={form.start_time} onChange={set("start_time")} /></Field>
          <Field label="End (Egypt time)"><Input type="time" required value={form.end_time} onChange={set("end_time")} /></Field>
          <div className="flex items-center justify-between border-y border-border py-3 sm:col-span-2">
            <Label htmlFor="recurring-weekly">Recurring Weekly</Label>
            <Switch id="recurring-weekly" checked={weekly} onCheckedChange={setWeekly} />
          </div>
          {weekly && <Field label="End date (inclusive)"><Input aria-label="Recurrence end date" type="date" required min={form.session_date} value={until} onChange={(e) => setUntil(e.target.value)} /></Field>}
          {initial?.recurrence_id && <p className="text-sm text-muted-foreground sm:col-span-2">Changes apply to this session and future weekly sessions. Earlier sessions stay unchanged.</p>}
          <Field label="Covered topics"><Textarea value={form.past_topics} onChange={set("past_topics")} /></Field>
          <Field label="Upcoming topics"><Textarea value={form.next_topics} onChange={set("next_topics")} /></Field>
          <Field label="Contact numbers"><Input value={form.contact} onChange={set("contact")} /></Field>
          <Field label="Meeting link"><Input type="url" value={form.meeting_link} onChange={set("meeting_link")} placeholder="https://" /></Field>
          <Field label="File / attachment link"><Input type="url" value={form.file_link} onChange={set("file_link")} placeholder="https://" /></Field>
          <div className="sm:col-span-2"><Field label="Focal points / teacher notes (private)"><Textarea value={form.notes} onChange={set("notes")} /></Field></div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save session"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>;
}
