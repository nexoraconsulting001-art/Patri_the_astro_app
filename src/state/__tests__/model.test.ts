import type { Profile, SamvadAnswer, SamvadEntry, User } from '@/domain/types';
import { activeProfile, canAsk, hasCompletedSignup, initialState, loggedGuidance, migrate, recentGuidanceVerseIds, reducer, sankalpForToday, type AppState } from '../model';

const ist = (s: string) => new Date(`${s}+05:30`).getTime();
const user: User = { id: 'u1', name: '', email: 'a@example.com', mobile: null, provider: 'google', language: 'en', createdAt: 0 };
const self: Profile = { id: 'p1', userId: 'u1', name: 'Ananya', relation: 'self', gender: 'female', birth: { date: '1995-08-21', time: '06:45', timeUnknown: false, place: 'Pune', placeId: 1259229, lat: 18.5196, lon: 73.8554, timeZone: 'Asia/Kolkata' } };
const papa: Profile = { ...self, id: 'p2', name: 'Ramesh', relation: 'father', birth: { date: '1965-01-10', time: null, timeUnknown: true, place: 'Nagpur', placeId: 1259229, lat: 18.5196, lon: 73.8554, timeZone: 'Asia/Kolkata' } };

function signedUp(now = ist('2026-12-15T10:00:00')): AppState {
  let s = reducer(initialState, { type: 'signedIn', user });
  s = reducer(s, { type: 'completeSignup', profile: self, name: 'Ananya', mobile: null, now });
  return s;
}

const reply: SamvadAnswer = {
  kind: 'answer', headline: 'H', reading: 'R', points: [], window: null, gita: { id: 'gita.2.47', why: 'w' },
  ramayana: { id: 'valmiki.4.7.9', why: 'w' }, step: 'S', followUps: [], charge: true, source: 'ai',
};

describe('signup flow', () => {
  it('is not complete until birth details are saved', () => {
    const s = reducer(initialState, { type: 'signedIn', user });
    expect(hasCompletedSignup(s)).toBe(false);
    expect(hasCompletedSignup(signedUp())).toBe(true);
  });
  it('P1-05/P1-08: saves the optional unverified mobile and starts the bank at 3', () => {
    let s = reducer(initialState, { type: 'signedIn', user });
    s = reducer(s, { type: 'completeSignup', profile: self, name: 'Ananya', mobile: '9876543210', now: ist('2026-12-15T10:00:00') });
    expect(s.user?.mobile).toBe('9876543210');
    expect(s.bank?.balance).toBe(3);
  });
  it('sign out clears the account but keeps the language', () => {
    let s = reducer(signedUp(), { type: 'setLanguage', language: 'hi' });
    s = reducer(s, { type: 'signOut' });
    expect(s.user).toBeNull();
    expect(s.profiles).toHaveLength(0);
    expect(s.language).toBe('hi');
  });
});

describe('P1-09/P1-11 through the reducer', () => {
  it('viewing Today credits once per day and sets the notice', () => {
    let s = signedUp();
    s = reducer(s, { type: 'viewToday', now: ist('2026-12-15T11:00:00') });
    expect(s.lastTodayNotice).toBe('signupDay');
    s = reducer(s, { type: 'viewToday', now: ist('2026-12-16T09:00:00') });
    expect(s.lastTodayNotice).toBe('credited');
    s = reducer(s, { type: 'viewToday', now: ist('2026-12-16T21:00:00') });
    expect(s.lastTodayNotice).toBe('already');
    expect(s.bank?.balance).toBe(4);
  });
  it('asking spends one and records history; at zero nothing is recorded', () => {
    let s = signedUp();
    s = { ...s, bank: { ...s.bank!, balance: 1 } };
    const answer = reply;
    const entry: SamvadEntry = { id: 'q1', profileId: 'p1', question: 'Q?', answer, askedAt: 0, isSample: true };
    s = reducer(s, { type: 'samvadAnswered', entry, now: ist('2026-12-15T12:00:00') });
    expect(s.bank?.balance).toBe(0);
    expect(s.history).toHaveLength(1);
    expect(canAsk(s, ist('2026-12-15T12:01:00'))).toBe(false);
    s = reducer(s, { type: 'samvadAnswered', entry: { ...entry, id: 'q2' }, now: ist('2026-12-15T12:02:00') });
    expect(s.history).toHaveLength(1);
    expect(s.bank?.balance).toBe(0);
  });
});

describe('Samvad replies that cost nothing', () => {
  it('are kept without using a credit', () => {
    const s0 = signedUp();
    const entry: SamvadEntry = { id: 'q1', profileId: 'p1', question: 'Q?', answer: { ...reply, charge: false }, askedAt: 0, isSample: false };
    const s = reducer(s0, { type: 'samvadAnswered', entry, now: ist('2026-12-15T12:00:00') });
    expect(s.history).toHaveLength(1);
    expect(s.bank?.balance).toBe(s0.bank?.balance);
  });
  it('sample answers saved in the older shape are dropped on load', () => {
    const old = { id: 'q0', profileId: 'p1', question: 'Q?', answer: { headline: 'H', verse: {} }, askedAt: 0, isSample: true };
    const entry = { ...old, id: 'q1', answer: reply };
    expect(migrate({ ...signedUp(), history: [old, entry] })?.history.map((h) => h.id)).toEqual(['q1']);
  });
});

describe('P1-13 family profiles', () => {
  it('adds a profile and switches to it', () => {
    let s = reducer(signedUp(), { type: 'addProfile', profile: papa });
    expect(activeProfile(s)?.id).toBe('p1');
    s = reducer(s, { type: 'switchProfile', id: 'p2' });
    expect(activeProfile(s)?.name).toBe('Ramesh');
  });
  it('ignores a switch to an unknown profile', () => {
    const s = reducer(signedUp(), { type: 'switchProfile', id: 'nope' });
    expect(activeProfile(s)?.id).toBe('p1');
  });
});

describe('saved verses and sankalp', () => {
  it('saves and removes a verse', () => {
    let s = reducer(signedUp(), { type: 'toggleSaveVerse', verseId: 'gita-2-47', now: 1 });
    expect(s.savedVerses.map((v) => v.verseId)).toEqual(['gita-2-47']);
    s = reducer(s, { type: 'toggleSaveVerse', verseId: 'gita-2-47', now: 2 });
    expect(s.savedVerses).toHaveLength(0);
  });
  it('keeps the sankalp tick for today and not the next day', () => {
    const s = reducer(signedUp(), { type: 'setSankalp', text: 'x', done: true, now: ist('2026-12-15T09:00:00') });
    expect(sankalpForToday(s, ist('2026-12-15T22:00:00'))?.done).toBe(true);
    expect(sankalpForToday(s, ist('2026-12-16T00:01:00'))).toBeNull();
  });
});

describe('daily guidance log (P4-17)', () => {
  it('logs once per profile and day, and reports the 14 days before today', () => {
    let s = signedUp();
    s = reducer(s, { type: 'logGuidance', entry: { profileId: 'p1', day: '2026-12-15', verseIds: ['a', 'b'] } });
    s = reducer(s, { type: 'logGuidance', entry: { profileId: 'p1', day: '2026-12-15', verseIds: ['x', 'y'] } });
    s = reducer(s, { type: 'logGuidance', entry: { profileId: 'p1', day: '2026-12-16', verseIds: ['c', 'd'] } });
    expect(loggedGuidance(s, 'p1', '2026-12-15')?.verseIds).toEqual(['a', 'b']);
    expect(recentGuidanceVerseIds(s, 'p1', '2026-12-16')).toEqual(['a', 'b']);
    expect(recentGuidanceVerseIds(s, 'p2', '2026-12-16')).toEqual([]);
  });
});

describe('stored state from the earlier build', () => {
  it('drops plain-text Ask answers and renames the old Ramayana sample id', () => {
    const v1 = { ...signedUp(), version: 1, history: [{ id: 'q', profileId: 'p1', question: 'Q', answer: 'old text', verseRefs: [], askedAt: 0, isSample: true }], savedVerses: [{ verseId: 'ramayana-ayodhya-dharma', savedAt: 1 }] };
    const s = migrate(v1)!;
    expect(s.version).toBe(2);
    expect(s.history).toEqual([]);
    expect(s.guidanceLog).toEqual([]);
    expect(s.savedVerses[0].verseId).toBe('ramayana-2-19-20');
    expect(s.profiles).toHaveLength(1);
  });
  it('ignores unknown data', () => {
    expect(migrate(null)).toBeNull();
    expect(migrate({ version: 9 })).toBeNull();
  });
});
