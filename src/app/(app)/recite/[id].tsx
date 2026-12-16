import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SampleMark } from '@/components/ui';
import { findVerse } from '@/data/verses';
import type { Language, Verse } from '@/domain/types';
import { formatCitation } from '@/domain/verseLibrary';
import { useStore } from '@/state/AppStore';
import { colors, fonts, MAX_CONTENT_WIDTH, radius } from '@/theme';

const NIGHT = '#1B1430';
const GOLD = '#E2C27A';
const HALO = { ramayana: '#E9B872', gita: '#9FB3E8' } as const;

function Pill({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={{ borderWidth: 1, borderColor: GOLD, backgroundColor: on ? GOLD : 'transparent', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, minHeight: 40, justifyContent: 'center' }}
    >
      <Text style={{ fontFamily: fonts.bodyBold, color: on ? NIGHT : colors.bg }}>{label}</Text>
    </Pressable>
  );
}

/** Stand-in for the painted figure: a gold hairline arch with a halo, as in the mockup. */
function Figure({ verse }: { verse: Verse }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignItems: 'center', marginVertical: 12 }}>
      <View style={{ width: 170, height: 210, borderTopLeftRadius: 85, borderTopRightRadius: 85, borderWidth: 1, borderColor: GOLD, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 96, height: 96, borderRadius: 48, borderWidth: 1, borderColor: HALO[verse.source], opacity: 0.9 }} />
        <View style={{ width: 54, height: 70, marginTop: -40, borderTopLeftRadius: 27, borderTopRightRadius: 27, borderWidth: 1, borderColor: GOLD }} />
      </View>
    </View>
  );
}

/** Full-screen verse clip view. Recited in Sanskrit; the meaning shows in the chosen language. Until clips exist it shows the text. */
export default function Recite() {
  const { id, pair } = useLocalSearchParams<{ id: string; pair?: string }>();
  const router = useRouter();
  const { state, dispatch, t } = useStore();
  const first = findVerse(String(id));
  const second = pair ? findVerse(String(pair)) : undefined;
  const [shownId, setShownId] = useState(String(id));
  const [meaningLang, setMeaningLang] = useState<Language>(state.language);
  const [playing, setPlaying] = useState(false);
  const verse = (shownId === second?.id ? second : first) ?? first;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/today'));

  if (!verse) {
    return (
      <View testID="screen-recite" style={{ flex: 1, backgroundColor: NIGHT, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.bg, fontFamily: fonts.body }}>{t('notFound.title')}</Text>
      </View>
    );
  }
  const pairList = [first, second].filter((v): v is Verse => !!v);
  const saved = state.savedVerses.some((s) => s.verseId === verse.id);
  const name = (v: Verse) => (v.source === 'ramayana' ? t('guide.ram') : t('guide.krishna'));

  return (
    <View testID="screen-recite" style={{ flex: 1, backgroundColor: NIGHT }}>
      <ScrollView contentContainerStyle={{ padding: 16, alignItems: 'center' }}>
        <View style={{ width: '100%', maxWidth: MAX_CONTENT_WIDTH }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Pressable testID="recite-close" accessibilityRole="button" accessibilityLabel={t('recite.close')} onPress={close} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: colors.bg, fontSize: 24 }}>✕</Text>
            </Pressable>
            <SampleMark />
          </View>

          {pairList.length > 1 ? (
            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }} accessibilityLabel={t('recite.whose')}>
              {pairList.map((v) => (
                <Pill key={v.id} label={name(v)} on={v.id === verse.id} onPress={() => setShownId(v.id)} testID={`recite-who-${v.source}`} />
              ))}
            </View>
          ) : (
            <Text style={{ fontFamily: fonts.display, fontSize: 22, color: GOLD, textAlign: 'center' }}>{name(verse)}</Text>
          )}

          <Figure verse={verse} />
          <Text style={{ fontFamily: fonts.heading, color: GOLD, fontSize: 16, textAlign: 'center' }} testID="recite-ref">{formatCitation(verse, state.language)}</Text>
          <Text style={{ fontFamily: fonts.bodyBold, color: colors.goldSoft, fontSize: 12, letterSpacing: 1.5, textAlign: 'center', marginTop: 10, textTransform: 'uppercase' }}>{t('recite.recitation')}</Text>
          <Text style={{ fontFamily: fonts.sanskrit, fontSize: 22, lineHeight: 36, color: colors.bg, textAlign: 'center', marginTop: 6 }} testID="recite-sanskrit">
            {verse.sanskrit}
          </Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: GOLD, textAlign: 'center', marginTop: 12 }} testID="recite-meaning">
            {verse.meaning[meaningLang]}
          </Text>

          {!verse.clipUrl ? (
            <Text style={{ fontFamily: fonts.body, color: colors.goldSoft, textAlign: 'center', marginTop: 12 }} testID="recite-no-clip">{t('recite.noClip')}</Text>
          ) : null}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', alignItems: 'center', marginTop: 16 }}>
            <Text style={{ fontFamily: fonts.body, color: colors.goldSoft }}>{t('recite.meaningIn')}</Text>
            <Pill label="हिंदी" on={meaningLang === 'hi'} onPress={() => setMeaningLang('hi')} testID="recite-meaning-hi" />
            <Pill label="English" on={meaningLang === 'en'} onPress={() => setMeaningLang('en')} testID="recite-meaning-en" />
            <Text style={{ fontFamily: fonts.body, color: colors.goldSoft, fontSize: 12 }}>{t('recite.more')}</Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 16 }}>
            <Pill label={`${playing ? '❚❚' : '▶'} ${playing ? t('recite.pause') : t('recite.play')}`} on={playing} onPress={() => setPlaying(!playing)} testID="recite-play" />
            <Pill label={t('recite.repeat')} on={false} onPress={() => setPlaying(true)} testID="recite-repeat" />
            <Pill
              label={saved ? `★ ${t('verse.saved')}` : `☆ ${t('verse.save')}`}
              on={saved}
              onPress={() => dispatch({ type: 'toggleSaveVerse', verseId: verse.id, now: Date.now() })}
              testID="recite-save"
            />
          </View>
          <Text style={{ fontFamily: fonts.body, color: colors.goldSoft, fontSize: 12, textAlign: 'center', marginTop: 16 }} testID="recite-note">{t('recite.note')}</Text>
        </View>
      </ScrollView>
    </View>
  );
}
