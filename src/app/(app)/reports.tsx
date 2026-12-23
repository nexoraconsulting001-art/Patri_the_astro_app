import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Body, SampleMark, Screen, Title } from '@/components/ui';
import { REPORT_PRODUCTS } from '@/data/catalog';
import { priceForNextReport } from '@/domain/pricing';
import { pick } from '@/i18n';
import { services } from '@/services';
import { useStore } from '@/state/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';

const ICON_BG = [colors.maroon, '#C62828', colors.krishnaBlue, colors.ramGreen, colors.saffron];
const ICON = ['▣', '♡', '⌂', '+', '↗'];

export default function Reports() {
  const { state, t } = useStore();
  const [notice, setNotice] = useState<string | null>(null);
  const price = priceForNextReport(state.reports.length);

  const buy = async (productId: string) => {
    const r = await services.payment.buyReport(productId, price);
    if (!r.ok) setNotice(t('reports.notYet'));
  };

  return (
    <Screen testID="screen-reports">
      <SampleMark />
      <Title>{t('reports.title')}</Title>
      <View style={{ backgroundColor: colors.amberSoft, borderRadius: radius.card, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 30, color: colors.maroon }} testID="reports-price">
          ₹{price}
        </Text>
        <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.ink }}>
          <Text style={{ fontFamily: fonts.bodyBold }}>{t('reports.first')}</Text> {t('reports.after')}
        </Text>
      </View>
      {notice ? (
        <Body testID="reports-notice" style={{ color: colors.maroonDeep, marginBottom: 8 }}>
          {notice}
        </Body>
      ) : null}
      {REPORT_PRODUCTS.map((p, i) => (
        <Pressable
          key={p.id}
          testID={`buy-${p.id}`}
          accessibilityRole="button"
          accessibilityLabel={`${pick(state.language, p.title)} · ${t('reports.buy', { price })}`}
          onPress={() => buy(p.id)}
          style={{ backgroundColor: colors.cream, borderRadius: radius.card, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 14, boxShadow: shadow.card }}
        >
          <View testID={`report-${p.id}`} style={{ width: 50, height: 50, borderRadius: 12, backgroundColor: ICON_BG[i % ICON_BG.length], alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 22, color: '#fff' }} accessibilityElementsHidden>{ICON[i % ICON.length]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.heading, fontSize: 16, color: colors.ink }}>{pick(state.language, p.title)}</Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 2 }}>{pick(state.language, p.blurb)}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.maroon }}>₹{price}</Text>
            {price < 79 ? <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.muted, textDecorationLine: 'line-through' }}>₹79</Text> : null}
          </View>
        </Pressable>
      ))}
      <Body muted style={{ fontSize: 13 }}>{t('reports.footer')}</Body>
    </Screen>
  );
}
