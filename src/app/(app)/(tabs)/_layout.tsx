import { Link, Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useStore } from '@/state/AppStore';
import { colors, fonts, MAX_CONTENT_WIDTH, shadow } from '@/theme';
import { APP_NAME } from '@/config/features';
import { BubbleIcon, DiyaIcon, KundliIcon, MenuIcon, PeopleIcon, RingsIcon, SunIcon } from '@/components/icons';

const ICONS: Record<string, (p: { color: string }) => React.ReactNode> = {
  today: ({ color }) => <SunIcon color={color} />,
  kundli: ({ color }) => <KundliIcon color={color} />,
  milan: ({ color }) => <RingsIcon color={color} />,
  family: ({ color }) => <PeopleIcon color={color} />,
};

/**
 * Floating rounded bottom menu from the mockups: four line icons and a raised
 * maroon Samvad button with a diya in the centre.
 */
function FloatingTabBar({ state, descriptors, navigateToTab, insets }: BottomTabBarProps) {
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: Math.max(insets.bottom, 10), paddingHorizontal: 10, alignItems: 'center' }}
    >
      <View
        accessibilityRole="tablist"
        style={{
          width: '100%',
          maxWidth: MAX_CONTENT_WIDTH,
          flexDirection: 'row',
          alignItems: 'flex-end',
          backgroundColor: colors.cream,
          borderRadius: 26,
          paddingTop: 8,
          paddingBottom: 8,
          boxShadow: shadow.raised,
        }}
      >
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          const label = String(descriptors[route.key]?.options.title ?? route.name);
          const color = focused ? colors.maroon : colors.inkSoft;
          const centre = route.name === 'samvad';
          return (
            <Pressable
              key={route.key}
              testID={`tab-${route.name}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => navigateToTab(route.key)}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', minHeight: 48 }}
            >
              {centre ? (
                <View
                  style={{
                    width: 62,
                    height: 62,
                    borderRadius: 31,
                    marginTop: -34,
                    backgroundColor: colors.maroon,
                    borderWidth: 4,
                    borderColor: colors.glow,
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 0 0 4px rgba(242,169,0,0.18), 0 8px 20px rgba(94,26,26,0.30)',
                  }}
                >
                  <DiyaIcon size={28} />
                </View>
              ) : (
                ICONS[route.name]?.({ color })
              )}
              <Text
                numberOfLines={2}
                style={{ marginTop: 4, fontFamily: fonts.bodyBold, fontSize: 11, lineHeight: 13, textAlign: 'center', color }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function HeaderLeft() {
  const { t } = useStore();
  return (
    <Link href="/menu" asChild>
      <Pressable testID="open-menu" accessibilityRole="button" accessibilityLabel={t('menu.title')} style={{ marginLeft: 16, padding: 6 }}>
        <MenuIcon />
      </Pressable>
    </Link>
  );
}

function HeaderRight() {
  const { state, t } = useStore();
  const n = state.bank?.balance ?? 0;
  return (
    <View
      testID="bank-pill"
      accessibilityLabel={`${t('bank.label')}: ${n}`}
      style={{ marginRight: 16, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.cream, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, borderWidth: 1, borderColor: colors.goldSoft }}
    >
      <BubbleIcon />
      <Text style={{ fontFamily: fonts.bodyBold, color: colors.maroonDeep, fontSize: 15 }} testID="bank-pill-count">
        {n}
      </Text>
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useStore();
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: colors.dawn },
        headerShadowVisible: false,
        headerTitleAlign: 'center',
        headerTitle: APP_NAME,
        headerTitleStyle: { fontFamily: fonts.display, color: colors.maroon, fontSize: 26 },
        headerLeft: () => <HeaderLeft />,
        headerRight: () => <HeaderRight />,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      {/* Bottom menu as in the approved mockup: Aaj ka Rashifal, Kundli, Samvad (centre), Milan, Family. */}
      <Tabs.Screen name="today" options={{ title: t('tab.today') }} />
      <Tabs.Screen name="kundli" options={{ title: t('tab.kundli') }} />
      <Tabs.Screen name="samvad" options={{ title: t('tab.samvad') }} />
      <Tabs.Screen name="milan" options={{ title: t('tab.milan') }} />
      <Tabs.Screen name="family" options={{ title: t('tab.family') }} />
    </Tabs>
  );
}
