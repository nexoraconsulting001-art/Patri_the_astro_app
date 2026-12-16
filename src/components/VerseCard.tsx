import { Link } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Verse } from '@/domain/types';
import { fullCitation } from '@/domain/verseLibrary';
import { pick } from '@/i18n';
import { useStore } from '@/state/AppStore';
import { colors, fonts, radius } from '@/theme';

/** Accent per source: maroon for the Ramayana, deep blue for the Gita, as in the approved mockup. */
export const SOURCE_TONE = { ramayana: '#8E2A2A', gita: '#263A7A' } as const;

interface Props {
  verse: Verse;
  /** e.g. "Ram's view · maryada" */
  label: string;
  testID: string;
  /** Label of the button that opens the full-screen clip */
  openLabel: string;
  /** Verse id shown as the other side in the clip view (daily pair) */
  pairId?: string;
}

/** One library verse: Sanskrit, meaning in the user's language, exact citation, open clip and save. */
export function VerseCard({ verse, label, testID, openLabel, pairId }: Props) {
  const { state, dispatch, t } = useStore();
  const lang = state.language;
  const saved = state.savedVerses.some((s) => s.verseId === verse.id);
  const tone = SOURCE_TONE[verse.source];
  return (
    <View testID={testID} style={{ backgroundColor: colors.cardWarm, borderRadius: radius.card, borderWidth: 1, borderColor: colors.goldSoft, padding: 16, marginBottom: 12 }}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, color: tone, textTransform: 'uppercase' }}>{label}</Text>
      <Text style={{ fontFamily: fonts.sanskrit, fontSize: 18, lineHeight: 30, color: colors.ink, marginVertical: 8 }} testID={`${testID}-sanskrit`}>
        {verse.sanskrit}
      </Text>
      <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.inkSoft }} testID={`${testID}-meaning`}>
        {pick(lang, verse.meaning)}
      </Text>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.gold, marginTop: 8 }} testID={`${testID}-ref`}>
        {fullCitation(verse, lang)}
      </Text>
      {verse.reviewStatus !== 'approved' ? (
        <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.muted }} testID={`${testID}-pending`}>{t('verse.pending')}</Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
        <Link href={{ pathname: '/recite/[id]', params: pairId ? { id: verse.id, pair: pairId } : { id: verse.id } }} asChild>
          <Pressable testID={`${testID}-listen`} accessibilityRole="link" style={{ backgroundColor: tone, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, minHeight: 40, justifyContent: 'center' }}>
            <Text style={{ fontFamily: fonts.bodyBold, color: colors.bg }}>▶ {openLabel}</Text>
          </Pressable>
        </Link>
        <Pressable
          testID={`${testID}-save`}
          accessibilityRole="button"
          accessibilityState={{ selected: saved }}
          onPress={() => dispatch({ type: 'toggleSaveVerse', verseId: verse.id, now: Date.now() })}
          style={{ borderWidth: 1, borderColor: tone, backgroundColor: saved ? tone : 'transparent', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, minHeight: 40, justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: fonts.bodyBold, color: saved ? colors.bg : tone }}>{saved ? `★ ${t('verse.saved')}` : `☆ ${t('verse.save')}`}</Text>
        </Pressable>
      </View>
    </View>
  );
}
