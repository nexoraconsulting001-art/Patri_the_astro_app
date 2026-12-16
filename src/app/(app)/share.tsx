import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Body, Button, SampleMark, Screen } from '@/components/ui';
import { formatCitation } from '@/domain/verseLibrary';
import { pick } from '@/i18n';
import { useDailyGuidance } from '@/hooks/useToday';
import { useStore } from '@/state/AppStore';
import { colors, fonts, radius } from '@/theme';

/** WhatsApp share card for today's marg. It carries no kundli or birth details. */
export default function Share() {
  const { state, t } = useStore();
  const { guidance, now } = useDailyGuidance();
  const [note, setNote] = useState(false);
  if (!guidance) return null;
  const lang = state.language;
  const marg = pick(lang, guidance.aajKaMarg);
  const citations = [formatCitation(guidance.krishna, lang), formatCitation(guidance.ram, lang)];
  const dateLabel = new Date(now).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  const text = `${marg}\n\n${citations.join(' · ')}\n\nPatri`;

  return (
    <Screen testID="screen-share">
      <SampleMark />
      <View testID="share-card" style={{ backgroundColor: colors.maroon, borderRadius: radius.card, padding: 20, borderWidth: 1, borderColor: colors.gold }}>
        <Text style={{ fontFamily: fonts.body, color: colors.goldSoft }}>{dateLabel}</Text>
        <Text style={{ fontFamily: fonts.display, fontSize: 24, color: colors.glow, marginTop: 8 }}>{t('guide.marg')}</Text>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 18, lineHeight: 26, color: colors.bg, marginTop: 6 }} testID="share-marg">{marg}</Text>
        {[guidance.krishna, guidance.ram].map((v) => (
          <View key={v.id} style={{ marginTop: 14 }}>
            <Text style={{ fontFamily: fonts.sanskrit, fontSize: 15, lineHeight: 24, color: colors.bg }}>{v.sanskrit.split('\n')[0]}</Text>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.goldSoft }} testID={`share-cite-${v.source}`}>{formatCitation(v, lang)}</Text>
          </View>
        ))}
        <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.glow, marginTop: 16, textAlign: 'right' }}>Patri</Text>
      </View>
      <Body muted style={{ marginVertical: 10 }} testID="share-privacy">{t('share.privacy')}</Body>
      <Button testID="share-whatsapp" label={t('share.whatsapp')} onPress={() => void Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`)} />
      <Button variant="secondary" testID="share-image" label={t('share.image')} onPress={() => setNote(true)} />
      {note ? <Body muted testID="share-image-note">{t('share.imageSoon')}</Body> : null}
    </Screen>
  );
}
