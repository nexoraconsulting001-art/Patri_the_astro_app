import React from 'react';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Body, Card, Heading, Screen, Title } from '@/components/ui';
import { getFeatureFlags } from '@/config/features';
import { useStore } from '@/state/AppStore';

export default function Settings() {
  const { t } = useStore();
  const f = getFeatureFlags();
  const on = [f.googleSignIn && 'Google', f.phoneOtp && 'Phone OTP', f.appleSignIn && 'Apple'].filter(Boolean).join(', ');
  return (
    <Screen testID="screen-settings">
      <Title>{t('settings.title')}</Title>
      <Card>
        <Heading>{t('settings.language')}</Heading>
        <LanguageToggle />
      </Card>
      <Card>
        <Heading>{t('settings.features')}</Heading>
        <Body testID="settings-signin-options">{on}</Body>
      </Card>
    </Screen>
  );
}
