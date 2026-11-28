import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';
const names = new Intl.DisplayNames(['en'], { type: 'region' });
export const PHONE_COUNTRIES = getCountries().map(code => ({ code, dial: getCountryCallingCode(code), name: names.of(code) ?? code })).sort((a,b) => a.name.localeCompare(b.name));
export function normalizeWhatsApp(number: string, country: CountryCode): string | null {
  const phone = parsePhoneNumberFromString(number, country);
  return phone?.isValid() ? phone.number : null;
}