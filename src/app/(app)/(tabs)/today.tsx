import { Link, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Body, Button, Card, Heading, Row, SampleMark, Screen, Stat } from '@/components/ui';
import { RASHI } from '@/domain/astro';
import { pick } from '@/i18n';
import { services } from '@/services';
import { useActiveChart } from '@/hooks/useToday';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';

export default function Today() {
  const { state, dispatch, t } = useStore();
  const { profile, chart, day, now } = useActiveChart();

  // Viewing Today earns at most one question per IST day (tests P1-08, P1-09).
  useFocusEffect(
    useCallback(() => {
      dispatch({ type: 'viewToday', now: Date.now() });
    }, [dispatch]),
  );

  if (!profile || !chart) return null;
  const lang = state.language;
  const rashifal = services.calculation.rashifal(chart.rashi, day);
  const panchang = services.calculation.panchang(day, profile.birth.place);
  const rashi = RASHI[chart.rashi];
  const dateLabel = new Date(now).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  const notice = state.lastTodayNotice;
  const sankalp = state.sankalp;
  const yesterdaySankalp = sankalp && sankalp.day < day && sankalp.followedThrough === undefined ? sankalp : null;

  return (
    <Screen testID="screen-today">
      <SampleMark />
      <Body muted testID="today-date">{dateLabel}</Body>
      <Text style={{ fontFamily: fonts.display, fontSize: 28, color: colors.maroon, marginBottom: 10 }} testID="today-greeting">
        {t('today.greeting')}, {profile.name}
      </Text>

      {notice ? (
        <View testID="today-credit-notice" style={{ backgroundColor: colors.glow, borderRadius: 12, padding: 10, marginBottom: 12 }}>
          <Text style={{ fontFamily: fonts.bodyBold, color: colors.maroonDeep }}>
            {notice === 'credited' ? t('today.credited') : notice === 'signupDay' ? t('today.signupDay') : t('today.alreadyCredited')}
          </Text>
        </View>
      ) : null}

      {yesterdaySankalp ? (
        <Card testID="today-sankalp">
          <Heading>{t('today.sankalpTitle')}</Heading>
          <Body>“{yesterdaySankalp.text}”</Body>
          <Row style={{ marginTop: 8 }}>
            <Button label={t('today.didIt')} testID="sankalp-yes" onPress={() => dispatch({ type: 'answerSankalp', followedThrough: true })} />
            <Button variant="secondary" label={t('today.notYet')} onPress={() => dispatch({ type: 'answerSankalp', followedThrough: false })} />
          </Row>
        </Card>
      ) : null}

      <Card testID="today-rashifal">
        <Body muted style={{ fontSize: 13 }}>{t('today.rashifal')}</Body>
        <Text style={{ fontFamily: fonts.display, fontSize: 30, color: colors.maroon }} testID="today-rashi">
          {rashi.hi} <Text style={{ fontFamily: fonts.heading, fontSize: 18, color: colors.inkSoft }}>{lang === 'hi' ? '' : rashi.west}</Text>
        </Text>
        <Body style={{ marginVertical: 8 }}>{pick(lang, rashifal.text)}</Body>
        <Row>
          <Stat label={t('today.luckyColour')} value={pick(lang, rashifal.luckyColour)} />
          <Stat label={t('today.luckyNo')} value={String(rashifal.luckyNumber)} />
          <Stat label={t('today.mood')} value={pick(lang, rashifal.mood)} />
        </Row>
        <Body muted style={{ fontSize: 13, marginTop: 8 }}>
          {t('today.why')} {pick(lang, rashifal.why)}
        </Body>
      </Card>

      <Card testID="today-panchang">
        <Heading>
          {t('today.panchang')} · {panchang.place}
        </Heading>
        <Row>
          <Stat label={t('today.tithi')} value={panchang.tithi} />
          <Stat label={t('today.rahuKaal')} value={panchang.rahuKaal} />
          <Stat label={t('today.abhijit')} value={panchang.abhijit} />
        </Row>
      </Card>

      <Link href="/samvad" asChild>
        <Pressable testID="today-samvad-card" accessibilityRole="link">
          <Card style={{ backgroundColor: colors.cardWarm, borderColor: colors.gold }}>
            <Body muted style={{ fontSize: 12, letterSpacing: 1 }}>{t('today.samvadTitle').toUpperCase()}</Body>
            <Heading>{lang === 'hi' ? 'फल की चिंता किए बिना कर्म करें' : 'Work without worrying about results'}</Heading>
            <Body muted>Bhagavad Gita 2.47 · {t('today.tapToListen')}</Body>
          </Card>
        </Pressable>
      </Link>

      <Link href="/reports" asChild>
        <Pressable testID="today-report-promo" accessibilityRole="link">
          <Card>
            <Heading>{t('today.reportPromo')}</Heading>
            <Body muted>{t('today.reportPrice')}</Body>
          </Card>
        </Pressable>
      </Link>
    </Screen>
  );
}
