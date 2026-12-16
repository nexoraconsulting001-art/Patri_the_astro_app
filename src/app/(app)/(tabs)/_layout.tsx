import { Link, Tabs } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';
import { APP_NAME } from '@/config/features';

function TabGlyph({ glyph, focused }: { glyph: string; focused: boolean }) {
  return <Text style={{ fontSize: 18, color: focused ? colors.maroon : colors.gold }}>{glyph}</Text>;
}

function HeaderRight() {
  const { state, t } = useStore();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginRight: 12 }}>
      <View
        testID="bank-pill"
        accessibilityLabel={`${t('bank.label')}: ${state.bank?.balance ?? 0}`}
        style={{ backgroundColor: colors.glow, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, borderWidth: 1, borderColor: colors.amber }}
      >
        <Text style={{ fontFamily: fonts.bodyBold, color: colors.maroonDeep }} testID="bank-pill-count">
          {state.bank?.balance ?? 0}
        </Text>
      </View>
      <Link href="/menu" asChild>
        <Pressable testID="open-menu" accessibilityRole="button" accessibilityLabel={t('menu.title')}>
          <Text style={{ fontSize: 24, color: colors.maroon }}>☰</Text>
        </Pressable>
      </Link>
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useStore();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTitle: APP_NAME,
        headerTitleStyle: { fontFamily: fonts.display, color: colors.maroon, fontSize: 24 },
        headerRight: () => <HeaderRight />,
        tabBarActiveTintColor: colors.maroon,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.cardWarm, borderTopColor: colors.line },
        tabBarLabelStyle: { fontFamily: fonts.bodyBold, fontSize: 12 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      {/* Bottom menu as in the approved mockup: Today, Kundli, Samvad (centre), Milan, Family. */}
      <Tabs.Screen name="today" options={{ title: t('tab.today'), tabBarButtonTestID: 'tab-today', tabBarIcon: ({ focused }) => <TabGlyph glyph="☀" focused={focused} /> }} />
      <Tabs.Screen name="kundli" options={{ title: t('tab.kundli'), tabBarButtonTestID: 'tab-kundli', tabBarIcon: ({ focused }) => <TabGlyph glyph="◇" focused={focused} /> }} />
      <Tabs.Screen name="samvad" options={{ title: t('tab.samvad'), tabBarButtonTestID: 'tab-samvad', tabBarIcon: ({ focused }) => <TabGlyph glyph="ॐ" focused={focused} /> }} />
      <Tabs.Screen name="milan" options={{ title: t('tab.milan'), tabBarButtonTestID: 'tab-milan', tabBarIcon: ({ focused }) => <TabGlyph glyph="♡" focused={focused} /> }} />
      <Tabs.Screen name="family" options={{ title: t('tab.family'), tabBarButtonTestID: 'tab-family', tabBarIcon: ({ focused }) => <TabGlyph glyph="❀" focused={focused} /> }} />
    </Tabs>
  );
}
