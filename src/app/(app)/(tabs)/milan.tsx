import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Avatar, Body, Button, Card, Chip, Row, SampleMark, Screen, Title } from '@/components/ui';
import { NAKSHATRA } from '@/domain/astro';
import { services } from '@/services';
import { useEngineChart, useEngineMilan } from '@/hooks/useEngine';
import { useStore } from '@/state/AppStore';
import { activeProfile } from '@/state/model';
import { colors, fonts, radius, shadow } from '@/theme';

export default function Milan() {
  const { state, t } = useStore();
  const router = useRouter();
  const a = activeProfile(state);
  const others = state.profiles.filter((p) => p.id !== a?.id);
  const [bId, setBId] = useState<string | null>(others[0]?.id ?? null);
  const b = others.find((p) => p.id === bId) ?? null;
  const liveResult = useEngineMilan(a, b);
  const liveA = useEngineChart(a);
  const liveB = useEngineChart(b);
  if (!a) return null;
  const result = liveResult ?? (b ? services.calculation.milan(a, b) : null);
  const nakA = (liveA ?? services.calculation.chart(a)).nakshatra;
  const nakB = b ? (liveB ?? services.calculation.chart(b)).nakshatra : 0;

  return (
    <Screen testID="screen-milan">
      <SampleMark show={result?.isSample ?? true} />
      <Title>{t('milan.title')}</Title>
      <Body style={{ fontFamily: fonts.bodyBold }}>{a.name}</Body>
      {others.length === 0 ? (
        <>
          <Body muted testID="milan-empty">{t('milan.pickSecond')}</Body>
          <Button variant="secondary" label={`+ ${t('family.add')}`} onPress={() => router.push('/family-add')} testID="milan-add" />
        </>
      ) : (
        <Row style={{ marginVertical: 8 }}>
          {others.map((p) => (
            <Chip key={p.id} label={p.name} selected={p.id === bId} onPress={() => setBId(p.id)} testID={`milan-pick-${p.name}`} />
          ))}
        </Row>
      )}
      {result && b ? (
        <>
          <View testID="milan-result" style={{ backgroundColor: colors.maroon, borderRadius: radius.card, padding: 18, marginBottom: 14, boxShadow: shadow.raised }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Person name={a.name} sub={NAKSHATRA[nakA]} light />
              <View style={{ alignItems: 'center' }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 44, color: '#fff' }} testID="milan-total">
                  {result.total}
                  <Text style={{ fontSize: 20, color: colors.goldSoft }}>/36</Text>
                </Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.goldSoft }}>{t('milan.gunas')}</Text>
              </View>
              <Person name={b.name} sub={NAKSHATRA[nakB]} />
            </View>
            <Text style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: '#fff', textAlign: 'center', marginTop: 12 }}>{result.note}</Text>
          </View>
          <Card testID="milan-kootas">
            {result.parts.map((p, i) => (
              <View key={p.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                <Text style={{ width: 100, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink }}>{p.name}</Text>
                <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' }}>
                  <View style={{ width: `${(p.score / p.max) * 100}%`, height: 8, borderRadius: 4, backgroundColor: colors.saffron }} />
                </View>
                <Text style={{ width: 34, textAlign: 'right', fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink }}>
                  {p.score}/{p.max}
                </Text>
              </View>
            ))}
          </Card>
          <Button label={t('milan.full')} onPress={() => router.push('/reports')} testID="milan-full-report" />
        </>
      ) : null}
    </Screen>
  );
}

function Person({ name, sub, light }: { name: string; sub: string; light?: boolean }) {
  return (
    <View style={{ alignItems: 'center', width: 84 }}>
      {light ? <Avatar name={name} light size={52} /> : <Avatar name={name} index={3} size={52} />}
      <Text numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: '#fff', marginTop: 6 }}>{name}</Text>
      <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.goldSoft }}>{sub}</Text>
    </View>
  );
}
