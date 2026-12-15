import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { istDayKey } from '@/domain/time';
import { services } from '@/services';
import { useStore } from '@/state/AppStore';
import { activeProfile } from '@/state/model';

/** Current time, refreshed when the screen gains focus and every minute. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => setNow(Date.now()), []));
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** The active profile with its (sample) chart for today. */
export function useActiveChart() {
  const { state } = useStore();
  const now = useNow();
  const profile = activeProfile(state);
  const chart = useMemo(() => (profile ? services.calculation.chart(profile) : null), [profile]);
  return { profile, chart, now, day: istDayKey(now) };
}
