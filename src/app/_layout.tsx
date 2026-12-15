import { Eczar_600SemiBold } from '@expo-google-fonts/eczar';
import { Mukta_400Regular, Mukta_700Bold } from '@expo-google-fonts/mukta';
import { RozhaOne_400Regular } from '@expo-google-fonts/rozha-one';
import { TiroDevanagariSanskrit_400Regular } from '@expo-google-fonts/tiro-devanagari-sanskrit';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppStoreProvider } from '@/state/AppStore';
import { colors } from '@/theme';

export default function RootLayout() {
  // Fonts load in the background; text falls back to system fonts until they arrive.
  useFonts({ RozhaOne_400Regular, Eczar_600SemiBold, Mukta_400Regular, Mukta_700Bold, TiroDevanagariSanskrit_400Regular });
  return (
    <SafeAreaProvider>
      <AppStoreProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      </AppStoreProvider>
    </SafeAreaProvider>
  );
}
