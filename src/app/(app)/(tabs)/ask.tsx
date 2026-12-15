import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { newId } from '@/components/BirthFormView';
import { Body, Button, Card, Heading, SampleMark, Screen, styles as ui, Title } from '@/components/ui';
import { SUGGESTED_QUESTIONS } from '@/data/catalog';
import { applyWeeklyTrim, expiringAtNextTrim } from '@/domain/questionBank';
import { services } from '@/services';
import { useActiveChart } from '@/hooks/useToday';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';

export default function Ask() {
  const { state, dispatch, t } = useStore();
  const { profile, chart, day } = useActiveChart();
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
  const bank = applyWeeklyTrim(state.bank, Date.now());
  const expiring = expiringAtNextTrim(bank);
  const history = state.history.filter((h) => h.profileId === profile.id);

  const ask = async () => {
    const question = q.trim();
    setMessage(null);
    if (!question) return setMessage(t('ask.needText'));
    if (bank.balance < 1) return setMessage(t('ask.empty'));
    setBusy(true);
    try {
      const findings = services.rules.findings(chart, day);
      const answer = await services.explanation.answer(question, findings, state.language);
      const now = Date.now();
      dispatch({
        type: 'askAnswered',
        now,
        entry: { id: newId('q'), profileId: profile.id, question, answer, verseRefs: ['Bhagavad Gita 2.47'], askedAt: now, isSample: true },
      });
      setQ('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen testID="screen-ask">
      <SampleMark />
      <Title>{t('ask.title')}</Title>
      <Card testID="bank-card" style={{ backgroundColor: colors.cardWarm }}>
        <Body muted>{t('bank.label')}</Body>
        <Text style={{ fontFamily: fonts.display, fontSize: 40, color: colors.maroon }} testID="bank-balance">
          {bank.balance}
        </Text>
        <Body muted style={{ fontSize: 13 }}>{t('bank.rule')}</Body>
        {expiring > 0 ? (
          <Body style={{ fontSize: 13, marginTop: 6, color: colors.maroonDeep }} testID="bank-expiring">
            {t('bank.expiring', { n: expiring })}
          </Body>
        ) : null}
      </Card>

      <Heading>{t('ask.peopleAsk')}</Heading>
      <View style={{ marginBottom: 12 }}>
        {SUGGESTED_QUESTIONS[state.language].map((s, i) => (
          <Pressable key={s} onPress={() => setQ(s)} testID={`suggested-${i}`} accessibilityRole="button" style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line }}>
            <Body>{s}</Body>
          </Pressable>
        ))}
      </View>

      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder={t('ask.placeholder')}
        placeholderTextColor={colors.goldSoft}
        testID="ask-input"
        accessibilityLabel={t('ask.placeholder')}
        multiline
        style={[ui.input, { minHeight: 70, textAlignVertical: 'top' }]}
      />
      {message ? (
        <Text style={ui.error} testID="ask-message" accessibilityLiveRegion="polite">
          {message}
        </Text>
      ) : null}
      <Button label={t('ask.submit')} testID="ask-submit" onPress={ask} disabled={busy} />

      {history.length > 0 ? (
        <View style={{ marginTop: 16 }} testID="ask-history">
          <Heading>{t('ask.history')}</Heading>
          {history.map((h) => (
            <Card key={h.id} testID="ask-history-item">
              <Body style={{ fontFamily: fonts.bodyBold }}>{h.question}</Body>
              <Body muted style={{ marginTop: 4 }}>{h.answer}</Body>
            </Card>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
