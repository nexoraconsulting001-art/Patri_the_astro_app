import React from 'react';
import { Text, View } from 'react-native';
import { colors, fonts, radius } from '@/theme';
import { styles } from './ui';
import type { DateTimeFieldProps } from './DateTimeField.types';

/** Web: the browser's own date and time pickers (calendar and clock on phones and desktops). */
export function DateTimeField({ label, mode, value, onChange, error, testID, max, min }: DateTimeFieldProps) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.label}>{label}</Text>
      <input
        type={mode}
        value={value}
        max={mode === 'date' ? max : undefined}
        min={mode === 'date' ? min : undefined}
        onChange={(e) => onChange(e.currentTarget.value)}
        data-testid={testID}
        aria-label={label}
        aria-invalid={!!error}
        style={{
          backgroundColor: colors.card,
          border: `1px solid ${error ? colors.error : colors.line}`,
          borderRadius: radius.input,
          padding: '10px 12px',
          fontSize: 16,
          color: colors.ink,
          fontFamily: `${fonts.body}, system-ui, sans-serif`,
          width: '100%',
          boxSizing: 'border-box',
          minHeight: 44,
          colorScheme: 'light',
          accentColor: colors.maroon,
        }}
      />
      {error ? (
        <Text style={styles.error} testID={`${testID}-error`} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
