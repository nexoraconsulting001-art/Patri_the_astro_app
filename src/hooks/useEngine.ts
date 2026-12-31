import { useEffect, useState } from 'react';
import type { Chart, MilanResult, Profile } from '@/domain/types';
import { engineEnabled, fetchChart, fetchMilan, fetchToday, type EngineToday } from '@/services/engine';

/** Results are kept for the session, so switching tabs does not refetch. */
const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();

function profileKey(p: Profile): string {
  const b = p.birth;
  return `${p.id}|${b.date}|${b.time ?? ''}|${b.timeUnknown}|${b.lat}|${b.lon}|${b.timeZone}`;
}

/** Fetch once per key; null until it arrives, and null when the engine is off or fails. */
export function useEngineValue<T>(key: string | null, load: () => Promise<T | null>): T | null {
  const [got, setGot] = useState<{ key: string; value: T | null } | null>(null);
  const on = key !== null && engineEnabled();
  useEffect(() => {
    if (!on || !key || cache.has(key)) return;
    let live = true;
    const p = inflight.get(key) ?? load().then((v) => {
      inflight.delete(key);
      if (v !== null) cache.set(key, v);
      return v;
    });
    inflight.set(key, p);
    p.then((v) => live && setGot({ key, value: v as T | null }));
    return () => {
      live = false;
    };
    // `load` changes every render; the key says when the request changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, on]);
  if (!on || !key) return null;
  if (cache.has(key)) return cache.get(key) as T;
  return got && got.key === key ? got.value : null;
}

export function useEngineToday(profile: Profile | null, day: string, recentVerseIds: string[]): EngineToday | null {
  // The day's pick is fixed once made, so recent verses are read only for the first request of the day.
  const key = profile ? `today|${profileKey(profile)}|${day}` : null;
  return useEngineValue(key, () => fetchToday(profile as Profile, day, recentVerseIds));
}

export function useEngineChart(profile: Profile | null): Chart | null {
  const key = profile ? `chart|${profileKey(profile)}` : null;
  return useEngineValue(key, () => fetchChart(profile as Profile));
}

export function useEngineMilan(a: Profile | null, b: Profile | null): MilanResult | null {
  const key = a && b ? `milan|${profileKey(a)}|${profileKey(b)}` : null;
  return useEngineValue(key, () => fetchMilan(a as Profile, b as Profile));
}
