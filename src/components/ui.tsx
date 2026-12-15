import { Link, type Href } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { useStore } from '@/state/AppStore';
import { colors, fonts, MAX_CONTENT_WIDTH, radius } from '@/theme';

export function Screen({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return (
    <View style={styles.root} testID={testID}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>{children}</View>
      </ScrollView>
    </View>
  );
}

export function Title({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return (
    <Text style={styles.title} testID={testID} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Heading({ children }: { children: React.ReactNode }) {
  return <Text style={styles.heading}>{children}</Text>;
}

export function Body({ children, muted, style, testID }: { children: React.ReactNode; muted?: boolean; style?: object; testID?: string }) {
  return (
    <Text style={[styles.body, muted && { color: colors.muted }, style]} testID={testID}>
      {children}
    </Text>
  );
}

export function Card({ children, style, testID }: { children: React.ReactNode; style?: ViewStyle; testID?: string }) {
  return (
    <View style={[styles.card, style]} testID={testID}>
      {children}
    </View>
  );
}

/** Shown on every screen or card that uses placeholder data (test P1-14). */
export function SampleMark() {
  const { t } = useStore();
  return (
    <View style={styles.sample} testID="sample-data-mark" accessibilityLabel={t('sample.mark')}>
      <Text style={styles.sampleText}>{t('sample.mark')}</Text>
    </View>
  );
}

export function Button({
  label, onPress, testID, variant = 'primary', disabled,
}: { label: string; onPress: () => void; testID?: string; variant?: 'primary' | 'secondary' | 'ghost'; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={disabled ? undefined : onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.btn,
        variant === 'secondary' && styles.btnSecondary,
        variant === 'ghost' && styles.btnGhost,
        pressed && { transform: [{ scale: 0.98 }] },
        disabled && { opacity: 0.5 },
      ]}
    >
      <Text style={[styles.btnText, variant !== 'primary' && { color: colors.maroon }]}>{label}</Text>
    </Pressable>
  );
}

export function NavRow({ href, label, sub, testID }: { href: Href; label: string; sub?: string; testID?: string }) {
  return (
    <Link href={href} asChild>
      <Pressable style={styles.navRow} testID={testID} accessibilityRole="link">
        <View style={{ flex: 1 }}>
          <Text style={styles.navLabel}>{label}</Text>
          {sub ? <Text style={styles.navSub}>{sub}</Text> : null}
        </View>
        <Text style={styles.chev}>›</Text>
      </Pressable>
    </Link>
  );
}

export function Field({
  label, hint, error, testID, ...input
}: { label: string; hint?: string; error?: string; testID: string } & TextInputProps) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.label}>
        {label} {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </Text>
      <TextInput
        {...input}
        testID={testID}
        accessibilityLabel={label}
        placeholderTextColor={colors.goldSoft}
        style={[styles.input, !!error && { borderColor: colors.error }]}
      />
      {error ? (
        <Text style={styles.error} testID={`${testID}-error`} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Chip({ label, selected, onPress, testID }: { label: string; selected?: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[styles.chip, selected && styles.chipOn]}
    >
      <Text style={[styles.chipText, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }, style]}>{children}</View>;
}

export function Stat({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label.toUpperCase()}</Text>
      <Text style={styles.statValue} testID={testID}>
        {value}
      </Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 },
  column: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  title: { fontFamily: fonts.display, fontSize: 30, color: colors.maroon, marginBottom: 8 },
  heading: { fontFamily: fonts.heading, fontSize: 18, color: colors.ink, marginBottom: 6 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.ink },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    marginBottom: 14,
    shadowColor: colors.maroonDeep,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sample: {
    alignSelf: 'flex-start',
    backgroundColor: colors.glow,
    borderColor: colors.amber,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 2,
    marginBottom: 10,
  },
  sampleText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.maroonDeep },
  btn: {
    backgroundColor: colors.maroon,
    borderRadius: radius.pill,
    paddingVertical: 13,
    paddingHorizontal: 18,
    alignItems: 'center',
    marginVertical: 6,
  },
  btnSecondary: { backgroundColor: colors.cardWarm, borderWidth: 1, borderColor: colors.gold },
  btnGhost: { backgroundColor: 'transparent' },
  btnText: { color: '#fff', fontFamily: fonts.bodyBold, fontSize: 16 },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  navLabel: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  navSub: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  chev: { fontSize: 22, color: colors.gold, paddingLeft: 8 },
  label: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.inkSoft, marginBottom: 4 },
  hint: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.input,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.ink,
    fontFamily: fonts.body,
  },
  error: { color: colors.error, fontFamily: fonts.body, fontSize: 13, marginTop: 4 },
  chip: {
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: colors.cardWarm,
  },
  chipOn: { backgroundColor: colors.maroon, borderColor: colors.maroon },
  chipText: { fontFamily: fonts.bodyBold, color: colors.maroon, fontSize: 14 },
  stat: { flex: 1, minWidth: 80 },
  statLabel: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1, color: colors.gold },
  statValue: { fontFamily: fonts.heading, fontSize: 17, color: colors.ink },
});
