import React from 'react';
import { Text, View } from 'react-native';
import { ProfileSwitcher } from '@/components/ProfileSwitcher';
import { Body, Card, Heading, NavRow, Row, SampleMark, Screen, Stat, Title } from '@/components/ui';
import { GRAHA_HI, NAKSHATRA, RASHI } from '@/domain/astro';
import { useActiveChart } from '@/hooks/useToday';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';

export default function Kundli() {
  const { state, t } = useStore();
  const { profile, chart } = useActiveChart();
  if (!profile || !chart) return null;
  const hi = state.language === 'hi';
  const today = new Date().toISOString().slice(0, 10);
  const signName = (i: number) => (hi ? RASHI[i].hi : RASHI[i].en);

  return (
    <Screen testID="screen-kundli">
      <SampleMark />
      <Title>{t('kundli.title')}</Title>
      <ProfileSwitcher />
      <Body testID="kundli-profile-name" style={{ fontFamily: fonts.bodyBold, marginBottom: 8 }}>
        {profile.name} · {profile.birth.date} {profile.birth.time ?? ''} · {profile.birth.place}
      </Body>
      <Card>
        <Row>
          <Stat label={t('kundli.lagna')} value={chart.lagna === null ? t('kundli.unknown') : signName(chart.lagna)} testID="kundli-lagna" />
          <Stat label={t('kundli.rashi')} value={signName(chart.rashi)} testID="kundli-rashi" />
          <Stat label={t('kundli.nakshatra')} value={NAKSHATRA[chart.nakshatra]} testID="kundli-nakshatra" />
        </Row>
      </Card>
      <Card testID="kundli-grahas">
        <Heading>{t('kundli.grahas')}</Heading>
        {chart.grahas.map((g) => (
          <View key={g.graha} style={{ flexDirection: 'row', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.line }}>
            <Text style={{ flex: 1.2, fontFamily: fonts.bodyBold, color: colors.ink }}>{hi ? GRAHA_HI[g.graha] : g.graha}</Text>
            <Text style={{ flex: 1.2, fontFamily: fonts.body, color: colors.ink }}>{signName(g.sign)}</Text>
            <Text style={{ flex: 0.8, fontFamily: fonts.body, color: colors.muted }}>{g.degree}°</Text>
            <Text style={{ flex: 0.6, fontFamily: fonts.body, color: colors.muted }}>H{g.house}</Text>
            <Text style={{ flex: 0.4, fontFamily: fonts.body, color: colors.maroon }}>{g.retrograde ? 'R' : ''}</Text>
          </View>
        ))}
      </Card>
      <Card testID="kundli-timeline">
        <Heading>{t('kundli.timeline')}</Heading>
        {chart.mahadasha.slice(0, 6).map((p) => {
          const now = p.start <= today && today < p.end;
          return (
            <View key={p.lord + p.start} style={{ flexDirection: 'row', paddingVertical: 3 }}>
              <Text style={{ width: 60, fontFamily: fonts.body, color: colors.muted }}>{p.start.slice(0, 4)}</Text>
              <Text style={{ fontFamily: now ? fonts.bodyBold : fonts.body, color: now ? colors.maroon : colors.ink }}>
                {hi ? GRAHA_HI[p.lord] : p.lord} {now ? `· ${t('kundli.now')}` : ''}
              </Text>
            </View>
          );
        })}
        <Body muted style={{ fontSize: 13, marginTop: 6 }} testID="kundli-current-dasha">
          {t('kundli.now')}: {chart.current.maha}–{chart.current.antar} · {chart.current.from.slice(0, 7)} → {chart.current.to.slice(0, 7)}
        </Body>
      </Card>
      <Card>
        <NavRow href="/milan" label={t('kundli.milan')} sub={t('kundli.milanSub')} testID="kundli-to-milan" />
        <NavRow href="/reports" label={t('kundli.reports')} sub={t('kundli.reportsSub')} testID="kundli-to-reports" />
      </Card>
    </Screen>
  );
}
