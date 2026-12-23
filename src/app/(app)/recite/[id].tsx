import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SampleMark } from '@/components/ui';
import { Figure } from '@/components/Figure';
import { BookmarkIcon } from '@/components/icons';
import { findVerse } from '@/data/verses';
import type { Language, Verse } from '@/domain/types';
import { formatCitation } from '@/domain/verseLibrary';
import { useStore } from '@/state/AppStore';
import { colors, fonts, MAX_CONTENT_WIDTH, radius } from '@/theme';

const TONE = { ramayana: colors.ramGreen, gita: '#3B57B0' } as const;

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

  const circle = { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.10)', alignItems: 'center' as const, justifyContent: 'center' as const };

  return (
    <View testID="screen-recite" style={{ flex: 1, backgroundColor: NIGHT }}>
      <ScrollView contentContainerStyle={{ padding: 16, alignItems: 'center' }}>
        <View style={{ width: '100%', maxWidth: MAX_CONTENT_WIDTH }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Pressable testID="recite-close" accessibilityRole="button" accessibilityLabel={t('recite.close')} onPress={close} style={circle}>
              <Text style={{ color: '#fff', fontSize: 20 }}>✕</Text>
            </Pressable>
            {pairList.length > 1 ? (
              <View style={{ flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.10)', borderRadius: 999, padding: 4 }} accessibilityLabel={t('recite.whose')}>
                {pairList.map((v) => {
                  const on = v.id === verse.id;
                  return (
                    <Pressable
                      key={v.id}
                      testID={`recite-who-${v.source}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      onPress={() => setShownId(v.id)}
                      style={{ paddingHorizontal: 14, minHeight: 36, borderRadius: 18, justifyContent: 'center', backgroundColor: on ? colors.cream : 'transparent' }}
                    >
                      <Text style={{ fontFamily: fonts.bodyBold, color: on ? NIGHT : '#fff' }}>{name(v)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <Text style={{ fontFamily: fonts.display, fontSize: 20, color: GOLD }}>{name(verse)}</Text>
            )}
            <Pressable testID="recite-share" accessibilityRole="button" accessibilityLabel={t('share.title')} onPress={() => router.push('/share')} style={circle}>
              <Text style={{ color: '#fff', fontSize: 18 }}>⇪</Text>
            </Pressable>
          </View>

          <View style={{ alignItems: 'center', marginTop: 14 }}>
            <View style={{ borderWidth: 1, borderColor: 'rgba(226,194,122,0.5)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: 'rgba(0,0,0,0.25)' }}>
              <Text style={{ fontFamily: fonts.bodyBold, color: '#fff', fontSize: 13 }} testID="recite-ref">{formatCitation(verse, state.language)}</Text>
            </View>
            <View style={{ marginTop: 14, alignItems: 'center', justifyContent: 'flex-end' }}>
              <View style={{ position: 'absolute', top: 40, width: 260, height: 260, borderRadius: 130, backgroundColor: HALO[verse.source], opacity: 0.12 }} />
              <Figure tone={TONE[verse.source]} crown={verse.source === 'ramayana' ? 'tall' : 'feather'} size={240} />
            </View>
            <View style={{ position: 'absolute', top: 2, right: 0 }}><SampleMark /></View>
          </View>

          <Text style={{ fontFamily: fonts.bodyBold, color: colors.amber, fontSize: 12, marginTop: 16 }}>{t('recite.recitation')}</Text>
          <Text style={{ fontFamily: fonts.sanskrit, fontSize: 21, lineHeight: 34, color: '#fff', marginTop: 4 }} testID="recite-sanskrit">
            {verse.sanskrit}
          </Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 23, color: 'rgba(255,255,255,0.82)', marginTop: 10 }} testID="recite-meaning">
            {verse.meaning[meaningLang]}
          </Text>
          {!verse.clipUrl ? (
            <Text style={{ fontFamily: fonts.body, color: colors.goldSoft, fontSize: 12, marginTop: 8 }} testID="recite-no-clip">{t('recite.noClip')}</Text>
          ) : null}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 16 }}>
            <Text style={{ fontFamily: fonts.body, fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>{t('recite.meaningIn')}</Text>
            <Pill label="हिंदी" on={meaningLang === 'hi'} onPress={() => setMeaningLang('hi')} testID="recite-meaning-hi" />
            <Pill label="English" on={meaningLang === 'en'} onPress={() => setMeaningLang('en')} testID="recite-meaning-en" />
            <View style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(226,194,122,0.6)', borderRadius: 999, paddingHorizontal: 12, minHeight: 40, justifyContent: 'center' }}>
              <Text style={{ fontFamily: fonts.body, color: 'rgba(255,255,255,0.75)', fontSize: 12 }}>{t('recite.more')}</Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 }}>
            <Pressable
              testID="recite-play"
              accessibilityRole="button"
              accessibilityLabel={playing ? t('recite.pause') : t('recite.play')}
              accessibilityState={{ selected: playing }}
              onPress={() => setPlaying(!playing)}
              style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.amber, alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 18px rgba(242,169,0,0.45)' }}
            >
              <Text style={{ fontSize: 18, color: NIGHT, fontFamily: fonts.bodyBold }}>{playing ? '❚❚' : '▶'}</Text>
            </Pressable>
            <View style={{ flex: 1 }}>
              <View style={{ height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)' }}>
                <View style={{ width: playing ? '15%' : '0%', height: 3, borderRadius: 2, backgroundColor: colors.amber }} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                <Text style={{ fontFamily: fonts.body, fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>0:00</Text>
                <Pressable testID="recite-repeat" accessibilityRole="button" onPress={() => setPlaying(true)}>
                  <Text style={{ fontFamily: fonts.body, fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>{t('recite.repeat')}</Text>
                </Pressable>
              </View>
            </View>
            <Pressable
              testID="recite-save"
              accessibilityRole="button"
              accessibilityState={{ selected: saved }}
              onPress={() => dispatch({ type: 'toggleSaveVerse', verseId: verse.id, now: Date.now() })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#fff', borderRadius: 999, paddingHorizontal: 14, minHeight: 44 }}
            >
              <BookmarkIcon color="#fff" filled={saved} bg={NIGHT} />
              <Text style={{ fontFamily: fonts.bodyBold, color: '#fff' }}>{saved ? t('verse.saved') : t('verse.save')}</Text>
            </Pressable>
          </View>
          <Text style={{ fontFamily: fonts.body, color: 'rgba(255,255,255,0.6)', fontSize: 11, textAlign: 'center', marginTop: 16 }} testID="recite-note">{t('recite.note')}</Text>
        </View>
      </ScrollView>
    </View>
  );
}
