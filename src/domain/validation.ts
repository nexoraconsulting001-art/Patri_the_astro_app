import type { Gender, Relation } from './types';

export interface BirthForm {
  name: string;
  mobile: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  timeUnknown: boolean;
  place: string;
  gender: Gender | '';
  relation?: Relation;
}

export type BirthField = 'name' | 'mobile' | 'date' | 'time' | 'place' | 'gender';
export type BirthErrors = Partial<Record<BirthField, string>>;

/** Error keys are i18n keys, so the screen shows them in the user's language. */
export function validateBirthForm(f: BirthForm, now: Date = new Date()): BirthErrors {
  const e: BirthErrors = {};
  if (!f.name.trim()) e.name = 'err.nameRequired';

  const mobile = f.mobile.replace(/[\s-]/g, '');
  if (mobile && !/^(\+91)?[6-9]\d{9}$/.test(mobile)) e.mobile = 'err.mobileInvalid';

  if (!f.date.trim()) e.date = 'err.dateRequired';
  else if (!isValidDate(f.date)) e.date = 'err.dateInvalid';
  else if (new Date(f.date + 'T00:00:00Z').getTime() > now.getTime()) e.date = 'err.dateFuture';
  else if (Number(f.date.slice(0, 4)) < 1900) e.date = 'err.dateInvalid';

  if (!f.timeUnknown) {
    if (!f.time.trim()) e.time = 'err.timeRequired';
    else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.time.trim())) e.time = 'err.timeInvalid';
  }

  if (!f.place.trim()) e.place = 'err.placeRequired';
  else if (f.place.trim().length < 2) e.place = 'err.placeInvalid';

  if (!f.gender) e.gender = 'err.genderRequired';
  return e;
}

export function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function hasErrors(e: BirthErrors): boolean {
  return Object.keys(e).length > 0;
}
