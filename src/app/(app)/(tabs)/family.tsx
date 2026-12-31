import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avatar, Body, SampleMark, Screen, Title } from '@/components/ui';
import { GRAHA_HI, RASHI } from '@/domain/astro';
import type { Profile } from '@/domain/types';
import { services } from '@/services';
import { useEngineChart } from '@/hooks/useEngine';
import { engineEnabled } from '@/services/engine';
import { useStore } from '@/state/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';

export default function Family() {
  const { state, dispatch, t } = useStore();
  const hi = state.language === 'hi';
  const router = useRouter();
  return (
    <Screen testID="screen-family">
      <SampleMark show={!engineEnabled()} />
      <Title>{t('family.title')}</Title>
      <Body muted style={{ marginBottom: 12 }}>{t('family.sub')}</Body>
      {state.profiles.map((p, i) => {
        const active = p.id === state.activeProfileId;
        return (
          <Pressable
            key={p.id}
            onPress={() => dispatch({ type: 'switchProfile', id: p.id })}
            testID={`family-${p.name}`}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={{ backgroundColor: colors.cream, borderRadius: radius.card, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: active ? 2 : 0, borderColor: colors.maroon, boxShadow: shadow.card }}
          >
            <Avatar name={p.name} index={i} size={48} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.heading, fontSize: 16, color: colors.ink }}>
                {p.name} <Text style={{ color: colors.maroon }}>· {p.relation === 'self' ? t('family.you') : t(`relation.${p.relation}`)}</Text>
              </Text>
              <ChartLine p={p} hi={hi} />
              {active ? <Text style={{ fontFamily: fonts.bodyBold, color: colors.maroon, fontSize: 12, marginTop: 2 }} testID="family-active-mark">{t('family.active')}</Text> : null}
            </View>
            <Pressable
              onPress={() => router.push({ pathname: '/family-edit/[id]', params: { id: p.id } })}
              testID={`family-edit-${p.name}`}
              accessibilityRole="button"
              accessibilityLabel={`${t('family.edit')}: ${p.name}`}
              hitSlop={8}
              style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.maroon }}>{t('family.edit')}</Text>
            </Pressable>
          </Pressable>
        );
      })}
      <Pressable
        testID="family-add"
        accessibilityRole="button"
        onPress={() => router.push('/family-add')}
        style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.maroon, borderRadius: radius.button, minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}
      >
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.maroon }}>+  {t('family.add')}</Text>
      </Pressable>
      <Body muted style={{ fontSize: 13, marginTop: 10, textAlign: 'center' }}>{t('family.note')}</Body>
    </Screen>
  );
}

/** Moon sign and running dasha for one family member: the engine's chart when available. */
function ChartLine({ p, hi }: { p: Profile; hi: boolean }) {
  const { t } = useStore();
  const chart = useEngineChart(p) ?? services.calculation.chart(p);
  return (
    <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 2 }}>
      {hi ? RASHI[chart.rashi].hi : RASHI[chart.rashi].en} {t('kundli.rashi').toLowerCase()} · {hi ? GRAHA_HI[chart.current.maha] : chart.current.maha}–{hi ? GRAHA_HI[chart.current.antar] : chart.current.antar}
    </Text>
  );
}
