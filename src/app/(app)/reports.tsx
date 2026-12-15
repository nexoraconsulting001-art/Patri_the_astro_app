import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Body, Button, Card, Heading, SampleMark, Screen, Title } from '@/components/ui';
import { REPORT_PRODUCTS } from '@/data/catalog';
import { priceForNextReport } from '@/domain/pricing';
import { pick } from '@/i18n';
import { services } from '@/services';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';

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
      <Card style={{ backgroundColor: colors.cardWarm, borderColor: colors.gold }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 40, color: colors.maroon }} testID="reports-price">
          ₹{price}
        </Text>
        <Body>{t('reports.first')}</Body>
        <Body muted>{t('reports.after')}</Body>
      </Card>
      {notice ? (
        <Body testID="reports-notice" style={{ color: colors.maroonDeep, marginBottom: 8 }}>
          {notice}
        </Body>
      ) : null}
      {REPORT_PRODUCTS.map((p) => (
        <Card key={p.id} testID={`report-${p.id}`}>
          <Heading>{pick(state.language, p.title)}</Heading>
          <Body muted>{pick(state.language, p.blurb)}</Body>
          <View style={{ marginTop: 6 }}>
            <Button label={t('reports.buy', { price })} onPress={() => buy(p.id)} testID={`buy-${p.id}`} />
          </View>
        </Card>
      ))}
      <Body muted style={{ fontSize: 13 }}>{t('reports.footer')}</Body>
    </Screen>
  );
}
