import { useRouter } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Body, Button, Card, Heading, NavRow, Screen } from '@/components/ui';
import { APP_NAME } from '@/config/features';
import { CALCULATORS } from '@/data/catalog';
import { pick } from '@/i18n';
import { services } from '@/services';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';

export default function Menu() {
  const { state, dispatch, t } = useStore();
  const router = useRouter();
  const user = state.user!;
  return (
    <Screen testID="screen-menu">
      <Text style={{ fontFamily: fonts.display, fontSize: 30, color: colors.maroon }}>{APP_NAME}</Text>
      <Card>
        <Heading>{user.name}</Heading>
        <Body muted>{user.mobile ?? user.email ?? ''}</Body>
      </Card>
      <Card>
        <NavRow href="/reports" label={t('menu.reports')} testID="menu-reports" />
        <NavRow href="/saved-verses" label={t('menu.saved')} testID="menu-saved" />
        <NavRow href="/milan" label={t('menu.milan')} testID="menu-milan" />
        <NavRow href="/settings" label={t('menu.settings')} testID="menu-settings" />
        <NavRow href="/help" label={t('menu.help')} testID="menu-help" />
        <View style={{ paddingTop: 12 }}>
          <Body muted style={{ marginBottom: 6 }}>{t('menu.language')}</Body>
          <LanguageToggle />
        </View>
      </Card>
      <Card testID="menu-calculators">
        <Heading>{t('menu.calculators')}</Heading>
        {CALCULATORS.map((c) => (
          <NavRow key={c.slug} href={{ pathname: '/calculators/[slug]', params: { slug: c.slug } }} label={pick(state.language, c.title)} testID={`calc-${c.slug}`} />
        ))}
      </Card>
      <Button
        variant="secondary"
        label={t('menu.signOut')}
        testID="sign-out"
        onPress={async () => {
          await services.auth.signOut();
          dispatch({ type: 'signOut' });
          router.replace('/sign-in');
        }}
      />
    </Screen>
  );
}
