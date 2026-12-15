import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import { translate, type StringKey } from '@/i18n';
import { initialState, reducer, type Action, type AppState } from './model';
import { loadState, saveState } from './storage';

interface Store {
  state: AppState;
  dispatch: (a: Action) => void;
  hydrated: boolean;
  t: (key: StringKey | string, vars?: Record<string, string | number>) => string;
}

const Ctx = createContext<Store | null>(null);

export function AppStoreProvider({ children, initial }: { children: React.ReactNode; initial?: AppState }) {
  const [state, dispatch] = useReducer(reducer, initial ?? initialState);
  const [hydrated, setHydrated] = useState(!!initial);

  useEffect(() => {
    if (initial) return;
    let alive = true;
    loadState().then((saved) => {
      if (!alive) return;
      if (saved) dispatch({ type: 'hydrate', state: saved });
      setHydrated(true);
    });
    return () => {
      alive = false;
    };
  }, [initial]);

  useEffect(() => {
    if (hydrated) void saveState(state);
  }, [state, hydrated]);

  const t = useCallback(
    (key: StringKey | string, vars?: Record<string, string | number>) => translate(state.language, key, vars),
    [state.language],
  );

  const value = useMemo(() => ({ state, dispatch, hydrated, t }), [state, hydrated, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside AppStoreProvider');
  return s;
}
