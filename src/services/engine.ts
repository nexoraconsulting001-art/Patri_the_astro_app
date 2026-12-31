/**
 * Client for the calculation engine's API (engine/patri_engine/api.py).
 * Responses already use the app's shapes. Every call returns null when the
 * engine is switched off (no EXPO_PUBLIC_ENGINE_URL), unreachable or slow, and
 * the screens then keep the placeholder sample data under the sample mark.
 */
import { ENGINE_URL } from '@/config/features';
import { findVerse } from '@/data/verses';
import type { Chart, DailyGuidance, Language, MilanResult, Panchang, Profile, Rashifal, SamvadAnswer, SamvadEntry } from '@/domain/types';

export interface EngineToday {
  chart: Chart;
  rashifal: Rashifal;
  panchang: Panchang;
  guidance: DailyGuidance;
  highlights: { ruleId: string; areas: string[]; polarity: string; text: string; guidance: string; factIds: string[] }[];
}

type RawToday = Omit<EngineToday, 'guidance'> & {
  guidance: Omit<DailyGuidance, 'ram' | 'krishna'> & { ramId: string | null; krishnaId: string | null };
};

const TIMEOUT_MS = 15_000;

export function engineEnabled(base: string = ENGINE_URL): boolean {
  return base.length > 0;
}

/** Only profiles with coordinates and a time zone can be calculated. */
export function canCalculate(p: Profile | null | undefined): p is Profile {
  return !!p && p.birth.lat !== null && p.birth.lon !== null && !!p.birth.timeZone && !!p.birth.date;
}

async function post<T>(path: string, body: unknown, base: string, fetcher: typeof fetch): Promise<T | null> {
  if (!engineEnabled(base)) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetcher(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchToday(
  profile: Profile, day: string, recentVerseIds: string[], base: string = ENGINE_URL, fetcher: typeof fetch = fetch,
): Promise<EngineToday | null> {
  if (!canCalculate(profile)) return null;
  const raw = await post<RawToday>('/today', { profile, day, recentVerseIds }, base, fetcher);
  if (!raw) return null;
  const ram = raw.guidance.ramId ? findVerse(raw.guidance.ramId) : undefined;
  const krishna = raw.guidance.krishnaId ? findVerse(raw.guidance.krishnaId) : undefined;
  if (!ram || !krishna) return null; // never show a verse the app's library does not hold
  const { ramId: _r, krishnaId: _k, ...rest } = raw.guidance;
  return { ...raw, guidance: { ...rest, ram, krishna } };
}

export async function fetchChart(profile: Profile, base: string = ENGINE_URL, fetcher: typeof fetch = fetch): Promise<Chart | null> {
  if (!canCalculate(profile)) return null;
  return post<Chart>('/chart', { profile }, base, fetcher);
}

export async function fetchMilan(a: Profile, b: Profile, base: string = ENGINE_URL, fetcher: typeof fetch = fetch): Promise<MilanResult | null> {
  if (!canCalculate(a) || !canCalculate(b)) return null;
  return post<MilanResult>('/milan', { a, b }, base, fetcher);
}

type Text2 = { en: string; hi: string };

/** One free calculator's answer (engine/patri_engine/calculators.py). */
export interface CalcResult {
  slug: string;
  lines: { label: Text2; value: Text2 }[];
  notes: Text2[];
  isSample: false;
}

/** Numerology needs only the birth date; every other calculator needs the place. Milan needs a partner. */
export async function fetchCalc(
  slug: string, profile: Profile, partner: Profile | null = null, base: string = ENGINE_URL, fetcher: typeof fetch = fetch,
): Promise<CalcResult | null> {
  if (slug === 'numerology' ? !profile.birth.date : !canCalculate(profile)) return null;
  if (slug === 'kundli-milan' && !canCalculate(partner)) return null;
  return post<CalcResult>(`/calc/${encodeURIComponent(slug)}`, { profile, partner }, base, fetcher);
}

/** Claude writes the answer and may be asked twice, so Samvad waits longer than the calculations. */
const SAMVAD_TIMEOUT_MS = 140_000;

export type SamvadResult = { ok: true; answer: SamvadAnswer } | { ok: false; reason: 'limit' | 'empty' | 'signedOut' | 'failed' };

/** Asks one question. Unlike the calls above, a failure is reported: a sample answer must never stand in for a real one. */
export async function askSamvad(
  input: { requestId: string; profile: Profile; question: string; lang: Language; earlier: SamvadEntry[] },
  base: string = ENGINE_URL, fetcher: typeof fetch = fetch,
): Promise<SamvadResult> {
  const { requestId, profile, question, lang, earlier } = input;
  if (!engineEnabled(base) || !canCalculate(profile)) return { ok: false, reason: 'failed' };
  const answered = earlier.filter((e) => e.answer.kind === 'answer'); // newest first
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), SAMVAD_TIMEOUT_MS);
  try {
    const res = await fetcher(`${base}/samvad`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        // Only what the calculation needs: the name stays on the device.
        profile: { id: profile.id, relation: profile.relation, birth: profile.birth },
        question,
        lang,
        requestId, // with accounts on, the same id is charged at most once
        history: answered.slice(0, 3).reverse().map((e) => ({ question: e.question, headline: e.answer.headline })),
        recentVerseIds: answered.slice(0, 5).flatMap((e) => [e.answer.gita?.id, e.answer.ramayana?.id]).filter(Boolean),
      }),
      signal: ctrl.signal,
    });
    if (res.status === 429) return { ok: false, reason: 'limit' };
    if (res.status === 402) return { ok: false, reason: 'empty' };
    if (res.status === 401) return { ok: false, reason: 'signedOut' };
    if (!res.ok) return { ok: false, reason: 'failed' };
    const answer = (await res.json()) as SamvadAnswer;
    // Never show an answer whose verses the app's library does not hold.
    if (answer.kind === 'answer' && !(answer.gita && findVerse(answer.gita.id) && answer.ramayana && findVerse(answer.ramayana.id))) {
      return { ok: false, reason: 'failed' };
    }
    return { ok: true, answer };
  } catch {
    return { ok: false, reason: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}
