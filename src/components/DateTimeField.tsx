import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { displayValue, pickerDate, toDateString, toTimeString } from '@/domain/dateFormat';
import { useStore } from '@/state/AppStore';
import { colors } from '@/theme';
import { Button, styles } from './ui';
import type { DateTimeFieldProps } from './DateTimeField.types';

const DEFAULT_DATE = new Date(1995, 0, 1, 12, 0);
const DEFAULT_TIME = new Date(2000, 0, 1, 6, 0);

function toDate(s?: string): Date | undefined {
  if (!s) return undefined;
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59);
}

/**
 * Android and iOS: a tappable field that opens the system picker.
 * Android shows its calendar or clock dialog; iOS shows a spinner with a Done button.
 */
export function DateTimeField({ label, mode, value, onChange, error, testID, placeholder, max, min }: DateTimeFieldProps) {
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const locale = state.language === 'hi' ? 'hi-IN' : 'en-IN';
  const current = pickerDate(mode, value, mode === 'date' ? DEFAULT_DATE : DEFAULT_TIME);

  const handle = (event: DateTimePickerEvent, picked?: Date) => {
    if (Platform.OS === 'android') setOpen(false);
    if (event.type === 'set' && picked) onChange(mode === 'date' ? toDateString(picked) : toTimeString(picked));
  };

  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? displayValue(mode, value, locale) : placeholder}`}
        onPress={() => setOpen(true)}
        style={[styles.input, !!error && { borderColor: colors.error }]}
      >
        <Text style={{ fontSize: 16, color: value ? colors.ink : colors.goldSoft }} testID={`${testID}-value`}>
          {value ? displayValue(mode, value, locale) : placeholder}
        </Text>
      </Pressable>
      {open ? (
        <View>
          <DateTimePicker
            testID={`${testID}-picker`}
            value={current}
            mode={mode}
            is24Hour={false}
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            maximumDate={mode === 'date' ? toDate(max) : undefined}
            minimumDate={mode === 'date' ? toDate(min) : undefined}
            onChange={handle}
          />
          {Platform.OS === 'ios' ? (
            <Button
              variant="secondary"
              label="Done"
              testID={`${testID}-done`}
              onPress={() => {
                if (!value) onChange(mode === 'date' ? toDateString(current) : toTimeString(current));
                setOpen(false);
              }}
            />
          ) : null}
        </View>
      ) : null}
      {error ? (
        <Text style={styles.error} testID={`${testID}-error`} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
