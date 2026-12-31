/**
 * Client for the saved account (engine/patri_engine/accounts). The server holds
 * the truth: every change replies with the whole account, which replaces what
 * the app shows. The session is an HttpOnly cookie, so no token is handled here.
 */
import { ENGINE_URL } from '@/config/features';
import type { Action, AppState } from '@/state/model';

/** The part of AppState that the server keeps. */
export type AccountState = Pick<
  AppState,
  'user' | 'language' | 'profiles' | 'activeProfileId' | 'bank' | 'history' | 'guidanceLog' | 'savedVerses' | 'sankalp'
> & { lastTodayNotice?: AppState['lastTodayNotice'] };

export type AccountReply =
  | { ok: true; account: AccountState | null }
  | { ok: false; reason: 'signedOut' | 'refused' | 'offline' };

export interface AccountRequest {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
}

const TIMEOUT_MS = 15_000;

export async function callAccount(r: AccountRequest, fetcher: typeof fetch = fetch): Promise<AccountReply> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetcher(`${ENGINE_URL}${r.path}`, {
      method: r.method,
      credentials: 'same-origin',
      headers: r.body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: r.body === undefined ? undefined : JSON.stringify(r.body),
      signal: ctrl.signal,
    });
    if (res.status === 204) return { ok: true, account: null };
    if (res.ok) return { ok: true, account: (await res.json()) as AccountState };
    if (res.status === 401) return { ok: false, reason: 'signedOut' };
    return { ok: false, reason: res.status >= 500 ? 'offline' : 'refused' };
  } catch {
    return { ok: false, reason: 'offline' };
  } finally {
    clearTimeout(timer);
  }
}

export const READ_ACCOUNT: AccountRequest = { method: 'GET', path: '/account' };

/** The server request behind an app action, or null for actions that stay on the device. */
export function requestFor(a: Action, state: AppState): AccountRequest | null {
  if (!state.user) return null;
  switch (a.type) {
    case 'completeSignup':
      return { method: 'POST', path: '/account/signup', body: { profile: a.profile, mobile: a.mobile, language: state.language } };
    case 'addProfile':
      return { method: 'POST', path: '/account/profiles', body: { profile: a.profile } };
    case 'editProfile':
      return { method: 'PUT', path: `/account/profiles/${a.profile.id}`, body: { profile: a.profile } };
    case 'deleteProfile':
      return { method: 'DELETE', path: `/account/profiles/${a.id}` };
    case 'switchProfile':
      return { method: 'PUT', path: '/account/settings', body: { activeProfileId: a.id } };
    case 'setLanguage':
      return { method: 'PUT', path: '/account/settings', body: { language: a.language } };
    case 'viewToday':
      return { method: 'POST', path: '/account/today-view' };
    case 'tick':
      return READ_ACCOUNT;
    case 'samvadAnswered':
      // The server charged for it and saved it while answering; read back what it has.
      // A care reply is never saved there, so there is nothing to read.
      return a.entry.answer.kind === 'care' ? null : READ_ACCOUNT;
    case 'logGuidance':
      return { method: 'POST', path: '/account/guidance', body: a.entry };
    case 'toggleSaveVerse':
      return { method: 'PUT', path: `/account/verses/${a.verseId}`, body: { saved: !state.savedVerses.some((s) => s.verseId === a.verseId) } };
    case 'setSankalp':
      return { method: 'PUT', path: '/account/sankalp', body: { text: a.text, done: a.done } };
    case 'answerSankalp':
      return { method: 'PUT', path: '/account/sankalp/answer', body: { followedThrough: a.followedThrough } };
    default:
      return null;
  }
}

/** Changes the server decides, so the app waits for its reply instead of showing its own guess first. */
export const SERVER_DECIDES: ReadonlySet<Action['type']> = new Set([
  'completeSignup', 'addProfile', 'editProfile', 'deleteProfile', 'viewToday', 'tick',
]);
