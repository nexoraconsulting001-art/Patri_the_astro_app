/**
 * App state and its reducer. Pure, so it is unit-tested without React.
 * With accounts on, the server (engine/patri_engine/accounts) keeps the data and
 * enforces the question bank; these rules then serve only builds without accounts.
 */
import { applyWeeklyTrim, creditTodayView, newBank, spendQuestion, type BankState } from '@/domain/questionBank';
import { istDayKey } from '@/domain/time';
import type { GuidanceLogEntry, Language, Profile, Report, Sankalp, SamvadEntry, SavedVerse, User } from '@/domain/types';

export interface AppState {
  version: 2;
  user: User | null;
  profiles: Profile[];
  activeProfileId: string | null;
  bank: BankState | null;
  /** Samvad questions and answers, newest first */
  history: SamvadEntry[];
  /** Verses used by daily guidance, newest first, kept for 30 entries */
  guidanceLog: GuidanceLogEntry[];
  savedVerses: SavedVerse[];
  sankalp: Sankalp | null;
  language: Language;
  reports: Report[];
  /** UI notice for the last Today view: 'credited' | 'already' | 'signupDay' */
  lastTodayNotice: 'credited' | 'already' | 'signupDay' | null;
}

export const initialState: AppState = {
  version: 2,
  user: null,
  profiles: [],
  activeProfileId: null,
  bank: null,
  history: [],
  guidanceLog: [],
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
  | { type: 'editProfile'; profile: Profile }
  | { type: 'deleteProfile'; id: string }
  | { type: 'switchProfile'; id: string }
  | { type: 'viewToday'; now: number }
  | { type: 'tick'; now: number }
  | { type: 'samvadAnswered'; entry: SamvadEntry; now: number }
  | { type: 'logGuidance'; entry: GuidanceLogEntry }
  | { type: 'setLanguage'; language: Language }
  | { type: 'toggleSaveVerse'; verseId: string; now: number }
  | { type: 'setSankalp'; text: string; done: boolean; now: number }
  | { type: 'answerSankalp'; followedThrough: boolean }
  | { type: 'reportBought'; report: Report }
  /** The account as the server has it */
  | { type: 'accountLoaded'; account: Partial<AppState> }
  | { type: 'todayNotice'; notice: AppState['lastTodayNotice'] };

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
    case 'editProfile': {
      const old = state.profiles.find((p) => p.id === action.profile.id);
      if (!old) return state;
      const next = { ...state, profiles: state.profiles.map((p) => (p === old ? action.profile : p)) };
      if (JSON.stringify(old.birth) === JSON.stringify(action.profile.birth)) return next;
      // Answers and verses chosen for the old chart are not shown for the new one.
      return {
        ...next,
        history: state.history.filter((h) => h.profileId !== old.id),
        guidanceLog: state.guidanceLog.filter((g) => g.profileId !== old.id),
      };
    }
    case 'deleteProfile': {
      const gone = state.profiles.find((p) => p.id === action.id);
      if (!gone || gone.relation === 'self') return state;
      const profiles = state.profiles.filter((p) => p !== gone);
      return {
        ...state,
        profiles,
        activeProfileId: state.activeProfileId === gone.id ? profiles[0].id : state.activeProfileId,
        history: state.history.filter((h) => h.profileId !== gone.id),
        guidanceLog: state.guidanceLog.filter((g) => g.profileId !== gone.id),
      };
    }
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
    case 'samvadAnswered': {
      if (!state.bank) return state;
      if (!action.entry.answer.charge) return { ...state, history: [action.entry, ...state.history] };
      const r = spendQuestion(state.bank, action.now);
      if (!r.ok) return { ...state, bank: r.bank };
      return { ...state, bank: r.bank, history: [action.entry, ...state.history] };
    }
    case 'logGuidance': {
      const e = action.entry;
      if (state.guidanceLog.some((g) => g.profileId === e.profileId && g.day === e.day)) return state;
      return { ...state, guidanceLog: [e, ...state.guidanceLog].slice(0, 30) };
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
    case 'accountLoaded': {
      const next = { ...state, ...action.account } as AppState;
      // Until sign-up is finished, the language picked on this device counts.
      if (next.profiles.length === 0) next.language = state.language;
      // Care replies are not stored on the server: keep them on screen while the app is open.
      const care = state.history.filter((h) => h.answer.kind === 'care');
      if (care.length && next.user?.id === state.user?.id) {
        next.history = [...care, ...next.history].sort((a, b) => b.askedAt - a.askedAt);
      }
      // Unchanged parts keep their identity, so screens do not recalculate for nothing.
      for (const k of Object.keys(action.account) as (keyof AppState)[]) {
        if (JSON.stringify(next[k]) === JSON.stringify(state[k])) Object.assign(next, { [k]: state[k] });
      }
      return next;
    }
    case 'todayNotice':
      return { ...state, lastTodayNotice: action.notice };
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

/** Verse ids a profile's daily guidance used in the 14 days before `day` (P4-17). */
export function recentGuidanceVerseIds(state: AppState, profileId: string, day: string): string[] {
  return state.guidanceLog
    .filter((g) => g.profileId === profileId && g.day < day)
    .slice(0, 14)
    .flatMap((g) => g.verseIds);
}

/** The guidance already logged for a profile and day, if any. */
export function loggedGuidance(state: AppState, profileId: string, day: string): GuidanceLogEntry | null {
  return state.guidanceLog.find((g) => g.profileId === profileId && g.day === day) ?? null;
}

const RENAMED_VERSES: Record<string, string> = { 'ramayana-ayodhya-dharma': 'ramayana-2-19-20' };

/** Samvad entries saved before real answers were samples in another shape; the chat cannot show them. */
function readableHistory(history: unknown[] | undefined): SamvadEntry[] {
  return (history ?? []).filter((h): h is SamvadEntry => {
    const a = (h as SamvadEntry | null)?.answer;
    return !!a && typeof a === 'object' && typeof a.kind === 'string' && Array.isArray(a.followUps);
  });
}

/**
 * Brings a stored state from an older version up to date. Answers the
 * Samvad screen cannot show are dropped.
 */
export function migrate(raw: unknown): AppState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<AppState> & { version?: number; history?: unknown[] };
  const history = readableHistory(s.history);
  if (s.version === 2) return { ...initialState, ...s, history } as AppState;
  if (s.version !== 1) return null;
  const savedVerses = (s.savedVerses ?? []).map((v) => ({ ...v, verseId: RENAMED_VERSES[v.verseId] ?? v.verseId }));
  return { ...initialState, ...s, version: 2, history, savedVerses, guidanceLog: [] } as AppState;
}
