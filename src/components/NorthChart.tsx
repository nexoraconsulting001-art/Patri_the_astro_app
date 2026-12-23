/**
 * North Indian kundli drawing: a square with both diagonals and an inner
 * diamond. House 1 is the top centre diamond and houses run anticlockwise.
 * Each house shows its sign number and the grahas in it (whole-sign houses).
 */
import React from 'react';
import { Text, View } from 'react-native';
import type { Chart } from '@/domain/types';
import { colors, fonts } from '@/theme';

const ABBR_EN = { Sun: 'Su', Moon: 'Mo', Mars: 'Ma', Mercury: 'Me', Jupiter: 'Ju', Venus: 'Ve', Saturn: 'Sa', Rahu: 'Ra', Ketu: 'Ke' } as const;
const ABBR_HI = { Sun: 'सू', Moon: 'चं', Mars: 'मं', Mercury: 'बु', Jupiter: 'गु', Venus: 'शु', Saturn: 'श', Rahu: 'रा', Ketu: 'के' } as const;

/** Centre of each house as a fraction of the square, houses 1..12. */
const CENTRE: [number, number][] = [
  [0.5, 0.25], [0.25, 0.1], [0.1, 0.25], [0.25, 0.5], [0.1, 0.75], [0.25, 0.9],
  [0.5, 0.75], [0.75, 0.9], [0.9, 0.75], [0.75, 0.5], [0.9, 0.25], [0.75, 0.1],
];

export function NorthChart({ chart, lang, size = 300, lagnaLabel }: { chart: Chart; lang: 'en' | 'hi'; size?: number; lagnaLabel: string }) {
  const base = chart.lagna ?? chart.rashi;
  const abbr = lang === 'hi' ? ABBR_HI : ABBR_EN;
  const inHouse = (h: number) => chart.grahas.filter((g) => ((g.sign - base + 12) % 12) + 1 === h).map((g) => abbr[g.graha]);
  const line = { position: 'absolute' as const, height: 1.5, backgroundColor: colors.maroon };
  const diag = size * Math.SQRT2;
  const inner = size / Math.SQRT2;
  return (
    <View testID="kundli-chart" accessibilityLabel="North Indian chart" style={{ width: size, height: size, borderWidth: 1.5, borderColor: colors.maroon, alignSelf: 'center' }}>
      <View style={[line, { width: diag, left: (size - diag) / 2, top: size / 2, transform: [{ rotate: '45deg' }] }]} />
      <View style={[line, { width: diag, left: (size - diag) / 2, top: size / 2, transform: [{ rotate: '-45deg' }] }]} />
      <View style={{ position: 'absolute', width: inner, height: inner, left: (size - inner) / 2 - 1.5, top: (size - inner) / 2 - 1.5, borderWidth: 1.5, borderColor: colors.maroon, transform: [{ rotate: '45deg' }] }} />
      {CENTRE.map(([x, y], i) => {
        const h = i + 1;
        const sign = ((base + i) % 12) + 1;
        const names = inHouse(h);
        return (
          <View key={h} style={{ position: 'absolute', left: x * size - 36, top: y * size - 20, width: 72, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink }} numberOfLines={1}>
              {h === 1 && chart.lagna !== null ? `${lagnaLabel} ` : ''}{names.join(' ')}
            </Text>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 10, color: colors.saffron }}>{sign}</Text>
          </View>
        );
      })}
    </View>
  );
}
