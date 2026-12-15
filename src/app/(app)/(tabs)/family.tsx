import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Body, Button, Card, SampleMark, Screen, Title } from '@/components/ui';
import { RASHI } from '@/domain/astro';
import { services } from '@/services';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';

export default function Family() {
  const { state, dispatch, t } = useStore();
  const hi = state.language === 'hi';
  const router = useRouter();
  return (
    <Screen testID="screen-family">
      <SampleMark />
      <Title>{t('family.title')}</Title>
      <Body muted style={{ marginBottom: 12 }}>{t('family.sub')}</Body>
      {state.profiles.map((p) => {
        const chart = services.calculation.chart(p);
        const active = p.id === state.activeProfileId;
        return (
          <Pressable key={p.id} onPress={() => dispatch({ type: 'switchProfile', id: p.id })} testID={`family-${p.name}`} accessibilityRole="button" accessibilityState={{ selected: active }}>
            <Card style={active ? { borderColor: colors.maroon, borderWidth: 2 } : undefined}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.glow, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: fonts.heading, color: colors.maroon }}>{p.name.slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink }}>
                    {p.name} <Text style={{ color: colors.muted }}>· {t(`relation.${p.relation}`)}</Text>
                  </Text>
                  <Text style={{ fontFamily: fonts.body, color: colors.muted }}>
                    {hi ? RASHI[chart.rashi].hi : RASHI[chart.rashi].en} · {chart.current.maha}–{chart.current.antar}
                  </Text>
                </View>
                {active ? <Text style={{ fontFamily: fonts.bodyBold, color: colors.maroon, fontSize: 12 }} testID="family-active-mark">{t('family.active')}</Text> : null}
              </View>
            </Card>
          </Pressable>
        );
      })}
      <Button variant="secondary" testID="family-add" label={`+ ${t('family.add')}`} onPress={() => router.push('/family-add')} />
      <Body muted style={{ fontSize: 13, marginTop: 6 }}>{t('family.note')}</Body>
    </Screen>
  );
}
