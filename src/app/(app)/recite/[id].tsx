import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { Body, Card, SampleMark, Screen } from '@/components/ui';
import { findVerse } from '@/data/verses';
import { pick } from '@/i18n';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';

/** Full-screen recitation. With no clip yet, it falls back to the verse text (Phase 7 adds clips). */
export default function Recite() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, t } = useStore();
  const verse = findVerse(String(id));
  if (!verse) return <Screen testID="screen-recite"><Body>{t('notFound.title')}</Body></Screen>;
  return (
    <Screen testID="screen-recite">
      <SampleMark />
      <View style={{ alignItems: 'center', marginVertical: 16 }}>
        <Text style={{ fontFamily: fonts.heading, color: colors.gold, fontSize: 16 }} testID="recite-ref">{verse.reference}</Text>
      </View>
      {!verse.clipUrl ? (
        <Body muted style={{ textAlign: 'center', marginBottom: 12 }} testID="recite-no-clip">
          {t('recite.noClip')}
        </Body>
      ) : null}
      <Card style={{ backgroundColor: colors.cardWarm, borderColor: colors.gold }}>
        <Text style={{ fontFamily: fonts.sanskrit, fontSize: 22, lineHeight: 36, color: colors.ink, textAlign: 'center' }} testID="recite-sanskrit">
          {verse.sanskrit}
        </Text>
        <Body style={{ textAlign: 'center', marginTop: 12 }}>{pick(state.language, verse.meaning)}</Body>
      </Card>
    </Screen>
  );
}
