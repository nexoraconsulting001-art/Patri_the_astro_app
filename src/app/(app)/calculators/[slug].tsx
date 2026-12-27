import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Body, Card, Heading, SampleMark, Screen, Title } from '@/components/ui';
import { BirthFormView, birthFromForm } from '@/components/BirthFormView';
import { CALCULATORS } from '@/data/catalog';
import { NAKSHATRA, RASHI } from '@/domain/astro';
import type { Profile } from '@/domain/types';
import type { BirthForm } from '@/domain/validation';
import { pick } from '@/i18n';
import { services } from '@/services';
import { engineEnabled, fetchCalc, type CalcResult } from '@/services/engine';
import { useStore } from '@/state/AppStore';

function toProfile(f: BirthForm, id: string): Profile {
  return { id, userId: 'calc', name: f.name, relation: 'other', gender: f.gender || 'other', birth: birthFromForm(f) };
}

/** Free calculators. With the engine on they show its calculation; without it, the sample line under the sample mark. */
export default function Calculator() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { state, t } = useStore();
  const def = CALCULATORS.find((c) => c.slug === slug);
  const live = engineEnabled();
  const [first, setFirst] = useState<Profile | null>(null);
  const [sample, setSample] = useState<string | null>(null);
  const [result, setResult] = useState<CalcResult | null>(null);
  const [status, setStatus] = useState<'idle' | 'working' | 'failed'>('idle');
  if (!def) return <Screen testID="screen-calculator"><Body>{t('notFound.title')}</Body></Screen>;
  const needsPartner = def.slug === 'kundli-milan';

  const run = async (p: Profile, partner: Profile | null) => {
    if (!live) {
      const c = services.calculation.chart(p);
      setSample(`${RASHI[c.rashi].en} · ${NAKSHATRA[c.nakshatra]} · ${c.current.maha}–${c.current.antar}`);
      return;
    }
    setStatus('working');
    setResult(null);
    const r = await fetchCalc(def.slug, p, partner);
    setResult(r);
    setStatus(r ? 'idle' : 'failed');
  };

  return (
    <Screen testID="screen-calculator">
      <SampleMark show={!live} />
      <Title testID="calc-title">{pick(state.language, def.title)}</Title>
      {needsPartner && first ? (
        <>
          <Heading>{t('calc.partner')}</Heading>
          <BirthFormView key="partner" submitLabel={t('calc.run')} onSubmit={(f) => run(first, toProfile(f, 'calc-b'))} />
        </>
      ) : (
        <BirthFormView
          key="first"
          submitLabel={t('calc.run')}
          onSubmit={(f) => {
            const p = toProfile(f, 'calc-a');
            if (needsPartner && live) setFirst(p);
            else run(p, null);
          }}
        />
      )}
      {status === 'working' ? <Body testID="calc-working">{t('calc.working')}</Body> : null}
      {status === 'failed' ? <Body testID="calc-failed">{t('calc.failed')}</Body> : null}
      {result ? (
        <Card testID="calc-result">
          <Heading>{t('calc.result')}</Heading>
          {result.lines.map((l, i) => (
            <Body key={i}>{`${pick(state.language, l.label)}: ${pick(state.language, l.value)}`}</Body>
          ))}
          {result.notes.map((n, i) => (
            <Body key={`n${i}`}>{pick(state.language, n)}</Body>
          ))}
        </Card>
      ) : null}
      {sample ? (
        <Card testID="calc-result">
          <Heading>{t('calc.result')}</Heading>
          <Body>{sample}</Body>
        </Card>
      ) : null}
    </Screen>
  );
}
