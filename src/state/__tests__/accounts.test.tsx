import { act, render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { careReply } from '@/domain/care';
import type { Profile, User } from '@/domain/types';
import { AppStoreProvider, useStore } from '../AppStore';
import { initialState, reducer, type AppState } from '../model';

const user: User = { id: 'u1', name: 'A', email: null, mobile: null, provider: 'google', language: 'en', createdAt: 0 };
const self: Profile = { id: 'p1', userId: 'u1', name: 'A', relation: 'self', gender: 'female', birth: { date: '1995-08-21', time: '06:45', timeUnknown: false, place: 'Pune', placeId: 1, lat: 18.5, lon: 73.8, timeZone: 'Asia/Kolkata' } };
const papa: Profile = { ...self, id: 'p2', name: 'R', relation: 'father' };
const account = { user, language: 'en' as const, profiles: [self, papa], activeProfileId: 'p1', bank: { balance: 3, signupDay: '2026-12-15', lastCreditDay: null, trimmedWeek: '2026-12-14' }, history: [], guidanceLog: [], savedVerses: [], sankalp: null };
const loaded: AppState = { ...initialState, ...account };

describe('account state in the reducer', () => {
  it('keeps unchanged parts identical, so screens do not recalculate', () => {
    const s = reducer(loaded, { type: 'accountLoaded', account: JSON.parse(JSON.stringify({ ...account, bank: { ...account.bank, balance: 2 } })) });
    expect(s.bank?.balance).toBe(2);
    expect(s.profiles).toBe(loaded.profiles);
  });
  it('keeps a crisis reply on screen although the server does not store it', () => {
    const care = careReply('I want to die', 'en')!;
    const entry = { id: 'q1', profileId: 'p1', question: 'x', answer: care, askedAt: 5, isSample: false };
    const s = reducer({ ...loaded, history: [entry] }, { type: 'accountLoaded', account });
    expect(s.history).toEqual([entry]);
    expect(reducer(s, { type: 'signOut' }).history).toEqual([]);
  });
  it('keeps the language chosen before sign-up is finished', () => {
    const s = reducer({ ...initialState, language: 'hi' }, { type: 'accountLoaded', account: { ...account, profiles: [] } });
    expect(s.language).toBe('hi');
  });
  it('editing birth details drops old answers; renaming does not', () => {
    const s = { ...loaded, guidanceLog: [{ profileId: 'p1', day: '2026-12-15', verseIds: ['a'] }] };
    expect(reducer(s, { type: 'editProfile', profile: { ...self, name: 'B' } }).guidanceLog).toHaveLength(1);
    expect(reducer(s, { type: 'editProfile', profile: { ...self, birth: { ...self.birth, time: '07:00' } } }).guidanceLog).toHaveLength(0);
  });
  it('deletes a family member, moves back to you, and never deletes you', () => {
    const s = reducer({ ...loaded, activeProfileId: 'p2' }, { type: 'deleteProfile', id: 'p2' });
    expect(s.profiles).toEqual([self]);
    expect(s.activeProfileId).toBe('p1');
    expect(reducer(s, { type: 'deleteProfile', id: 'p1' })).toBe(s);
  });
});

describe('store with accounts on', () => {
  type Reply = { status: number; body?: unknown } | 'offline';
  let replies: Reply[];
  let calls: string[];
  let store: ReturnType<typeof useStore>;
  const realFetch = globalThis.fetch;

  function Probe() {
    const s = useStore();
    React.useEffect(() => { store = s; });
    return null;
  }
  const start = async () => {
    await render(<AppStoreProvider accounts><Probe /></AppStoreProvider>);
  };

  beforeEach(async () => {
    await AsyncStorage.clear();
    replies = [];
    calls = [];
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      calls.push(`${init.method} ${url}`);
      const r = replies.shift() ?? { status: 200, body: account };
      if (r === 'offline') throw new TypeError('network');
      return { ok: r.status < 300, status: r.status, json: async () => r.body } as Response;
    }) as typeof fetch;
  });
  afterAll(() => { globalThis.fetch = realFetch; });

  it('loads the account and leaves only the language on the device', async () => {
    await start();
    await waitFor(() => expect(store.state.profiles).toHaveLength(2));
    await waitFor(async () => expect(await AsyncStorage.getItem('patri:state:v1')).toContain('"language":"en"'));
    expect(await AsyncStorage.getItem('patri:state:v1')).not.toContain('1995-08-21');
  });

  it('401 means signed out; no connection means offline, not signed out', async () => {
    replies = ['offline', { status: 401 }];
    await start();
    await waitFor(() => expect(store.offline).toBe(true));
    expect(store.hydrated).toBe(false);
    await act(() => store.reload());
    expect(store.hydrated).toBe(true);
    expect(store.state.user).toBeNull();
  });

  it('sends changes in order and keeps a quick second change on screen', async () => {
    await start();
    await waitFor(() => expect(store.hydrated).toBe(true));
    replies = [{ status: 200, body: { ...account, lastTodayNotice: 'credited' } }, { status: 200, body: { ...account, activeProfileId: 'p2' } }];
    await act(async () => {
      await Promise.all([store.dispatch({ type: 'viewToday', now: 0 }), store.dispatch({ type: 'switchProfile', id: 'p2' })]);
    });
    expect(calls.slice(1)).toEqual(['POST /account/today-view', 'PUT /account/settings']);
    expect(store.state.lastTodayNotice).toBe('credited');
    expect(store.state.activeProfileId).toBe('p2');
  });

  it('does not show a refused or unsent profile as saved', async () => {
    await start();
    await waitFor(() => expect(store.hydrated).toBe(true));
    replies = [{ status: 422 }, 'offline'];
    let ok = true;
    await act(async () => { ok = await store.dispatch({ type: 'addProfile', profile: { ...papa, id: 'p3' } }); });
    expect(ok).toBe(false);
    expect(store.saveFailed).toBe(false);
    await act(async () => { ok = await store.dispatch({ type: 'addProfile', profile: { ...papa, id: 'p3' } }); });
    expect(ok).toBe(false);
    expect(store.saveFailed).toBe(true);
    expect(store.state.profiles).toHaveLength(2);
  });

  it('an expired session signs the app out', async () => {
    await start();
    await waitFor(() => expect(store.hydrated).toBe(true));
    replies = [{ status: 401 }];
    await act(async () => { await store.dispatch({ type: 'tick', now: 0 }); });
    expect(store.state.user).toBeNull();
  });
});
