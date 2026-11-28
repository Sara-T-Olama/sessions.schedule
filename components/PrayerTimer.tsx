import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BellRing, MoonStar, Volume2, VolumeX, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { prayerReminders, prayerAlerts, PRAYER_SOUND_DEFAULT, type PrayerAlert } from '@/lib/prayers';
import azanAsset from '@/assets/abdul-basit-azan.mp3.asset.json';
import takbirAsset from '@/assets/abdul-basit-allahu-akbar.mp3.asset.json';
import { EGYPT_TZ, egyptToday, formatTime } from '@/lib/time';
export function PrayerTimer(){
  const [now,setNow]=useState(()=>new Date());const date=egyptToday(now);
  const [sound,setSound]=useState(PRAYER_SOUND_DEFAULT);
  const [blocked,setBlocked]=useState(false);
  const [audioError,setAudioError]=useState(false);
  const [active,setActive]=useState<PrayerAlert>();
  const players=useRef<{azan:HTMLAudioElement;takbir:HTMLAudioElement}|null>(null);
  const handled=useRef(new Set<string>());
  const q=useQuery({queryKey:['prayer-sessions',date],queryFn:async()=>{const {data,error}=await supabase.from('sessions').select('id,start_time,end_time').eq('session_date',date);if(error)throw error;return data;},refetchInterval:30_000});
  useEffect(()=>{
    players.current={azan:new Audio(azanAsset.url),takbir:new Audio(takbirAsset.url)};
    const timer=setInterval(()=>setNow(new Date()),1000);
    return()=>{clearInterval(timer);Object.values(players.current??{}).forEach(p=>{p.pause();p.removeAttribute('src');p.load();});players.current=null;};
  },[]);
  const reminders=useMemo(()=>prayerReminders(date,q.data??[]),[date,q.data]);
  const alerts=useMemo(()=>prayerAlerts(date,q.data??[]),[date,q.data]);
  const due=q.isSuccess?alerts.find(p=>p.ringAt<=now&&now.getTime()-p.ringAt.getTime()<60_000&&!handled.current.has(p.id)):undefined;
  useEffect(()=>{if(due){handled.current.add(due.id);setActive(due);}},[due]);
  useEffect(()=>{
    if(!sound||!players.current)return;
    const p=players.current[active?.audio??'takbir'];
    let cancelled=false;
    const play=()=>{
      if(active){p.muted=false;void p.play().then(()=>{if(!cancelled)setBlocked(false);}).catch((e:unknown)=>{if(cancelled)return;if(e instanceof DOMException&&e.name==='NotAllowedError')setBlocked(true);else setAudioError(true);});}
      else {p.muted=true;void p.play().then(()=>{if(cancelled)return;p.pause();p.currentTime=0;p.muted=false;setBlocked(false);}).catch(()=>{});}
    };
    if(active){p.currentTime=0;setAudioError(false);play();}
    window.addEventListener('pointerdown',play);window.addEventListener('keydown',play);
    return()=>{cancelled=true;p.pause();p.currentTime=0;p.muted=false;window.removeEventListener('pointerdown',play);window.removeEventListener('keydown',play);};
  },[active,sound]);
  const next=alerts.find(p=>p.ringAt>now);
  const remaining=next?Math.max(0,Math.ceil((next.ringAt.getTime()-now.getTime())/1000)):0;
  return <section className="border-b border-border pb-5 lg:col-span-2"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 text-lg font-semibold"><MoonStar className="h-5 w-5 text-break"/>Sheikh Zayed · Prayer times</h2><p className="mt-1 text-sm text-muted-foreground">{q.isError?'Prayer reminder schedule unavailable':next?`${next.name} · ${formatTime(next.ringAt,EGYPT_TZ)} · ${Math.floor(remaining/3600)}h ${Math.floor(remaining%3600/60)}m ${remaining%60}s`:'Today’s reminders complete'}</p><p className="mt-1 text-xs text-muted-foreground">Azan · Sheikh Abdul Basit Abdul Samad</p></div><Button variant="outline" className="gap-2" aria-pressed={sound} onClick={()=>setSound(s=>!s)}>{sound?<Volume2 className="h-4 w-4"/>:<VolumeX className="h-4 w-4"/>}{sound?'Turn prayer sound off':'Turn prayer sound on'}</Button></div><div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">{reminders.map(p=><span key={p.id}><b>{p.name}</b> {formatTime(p.prayerAt,EGYPT_TZ)}</span>)}</div>{blocked&&sound&&<Button variant="outline" className="mt-3 gap-2" onClick={()=>{const p=active?players.current?.[active.audio]:players.current?.takbir;if(p)void p.play().then(()=>setBlocked(false)).catch(()=>setBlocked(true));}}><Volume2 className="h-4 w-4"/>Allow prayer audio</Button>}{audioError&&<p role="alert" className="mt-2 text-sm text-destructive">Prayer recording could not play. Please check your connection.</p>}{active&&<div role="alert" className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-break bg-break-soft p-3"><BellRing className="h-5 w-5 text-break"/><p className="min-w-0 flex-1 font-semibold">{active.name}</p><Button onClick={()=>setActive(undefined)} className="gap-1"><X className="h-4 w-4"/>Dismiss</Button></div>}</section>;
}