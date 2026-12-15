import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { readFeatureFlags, type FeatureFlags } from '@/config/features';
import SignIn from '@/app/sign-in';
import { AppStoreProvider } from '@/state/AppStore';
import { initialState } from '@/state/model';

let mockFlags: FeatureFlags = readFeatureFlags({});
jest.mock('@/config/features', () => {
  const actual = jest.requireActual('@/config/features');
  return { ...actual, getFeatureFlags: () => mockFlags };
});

async function renderSignIn() {
  return await render(
    <AppStoreProvider initial={initialState}>
      <SignIn />
    </AppStoreProvider>,
  );
}

describe('feature switches', () => {
  it('are off unless set to true or 1', () => {
    expect(readFeatureFlags({})).toEqual({ googleSignIn: true, phoneOtp: false, appleSignIn: false });
    expect(readFeatureFlags({ EXPO_PUBLIC_ENABLE_PHONE_OTP: 'true', EXPO_PUBLIC_ENABLE_APPLE_SIGNIN: '1' })).toEqual({ googleSignIn: true, phoneOtp: true, appleSignIn: true });
    expect(readFeatureFlags({ EXPO_PUBLIC_ENABLE_PHONE_OTP: 'yes' }).phoneOtp).toBe(false);
  });
});

describe('sign-in screen', () => {
  it('P1-03: shows only Google by default', async () => {
    mockFlags = readFeatureFlags({});
    await renderSignIn();
    expect(screen.getByTestId('signin-google')).toBeTruthy();
    expect(screen.queryByTestId('signin-phone')).toBeNull();
    expect(screen.queryByTestId('signin-apple')).toBeNull();
  });

  it('P1-04: shows phone OTP when the configuration switch is on', async () => {
    mockFlags = readFeatureFlags({ EXPO_PUBLIC_ENABLE_PHONE_OTP: 'true' });
    await renderSignIn();
    expect(screen.getByTestId('signin-phone')).toBeTruthy();
    expect(screen.queryByTestId('signin-apple')).toBeNull();
  });

  it('shows Apple when its switch is on', async () => {
    mockFlags = readFeatureFlags({ EXPO_PUBLIC_ENABLE_APPLE_SIGNIN: 'true' });
    await renderSignIn();
    expect(screen.getByTestId('signin-apple')).toBeTruthy();
  });
});
