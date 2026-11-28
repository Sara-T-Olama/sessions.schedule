import { useEffect, useState } from "react";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";
import { CalendarIcon, CalendarOff, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { egyptToInstant, formatDayLabel, formatEgyptTime, EGYPT_TZ, toMinutes, fromMinutes } from "@/lib/time";

const toIso = (d: Date) => format(d, "yyyy-MM-dd");
const fromIso = (s: string) => { const [y = 0, m = 1, d = 1] = s.split("-").map(Number); return new Date(y, m - 1, d); };

export function TimeOffDialog({ slot, date, onClose, onBook, onSaved }: {
  slot: { start: string; end: string } | null; date: string;
  onClose: () => void; onBook: (slot: { start: string; end: string }) => void; onSaved: () => void;
}) {
  const [mode, setMode] = useState<"permanent" | "period">("permanent");
  const [range, setRange] = useState<DateRange | undefined>();
  const [busy, setBusy] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  useEffect(() => { if (slot) { setMode("permanent"); setRange({ from: fromIso(date), to: fromIso(date) }); setFrom(slot.start); setTo(slot.end); } }, [slot, date]);
  if (!slot) return null;
  const times: string[] = [];
  for (let m = toMinutes(slot.start); m <= toMinutes(slot.end); m += 30) times.push(fromMinutes(m));
  if (times[times.length - 1] !== slot.end) times.push(slot.end);
  const weekday = fromIso(date).getDay();
  const dayName = formatDayLabel(egyptToInstant(date, "12:00"), EGYPT_TZ).split(",")[0];

  const save = async () => {
    const fromDate = mode === "permanent" ? date : range?.from ? toIso(range.from) : null;
    const toDate = mode === "permanent" ? null : range?.to ? toIso(range.to) : fromDate;
    if (!fromDate) { toast.error("Choose the start and end dates."); return; }
    if (toMinutes(to) <= toMinutes(from)) { toast.error("The end time must be after the start time."); return; }
    setBusy(true);
    const { error } = await supabase.from("time_off").insert({ weekday, start_time: from, end_time: to, from_date: fromDate, to_date: toDate });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Time off saved to the calendar");
    onSaved(); onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Make this time off?</DialogTitle>
          <DialogDescription>Open {formatEgyptTime(slot.start)} – {formatEgyptTime(slot.end)} · every {dayName} (Egypt time). Take the whole period off or pick a part of it.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5"><Label htmlFor="off-from">From</Label>
            <select id="off-from" value={from} onChange={(e) => { const v = e.target.value; setFrom(v); if (toMinutes(to) <= toMinutes(v)) setTo(slot.end); }} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              {times.slice(0, -1).map((t) => <option key={t} value={t}>{formatEgyptTime(t)}</option>)}
            </select></div>
          <div className="space-y-1.5"><Label htmlFor="off-to">To</Label>
            <select id="off-to" value={to} onChange={(e) => setTo(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              {times.slice(1).filter((t) => toMinutes(t) > toMinutes(from)).map((t) => <option key={t} value={t}>{formatEgyptTime(t)}</option>)}
            </select></div>
        </div>
        <RadioGroup value={mode} onValueChange={(v) => setMode(v as "permanent" | "period")} className="space-y-2">
          <Label className="flex items-center gap-3 rounded-lg border border-border p-3"><RadioGroupItem value="permanent" /> Permanent (from this day onward)</Label>
          <Label className="flex items-center gap-3 rounded-lg border border-border p-3"><RadioGroupItem value="period" /> For a specific period</Label>
        </RadioGroup>
        {mode === "period" && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className={cn("w-full justify-start gap-2 text-left font-normal", !range?.from && "text-muted-foreground")}>
                <CalendarIcon className="h-4 w-4" />
                {range?.from ? `${format(range.from, "PPP")} – ${format(range.to ?? range.from, "PPP")}` : "Pick start and end dates"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar mode="range" selected={range} onSelect={setRange} disabled={{ before: fromIso(date) }} initialFocus className="p-3 pointer-events-auto" />
            </PopoverContent>
          </Popover>
        )}
        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" className="gap-1" onClick={() => { onBook(slot); onClose(); }}><Plus className="h-4 w-4" /> Book a session instead</Button>
          <Button onClick={save} disabled={busy} className="gap-1"><CalendarOff className="h-4 w-4" />{busy ? "Saving…" : "Confirm time off"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
