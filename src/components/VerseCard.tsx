import { Link, type Href } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Verse } from '@/domain/types';
import { fullCitation } from '@/domain/verseLibrary';
import { pick } from '@/i18n';
import { useStore } from '@/state/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';
import { BookmarkIcon, PlayIcon } from './icons';

/** Accent per source: green for the Ramayana (Ram), deep blue for the Gita (Krishna), as in the approved mockup. */
export const SOURCE_TONE = { ramayana: colors.ramGreen, gita: colors.krishnaBlue } as const;
/** Heading colour per source on verse cards (Ram's view is maroon in the mockup). */
const HEAD_TONE = { ramayana: colors.maroon, gita: colors.krishnaBlue } as const;

export function reciteHref(verse: Verse, pairId?: string): Href {
  return { pathname: '/recite/[id]', params: pairId ? { id: verse.id, pair: pairId } : { id: verse.id } };
}

/** Pill that opens the full-screen verse clip. */
export function ListenButton({ verse, pairId, label, testID, tone }: { verse: Verse; pairId?: string; label: string; testID: string; tone: string }) {
  return (
    <Link href={reciteHref(verse, pairId)} asChild>
      <Pressable testID={testID} accessibilityRole="link" style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: tone, borderRadius: radius.pill, paddingHorizontal: 16, minHeight: 40, justifyContent: 'center', alignSelf: 'center' }}>
        <PlayIcon />
        <Text style={{ fontFamily: fonts.bodyBold, color: '#fff' }}>{label}</Text>
      </Pressable>
    </Link>
  );
}

interface Props {
  verse: Verse;
  /** e.g. "Ram's view · maryada" */
  label: string;
  testID: string;
  /** Label of the button that opens the full-screen clip; leave out when the clip opens elsewhere (figure cards) */
  openLabel?: string;
  /** Verse id shown as the other side in the clip view (daily pair) */
  pairId?: string;
  children?: React.ReactNode;
  /** Replaces the label row (Samvad: figure thumbnail, counsel and Watch verse); Save then sits beside the citation. */
  top?: React.ReactNode;
}

/** One library verse: Sanskrit, meaning in the user's language, exact citation, save, and optionally open clip. */
export function VerseCard({ verse, label, testID, openLabel, pairId, children, top }: Props) {
  const { state, dispatch, t } = useStore();
  const lang = state.language;
  const saved = state.savedVerses.some((s) => s.verseId === verse.id);
  const tone = HEAD_TONE[verse.source];
  const saveButton = (
    <Pressable
      testID={`${testID}-save`}
      accessibilityRole="button"
      accessibilityLabel={saved ? t('verse.saved') : t('verse.save')}
      accessibilityState={{ selected: saved }}
      onPress={() => dispatch({ type: 'toggleSaveVerse', verseId: verse.id, now: Date.now() })}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: tone, borderRadius: radius.pill, paddingHorizontal: 12, minHeight: 36 }}
    >
      <BookmarkIcon color={tone} filled={saved} />
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: tone }}>{saved ? t('verse.saved') : t('verse.save')}</Text>
    </Pressable>
  );
  return (
    <View testID={testID} style={{ backgroundColor: colors.cream, borderRadius: radius.card, borderTopWidth: 4, borderTopColor: tone, padding: 16, marginBottom: 14, boxShadow: shadow.card }}>
      {top ?? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text style={{ flex: 1, fontFamily: fonts.heading, fontSize: 16, color: tone }}>{label}</Text>
          {saveButton}
        </View>
      )}
      <Text style={{ fontFamily: fonts.sanskrit, fontSize: 18, lineHeight: 30, color: colors.ink, marginVertical: 8 }} testID={`${testID}-sanskrit`}>
        {verse.sanskrit}
      </Text>
      <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.inkSoft }} testID={`${testID}-meaning`}>
        {pick(lang, verse.meaning)}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 10 }}>
        <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: 12, color: colors.muted }} testID={`${testID}-ref`}>
          {fullCitation(verse, lang)}
        </Text>
        {top ? saveButton : null}
      </View>
      {verse.check.status !== 'passed' ? (
        <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.muted }} testID={`${testID}-pending`}>{t('verse.pending')}</Text>
      ) : null}
      {children}
      {openLabel ? (
        <View style={{ marginTop: 12, alignItems: 'flex-start' }}>
          <ListenButton verse={verse} pairId={pairId} label={openLabel} testID={`${testID}-listen`} tone={SOURCE_TONE[verse.source]} />
        </View>
      ) : null}
    </View>
  );
}
