import { useMemo } from 'react';
import { istDayKey } from '@/domain/time';
import { services } from '@/services';
import { useStore } from '@/state/AppStore';
import { activeProfile } from '@/state/model';

/** The active profile with its (sample) chart for today. */
export function useActiveChart() {
  const { state } = useStore();
  const profile = activeProfile(state);
  const chart = useMemo(() => (profile ? services.calculation.chart(profile) : null), [profile]);
  return { profile, chart, day: istDayKey(Date.now()) };
}
