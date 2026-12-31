import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { istDayKey } from '@/domain/time';
import { services } from '@/services';
import { useEngineChart, useEngineToday } from '@/hooks/useEngine';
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

/** The active profile with its chart: the engine's when available, else the sample chart. */
export function useActiveChart() {
  const { state } = useStore();
  const now = useNow();
  const profile = activeProfile(state);
  const sample = useMemo(() => (profile ? services.calculation.chart(profile) : null), [profile]);
  const live = useEngineChart(profile);
  return { profile, chart: live ?? sample, now, day: istDayKey(now) };
}

/**
 * Today's Ram and Krishna guidance for the active profile. Verses used in the
 * last 14 days are avoided while other matches remain (P4-17); the choice is
 * logged once per day so it stays the same all day.
 */
export function useDailyGuidance() {
  const { state, dispatch } = useStore();
  const { profile, chart: baseChart, day, now } = useActiveChart();
  const recent = profile ? recentGuidanceVerseIds(state, profile.id, day) : [];
  const recentKey = recent.join(',');
  const live = useEngineToday(profile, day, recent);
  const chart = live?.chart ?? baseChart;
  const findings = useMemo(() => (chart ? services.rules.findings(chart, day) : []), [chart, day]);
  const sampleGuidance = useMemo(
    () => (profile && chart ? services.explanation.dailyGuidance({ profileId: profile.id, day, findings, recentVerseIds: recentKey ? recentKey.split(',') : [] }) : null),
    [profile, chart, day, findings, recentKey],
  );
  const guidance = live?.guidance ?? sampleGuidance;
  const logged = profile ? loggedGuidance(state, profile.id, day) : null;
  useEffect(() => {
    if (profile && guidance && !logged) {
      dispatch({ type: 'logGuidance', entry: { profileId: profile.id, day, verseIds: [guidance.ram.id, guidance.krishna.id] } });
    }
  }, [profile, guidance, logged, day, dispatch]);
  // What the reading rests on: the engine's rule lines, or the sample findings.
  const basis = live ? live.highlights.map((h) => h.text) : null;
  return { profile, chart, day, now, findings, guidance, live, basis };
}
