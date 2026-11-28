import { useState } from "react";
import { toast } from "sonner";
import { Siren } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CountryCode } from 'libphonenumber-js';
import { PhoneField } from '@/components/PhoneField';
import { normalizeWhatsApp } from '@/lib/phone';
import { detectTimezone } from '@/lib/time';

export function EmergencyDialog({ upcoming }: { upcoming: { day: "Friday" | "Saturday"; date: string }[] }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dayIdx, setDayIdx] = useState("0");
  const [name, setName] = useState("");
  const [hours, setHours] = useState("");
  const [reason, setReason] = useState("");
  const [country, setCountry] = useState<CountryCode>('EG');
  const [phone, setPhone] = useState('');

  const submit = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    const pick = upcoming[Number(dayIdx)];
    if (!pick) return;
    const whatsapp = normalizeWhatsApp(phone, country);
    if (!whatsapp) { toast.error('Please enter a valid WhatsApp number for the selected country.'); return; }
    setBusy(true);
    const { error } = await supabase.from("emergency_requests").insert({
      requested_day: pick.day,
      requested_date: pick.date,
      preferred_hours: hours.trim(),
      student_name: name.trim(),
      reason: reason.trim(),
      whatsapp_number: whatsapp,
      phone_country: country,
      requester_timezone: detectTimezone(),
    });
    setBusy(false);
    if (error) { toast.error("Could not send request. Please try again."); return; }
    toast.success("Request sent! The teacher will review it.");
    setOpen(false);
    setName(""); setHours(""); setReason("");
    setPhone('');
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="default" className="gap-2"><Siren className="h-4 w-4" /> Emergency Slot Request</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Weekend emergency request</DialogTitle>
          <DialogDescription>Fridays and Saturdays are off. Ask for an emergency session and the teacher will confirm.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Day</Label>
            <Select value={dayIdx} onValueChange={setDayIdx}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {upcoming.map((u, i) => (
                  <SelectItem key={u.date} value={String(i)}>{u.day} · {u.date}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="er-hours">Preferred hours (your local time)</Label>
            <Input id="er-hours" required maxLength={200} value={hours} onChange={(e) => setHours(e.target.value)} placeholder="e.g. 4 PM – 6 PM" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="er-name">Student name</Label>
            <Input id="er-name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="er-reason">Reason</Label>
            <Textarea id="er-reason" required maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Exam tomorrow, missed class…" />
          </div>
          <PhoneField country={country} number={phone} onCountry={setCountry} onNumber={setPhone} />
          <Button type="submit" className="w-full" disabled={busy}>{busy ? "Sending…" : "Send request"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
