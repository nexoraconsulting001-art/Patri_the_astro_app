import { Link, useRouter, type Href } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Avatar, Body, Button, Screen, Section, styles } from '@/components/ui';
import { CALCULATORS } from '@/data/catalog';
import { pick } from '@/i18n';
import { services } from '@/services';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';

export default function Menu() {
  const { state, dispatch, t } = useStore();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const user = state.user;
  if (!user) return null; // signing out: the layout is about to redirect
  return (
    <Screen testID="screen-menu">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 }}>
        <Avatar name={user.name} size={52} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.heading, fontSize: 18, color: colors.ink }}>{user.name}</Text>
          <Body muted style={{ fontSize: 13 }}>{user.mobile ?? user.email ?? ''}</Body>
        </View>
      </View>
      <View>
        <MenuLink href="/reports" label={t('menu.reports')} testID="menu-reports" />
        <MenuLink href="/saved-verses" label={t('menu.saved')} testID="menu-saved" />
        <MenuLink href="/milan" label={t('menu.milan')} testID="menu-milan" />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink }}>{t('menu.language')}</Text>
          <LanguageToggle />
        </View>
        <MenuLink href="/settings" label={t('menu.settings')} testID="menu-settings" />
        <MenuLink href="/help" label={t('menu.help')} testID="menu-help" />
      </View>
      <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 14 }} />
      <View testID="menu-calculators">
        <Section>{t('menu.calculators')}</Section>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          {CALCULATORS.map((c) => (
            <Link key={c.slug} href={{ pathname: '/calculators/[slug]', params: { slug: c.slug } }} asChild>
              <Pressable testID={`calc-${c.slug}`} accessibilityRole="link" style={{ width: '48%', flexGrow: 1, minHeight: 48, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'center' }}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink }}>{pick(state.language, c.title)}</Text>
              </Pressable>
            </Link>
          ))}
        </View>
      </View>
      <Button
        variant="secondary"
        label={t('menu.signOut')}
        testID="sign-out"
        onPress={async () => {
          setFailed(false);
          try {
            await services.auth.signOut();
          } catch {
            setFailed(true); // still signed in on the server, so do not pretend otherwise
            return;
          }
          await dispatch({ type: 'signOut' });
          router.replace('/sign-in');
        }}
      />
      {failed ? <Text style={styles.error} testID="sign-out-error" accessibilityLiveRegion="polite">{t('account.signOutFailed')}</Text> : null}
    </Screen>
  );
}

function MenuLink({ href, label, testID }: { href: Href; label: string; testID: string }) {
  return (
    <Link href={href} asChild>
      <Pressable testID={testID} accessibilityRole="link" style={{ minHeight: 48, justifyContent: 'center' }}>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink }}>{label}</Text>
      </Pressable>
    </Link>
  );
}
