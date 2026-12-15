import { Link } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Body, Button, Card, Heading, Row, SampleMark, Screen } from '@/components/ui';
import { LanguageToggle } from '@/components/LanguageToggle';
import type { Verse } from '@/domain/types';
import { pick } from '@/i18n';
import { services } from '@/services';
import { useActiveChart } from '@/hooks/useToday';
import { useStore } from '@/state/AppStore';
import { sankalpForToday } from '@/state/model';
import { colors, fonts } from '@/theme';

function VerseCard({ verse, who, testID }: { verse: Verse; who: string; testID: string }) {
  const { state, dispatch, t } = useStore();
  const saved = state.savedVerses.some((s) => s.verseId === verse.id);
  return (
    <Card testID={testID} style={{ backgroundColor: colors.cardWarm, borderColor: colors.gold }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.maroon }}>{who}</Text>
      <Text style={{ fontFamily: fonts.sanskrit, fontSize: 18, lineHeight: 30, color: colors.ink, marginVertical: 8 }} testID={`${testID}-sanskrit`}>
        {verse.sanskrit}
      </Text>
      <Body testID={`${testID}-meaning`}>{pick(state.language, verse.meaning)}</Body>
      <Body muted style={{ fontSize: 13, marginTop: 6 }} testID={`${testID}-ref`}>
        {verse.reference}
      </Body>
      <Row style={{ marginTop: 8 }}>
        <Link href={{ pathname: '/recite/[id]', params: { id: verse.id } }} asChild>
          <Pressable testID={`${testID}-listen`} accessibilityRole="link" style={{ paddingVertical: 6 }}>
            <Text style={{ fontFamily: fonts.bodyBold, color: colors.maroon }}>▶ {t('samvad.listen')}</Text>
          </Pressable>
        </Link>
        <Pressable
          testID={`${testID}-save`}
          accessibilityRole="button"
          onPress={() => dispatch({ type: 'toggleSaveVerse', verseId: verse.id, now: Date.now() })}
          style={{ paddingVertical: 6, marginLeft: 12 }}
        >
          <Text style={{ fontFamily: fonts.bodyBold, color: colors.gold }}>{saved ? `★ ${t('samvad.saved')}` : `☆ ${t('samvad.save')}`}</Text>
        </Pressable>
      </Row>
    </Card>
  );
}

export default function Samvad() {
  const { state, dispatch, t } = useStore();
  const { chart, day } = useActiveChart();
  const [shareNote, setShareNote] = useState(false);
  if (!chart) return null;
  const lastQuestion = state.history[0]?.question ?? t('samvad.defaultQuestion');
  const result = services.explanation.samvad(lastQuestion, services.rules.findings(chart, day), state.language);
  const sankalp = sankalpForToday(state, Date.now());
  const lang = state.language;

  return (
    <Screen testID="screen-samvad">
      <SampleMark />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 32, color: colors.maroon }}>{t('samvad.title')}</Text>
        <LanguageToggle />
      </View>
      <Card>
        <Body muted style={{ fontSize: 12, letterSpacing: 1 }}>{t('samvad.yourQuestion').toUpperCase()}</Body>
        <Body testID="samvad-question">{result.question}</Body>
      </Card>
      <VerseCard verse={result.ram} who={t('samvad.ram')} testID="verse-ram" />
      <VerseCard verse={result.krishna} who={t('samvad.krishna')} testID="verse-krishna" />
      <Card testID="samvad-marg" style={{ borderColor: colors.maroon }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.maroon }}>{t('samvad.marg')}</Text>
        <Body testID="samvad-marg-text" style={{ marginTop: 6 }}>{pick(lang, result.aajKaMarg)}</Body>
        <Body muted style={{ fontSize: 13, marginTop: 6 }}>{pick(lang, result.why)}</Body>
      </Card>
      <Button
        testID="sankalp-take"
        variant={sankalp?.done ? 'secondary' : 'primary'}
        label={sankalp?.done ? `✓ ${t('samvad.sankalpDone')}` : t('samvad.sankalp')}
        onPress={() => dispatch({ type: 'setSankalp', text: pick(lang, result.aajKaMarg), done: !sankalp?.done, now: Date.now() })}
      />
      <Button variant="secondary" testID="samvad-share" label={t('samvad.share')} onPress={() => setShareNote(true)} />
      {shareNote ? <Body muted testID="samvad-share-note">{t('samvad.shareSoon')}</Body> : null}
      <Heading>{' '}</Heading>
      <Body muted style={{ fontSize: 12 }}>{t('samvad.teachingNote')}</Body>
    </Screen>
  );
}
