import { Redirect, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text } from 'react-native';
import { Button, Field, Screen, styles, Title } from '@/components/ui';
import { ACCOUNTS_ON, getFeatureFlags } from '@/config/features';
import { callAccount } from '@/services/account';
import { useStore } from '@/state/AppStore';

/** Phone sign-in: number, then the six-digit code. Hidden at launch (EXPO_PUBLIC_ENABLE_PHONE_OTP). */
export default function SignInPhone() {
  const { t, reload } = useStore();
  const router = useRouter();
  const [mobile, setMobile] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  if (!ACCOUNTS_ON || !getFeatureFlags().phoneOtp) return <Redirect href="/sign-in" />;

  const post = async (path: string, body: unknown, failed: string) => {
    setBusy(true);
    setError(undefined);
    const r = await callAccount({ method: 'POST', path, body });
    setBusy(false);
    if (!r.ok) setError(t(r.reason === 'offline' ? 'phone.unavailable' : failed));
    return r.ok;
  };
  const send = async () => {
    if (await post('/auth/phone/start', { mobile }, 'phone.notSent')) setSent(true);
  };
  const verify = async () => {
    if (await post('/auth/phone/verify', { mobile, code: code.trim() }, 'phone.wrongCode')) {
      await reload();
      router.replace('/');
    }
  };

  return (
    <Screen testID="screen-sign-in-phone">
      <Title>{t('signin.phone')}</Title>
      <Field label={t('birth.mobile')} testID="phone-mobile" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" placeholder="+91 98765 43210" editable={!sent} />
      {sent ? <Field label={t('phone.code')} testID="phone-code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" /> : null}
      {error ? <Text style={styles.error} testID="phone-error" accessibilityLiveRegion="polite">{error}</Text> : null}
      <Button label={t(sent ? 'phone.verify' : 'phone.send')} testID="phone-submit" disabled={busy} onPress={sent ? verify : send} />
    </Screen>
  );
}
