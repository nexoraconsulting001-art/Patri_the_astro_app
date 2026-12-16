import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { istDayKey } from '@/domain/time';
import { services } from '@/services';
import { useStore } from '@/state/AppStore';
import { activeProfile, loggedGuidance, recentGuidanceVerseIds } from '@/state/model';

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

/**
 * Today's Ram and Krishna guidance for the active profile. Verses used in the
 * last 14 days are avoided while other matches remain (P4-17); the choice is
 * logged once per day so it stays the same all day.
 */
export function useDailyGuidance() {
  const { state, dispatch } = useStore();
  const { profile, chart, day, now } = useActiveChart();
  const findings = useMemo(() => (chart ? services.rules.findings(chart, day) : []), [chart, day]);
  const recent = profile ? recentGuidanceVerseIds(state, profile.id, day) : [];
  const recentKey = recent.join(',');
  const guidance = useMemo(
    () => (profile && chart ? services.explanation.dailyGuidance({ profileId: profile.id, day, findings, recentVerseIds: recentKey ? recentKey.split(',') : [] }) : null),
    [profile, chart, day, findings, recentKey],
  );
  const logged = profile ? loggedGuidance(state, profile.id, day) : null;
  useEffect(() => {
    if (profile && guidance && !logged) {
      dispatch({ type: 'logGuidance', entry: { profileId: profile.id, day, verseIds: [guidance.ram.id, guidance.krishna.id] } });
    }
  }, [profile, guidance, logged, day, dispatch]);
  return { profile, chart, day, now, findings, guidance };
}
