/**
 * App state and its reducer. Pure, so it is unit-tested without React.
 * Phase 1 keeps this on the device; Phase 3 moves users, profiles and the
 * question ledger to the database, and Phase 6 enforces the bank on the server.
 */
import { applyWeeklyTrim, creditTodayView, newBank, spendQuestion, type BankState } from '@/domain/questionBank';
import { istDayKey } from '@/domain/time';
import type { AskEntry, Language, Profile, Report, Sankalp, SavedVerse, User } from '@/domain/types';

export interface AppState {
  version: 1;
  user: User | null;
  profiles: Profile[];
  activeProfileId: string | null;
  bank: BankState | null;
  history: AskEntry[];
  savedVerses: SavedVerse[];
  sankalp: Sankalp | null;
  language: Language;
  reports: Report[];
  /** UI notice for the last Today view: 'credited' | 'already' | 'signupDay' */
  lastTodayNotice: 'credited' | 'already' | 'signupDay' | null;
}

export const initialState: AppState = {
  version: 1,
  user: null,
  profiles: [],
  activeProfileId: null,
  bank: null,
  history: [],
  savedVerses: [],
  sankalp: null,
  language: 'en',
  reports: [],
  lastTodayNotice: null,
};

export type Action =
  | { type: 'hydrate'; state: AppState }
  | { type: 'signedIn'; user: User }
  | { type: 'signOut' }
  | { type: 'completeSignup'; profile: Profile; name: string; mobile: string | null; now: number }
  | { type: 'addProfile'; profile: Profile }
  | { type: 'switchProfile'; id: string }
  | { type: 'viewToday'; now: number }
  | { type: 'tick'; now: number }
  | { type: 'askAnswered'; entry: AskEntry; now: number }
  | { type: 'setLanguage'; language: Language }
  | { type: 'toggleSaveVerse'; verseId: string; now: number }
  | { type: 'setSankalp'; text: string; done: boolean; now: number }
  | { type: 'answerSankalp'; followedThrough: boolean }
  | { type: 'reportBought'; report: Report };

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'hydrate':
      return { ...initialState, ...action.state, lastTodayNotice: null };
    case 'signedIn':
      return { ...state, user: { ...action.user, language: state.language } };
    case 'signOut':
      return { ...initialState, language: state.language };
    case 'completeSignup': {
      if (!state.user) return state;
      const user = { ...state.user, name: action.name, mobile: action.mobile };
      return {
        ...state,
        user,
        profiles: [action.profile],
        activeProfileId: action.profile.id,
        bank: state.bank ?? newBank(action.now),
      };
    }
    case 'addProfile':
      return { ...state, profiles: [...state.profiles, action.profile] };
    case 'switchProfile':
      return state.profiles.some((p) => p.id === action.id) ? { ...state, activeProfileId: action.id } : state;
    case 'viewToday': {
      if (!state.bank) return state;
      const { bank, credited } = creditTodayView(state.bank, action.now);
      const day = istDayKey(action.now);
      const notice = credited ? 'credited' : day === bank.signupDay ? 'signupDay' : 'already';
      return { ...state, bank, lastTodayNotice: notice };
    }
    case 'tick':
      return state.bank ? { ...state, bank: applyWeeklyTrim(state.bank, action.now) } : state;
    case 'askAnswered': {
      if (!state.bank) return state;
      const r = spendQuestion(state.bank, action.now);
      if (!r.ok) return { ...state, bank: r.bank };
      return { ...state, bank: r.bank, history: [action.entry, ...state.history] };
    }
    case 'setLanguage':
      return { ...state, language: action.language, user: state.user ? { ...state.user, language: action.language } : null };
    case 'toggleSaveVerse': {
      const exists = state.savedVerses.some((s) => s.verseId === action.verseId);
      return {
        ...state,
        savedVerses: exists
          ? state.savedVerses.filter((s) => s.verseId !== action.verseId)
          : [...state.savedVerses, { verseId: action.verseId, savedAt: action.now }],
      };
    }
    case 'setSankalp':
      return { ...state, sankalp: { day: istDayKey(action.now), text: action.text, done: action.done } };
    case 'answerSankalp':
      return state.sankalp ? { ...state, sankalp: { ...state.sankalp, followedThrough: action.followedThrough } } : state;
    case 'reportBought':
      return { ...state, reports: [...state.reports, action.report] };
    default:
      return state;
  }
}

export function activeProfile(state: AppState): Profile | null {
  return state.profiles.find((p) => p.id === state.activeProfileId) ?? null;
}

export function isSignedIn(state: AppState): boolean {
  return state.user !== null;
}

export function hasCompletedSignup(state: AppState): boolean {
  return state.user !== null && state.profiles.length > 0;
}

export function canAsk(state: AppState, now: number): boolean {
  return !!state.bank && applyWeeklyTrim(state.bank, now).balance > 0;
}

/** Sankalp counts only for the IST day it was taken. */
export function sankalpForToday(state: AppState, now: number): Sankalp | null {
  return state.sankalp && state.sankalp.day === istDayKey(now) ? state.sankalp : null;
}
