/**
 * Placeholder figure for Ram or Krishna: a gold-hairline arch with a halo and
 * a simple silhouette, as in the approved mockup. Stands in for the painted art.
 */
import React from 'react';
import { View } from 'react-native';
import { colors } from '@/theme';

export function Figure({ tone, crown = 'tall', size = 150 }: { tone: string; crown?: 'tall' | 'feather'; size?: number }) {
  const w = size;
  const h = size * 1.15;
  const head = w * 0.2;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: w, height: h, borderTopLeftRadius: w / 2, borderTopRightRadius: w / 2, borderWidth: 1, borderColor: colors.goldSoft, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' }}
    >
      <View style={{ position: 'absolute', top: h * 0.22, width: w * 0.5, height: w * 0.5, borderRadius: w, borderWidth: 1, borderColor: colors.gold, backgroundColor: 'rgba(242,169,0,0.10)' }} />
      {crown === 'tall' ? (
        <View style={{ width: head * 0.6, height: head * 1.1, backgroundColor: tone, borderTopLeftRadius: head, borderTopRightRadius: head, marginBottom: -2 }} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginBottom: -2 }}>
          <View style={{ width: head * 0.7, height: head * 0.45, backgroundColor: tone, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
          <View style={{ width: head * 0.22, height: head * 0.5, borderRadius: head, backgroundColor: colors.goldSoft, marginLeft: 2, marginBottom: head * 0.35 }} />
        </View>
      )}
      <View style={{ width: head, height: head * 1.1, borderRadius: head, backgroundColor: tone }} />
      <View style={{ width: head * 0.45, height: head * 0.3, backgroundColor: tone }} />
      <View style={{ width: w * 0.74, height: h * 0.32, backgroundColor: tone, borderTopLeftRadius: w * 0.4, borderTopRightRadius: w * 0.4 }} />
    </View>
  );
}
