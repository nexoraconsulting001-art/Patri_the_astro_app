/**
 * Small line icons drawn with plain views, so they look the same on web,
 * Android and iOS without an icon font. Decorative: callers label the button.
 */
import React from 'react';
import { View } from 'react-native';
import { colors } from '@/theme';

type P = { color?: string; size?: number };
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

export function SunIcon({ color = colors.inkSoft, size = 22 }: P) {
  const r = size * 0.22;
  return (
    <View {...hidden} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {[0, 45, 90, 135].map((deg) => (
        <View key={deg} style={{ position: 'absolute', width: 1.5, height: size, transform: [{ rotate: `${deg}deg` }], justifyContent: 'space-between' }}>
          <View style={{ height: size * 0.18, backgroundColor: color }} />
          <View style={{ height: size * 0.18, backgroundColor: color }} />
        </View>
      ))}
      <View style={{ width: r * 2, height: r * 2, borderRadius: r, borderWidth: 1.5, borderColor: color }} />
    </View>
  );
}

/** Square with both diagonals and an inner diamond: the North Indian kundli. */
export function KundliIcon({ color = colors.inkSoft, size = 22 }: P) {
  const s = size * 0.82;
  return (
    <View {...hidden} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s, height: s, borderWidth: 1.5, borderColor: color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <View style={{ position: 'absolute', width: s * 1.42, height: 1.5, backgroundColor: color, transform: [{ rotate: '45deg' }] }} />
        <View style={{ position: 'absolute', width: s * 1.42, height: 1.5, backgroundColor: color, transform: [{ rotate: '-45deg' }] }} />
        <View style={{ width: s * 0.7, height: s * 0.7, borderWidth: 1.5, borderColor: color, transform: [{ rotate: '45deg' }] }} />
      </View>
    </View>
  );
}

/** Two linked rings: Milan. */
export function RingsIcon({ color = colors.inkSoft, size = 22 }: P) {
  const d = size * 0.56;
  return (
    <View {...hidden} style={{ width: size, height: size, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: d, height: d, borderRadius: d / 2, borderWidth: 1.5, borderColor: color }} />
      <View style={{ width: d, height: d, borderRadius: d / 2, borderWidth: 1.5, borderColor: color, marginLeft: -d * 0.4 }} />
    </View>
  );
}

function Person({ color, size }: { color: string; size: number }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: size * 0.32, height: size * 0.32, borderRadius: size, borderWidth: 1.5, borderColor: color }} />
      <View style={{ width: size * 0.5, height: size * 0.28, borderTopLeftRadius: size, borderTopRightRadius: size, borderWidth: 1.5, borderBottomWidth: 0, borderColor: color, marginTop: 1 }} />
    </View>
  );
}

/** Two people: Family. */
export function PeopleIcon({ color = colors.inkSoft, size = 22 }: P) {
  return (
    <View {...hidden} style={{ width: size, height: size, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 1 }}>
      <Person color={color} size={size} />
      <Person color={color} size={size * 0.82} />
    </View>
  );
}

export function MenuIcon({ color = colors.ink, size = 22 }: P) {
  return (
    <View {...hidden} style={{ width: size, height: size, justifyContent: 'center', gap: 4 }}>
      <View style={{ width: size * 0.8, height: 2, borderRadius: 1, backgroundColor: color }} />
      <View style={{ width: size * 0.6, height: 2, borderRadius: 1, backgroundColor: color }} />
      <View style={{ width: size * 0.8, height: 2, borderRadius: 1, backgroundColor: color }} />
    </View>
  );
}

/** A lit diya: flame over a shallow lamp. Used on the centre Samvad button. */
export function DiyaIcon({ size = 30 }: { size?: number }) {
  return (
    <View {...hidden} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'flex-end' }}>
      <View style={{ width: size * 0.26, height: size * 0.4, backgroundColor: colors.amber, borderTopLeftRadius: size, borderTopRightRadius: size * 0.1, borderBottomLeftRadius: size, borderBottomRightRadius: size, transform: [{ rotate: '45deg' }], marginBottom: size * 0.06 }} />
      <View style={{ width: size * 0.78, height: size * 0.26, backgroundColor: colors.glow, borderBottomLeftRadius: size, borderBottomRightRadius: size }} />
    </View>
  );
}

/** Speech bubble with a tail: the question balance. */
export function BubbleIcon({ color = colors.maroon, size = 16 }: P) {
  return (
    <View {...hidden} style={{ width: size, height: size }}>
      <View style={{ width: size, height: size * 0.76, borderRadius: 3, borderWidth: 1.5, borderColor: color }} />
      <View style={{ position: 'absolute', left: size * 0.2, bottom: 0, width: size * 0.26, height: size * 0.3, borderLeftWidth: 1.5, borderColor: color }} />
    </View>
  );
}

/** Bookmark outline (filled when saved): Save the verse. */
export function BookmarkIcon({ color = colors.maroon, size = 14, filled, bg = colors.cream }: P & { filled?: boolean; bg?: string }) {
  return (
    <View {...hidden} style={{ width: size * 0.72, height: size, borderWidth: 1.5, borderBottomWidth: 0, borderColor: color, backgroundColor: filled ? color : 'transparent', borderTopLeftRadius: 2, borderTopRightRadius: 2, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
      <View style={{ width: size * 0.5, height: size * 0.5, backgroundColor: bg, transform: [{ rotate: '45deg' }], marginBottom: -size * 0.3, borderWidth: 1.5, borderColor: color }} />
    </View>
  );
}

/** Right-pointing play triangle. */
export function PlayIcon({ color = '#fff', size = 10 }: P) {
  return <View {...hidden} style={{ width: 0, height: 0, borderTopWidth: size / 2, borderBottomWidth: size / 2, borderLeftWidth: size * 0.85, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: color }} />;
}
