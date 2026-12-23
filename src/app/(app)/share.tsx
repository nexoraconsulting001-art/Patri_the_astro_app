import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { BubbleIcon } from '@/components/icons';
import { Body, Button, SampleMark } from '@/components/ui';
import { formatCitation } from '@/domain/verseLibrary';
import { pick } from '@/i18n';
import { useDailyGuidance } from '@/hooks/useToday';
import { useStore } from '@/state/AppStore';
import { colors, fonts, MAX_CONTENT_WIDTH, radius, shadow } from '@/theme';

/** WhatsApp share card for today's marg. It carries no kundli or birth details. */
export default function Share() {
  const { state, t } = useStore();
  const router = useRouter();
  const { guidance, now } = useDailyGuidance();
  const [note, setNote] = useState(false);
  if (!guidance) return null;
  const lang = state.language;
  const marg = pick(lang, guidance.aajKaMarg);
  const citations = [formatCitation(guidance.krishna, lang), formatCitation(guidance.ram, lang)];
  const dateLabel = new Date(now).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  const text = `${marg}\n\n${citations.join(' · ')}\n\nPatri`;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/today'));

  return (
    <View testID="screen-share" style={{ flex: 1, backgroundColor: 'rgba(43,29,20,0.45)', justifyContent: 'flex-end' }}>
      <Pressable style={{ flex: 1 }} onPress={close} accessibilityLabel={t('recite.close')} />
      <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '92%', width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 10 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.goldSoft, marginBottom: 14 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 22, color: colors.maroon, flex: 1 }}>{t('share.title')}</Text>
            <Pressable testID="share-close" accessibilityRole="button" accessibilityLabel={t('recite.close')} onPress={close} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 20, color: colors.inkSoft }}>✕</Text>
            </Pressable>
          </View>
          <SampleMark />
          <View testID="share-card" style={{ alignSelf: 'center', width: '82%', backgroundColor: colors.dawn, borderRadius: 18, borderWidth: 1, borderColor: colors.goldSoft, paddingHorizontal: 18, paddingTop: 34, paddingBottom: 22, alignItems: 'center', overflow: 'hidden', boxShadow: shadow.raised }}>
            <View pointerEvents="none" style={{ position: 'absolute', top: 12, left: 12, right: 12, bottom: -40, borderTopLeftRadius: 200, borderTopRightRadius: 200, borderWidth: 1, borderColor: colors.goldSoft }} />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.muted }}>{dateLabel}</Text>
            <Text style={{ fontFamily: fonts.display, fontSize: 24, color: colors.maroon, marginTop: 4 }}>{t('guide.marg')}</Text>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 23, color: colors.ink, marginTop: 6, textAlign: 'center' }} testID="share-marg">{marg}</Text>
            {[guidance.krishna, guidance.ram].map((v) => (
              <View key={v.id} style={{ marginTop: 14, alignItems: 'center' }}>
                <Text style={{ fontFamily: fonts.sanskrit, fontSize: 14, lineHeight: 22, color: v.source === 'gita' ? colors.krishnaBlue : colors.maroon, textAlign: 'center' }}>{v.sanskrit.split('\n')[0]}</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 11, color: colors.muted }} testID={`share-cite-${v.source}`}>{formatCitation(v, lang)}</Text>
              </View>
            ))}
            <Text style={{ fontFamily: fonts.display, fontSize: 16, color: colors.maroon, marginTop: 22 }}>Patri</Text>
          </View>
          <Body muted style={{ marginVertical: 14, textAlign: 'center', fontSize: 13 }} testID="share-privacy">{t('share.privacy')}</Body>
          <Pressable
            testID="share-whatsapp"
            accessibilityRole="button"
            onPress={() => void Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`)}
            style={{ backgroundColor: colors.whatsapp, borderRadius: radius.button, minHeight: 52, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, marginBottom: 12 }}
          >
            <BubbleIcon color="#fff" />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: '#fff' }}>{t('share.whatsapp')}</Text>
          </Pressable>
          <Button variant="secondary" testID="share-image" label={t('share.image')} onPress={() => setNote(true)} />
          {note ? <Body muted testID="share-image-note">{t('share.imageSoon')}</Body> : null}
        </ScrollView>
      </View>
    </View>
  );
}
