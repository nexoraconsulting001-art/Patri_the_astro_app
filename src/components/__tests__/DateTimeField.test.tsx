import { fireEvent, render, screen } from '@testing-library/react-native';
import React, { useState } from 'react';
import { Text } from 'react-native';
import { DateTimeField } from '../DateTimeField';
import { AppStoreProvider } from '@/state/AppStore';
import { initialState } from '@/state/model';

// Stand-in for the native picker: exposes its props so the test can "pick" a value.
jest.mock('@react-native-community/datetimepicker', () => {
  const { Pressable } = jest.requireActual('react-native');
  const Mock = (props: { testID: string; mode: string; onChange: (e: unknown, d?: Date) => void }) => (
    <Pressable
      testID={props.testID}
      onPress={() => props.onChange({ type: 'set', nativeEvent: {} }, props.mode === 'date' ? new Date(1995, 7, 21, 12, 0) : new Date(2000, 0, 1, 6, 45))}
    />
  );
  return { __esModule: true, default: Mock };
});

function Harness({ mode }: { mode: 'date' | 'time' }) {
  const [v, setV] = useState('');
  return (
    <>
      <DateTimeField mode={mode} label="Field" testID="f" value={v} onChange={setV} placeholder="Choose" max="2026-12-15" />
      <Text testID="stored">{v}</Text>
    </>
  );
}

async function renderField(mode: 'date' | 'time') {
  return await render(
    <AppStoreProvider initial={initialState}>
      <Harness mode={mode} />
    </AppStoreProvider>,
  );
}

describe('native date and time picker field', () => {
  it('shows the placeholder, opens the picker on tap, and stores the picked date', async () => {
    await renderField('date');
    expect(screen.getByTestId('f-value')).toHaveTextContent('Choose');
    expect(screen.queryByTestId('f-picker')).toBeNull();
    await fireEvent.press(screen.getByTestId('f'));
    await fireEvent.press(screen.getByTestId('f-picker'));
    expect(screen.getByTestId('stored')).toHaveTextContent('1995-08-21');
    expect(screen.getByTestId('f-value')).toHaveTextContent(/21.*Aug.*1995/);
  });

  it('stores a picked time as 24-hour HH:MM', async () => {
    await renderField('time');
    await fireEvent.press(screen.getByTestId('f'));
    await fireEvent.press(screen.getByTestId('f-picker'));
    expect(screen.getByTestId('stored')).toHaveTextContent('06:45');
  });
});
