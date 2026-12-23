import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { newId } from '@/components/BirthFormView';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Body, Card, Heading, Ornament, SampleMark, Screen, styles as ui } from '@/components/ui';
import { Figure } from '@/components/Figure';
import { ListenButton, VerseCard } from '@/components/VerseCard';
import { SUGGESTED_QUESTIONS } from '@/data/catalog';
import { applyWeeklyTrim, expiringAtNextTrim } from '@/domain/questionBank';
import type { SamvadEntry } from '@/domain/types';
import { services } from '@/services';
import { useActiveChart } from '@/hooks/useToday';
import { useStore } from '@/state/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';

/** One Samvad answer: reading and timing first, then exactly one library verse and one guidance line (P6-10). */
function AnswerView({ entry }: { entry: SamvadEntry }) {
  const { t } = useStore();
  const a = entry.answer;
  const ram = a.verse.source === 'ramayana';
  const counsel = ram ? t('samvad.counselRam') : t('samvad.counselKrishna');
  const tone = ram ? colors.ramGreen : colors.krishnaBlue;
  return (
    <View testID="samvad-answer">
      <View style={{ alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: colors.maroon, borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12 }}>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: '#fff' }} testID="samvad-question">{entry.question}</Text>
      </View>
      <Card>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, color: colors.muted, textTransform: 'uppercase' }}>{t('samvad.chartSays')}</Text>
        <Text style={{ fontFamily: fonts.heading, fontSize: 21, lineHeight: 28, color: colors.ink, marginTop: 4 }} testID="samvad-headline">{a.headline}</Text>
        <Body style={{ marginTop: 8 }} testID="samvad-reading">{a.reading}</Body>
        {a.points.map((p) => (
          <View key={p} style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.saffron, marginTop: 8 }} />
            <Body style={{ flex: 1, fontSize: 14 }}>{p}</Body>
          </View>
        ))}
        {a.timing ? <Body style={{ fontFamily: fonts.bodyBold, marginTop: 8 }} testID="samvad-timing">{a.timing}</Body> : null}
      </Card>
      <Ornament />
      <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 21, color: colors.ink, textAlign: 'center', marginBottom: 12 }}>{t('samvad.verseTitle')}</Text>
      <VerseCard
        verse={a.verse}
        label={counsel}
        testID="samvad-verse"
        top={
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <View style={{ backgroundColor: colors.amberSoft, borderRadius: 14, padding: 4 }}>
              <Figure tone={tone} crown={ram ? 'tall' : 'feather'} size={84} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.heading, fontSize: 16, color: ram ? colors.maroon : colors.krishnaBlue }}>{counsel}</Text>
              <Body muted style={{ fontSize: 13, lineHeight: 18, marginVertical: 6 }} testID="samvad-verse-why">{a.verseWhy}</Body>
              <View style={{ alignItems: 'flex-start' }}>
                <ListenButton verse={a.verse} label={t('samvad.watch')} testID="samvad-verse-listen" tone={tone} />
              </View>
            </View>
          </View>
        }
      />
      <View style={{ backgroundColor: colors.amberSoft, borderRadius: radius.card, padding: 14, marginBottom: 12 }} testID="samvad-guidance">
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

  const [before, after] = t('samvad.credits', { n: '\u0000' }).split('\u0000');

  return (
    <Screen testID="screen-samvad">
      <SampleMark />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 30, color: colors.maroon }}>{t('samvad.title')}</Text>
        <LanguageToggle />
      </View>
      {latest ? null : <Body muted style={{ marginBottom: 12 }}>{t('samvad.sub')}</Body>}

      {latest ? <View style={{ marginTop: 8 }}><AnswerView entry={latest} /></View> : null}

      {latest ? null : <Text style={{ fontFamily: fonts.heading, fontSize: 16, color: colors.inkSoft, marginBottom: 8 }}>{t('samvad.suggested')}</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {SUGGESTED_QUESTIONS.map((s, i) => (
          <Pressable
            key={s.en}
            onPress={() => setQ(s[lang])}
            testID={`suggested-${i}`}
            accessibilityRole="button"
            style={{ borderWidth: 1, borderColor: colors.gold, backgroundColor: colors.cream, borderRadius: radius.pill, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' }}
          >
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink }}>{s[lang]}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={latest ? t('samvad.followUp') : t('samvad.placeholder')}
          placeholderTextColor={colors.muted}
          testID="samvad-input"
          accessibilityLabel={t('samvad.placeholder')}
          multiline
          style={[ui.input, { flex: 1, minHeight: 52, marginBottom: 0, textAlignVertical: 'top' }]}
        />
        <Pressable
          testID="samvad-submit"
          accessibilityRole="button"
          accessibilityLabel={t('samvad.submit')}
          onPress={ask}
          disabled={busy}
          style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: colors.maroon, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1, boxShadow: shadow.card }}
        >
          <Text style={{ color: '#fff', fontSize: 22, fontFamily: fonts.bodyBold }}>→</Text>
        </Pressable>
      </View>
      {message ? (
        <Text style={[ui.error, { marginTop: 8 }]} testID="samvad-message" accessibilityLiveRegion="polite">{message}</Text>
      ) : null}
      <View testID="bank-card" style={{ marginTop: 10, alignItems: 'center' }}>
        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.muted, textAlign: 'center' }}>
          {before}
          <Text style={{ fontFamily: fonts.bodyBold, color: colors.maroonDeep }} testID="bank-balance">{bank.balance}</Text>
          {after}
        </Text>
        {expiring > 0 ? (
          <Text style={{ fontFamily: fonts.body, fontSize: 12, marginTop: 4, color: colors.maroonDeep, textAlign: 'center' }} testID="bank-expiring">{t('bank.expiring', { n: expiring })}</Text>
        ) : null}
      </View>

      {history.length > 1 ? (
        <View style={{ marginTop: 18 }} testID="samvad-history">
          <Heading>{t('samvad.history')}</Heading>
          {history.map((h) => (
            <Card key={h.id} testID="samvad-history-item">
              <Body style={{ fontFamily: fonts.bodyBold }}>{h.question}</Body>
              <Body muted style={{ marginTop: 4 }}>{h.answer.headline}</Body>
            </Card>
          ))}
        </View>
      ) : null}
      <Body muted style={{ fontSize: 12, marginTop: 12, textAlign: 'center' }}>{t('guide.note')}</Body>
    </Screen>
  );
}
