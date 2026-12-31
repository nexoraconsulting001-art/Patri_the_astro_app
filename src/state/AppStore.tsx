import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ACCOUNTS_ON } from '@/config/features';
import { translate, type StringKey } from '@/i18n';
import { callAccount, READ_ACCOUNT, requestFor, SERVER_DECIDES, type AccountRequest } from '@/services/account';
import { initialState, reducer, type Action, type AppState } from './model';
import { loadState, saveState } from './storage';

interface Store {
  state: AppState;
  /** Resolves to true once the change is saved, false when it was refused or could not be sent. */
  dispatch: (a: Action) => Promise<boolean>;
  hydrated: boolean;
  /** The account could not be loaded at start; `reload` tries again. */
  offline: boolean;
  /** The last change did not reach the server. */
  saveFailed: boolean;
  /** Reads the account again, e.g. after signing in without leaving the page. */
  reload: () => Promise<void>;
  t: (key: StringKey | string, vars?: Record<string, string | number>) => string;
}

const Ctx = createContext<Store | null>(null);

/**
 * With accounts on, the server keeps the user's data and this store shows it;
 * only the language is kept on the device. With accounts off, everything stays
 * on the device as in Phase 1.
 */
export function AppStoreProvider({ children, initial, accounts = ACCOUNTS_ON }: { children: React.ReactNode; initial?: AppState; accounts?: boolean }) {
  const [state, apply] = useReducer(reducer, initial ?? initialState);
  const [hydrated, setHydrated] = useState(!!initial);
  const [offline, setOffline] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  // Actions can follow one another before React renders, so the newest state is tracked here too.
  const latest = useRef(state);
  const change = useCallback((a: Action) => {
    latest.current = reducer(latest.current, a);
    apply(a);
  }, []);

  // Requests go out one at a time, in order.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);
  const send = useCallback((r: AccountRequest, always: boolean): Promise<boolean> => {
    waiting.current += 1;
    const run = async () => {
      const reply = await callAccount(r);
      waiting.current -= 1;
      if (reply.ok) {
        setSaveFailed(false);
        if (reply.account) {
          const { lastTodayNotice, ...account } = reply.account;
          if (lastTodayNotice) change({ type: 'todayNotice', notice: lastTodayNotice });
          // A newer change is still on its way: its reply will be the complete one.
          if (always || waiting.current === 0) change({ type: 'accountLoaded', account });
        }
        return true;
      }
      if (reply.reason === 'signedOut') change({ type: 'signOut' });
      else if (reply.reason === 'offline') setSaveFailed(true);
      return false;
    };
    const result = queue.current.then(run);
    queue.current = result;
    return result;
  }, [change]);

  const reload = useCallback(async () => {
    setOffline(false);
    const reply = await callAccount(READ_ACCOUNT);
    if (reply.ok && reply.account) change({ type: 'accountLoaded', account: reply.account });
    if (reply.ok || reply.reason === 'signedOut') setHydrated(true);
    else setOffline(true);
  }, [change]);

  useEffect(() => {
    if (initial) return;
    let alive = true;
    loadState().then((saved) => {
      if (!alive) return;
      if (accounts) {
        if (saved) change({ type: 'setLanguage', language: saved.language });
        void reload();
        return;
      }
      if (saved) change({ type: 'hydrate', state: saved });
      setHydrated(true);
    });
    return () => {
      alive = false;
    };
  }, [initial, accounts, change, reload]);

  useEffect(() => {
    // Birth details never stay behind on a shared phone or computer.
    if (hydrated) void saveState(accounts ? { ...initialState, language: state.language } : state);
  }, [state, hydrated, accounts]);

  const dispatch = useCallback(async (a: Action) => {
    const request = accounts ? requestFor(a, latest.current) : null;
    if (!request) {
      change(a);
      return true;
    }
    const wait = SERVER_DECIDES.has(a.type);
    if (!wait) change(a);
    return send(request, wait && a.type !== 'viewToday' && a.type !== 'tick');
  }, [accounts, change, send]);

  const t = useCallback(
    (key: StringKey | string, vars?: Record<string, string | number>) => translate(state.language, key, vars),
    [state.language],
  );

  const value = useMemo(
    () => ({ state, dispatch, hydrated, offline, saveFailed, reload, t }),
    [state, dispatch, hydrated, offline, saveFailed, reload, t],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside AppStoreProvider');
  return s;
}
