import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Platform, Text } from 'react-native';
import { ConfirmButton } from '@/components/ConfirmButton';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Body, Button, Card, Heading, Screen, styles, Title } from '@/components/ui';
import { ACCOUNTS_ON, ENGINE_URL, getFeatureFlags } from '@/config/features';
import { callAccount } from '@/services/account';
import { useStore } from '@/state/AppStore';

export default function Settings() {
  const { dispatch, t } = useStore();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const deleteAccount = async () => {
    setFailed(false);
    const r = await callAccount({ method: 'DELETE', path: '/account' });
    if (!r.ok && r.reason !== 'signedOut') return setFailed(true);
    await dispatch({ type: 'signOut' });
    router.replace('/sign-in');
  };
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
      {ACCOUNTS_ON ? (
        <Card testID="settings-account">
          <Heading>{t('account.title')}</Heading>
          <Body muted style={{ marginBottom: 12 }}>{t('account.about')}</Body>
          {Platform.OS === 'web' ? (
            <Button variant="secondary" label={t('account.download')} testID="account-download" onPress={() => window.location.assign(`${ENGINE_URL}/account/export`)} />
          ) : null}
          <ConfirmButton
            label={t('account.delete')}
            question={t('account.deleteAsk')}
            confirmLabel={t('account.deleteYes')}
            testID="account-delete"
            onConfirm={deleteAccount}
          />
          {failed ? <Text style={styles.error} testID="account-error" accessibilityLiveRegion="polite">{t('account.notSaved')}</Text> : null}
        </Card>
      ) : null}
    </Screen>
  );
}
