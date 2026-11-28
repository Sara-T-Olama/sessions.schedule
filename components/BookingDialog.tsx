import { useState } from 'react';
import { toast } from 'sonner';
import { Clock, CalendarPlus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BOOKING_DURATIONS, FREQUENCY_LABELS, bookingStarts, type BookingFrequency } from '@/lib/bookings';
import { egyptToInstant, formatDayLabel, formatTime, fromMinutes, toMinutes } from '@/lib/time';
export function BookingDialog({date,start,end,tz}: {date:string;start:string;end:string;tz:string}) {
  const [open,setOpen]=useState(false), [busy,setBusy]=useState(false);
  const [duration,setDuration]=useState('60'), [time,setTime]=useState(''), [frequency,setFrequency]=useState<BookingFrequency>('once');
  const [name,setName]=useState(''), [contact,setContact]=useState(''), [notes,setNotes]=useState('');
  const starts=bookingStarts(date,start,end,Number(duration));
  const selected=starts.includes(time)?time:starts[0]??'';
  const local=(t:string)=>formatTime(egyptToInstant(date,t),tz);
  const submit=async (e: React.FormEvent)=>{
    e.preventDefault(); if(!selected) return; setBusy(true);
    try {
      const {error}=await supabase.from('booking_requests').insert({session_date:date,start_time:selected,duration_minutes:Number(duration),frequency,student_name:name.trim(),contact:contact.trim(),notes:notes.trim()});
      if(error) throw error;
      toast.success('Booking request sent. Your session is subject to teacher approval.');setOpen(false);setName('');setContact('');setNotes('');
    } catch(error) { toast.error(error instanceof Error ? error.message : (error as {message?:string})?.message??'Could not send your request. Please try again.'); }
    finally{setBusy(false);}
  };
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="outline" disabled={bookingStarts(date,start,end,60).length===0} className="h-auto w-full justify-start gap-2 whitespace-normal border-available/30 bg-available-soft px-3 py-2 text-left text-sm text-available"><Clock className="h-4 w-4 shrink-0"/><span>{local(start)} – {local(end)} · Available</span><CalendarPlus className="ml-auto h-4 w-4 shrink-0"/></Button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Request a session</DialogTitle><DialogDescription>{formatDayLabel(egyptToInstant(date,selected||start),tz)} · {tz} · Subject to teacher approval</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="space-y-4"><div className="space-y-1.5"><Label>Session length</Label><Select value={duration} onValueChange={setDuration}><SelectTrigger aria-label="Session length"><SelectValue/></SelectTrigger><SelectContent>{BOOKING_DURATIONS.map(d=><SelectItem key={d} value={String(d)}>{d===60?'1 hour':d===90?'1½ hours':'2 hours'}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-1.5"><Label>Start time · {tz}</Label><Select value={selected} onValueChange={setTime} disabled={!starts.length}><SelectTrigger aria-label="Start time"><SelectValue placeholder="No fitting times"/></SelectTrigger><SelectContent>{starts.map(s=><SelectItem key={s} value={s}>{local(s)} – {local(fromMinutes(toMinutes(s)+Number(duration)))}</SelectItem>)}</SelectContent></Select>{!starts.length&&<p role="alert" className="text-sm text-destructive">This length does not fit. Choose a shorter session or another slot.</p>}</div>
      <div className="space-y-1.5"><Label>Repeat</Label><Select value={frequency} onValueChange={v=>setFrequency(v as BookingFrequency)}><SelectTrigger aria-label="Repeat"><SelectValue/></SelectTrigger><SelectContent>{Object.entries(FREQUENCY_LABELS).map(([key,label])=><SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-1.5"><Label htmlFor="booking-name">Student name</Label><Input id="booking-name" required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></div>
      <div className="space-y-1.5"><Label htmlFor="booking-contact">Parent / student contact</Label><Input id="booking-contact" required maxLength={200} placeholder="Phone number or email" value={contact} onChange={e=>setContact(e.target.value)}/></div>
      <div className="space-y-1.5"><Label htmlFor="booking-notes">Notes (optional)</Label><Textarea id="booking-notes" maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)}/></div>
      <Button type="submit" disabled={busy||!selected} className="w-full gap-2"><CalendarPlus className="h-4 w-4"/>{busy?'Sending…':'Send booking request'}</Button></form>
    </DialogContent></Dialog>;
}