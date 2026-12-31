import { Link, type Href } from 'expo-router';
import React from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { NorthChart } from '@/components/NorthChart';
import type { Graha } from '@/domain/types';
import { ProfileSwitcher } from '@/components/ProfileSwitcher';
import { Body, Card, Heading, SampleMark, Screen, Section, Title } from '@/components/ui';
import { GRAHA_HI, NAKSHATRA, RASHI } from '@/domain/astro';
import { useActiveChart } from '@/hooks/useToday';
import { useStore } from '@/state/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';

export default function Kundli() {
  const { state, t } = useStore();
  const { profile, chart, day: today } = useActiveChart();
  const { width } = useWindowDimensions();
  if (!profile || !chart) return null;
  const hi = state.language === 'hi';
  const signName = (i: number) => (hi ? RASHI[i].hi : RASHI[i].en);
  const grahaName = (g: Graha) => (hi ? GRAHA_HI[g] : g);
  // Show the mahadashas around today on one bar: from the one before the current period, five in all.
  const cur = Math.max(0, chart.mahadasha.findIndex((p) => p.start <= today && today < p.end));
  const periods = chart.mahadasha.slice(Math.max(0, cur - 1), Math.max(0, cur - 1) + 5);
  const yrs = (p: { start: string; end: string }) => Math.max(1, Number(p.end.slice(0, 4)) - Number(p.start.slice(0, 4)));

  return (
    <Screen testID="screen-kundli">
      <SampleMark show={chart.isSample} />
      <Title>{t('kundli.title')}</Title>
      <ProfileSwitcher />
      <Body testID="kundli-profile-name" style={{ fontFamily: fonts.bodyBold, marginBottom: 8 }}>
        {profile.name} · {profile.birth.date} {profile.birth.time ?? ''} · {profile.birth.place}
      </Body>
      <Card style={{ alignItems: 'center', paddingVertical: 18 }}>
        <NorthChart chart={chart} lang={state.language} size={Math.min(300, width - 80)} lagnaLabel={hi ? 'लग्न' : 'Asc'} />
      </Card>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
        <Tile label={t('kundli.lagna')} value={chart.lagna === null ? t('kundli.unknown') : signName(chart.lagna)} testID="kundli-lagna" />
        <Tile label={t('kundli.rashi')} value={signName(chart.rashi)} testID="kundli-rashi" />
        <Tile label={t('kundli.nakshatra')} value={NAKSHATRA[chart.nakshatra]} testID="kundli-nakshatra" />
      </View>

      <Section>{t('kundli.timeline')}</Section>
      <Card testID="kundli-timeline">
        <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden' }}>
          {periods.map((p, i) => {
            const now = p.start <= today && today < p.end;
            return <View key={p.lord + p.start} style={{ flex: yrs(p), backgroundColor: now ? colors.maroon : SHADES[i % SHADES.length] }} />;
          })}
        </View>
        <View style={{ flexDirection: 'row', marginTop: 6 }}>
          {periods.map((p) => (
            <Text key={p.lord + p.start} numberOfLines={2} style={{ flex: yrs(p), fontFamily: fonts.body, fontSize: 10, lineHeight: 13, color: colors.muted }}>
              {grahaName(p.lord)}
              {'\n'}
              {p.start.slice(0, 4)}
            </Text>
          ))}
        </View>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink, marginTop: 12 }} testID="kundli-current-dasha">
          {t('kundli.now')}: {grahaName(chart.current.maha)} {t('kundli.maha')} · {grahaName(chart.current.antar)} {t('kundli.antar')}
        </Text>
        <Body muted style={{ fontSize: 13, marginTop: 4 }}>
          {chart.current.from.slice(0, 7)} → {chart.current.to.slice(0, 7)} · {chart.current.theme}
        </Body>
      </Card>

      <Card testID="kundli-grahas">
        <Heading>{t('kundli.grahas')}</Heading>
        {chart.grahas.map((g) => (
          <View key={g.graha} style={{ flexDirection: 'row', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: colors.line }}>
            <Text style={{ flex: 1.2, fontFamily: fonts.bodyBold, color: colors.ink }}>{grahaName(g.graha)}</Text>
            <Text style={{ flex: 1.2, fontFamily: fonts.body, color: colors.ink }}>{signName(g.sign)}</Text>
            <Text style={{ flex: 0.8, fontFamily: fonts.body, color: colors.muted }}>{g.degree}°</Text>
            <Text style={{ flex: 0.6, fontFamily: fonts.body, color: colors.muted }}>H{g.house}</Text>
            <Text style={{ flex: 0.4, fontFamily: fonts.body, color: colors.maroon }}>{g.retrograde ? 'R' : ''}</Text>
          </View>
        ))}
      </Card>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <LinkTile href="/milan" label={t('kundli.milan')} sub={t('kundli.milanSub')} testID="kundli-to-milan" />
        <LinkTile href="/reports" label={t('kundli.reports')} sub={t('kundli.reportsSub')} testID="kundli-to-reports" />
      </View>
    </Screen>
  );
}

const SHADES = ['#D9BE98', '#B88C5A', '#E9D3B4', '#C9A57A'];

function Tile({ label, value, testID }: { label: string; value: string; testID: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, borderRadius: 18, padding: 12, boxShadow: shadow.card }}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 0.5, color: colors.muted }}>{label.toUpperCase()}</Text>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink, marginTop: 4 }} testID={testID}>{value}</Text>
    </View>
  );
}

function LinkTile({ href, label, sub, testID }: { href: Href; label: string; sub: string; testID: string }) {
  return (
    <Link href={href} asChild>
      <Pressable testID={testID} accessibilityRole="link" style={{ flex: 1, backgroundColor: colors.cream, borderRadius: radius.card, padding: 16, minHeight: 84, boxShadow: shadow.card }}>
        <Text style={{ fontFamily: fonts.heading, fontSize: 17, color: colors.ink }}>{label}</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 4 }}>{sub}</Text>
      </Pressable>
    </Link>
  );
}
