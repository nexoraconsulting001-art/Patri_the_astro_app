import { Link, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Body, Button, Card, Heading, Ornament, Row, SampleMark, Screen, Stat } from '@/components/ui';
import { Figure } from '@/components/Figure';
import { BubbleIcon } from '@/components/icons';
import type { Verse } from '@/domain/types';
import { ListenButton, VerseCard } from '@/components/VerseCard';
import { NAKSHATRA, RASHI } from '@/domain/astro';
import { pick } from '@/i18n';
import { services } from '@/services';
import { useDailyGuidance } from '@/hooks/useToday';
import { useStore } from '@/state/AppStore';
import { sankalpForToday } from '@/state/model';
import { colors, fonts, radius, shadow } from '@/theme';

/** Aaj ka Rashifal: the daily screen, with Ram and Krishna guidance chosen from the day's horoscope. */
export default function Today() {
  const { state, dispatch, t } = useStore();
  const router = useRouter();
  const { profile, chart, day, now, findings, guidance, live, basis } = useDailyGuidance();

  // Viewing Aaj ka Rashifal earns at most one question per IST day (tests P1-08, P1-09).
  useFocusEffect(
    useCallback(() => {
      dispatch({ type: 'viewToday', now: Date.now() });
    }, [dispatch]),
  );

  if (!profile || !chart || !guidance) return null;
  const lang = state.language;
  const rashifal = live?.rashifal ?? services.calculation.rashifal(chart.rashi, day);
  const panchang = live?.panchang ?? services.calculation.panchang(day, profile.birth.place);
  const rashi = RASHI[chart.rashi];
  const dateLabel = new Date(now).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  const notice = state.lastTodayNotice;
  const yesterdaySankalp = state.sankalp && state.sankalp.day < day && state.sankalp.followedThrough === undefined ? state.sankalp : null;
  const sankalp = sankalpForToday(state, now);
  const marg = pick(lang, guidance.aajKaMarg);

  return (
    <Screen testID="screen-today">
      <SampleMark show={!live} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Body muted style={{ fontSize: 13 }} testID="today-date">{dateLabel}</Body>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 38, color: colors.maroon }} testID="today-title">
            {t('today.title')}
          </Text>
        </View>
        <LanguageToggle />
      </View>
      <Text style={{ fontFamily: fonts.heading, fontSize: 15, color: colors.inkSoft, marginBottom: 10 }} testID="today-greeting">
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
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text style={{ flex: 1, fontFamily: fonts.heading, fontSize: 17, color: colors.maroon }} testID="today-rashi">
            {t('today.moonLine', { rashi: lang === 'hi' ? rashi.hi : rashi.west, nak: NAKSHATRA[chart.nakshatra] })}
          </Text>
          {chart.isSample ? <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.muted }}>{t('today.sampleChart')}</Text> : null}
        </View>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 24, color: colors.ink, marginVertical: 10 }}>{pick(lang, rashifal.text)}</Text>
        <Row>
          {rashifal.luckyColour ? <Pill label={`${t('today.luckyColour')}: ${pick(lang, rashifal.luckyColour)}`} /> : null}
          {rashifal.luckyNumber ? <Pill label={`${t('today.luckyNo')}: ${rashifal.luckyNumber}`} /> : null}
          <Pill green label={`${t('today.mood')}: ${pick(lang, rashifal.mood)}`} />
        </Row>
        <Body muted style={{ fontSize: 12, lineHeight: 18, marginTop: 10 }} testID="today-basis">
          {t('today.basis')} {basis ? (lang === 'hi' ? pick(lang, rashifal.why) : basis.join(' ')) : findings.map((f) => f.text[lang]).join('; ')}
        </Body>
      </Card>

      <View testID="today-guidance">
        <Ornament />
        <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 25, lineHeight: 34, color: colors.ink, textAlign: 'center' }}>{t('guide.title')}</Text>
        <Body muted style={{ marginBottom: 14, textAlign: 'center', fontSize: 14 }}>{t('guide.sub')}</Body>
        <View style={{ flexDirection: 'row', gap: 12, marginBottom: 14 }}>
          <FigureCard verse={guidance.ram} pairId={guidance.krishna.id} tone={colors.ramGreen} btnTone={colors.maroon} name={t('guide.ram')} source={t('guide.ramSource')} testID="verse-ram-listen" label={t('guide.listen')} crown="tall" />
          <FigureCard verse={guidance.krishna} pairId={guidance.ram.id} tone={colors.krishnaBlue} btnTone={colors.krishnaBlue} name={t('guide.krishna')} source={t('guide.krishnaSource')} testID="verse-krishna-listen" label={t('guide.listen')} crown="feather" />
        </View>
        <VerseCard verse={guidance.ram} label={t('guide.ramView')} testID="verse-ram" pairId={guidance.krishna.id} />
        <VerseCard verse={guidance.krishna} label={t('guide.krishnaView')} testID="verse-krishna" pairId={guidance.ram.id} />

        <View testID="today-marg" style={{ backgroundColor: colors.amberSoft, borderRadius: radius.card, padding: 18, marginBottom: 14, boxShadow: shadow.card }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 24, color: colors.maroon }}>{t('guide.marg')}</Text>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 25, color: colors.ink, marginTop: 6 }} testID="today-marg-text">{marg}</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.inkSoft, marginTop: 8, marginBottom: 14 }}>{pick(lang, guidance.why)}</Text>
          <Button
            testID="sankalp-take"
            variant={sankalp?.done ? 'secondary' : 'primary'}
            label={sankalp?.done ? `✓ ${t('guide.sankalpDone')}` : `+  ${t('guide.sankalp')}`}
            onPress={() => dispatch({ type: 'setSankalp', text: guidance.sankalp ? pick(lang, guidance.sankalp) : marg, done: !sankalp?.done, now: Date.now() })}
          />
        </View>
        <Pressable
          testID="today-share"
          accessibilityRole="button"
          onPress={() => router.push('/share')}
          style={{ backgroundColor: colors.whatsapp, borderRadius: radius.button, minHeight: 52, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, boxShadow: shadow.card }}
        >
          <BubbleIcon color="#fff" />
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: '#fff' }}>{t('guide.share')}</Text>
        </Pressable>
        <Body muted style={{ fontSize: 12, lineHeight: 17, marginTop: 10, textAlign: 'center' }} testID="guide-note">{t('guide.note')}</Body>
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

function Pill({ label, green }: { label: string; green?: boolean }) {
  return (
    <View style={{ backgroundColor: green ? '#E3EEDF' : colors.amberSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink }}>{label}</Text>
    </View>
  );
}

/** Arch card with the placeholder figure, name, source and Listen (opens the verse clip). */
function FigureCard(p: { verse: Verse; pairId: string; tone: string; btnTone: string; name: string; source: string; label: string; testID: string; crown: 'tall' | 'feather' }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: colors.cream, borderTopLeftRadius: 80, borderTopRightRadius: 80, borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card, borderWidth: 1, borderColor: colors.goldSoft, paddingTop: 10, paddingBottom: 14, overflow: 'hidden' }}>
      <Figure tone={p.tone} crown={p.crown} size={130} />
      <Text style={{ fontFamily: fonts.display, fontSize: 20, color: p.tone === colors.ramGreen ? colors.maroon : colors.krishnaBlue, marginTop: 8 }}>{p.name}</Text>
      <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.muted, marginBottom: 8 }}>{p.source}</Text>
      <ListenButton verse={p.verse} pairId={p.pairId} label={p.label} testID={p.testID} tone={p.btnTone} />
    </View>
  );
}
