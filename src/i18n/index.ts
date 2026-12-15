import type { Language } from '@/domain/types';
import { en, hi, type StringKey } from './strings';

export type { StringKey };
const tables: Record<Language, Record<StringKey, string>> = { en, hi };

export function translate(lang: Language, key: StringKey | string, vars?: Record<string, string | number>): string {
  const table = tables[lang] ?? en;
  let s: string = (table as Record<string, string>)[key] ?? (en as Record<string, string>)[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/** Picks the right side of a { en, hi } pair. */
export function pick<T>(lang: Language, pair: { en: T; hi: T }): T {
  return pair[lang] ?? pair.en;
}
