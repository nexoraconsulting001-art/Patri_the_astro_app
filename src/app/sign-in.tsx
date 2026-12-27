import { Redirect, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Figure } from '@/components/Figure';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Loading } from '@/components/Loading';
import { Backdrop, Body, Button, styles } from '@/components/ui';
import { ACCOUNTS_ON, APP_NAME, getFeatureFlags } from '@/config/features';
import type { AuthProvider } from '@/domain/types';
import { services } from '@/services';
import { useStore } from '@/state/AppStore';
import { hasCompletedSignup, isSignedIn } from '@/state/model';
import { colors, fonts, MAX_CONTENT_WIDTH, radius, shadow } from '@/theme';

export default function SignIn() {
  const { state, dispatch, hydrated, t } = useStore();
  const flags = getFeatureFlags();
  const { error } = useLocalSearchParams<{ error?: string }>();
  if (!hydrated) return <Loading />;
  if (hasCompletedSignup(state)) return <Redirect href="/today" />;
  if (isSignedIn(state)) return <Redirect href="/birth-details" />;

  const go = async (p: AuthProvider) => {
    const user = await services.auth.signIn(p);
    if (user) dispatch({ type: 'signedIn', user });
  };

  return (
    <View testID="screen-sign-in" style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} bounces={false}>
        <View style={{ flex: 1, minHeight: 360, backgroundColor: colors.dawnDeep, overflow: 'hidden' }}>
          <Backdrop />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' }}>
            <Text style={{ fontFamily: fonts.display, fontSize: 28, color: colors.maroon }} testID="brand">
              {APP_NAME}
            </Text>
            <LanguageToggle />
          </View>
          {/* Placeholder for the painted art: Shri Ram and Shri Krishna together at sunrise */}
          <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 16, paddingBottom: 40 }}>
            <Figure tone={colors.ramGreen} crown="tall" size={140} />
            <Figure tone={colors.krishnaBlue} crown="feather" size={140} />
          </View>
        </View>
        <View style={{ backgroundColor: colors.cream, borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -28, paddingHorizontal: 22, paddingTop: 26, paddingBottom: 24, boxShadow: '0 -8px 24px rgba(94,26,26,0.08)' }}>
          <View style={{ width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' }}>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 38, color: colors.ink, marginBottom: 10 }}>{t('app.tagline')}</Text>
            <Body style={{ marginBottom: 18 }}>{t('app.sub')}</Body>
            {error ? (
              <Text style={[styles.error, { marginBottom: 10 }]} testID="signin-error" accessibilityLiveRegion="polite">
                {t(error === 'cancelled' ? 'signin.cancelled' : 'signin.failed')}
              </Text>
            ) : null}
            {flags.googleSignIn ? (
              <Pressable
                testID="signin-google"
                accessibilityRole="button"
                onPress={() => go('google')}
                style={{ flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', minHeight: 52, borderRadius: radius.button, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.goldSoft, boxShadow: shadow.card, marginBottom: 10 }}
              >
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 20, color: '#4285F4' }} accessibilityElementsHidden>G</Text>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink }}>{t('signin.google')}</Text>
              </Pressable>
            ) : null}
            {flags.phoneOtp ? <Button variant="secondary" label={t('signin.phone')} testID="signin-phone" onPress={() => go('phone')} /> : null}
            {flags.appleSignIn ? <Button variant="secondary" label={t('signin.apple')} testID="signin-apple" onPress={() => go('apple')} /> : null}
            <Body muted style={{ textAlign: 'center', fontSize: 12, marginTop: 6 }}>
              {t('signin.terms')}
            </Body>
            {ACCOUNTS_ON ? null : (
              <Body muted style={{ textAlign: 'center', fontSize: 12, marginTop: 2 }} testID="signin-standin-note">
                {t('signin.standin')}
              </Body>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
