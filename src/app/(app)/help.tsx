import React from 'react';
import { Body, Card, Screen, Title } from '@/components/ui';
import { useStore } from '@/state/AppStore';

export default function Help() {
  const { t } = useStore();
  return (
    <Screen testID="screen-help">
      <Title>{t('help.title')}</Title>
      <Card>
        <Body>{t('help.body')}</Body>
      </Card>
    </Screen>
  );
}
