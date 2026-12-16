import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Body, Button, Card, Chip, Heading, Row, SampleMark, Screen, Title } from '@/components/ui';
import { services } from '@/services';
import { useStore } from '@/state/AppStore';
import { activeProfile } from '@/state/model';
import { colors, fonts } from '@/theme';

export default function Milan() {
  const { state, t } = useStore();
  const router = useRouter();
  const a = activeProfile(state);
  const others = state.profiles.filter((p) => p.id !== a?.id);
  const [bId, setBId] = useState<string | null>(others[0]?.id ?? null);
  const b = others.find((p) => p.id === bId) ?? null;
  if (!a) return null;
  const result = b ? services.calculation.milan(a, b) : null;

  return (
    <Screen testID="screen-milan">
      <SampleMark />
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
      {result ? (
        <>
          <Card testID="milan-result" style={{ alignItems: 'center' }}>
            <Text style={{ fontFamily: fonts.display, fontSize: 48, color: colors.maroon }} testID="milan-total">
              {result.total}
              <Text style={{ fontSize: 22, color: colors.muted }}>/36</Text>
            </Text>
            <Body muted>{t('milan.gunas')}</Body>
            <Body style={{ marginTop: 6, textAlign: 'center' }}>{result.note}</Body>
          </Card>
          <Card>
            <Heading>Ashtakoota</Heading>
            {result.parts.map((p) => (
              <View key={p.name} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
                <Body>{p.name}</Body>
                <Body muted>
                  {p.score}/{p.max}
                </Body>
              </View>
            ))}
          </Card>
          <Button variant="secondary" label={t('milan.full')} onPress={() => router.push('/reports')} testID="milan-full-report" />
        </>
      ) : null}
    </Screen>
  );
}
