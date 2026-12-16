import { Link, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Body, Button, Card, Heading, Row, SampleMark, Screen, Stat } from '@/components/ui';
import { VerseCard } from '@/components/VerseCard';
import { RASHI } from '@/domain/astro';
import { pick } from '@/i18n';
import { services } from '@/services';
import { useDailyGuidance } from '@/hooks/useToday';
import { useStore } from '@/state/AppStore';
import { sankalpForToday } from '@/state/model';
import { colors, fonts, radius } from '@/theme';

/** Aaj ka Rashifal: the daily screen, with Ram and Krishna guidance chosen from the day's horoscope. */
export default function Today() {
  const { state, dispatch, t } = useStore();
  const router = useRouter();
  const { profile, chart, day, now, findings, guidance } = useDailyGuidance();

  // Viewing Aaj ka Rashifal earns at most one question per IST day (tests P1-08, P1-09).
  useFocusEffect(
    useCallback(() => {
      dispatch({ type: 'viewToday', now: Date.now() });
    }, [dispatch]),
  );

  if (!profile || !chart || !guidance) return null;
  const lang = state.language;
  const rashifal = services.calculation.rashifal(chart.rashi, day);
  const panchang = services.calculation.panchang(day, profile.birth.place);
  const rashi = RASHI[chart.rashi];
  const dateLabel = new Date(now).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  const notice = state.lastTodayNotice;
  const yesterdaySankalp = state.sankalp && state.sankalp.day < day && state.sankalp.followedThrough === undefined ? state.sankalp : null;
  const sankalp = sankalpForToday(state, now);
  const marg = pick(lang, guidance.aajKaMarg);

  return (
    <Screen testID="screen-today">
      <SampleMark />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <View>
          <Body muted testID="today-date">{dateLabel}</Body>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 30, color: colors.maroon }} testID="today-title">
            {t('today.title')}
          </Text>
        </View>
        <LanguageToggle />
      </View>
      <Text style={{ fontFamily: fonts.heading, fontSize: 18, color: colors.inkSoft, marginBottom: 10 }} testID="today-greeting">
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
        <Text style={{ fontFamily: fonts.display, fontSize: 28, color: colors.maroon }} testID="today-rashi">
          {rashi.hi} <Text style={{ fontFamily: fonts.heading, fontSize: 18, color: colors.inkSoft }}>{lang === 'hi' ? '' : rashi.west}</Text>
        </Text>
        <Body style={{ marginVertical: 8 }}>{pick(lang, rashifal.text)}</Body>
        <Row>
          <Stat label={t('today.luckyColour')} value={pick(lang, rashifal.luckyColour)} />
          <Stat label={t('today.luckyNo')} value={String(rashifal.luckyNumber)} />
          <Stat label={t('today.mood')} value={pick(lang, rashifal.mood)} />
        </Row>
        <Body muted style={{ fontSize: 13, marginTop: 8 }} testID="today-basis">
          {t('today.basis')} {findings.map((f) => f.text[lang]).join('; ')}
        </Body>
      </Card>

      <View testID="today-guidance" style={{ marginTop: 6 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 24, color: colors.maroon }}>{t('guide.title')}</Text>
        <Body muted style={{ marginBottom: 10 }}>{t('guide.sub')}</Body>
        <VerseCard verse={guidance.ram} label={t('guide.ramView')} openLabel={t('guide.listen')} testID="verse-ram" pairId={guidance.krishna.id} />
        <VerseCard verse={guidance.krishna} label={t('guide.krishnaView')} openLabel={t('guide.listen')} testID="verse-krishna" pairId={guidance.ram.id} />

        <View testID="today-marg" style={{ backgroundColor: colors.maroon, borderRadius: radius.card, padding: 16, marginBottom: 12 }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.glow }}>{t('guide.marg')}</Text>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 24, color: colors.bg, marginTop: 6 }} testID="today-marg-text">{marg}</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.goldSoft, marginTop: 6 }}>{pick(lang, guidance.why)}</Text>
        </View>
        <Button
          testID="sankalp-take"
          variant={sankalp?.done ? 'secondary' : 'primary'}
          label={sankalp?.done ? `✓ ${t('guide.sankalpDone')}` : t('guide.sankalp')}
          onPress={() => dispatch({ type: 'setSankalp', text: marg, done: !sankalp?.done, now: Date.now() })}
        />
        <Button variant="secondary" testID="today-share" label={t('guide.share')} onPress={() => router.push('/share')} />
        <Body muted style={{ fontSize: 12, marginTop: 4 }} testID="guide-note">{t('guide.note')}</Body>
      </View>

      <Card testID="today-panchang" style={{ marginTop: 12 }}>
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
            <Heading>{t('today.askCta')}</Heading>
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
