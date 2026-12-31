import { LIBRARY_VERSES, findVerse } from '@/data/verses';
import type { Profile, SamvadAnswer, SamvadEntry } from '@/domain/types';
import { importLibrary, launchReadiness, validateVerse } from '@/domain/verseLibrary';
import { askSamvad, canCalculate, engineEnabled, fetchCalc, fetchChart, fetchMilan, fetchToday } from '../engine';

const profile: Profile = {
  id: 'p1', userId: 'u1', name: 'Asha', relation: 'self', gender: 'female',
  birth: { date: '1990-05-17', time: '10:00', timeUnknown: false, place: 'New Delhi', placeId: 1, lat: 28.61, lon: 77.21, timeZone: 'Asia/Kolkata' },
};

function fakeFetch(body: unknown, ok = true) {
  const calls: { url: string; body: unknown }[] = [];
  const f = (async (url: string, init?: { body?: string }) => {
    calls.push({ url, body: init?.body ? JSON.parse(init.body) : null });
    return { ok, json: async () => body } as Response;
  }) as unknown as typeof fetch;
  return { f, calls };
}

const today = {
  chart: { profileId: 'p1', lagna: 3, rashi: 1, nakshatra: 3, grahas: [], mahadasha: [], current: { maha: 'Jupiter', antar: 'Venus', from: '2020-01-01', to: '2036-01-01', theme: 'wisdom' }, isSample: false },
  rashifal: { rashi: 1, day: '2026-12-23', text: { en: 'e', hi: 'h' }, mood: { en: 'Steady', hi: 'स्थिर' }, why: { en: 'w', hi: 'व' }, isSample: false },
  panchang: { day: '2026-12-23', place: 'New Delhi', tithi: 'Chaturdashi', nakshatra: 'Rohini', vara: 'Budhvar', rahuKaal: '12:18–13:36', abhijit: '', isSample: false },
  guidance: { day: '2026-12-23', ramId: 'valmiki.4.18.13', krishnaId: 'gita.2.47', aajKaMarg: { en: 'm', hi: 'म' }, why: { en: 'w', hi: 'व' }, sankalp: { en: 's', hi: 'स' }, isSample: false },
  highlights: [],
};

describe('engine client', () => {
  it('is off without a URL and never fetches', async () => {
    const { f, calls } = fakeFetch(today);
    expect(engineEnabled('')).toBe(false);
    expect(await fetchToday(profile, '2026-12-23', [], '', f)).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('needs coordinates and a time zone', async () => {
    const noPlace = { ...profile, birth: { ...profile.birth, lat: null, lon: null, timeZone: null } };
    expect(canCalculate(noPlace)).toBe(false);
    const { f, calls } = fakeFetch(today);
    expect(await fetchChart(noPlace, '/api', f)).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('turns verse ids into the library verses', async () => {
    const { f, calls } = fakeFetch(today);
    const r = await fetchToday(profile, '2026-12-23', ['gita.6.5'], '/api', f);
    expect(calls[0].url).toBe('/api/today');
    expect(calls[0].body).toMatchObject({ day: '2026-12-23', recentVerseIds: ['gita.6.5'] });
    expect(r?.guidance.ram.id).toBe('valmiki.4.18.13');
    expect(r?.guidance.krishna.citation.work).toBe('Bhagavad Gita');
    expect(r?.chart.isSample).toBe(false);
  });

  it('refuses a verse the library does not hold, and server errors', async () => {
    const bad = { ...today, guidance: { ...today.guidance, krishnaId: 'gita.99.99' } };
    expect(await fetchToday(profile, '2026-12-23', [], '/api', fakeFetch(bad).f)).toBeNull();
    expect(await fetchMilan(profile, profile, '/api', fakeFetch({}, false).f)).toBeNull();
  });
});

describe('askSamvad', () => {
  const answer: SamvadAnswer = {
    kind: 'answer', headline: 'H', reading: 'R', points: [], window: null, gita: { id: 'gita.2.47', why: 'w' },
    ramayana: { id: 'valmiki.4.7.9', why: 'w' }, step: 'S', followUps: [], charge: true, source: 'ai',
  };
  const entry = (n: number): SamvadEntry => ({ id: `q${n}`, profileId: 'p1', question: `Q${n}`, answer: { ...answer, headline: `H${n}` }, askedAt: n, isSample: false });
  const respond = (status: number, body: unknown) => {
    const sent: { url: string; body: Record<string, unknown> }[] = [];
    const f = (async (url: string, init: { body: string }) => {
      sent.push({ url, body: JSON.parse(init.body) });
      return { ok: status === 200, status, json: async () => body } as Response;
    }) as unknown as typeof fetch;
    return { f, sent };
  };

  it('sends the last three turns oldest first, and no name', async () => {
    const { f, sent } = respond(200, answer);
    const r = await askSamvad({ requestId: 'q-1', profile, question: 'Next?', lang: 'hi', earlier: [entry(4), entry(3), entry(2), entry(1)] }, '/api', f);
    expect(r).toEqual({ ok: true, answer });
    expect(sent[0].url).toBe('/api/samvad');
    expect(sent[0].body.history).toEqual([{ question: 'Q2', headline: 'H2' }, { question: 'Q3', headline: 'H3' }, { question: 'Q4', headline: 'H4' }]);
    expect(JSON.stringify(sent[0].body)).not.toContain('Asha');
  });

  it('says why there is no answer, and never shows a verse the library does not hold', async () => {
    const ask = (status: number, body: unknown) => askSamvad({ requestId: 'q-1', profile, question: 'Q', lang: 'en', earlier: [] }, '/api', respond(status, body).f);
    expect(await ask(429, {})).toEqual({ ok: false, reason: 'limit' });
    expect(await ask(402, {})).toEqual({ ok: false, reason: 'empty' });
    expect(await ask(401, {})).toEqual({ ok: false, reason: 'signedOut' });
    expect(await ask(500, {})).toEqual({ ok: false, reason: 'failed' });
    expect(await ask(200, { ...answer, gita: { id: 'gita.99.1', why: '' } })).toEqual({ ok: false, reason: 'failed' });
  });
});

describe('launch library from the engine', () => {
  it('holds 50 passed verses that the app accepts', () => {
    expect(LIBRARY_VERSES).toHaveLength(50);
    for (const v of LIBRARY_VERSES) expect(validateVerse(v)).toEqual([]);
    expect(importLibrary(LIBRARY_VERSES).rejected).toEqual([]);
    expect(LIBRARY_VERSES.every((v) => v.check.status === 'passed')).toBe(true);
    expect(LIBRARY_VERSES.filter((v) => v.source === 'gita')).toHaveLength(25);
  });

  it('meets the launch gate', () => {
    expect(launchReadiness(LIBRARY_VERSES).ready).toBe(true);
  });

  it('finds library and sample verses by id', () => {
    expect(findVerse('gita.2.47')?.source).toBe('gita');
    expect(findVerse('gita-2-47')?.source).toBe('gita');
  });

  it('posts calculators to /calc/<slug> and checks what each needs', async () => {
    const calc = { slug: 'nakshatra', lines: [{ label: { en: 'Birth nakshatra', hi: 'जन्म नक्षत्र' }, value: { en: 'Rohini', hi: 'रोहिणी' } }], notes: [], isSample: false };
    const { f, calls } = fakeFetch(calc);
    expect(await fetchCalc('nakshatra', profile, null, '/api', f)).toEqual(calc);
    expect(calls[0].url).toBe('/api/calc/nakshatra');
    const noPlace = { ...profile, birth: { ...profile.birth, lat: null, lon: null, timeZone: null } };
    expect(await fetchCalc('lagna', noPlace, null, '/api', f)).toBeNull();
    expect(await fetchCalc('numerology', noPlace, null, '/api', f)).toEqual(calc);
    expect(await fetchCalc('kundli-milan', profile, null, '/api', f)).toBeNull();
    expect(calls).toHaveLength(2);
  });
});
