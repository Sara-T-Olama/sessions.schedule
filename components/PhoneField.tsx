import type { CountryCode } from 'libphonenumber-js';
import { PHONE_COUNTRIES } from '@/lib/phone';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
export function PhoneField({country, number, onCountry, onNumber}: {country: CountryCode; number: string; onCountry: (v: CountryCode) => void; onNumber: (v: string) => void}) {
  return <div className="space-y-1.5"><Label htmlFor="whatsapp-number">Parent / student WhatsApp number</Label><div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
    <Select value={country} onValueChange={v => onCountry(v as CountryCode)}><SelectTrigger aria-label="Country phone code"><SelectValue /></SelectTrigger><SelectContent>{PHONE_COUNTRIES.map(c => <SelectItem key={c.code} value={c.code}>{c.name} +{c.dial}</SelectItem>)}</SelectContent></Select>
    <Input id="whatsapp-number" type="tel" autoComplete="tel-national" required maxLength={25} placeholder="Phone number" value={number} onChange={e => onNumber(e.target.value)} />
  </div></div>;
}