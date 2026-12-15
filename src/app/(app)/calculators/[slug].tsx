import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Body, Card, Heading, SampleMark, Screen, Title } from '@/components/ui';
import { BirthFormView } from '@/components/BirthFormView';
import { CALCULATORS } from '@/data/catalog';
import { NAKSHATRA, RASHI } from '@/domain/astro';
import { pick } from '@/i18n';
import { services } from '@/services';
import { useStore } from '@/state/AppStore';

/** Calculator shell. Phase 8 makes these public web pages backed by the real engine. */
export default function Calculator() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { state, t } = useStore();
  const def = CALCULATORS.find((c) => c.slug === slug);
  const [result, setResult] = useState<string | null>(null);
  if (!def) return <Screen testID="screen-calculator"><Body>{t('notFound.title')}</Body></Screen>;
  return (
    <Screen testID="screen-calculator">
      <SampleMark />
      <Title testID="calc-title">{pick(state.language, def.title)}</Title>
      <BirthFormView
        submitLabel={t('calc.run')}
        onSubmit={(f) => {
          const c = services.calculation.chart({
            id: 'calc', userId: 'calc', name: f.name, relation: 'other', gender: f.gender || 'other',
            birth: { date: f.date, time: f.timeUnknown ? null : f.time, timeUnknown: f.timeUnknown, place: f.place },
          });
          setResult(`${RASHI[c.rashi].en} · ${NAKSHATRA[c.nakshatra]} · ${c.current.maha}–${c.current.antar}`);
        }}
      />
      {result ? (
        <Card testID="calc-result">
          <Heading>{t('calc.result')}</Heading>
          <Body>{result}</Body>
        </Card>
      ) : null}
    </Screen>
  );
}
