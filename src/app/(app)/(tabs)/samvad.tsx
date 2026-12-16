import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { newId } from '@/components/BirthFormView';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Body, Button, Card, Heading, SampleMark, Screen, styles as ui } from '@/components/ui';
import { VerseCard } from '@/components/VerseCard';
import { SUGGESTED_QUESTIONS } from '@/data/catalog';
import { applyWeeklyTrim, expiringAtNextTrim } from '@/domain/questionBank';
import type { SamvadEntry } from '@/domain/types';
import { services } from '@/services';
import { useActiveChart } from '@/hooks/useToday';
import { useStore } from '@/state/AppStore';
import { colors, fonts, radius } from '@/theme';

/** One Samvad answer: reading and timing first, then exactly one library verse and one guidance line (P6-10). */
function AnswerView({ entry }: { entry: SamvadEntry }) {
  const { t } = useStore();
  const a = entry.answer;
  const counsel = a.verse.source === 'ramayana' ? t('samvad.counselRam') : t('samvad.counselKrishna');
  return (
    <View testID="samvad-answer">
      <Card>
        <Body muted style={{ fontSize: 12, letterSpacing: 1 }}>“{entry.question}”</Body>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, color: colors.gold, marginTop: 8, textTransform: 'uppercase' }}>{t('samvad.chartSays')}</Text>
        <Text style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 30, color: colors.maroon, marginTop: 2 }} testID="samvad-headline">{a.headline}</Text>
        <Body style={{ marginTop: 6 }} testID="samvad-reading">{a.reading}</Body>
        {a.points.map((p) => (
          <Body key={p} style={{ fontSize: 14, marginTop: 4 }}>• {p}</Body>
        ))}
        {a.timing ? <Body style={{ fontFamily: fonts.bodyBold, marginTop: 6 }} testID="samvad-timing">{a.timing}</Body> : null}
      </Card>
      <Text style={{ fontFamily: fonts.heading, fontSize: 18, color: colors.inkSoft, marginBottom: 2 }}>{t('samvad.verseTitle')}</Text>
      <Body muted style={{ fontSize: 13, marginBottom: 8 }} testID="samvad-verse-why">{a.verseWhy}</Body>
      <VerseCard verse={a.verse} label={counsel} openLabel={t('samvad.watch')} testID="samvad-verse" />
      <View style={{ backgroundColor: colors.glow, borderRadius: radius.card, padding: 14, marginBottom: 12 }} testID="samvad-guidance">
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, color: colors.maroonDeep, textTransform: 'uppercase' }}>{t('samvad.guidance')}</Text>
        <Body style={{ marginTop: 4 }}>{a.guidance}</Body>
      </View>
    </View>
  );
}

/** Samvad: one question box, the question bank as suggestions, one credit per question. */
export default function Samvad() {
  const { state, dispatch, t } = useStore();
  const { profile, chart, day, now } = useActiveChart();
  const [q, setQ] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Apply the Monday trim whenever the screen is opened (test P1-10).
  useFocusEffect(
    useCallback(() => {
      dispatch({ type: 'tick', now: Date.now() });
    }, [dispatch]),
  );

  if (!profile || !chart || !state.bank) return null;
  const lang = state.language;
  const bank = applyWeeklyTrim(state.bank, now);
  const expiring = expiringAtNextTrim(bank);
  const history = state.history.filter((h) => h.profileId === profile.id);
  const latest = history[0];

  const ask = async () => {
    const question = q.trim();
    setMessage(null);
    if (!question) return setMessage(t('samvad.needText'));
    if (bank.balance < 1) return setMessage(t('samvad.empty'));
    setBusy(true);
    try {
      const findings = services.rules.findings(chart, day);
      const answer = await services.explanation.answer(question, findings, lang);
      const at = Date.now();
      dispatch({ type: 'samvadAnswered', now: at, entry: { id: newId('q'), profileId: profile.id, question, answer, askedAt: at, isSample: true } });
      setQ('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen testID="screen-samvad">
      <SampleMark />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 32, color: colors.maroon }}>{t('samvad.title')}</Text>
        <LanguageToggle />
      </View>
      <Body muted style={{ marginBottom: 10 }}>{t('samvad.sub')}</Body>

      <Card testID="bank-card" style={{ backgroundColor: colors.cardWarm, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 36, color: colors.maroon }} testID="bank-balance">{bank.balance}</Text>
        <View style={{ flex: 1 }}>
          <Body style={{ fontSize: 14 }}>{t('samvad.credits', { n: bank.balance })}</Body>
          <Body muted style={{ fontSize: 12 }}>{t('bank.rule')}</Body>
          {expiring > 0 ? (
            <Body style={{ fontSize: 12, marginTop: 4, color: colors.maroonDeep }} testID="bank-expiring">{t('bank.expiring', { n: expiring })}</Body>
          ) : null}
        </View>
      </Card>

      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder={t('samvad.placeholder')}
        placeholderTextColor={colors.goldSoft}
        testID="samvad-input"
        accessibilityLabel={t('samvad.placeholder')}
        multiline
        style={[ui.input, { minHeight: 70, textAlignVertical: 'top' }]}
      />
      <Heading>{t('samvad.suggested')}</Heading>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {SUGGESTED_QUESTIONS.map((s, i) => (
          <Pressable
            key={s.en}
            onPress={() => setQ(s[lang])}
            testID={`suggested-${i}`}
            accessibilityRole="button"
            style={{ borderWidth: 1, borderColor: colors.goldSoft, backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 }}
          >
            <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.inkSoft }}>{s[lang]}</Text>
          </Pressable>
        ))}
      </View>
      {message ? (
        <Text style={ui.error} testID="samvad-message" accessibilityLiveRegion="polite">{message}</Text>
      ) : null}
      <Button label={t('samvad.submit')} testID="samvad-submit" onPress={ask} disabled={busy} />

      {latest ? <View style={{ marginTop: 12 }}><AnswerView entry={latest} /></View> : null}

      {history.length > 0 ? (
        <View style={{ marginTop: 8 }} testID="samvad-history">
          <Heading>{t('samvad.history')}</Heading>
          {history.map((h) => (
            <Card key={h.id} testID="samvad-history-item">
              <Body style={{ fontFamily: fonts.bodyBold }}>{h.question}</Body>
              <Body muted style={{ marginTop: 4 }}>{h.answer.headline}</Body>
            </Card>
          ))}
        </View>
      ) : null}
      <Body muted style={{ fontSize: 12, marginTop: 4 }}>{t('guide.note')}</Body>
    </Screen>
  );
}
