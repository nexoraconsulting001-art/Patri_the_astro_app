import { Redirect, Stack } from 'expo-router';
import { Text, View } from 'react-native';
import { Loading } from '@/components/Loading';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';

/** Every screen in this group needs a signed-in user with birth details (test P1-02). */
export default function AppLayout() {
  const { state, hydrated, saveFailed, t } = useStore();
  if (!hydrated) return <Loading />;
  if (!state.user) return <Redirect href="/sign-in" />;
  if (state.profiles.length === 0) return <Redirect href="/birth-details" />;
  return (
    <View style={{ flex: 1 }}>
    {saveFailed ? (
      <View style={{ backgroundColor: colors.maroon, padding: 10 }} testID="save-failed" accessibilityLiveRegion="polite">
        <Text style={{ color: '#fff', textAlign: 'center', fontFamily: fonts.bodyBold }}>{t('account.saveFailed')}</Text>
      </View>
    ) : null}
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.dawn },
        headerShadowVisible: false,
        headerTintColor: colors.maroon,
        headerTitleStyle: { fontFamily: fonts.heading },
        headerBackTitle: t('common.back'),
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="menu" options={{ title: t('menu.title') }} />
      <Stack.Screen name="reports" options={{ title: t('reports.title') }} />
      <Stack.Screen name="saved-verses" options={{ title: t('saved.title') }} />
      <Stack.Screen name="settings" options={{ title: t('settings.title') }} />
      <Stack.Screen name="help" options={{ title: t('help.title') }} />
      <Stack.Screen name="family-add" options={{ title: t('family.addTitle') }} />
      <Stack.Screen name="family-edit/[id]" options={{ title: t('family.editTitle') }} />
      <Stack.Screen name="recite/[id]" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      <Stack.Screen name="share" options={{ headerShown: false, presentation: 'transparentModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } }} />
      <Stack.Screen name="calculators/[slug]" options={{ title: t('calc.title') }} />
    </Stack>
    </View>
  );
}
