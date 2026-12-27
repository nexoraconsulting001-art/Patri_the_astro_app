import { useFocusEffect } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { newId } from '@/components/BirthFormView';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Backdrop, Body, Button, Card, SampleMark, styles as ui } from '@/components/ui';
import { VerseCard } from '@/components/VerseCard';
import { SUGGESTED_QUESTIONS } from '@/data/catalog';
import { findVerse } from '@/data/verses';
import { GRAHA_HI } from '@/domain/astro';
import { careReply } from '@/domain/care';
import { applyWeeklyTrim, expiringAtNextTrim } from '@/domain/questionBank';
import type { Graha, SamvadAnswer, SamvadEntry, SamvadVerse } from '@/domain/types';
import { services } from '@/services';
import { askSamvad, canCalculate, engineEnabled } from '@/services/engine';
import { useActiveChart } from '@/hooks/useToday';
import { useStore } from '@/state/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';

/** The server accepts questions up to this length. */
const MAX_QUESTION = 400;
/** Room for the floating bottom menu, whose centre button stands above it. */
const TAB_BAR_SPACE = 108;

function newEntry(profileId: string, question: string, answer: SamvadAnswer, isSample: boolean, id = newId('q')): SamvadEntry {
  return { id, profileId, question, answer, askedAt: Date.now(), isSample };
}

function Label({ children }: { children: React.ReactNode }) {
  return <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, color: colors.muted, textTransform: 'uppercase' }}>{children}</Text>;
}

function QuestionBubble({ children }: { children: string }) {
  return (
    <View style={{ alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: colors.maroon, borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12 }}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: '#fff' }} testID="samvad-question">{children}</Text>
    </View>
  );
}

/** The verse itself always comes from the library; only the note above it belongs to this answer. */
function AnswerVerse({ picked, label, testID }: { picked: SamvadVerse | null; label: string; testID: string }) {
  const verse = picked ? findVerse(picked.id) : undefined;
  if (!picked || !verse) return null;
  return (
    <>
      <Body style={{ marginBottom: 8, paddingHorizontal: 4 }} testID={`${testID}-why`}>{picked.why}</Body>
      <VerseCard verse={verse} label={label} testID={testID} />
    </>
  );
}

function AnswerView({ answer: a }: { answer: SamvadAnswer }) {
  const { state, t } = useStore();
  const hi = state.language === 'hi';
  if (a.kind !== 'answer') {
    return (
      <Card testID={`samvad-${a.kind}`}>
        <Body>{a.reading}</Body>
        {a.kind === 'care' ? <Button label={hi ? '14416 पर कॉल करें' : 'Call 14416'} testID="samvad-care-call" onPress={() => void Linking.openURL('tel:14416')} /> : null}
      </Card>
    );
  }
  const month = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(hi ? 'hi-IN' : 'en-IN', { month: 'short', year: 'numeric' });
  const name = (g: Graha) => (hi ? GRAHA_HI[g] : g);
  const w = a.window;
  return (
    <View testID="samvad-answer">
      <Card>
        <Label>{t('samvad.chartSays')}</Label>
        <Text style={{ fontFamily: fonts.heading, fontSize: 20, lineHeight: 27, color: colors.ink, marginTop: 4 }} testID="samvad-headline">{a.headline}</Text>
        <Body style={{ marginTop: 8 }} testID="samvad-reading">{a.reading}</Body>
        {w ? (
          <Body style={{ fontFamily: fonts.bodyBold, marginTop: 10 }} testID="samvad-timing">
            {t('samvad.window', { period: w.antar ? `${name(w.maha)}–${name(w.antar)}` : name(w.maha), from: month(w.from), to: month(w.to) })}
          </Body>
        ) : null}
        {a.points.length ? (
          <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line }} testID="samvad-points">
            <Label>{t('samvad.restsOn')}</Label>
            {a.points.map((p) => <Body key={p} muted style={{ fontSize: 13, lineHeight: 19, marginTop: 4 }}>{`• ${p}`}</Body>)}
          </View>
        ) : null}
        {a.source === 'template' ? <Body muted style={{ fontSize: 13, marginTop: 10 }} testID="samvad-simple">{t('samvad.simple')}</Body> : null}
      </Card>
      <AnswerVerse picked={a.gita} label={t('samvad.gita')} testID="samvad-gita" />
      <AnswerVerse picked={a.ramayana} label={t('samvad.ramayana')} testID="samvad-ramayana" />
      <View style={{ backgroundColor: colors.amberSoft, borderRadius: radius.card, padding: 14, marginBottom: 12 }} testID="samvad-step">
        <Label>{t('samvad.step')}</Label>
        <Body style={{ marginTop: 4 }}>{a.step}</Body>
      </View>
    </View>
  );
}

function Suggestions({ items, testID, onPick }: { items: string[]; testID: string; onPick: (q: string) => void }) {
  return (
    <View style={{ gap: 8, marginBottom: 12, alignItems: 'flex-start' }}>
      {items.map((s, i) => (
        <Pressable
          key={s}
          onPress={() => onPick(s)}
          testID={`${testID}-${i}`}
          accessibilityRole="button"
          style={{ borderWidth: 1, borderColor: colors.gold, backgroundColor: colors.cream, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, minHeight: 40, justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink }}>{s}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * Samvad: a text chat. Each answer comes from the kundli, then one Gita and one
 * Ramayana verse, a step for today and questions to ask next. Tapping a
 * question only fills the box; a credit is used when an answer arrives.
 */
export default function Samvad() {
  const { state, dispatch, t } = useStore();
  const { profile, chart, day, now } = useActiveChart();
  const [q, setQ] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<{ profileId: string; question: string } | null>(null);
  const asking = useRef(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Apply the Monday trim whenever the screen is opened (test P1-10).
  useFocusEffect(
    useCallback(() => {
      dispatch({ type: 'tick', now: Date.now() });
    }, [dispatch]),
  );

  if (!profile || !chart || !state.bank) return null;
  const lang = state.language;
  const live = engineEnabled();
  const bank = applyWeeklyTrim(state.bank, now);
  const expiring = expiringAtNextTrim(bank);
  const history = state.history.filter((h) => h.profileId === profile.id); // newest first
  const turns = [...history].reverse();
  const waiting = pending?.profileId === profile.id ? pending : null;
  const followUps = history[0]?.answer.followUps ?? [];

  const ask = async () => {
    const question = q.trim();
    if (asking.current) return;
    setMessage(null);
    if (!question) return setMessage(t('samvad.needText'));
    const care = careReply(question, lang);
    if (care) {
      const entry = newEntry(profile.id, question, care, false);
      dispatch({ type: 'samvadAnswered', now: entry.askedAt, entry });
      return setQ('');
    }
    if (bank.balance < 1) return setMessage(t('samvad.empty'));
    if (live && !canCalculate(profile)) return setMessage(t('samvad.needPlace'));
    asking.current = true;
    setPending({ profileId: profile.id, question });
    setQ('');
    const failed = (text: string) => {
      setQ((typed) => typed || question); // give the question back so it can be sent again
      setMessage(text);
    };
    const requestId = newId('q');
    try {
      let answer: SamvadAnswer;
      if (live) {
        const r = await askSamvad({ requestId, profile, question, lang, earlier: history });
        if (!r.ok) {
          // The server knows better than this screen: read the balance, or the ended session, again.
          if (r.reason === 'empty' || r.reason === 'signedOut') dispatch({ type: 'tick', now });
          return failed(t(r.reason === 'limit' ? 'samvad.limit' : r.reason === 'empty' ? 'samvad.empty' : 'samvad.failed'));
        }
        answer = r.answer;
      } else {
        answer = await services.explanation.answer(question, services.rules.findings(chart, day), lang);
      }
      const entry = newEntry(profile.id, question, answer, !live, requestId);
      dispatch({ type: 'samvadAnswered', now: entry.askedAt, entry });
    } catch {
      failed(t('samvad.failed'));
    } finally {
      asking.current = false;
      setPending(null);
    }
  };

  const [before, after] = t('samvad.credits', { n: '\u0000' }).split('\u0000');
  const column = { width: '100%', maxWidth: ui.column.maxWidth, alignSelf: 'center' } as const;

  return (
    <KeyboardAvoidingView style={ui.root} testID="screen-samvad" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Backdrop />
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
        <View style={column}>
          <SampleMark show={!live} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 30, color: colors.maroon }}>{t('samvad.title')}</Text>
            <LanguageToggle />
          </View>
        </View>
        {turns.map((h, i) => (
          <View
            key={h.id}
            style={column}
            testID="samvad-turn"
            // Bring the newest question to the top, so its answer reads from the start.
            onLayout={i === turns.length - 1 && !waiting ? (e) => scroll.current?.scrollTo({ y: e.nativeEvent.layout.y - 8, animated: false }) : undefined}
          >
            <QuestionBubble>{h.question}</QuestionBubble>
            <AnswerView answer={h.answer} />
          </View>
        ))}
        {waiting ? (
          <View style={column} testID="samvad-waiting" onLayout={() => scroll.current?.scrollToEnd({ animated: true })}>
            <QuestionBubble>{waiting.question}</QuestionBubble>
            <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <ActivityIndicator color={colors.maroon} />
              <Body muted style={{ flex: 1 }}>{t('samvad.thinking')}</Body>
            </Card>
          </View>
        ) : (
          <View style={column}>
            {turns.length ? null : <Body muted style={{ marginBottom: 14 }}>{t('samvad.sub')}</Body>}
            {turns.length && !followUps.length ? null : (
              <Text style={{ fontFamily: fonts.heading, fontSize: 16, color: colors.inkSoft, marginBottom: 8 }}>{t(turns.length ? 'samvad.next' : 'samvad.suggested')}</Text>
            )}
            {turns.length
              ? <Suggestions items={followUps} testID="followup" onPick={setQ} />
              : <Suggestions items={SUGGESTED_QUESTIONS.map((s) => s[lang])} testID="suggested" onPick={setQ} />}
            <Body muted style={{ fontSize: 12, lineHeight: 17, textAlign: 'center' }}>{t('samvad.note')}</Body>
          </View>
        )}
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: TAB_BAR_SPACE, backgroundColor: colors.dawn, borderTopWidth: 1, borderTopColor: colors.line }}>
        <View style={column}>
          {message ? <Text style={[ui.error, { marginTop: 0, marginBottom: 8 }]} testID="samvad-message" accessibilityLiveRegion="polite">{message}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <TextInput
              value={q}
              onChangeText={setQ}
              maxLength={MAX_QUESTION}
              placeholder={turns.length ? t('samvad.followUp') : t('samvad.placeholder')}
              placeholderTextColor={colors.muted}
              testID="samvad-input"
              accessibilityLabel={t('samvad.placeholder')}
              multiline
              style={[ui.input, { flex: 1, height: 52, marginBottom: 0, textAlignVertical: 'top' }]}
            />
            <Pressable
              testID="samvad-submit"
              accessibilityRole="button"
              accessibilityLabel={t('samvad.submit')}
              onPress={ask}
              disabled={!!pending}
              style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: colors.maroon, alignItems: 'center', justifyContent: 'center', opacity: pending ? 0.6 : 1, boxShadow: shadow.card }}
            >
              <Text style={{ color: '#fff', fontSize: 22, fontFamily: fonts.bodyBold }}>→</Text>
            </Pressable>
          </View>
          <View testID="bank-card" style={{ marginTop: 6 }}>
            <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.muted, textAlign: 'center' }}>
              {before}
              <Text style={{ fontFamily: fonts.bodyBold, color: colors.maroonDeep }} testID="bank-balance">{bank.balance}</Text>
              {after}
            </Text>
            {expiring > 0 ? (
              <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.maroonDeep, textAlign: 'center' }} testID="bank-expiring">{t('bank.expiring', { n: expiring })}</Text>
            ) : null}
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
