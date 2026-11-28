import { CalculationMethod, Coordinates, PrayerTimes } from 'adhan';
import { addDays, egyptToInstant } from './time';
export type PrayerReminder = {id:string; name:string; prayerAt:Date; ringAt:Date; shifted:boolean};
export const PRAYER_SOUND_DEFAULT = true;
export type PrayerAlert = { id: string; name: string; ringAt: Date; audio: 'azan' | 'takbir' };
export function prayerAlerts(date: string, sessions: {id?: string; start_time: string; end_time: string}[]): PrayerAlert[] {
  const prayers = prayerReminders(date, sessions);
  const alerts: PrayerAlert[] = prayers.filter(p => !p.shifted).map(p => ({id: p.id, name: `${p.name} · Time to pray`, ringAt: p.ringAt, audio: 'azan'}));
  for (const s of sessions) {
    const ringAt = new Date(egyptToInstant(date, s.end_time).getTime() - 5 * 60_000);
    const matching = prayers.filter(p => p.shifted && p.ringAt.getTime() === ringAt.getTime());
    alerts.push({id: `${date}-session-${s.id ?? `${s.start_time}-${s.end_time}`}`, name: `${matching.map(p => p.name).join(' & ') || 'Time to pray'} · Lesson ends in 5 minutes`, ringAt, audio: 'takbir'});
  }
  return alerts.sort((a, b) => a.ringAt.getTime() - b.ringAt.getTime());
}
export function prayerReminders(date:string, sessions:{start_time:string;end_time:string}[]):PrayerReminder[] {
  const [year=2026,month=1,day=1]=date.split('-').map(Number);
  const times=new PrayerTimes(new Coordinates(30.0444,30.9781),new Date(year,month-1,day),CalculationMethod.Egyptian());
  return (['fajr','dhuhr','asr','maghrib','isha'] as const).map(name=>{
    const prayerAt=times[name]; let ringAt=prayerAt;
    // Consecutive/overlapping lessons use the end of the entire occupied block.
    let session=sessions.find(s=>egyptToInstant(date,s.start_time)<=ringAt&&egyptToInstant(date,s.end_time)>ringAt);
    let end=session?egyptToInstant(date,session.end_time):null;
    if(end){for(let i=0;i<sessions.length;i++){const next=sessions.find(s=>egyptToInstant(date,s.start_time).getTime()<=(end?.getTime()??0)&&egyptToInstant(date,s.end_time).getTime()>(end?.getTime()??0));if(!next)break;end=egyptToInstant(date,next.end_time);}ringAt=new Date(end.getTime()-5*60_000);}
    return {id:`${date}-${name}`,name:name.charAt(0).toUpperCase()+name.slice(1),prayerAt,ringAt,shifted:!!session};
  });
}
export function nextPrayerDate(date:string){return addDays(date,1);}