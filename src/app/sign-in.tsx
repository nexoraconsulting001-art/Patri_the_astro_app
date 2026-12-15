import { Redirect } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Loading } from '@/components/Loading';
import { Body, Button, Card, Screen } from '@/components/ui';
import { APP_NAME, getFeatureFlags } from '@/config/features';
import type { AuthProvider } from '@/domain/types';
import { services } from '@/services';
import { useStore } from '@/state/AppStore';
import { hasCompletedSignup, isSignedIn } from '@/state/model';
import { colors, fonts } from '@/theme';

export default function SignIn() {
  const { state, dispatch, hydrated, t } = useStore();
  const flags = getFeatureFlags();
  if (!hydrated) return <Loading />;
  if (hasCompletedSignup(state)) return <Redirect href="/today" />;
  if (isSignedIn(state)) return <Redirect href="/birth-details" />;

  const go = async (p: AuthProvider) => {
    const user = await services.auth.signIn(p);
    dispatch({ type: 'signedIn', user });
  };

  return (
    <Screen testID="screen-sign-in">
      <View style={{ alignItems: 'center', marginTop: 24, marginBottom: 20 }}>
        <View style={{ width: 120, height: 120, borderRadius: 60, borderWidth: 1, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 92, height: 92, borderRadius: 46, borderWidth: 1, borderColor: colors.goldSoft }} />
        </View>
        <Text style={{ fontFamily: fonts.display, fontSize: 44, color: colors.maroon, marginTop: 12 }} testID="brand">
          {APP_NAME}
        </Text>
      </View>
      <View style={{ alignItems: 'center', marginBottom: 16 }}>
        <LanguageToggle />
      </View>
      <Card>
        <Text style={{ fontFamily: fonts.heading, fontSize: 22, color: colors.ink, marginBottom: 6 }}>{t('app.tagline')}</Text>
        <Body muted>{t('app.sub')}</Body>
      </Card>
      {flags.googleSignIn ? <Button label={t('signin.google')} testID="signin-google" onPress={() => go('google')} /> : null}
      {flags.phoneOtp ? <Button variant="secondary" label={t('signin.phone')} testID="signin-phone" onPress={() => go('phone')} /> : null}
      {flags.appleSignIn ? <Button variant="secondary" label={t('signin.apple')} testID="signin-apple" onPress={() => go('apple')} /> : null}
      <Body muted style={{ textAlign: 'center', fontSize: 13, marginTop: 8 }}>
        {t('signin.terms')}
      </Body>
      <Body muted style={{ textAlign: 'center', fontSize: 12, marginTop: 4 }} testID="signin-standin-note">
        {t('signin.standin')}
      </Body>
    </Screen>
  );
}
