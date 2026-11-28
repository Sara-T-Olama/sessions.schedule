import { describe, expect, it } from 'vitest';
import { PRAYER_SOUND_DEFAULT, prayerAlerts, prayerReminders } from './prayers';
import { egyptToInstant, formatTime, EGYPT_TZ } from './time';

describe('teacher prayer alerts', () => {
  const date = '2026-11-10';
  it('defaults prayer sound to on', () => {
    expect(PRAYER_SOUND_DEFAULT).toBe(true);
  });
  it('reminds five minutes before every session ends with Allahu Akbar', () => {
    const alerts = prayerAlerts(date, [{id:'a',start_time:'08:00',end_time:'09:00'}, {id:'b',start_time:'19:00',end_time:'20:30'}]);
    const sessionAlerts = alerts.filter(p => p.audio === 'takbir');
    expect(sessionAlerts.map(p => p.ringAt.getTime())).toEqual([egyptToInstant(date,'08:55').getTime(),egyptToInstant(date,'20:25').getTime()]);
  });
  it('plays full Azan at each non-conflicting daily prayer', () => {
    const alerts = prayerAlerts(date, []);
    expect(alerts).toHaveLength(5);
    expect(alerts.every(p => p.audio === 'azan')).toBe(true);
    expect(alerts.map(p => p.ringAt.getTime())).toEqual(prayerReminders(date, []).map(p => p.prayerAt.getTime()));
  });
  it('replaces a mid-session prayer with a single lesson-end reminder', () => {
    const dhuhr = prayerReminders(date, []).find(p => p.name === 'Dhuhr');
    expect(dhuhr).toBeDefined();
    if (!dhuhr) return;
    const hour = Number(new Intl.DateTimeFormat('en-GB',{timeZone:EGYPT_TZ,hour:'2-digit',hourCycle:'h23'}).format(dhuhr.prayerAt));
    const start = `${String(hour).padStart(2,'0')}:00`;
    const end = `${String(hour + 1).padStart(2,'0')}:00`;
    const alerts = prayerAlerts(date, [{id:'a',start_time:start,end_time:end}]);
    expect(alerts.some(p => p.id === `${date}-dhuhr`)).toBe(false);
    expect(alerts.find(p => p.audio === 'takbir')?.ringAt.getTime()).toBe(egyptToInstant(date,end).getTime()-300_000);
  });
});