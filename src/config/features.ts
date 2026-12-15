/**
 * Feature switches. Change them in configuration (environment at build time), never in code:
 *   EXPO_PUBLIC_ENABLE_PHONE_OTP=true      shows phone OTP sign-in
 *   EXPO_PUBLIC_ENABLE_APPLE_SIGNIN=true   shows Sign in with Apple (turn on for the iOS release)
 * Launch default (decided 2026-12-15): Google sign-in only.
 */
export interface FeatureFlags {
  phoneOtp: boolean;
  appleSignIn: boolean;
  googleSignIn: boolean;
}

function isOn(v: string | undefined): boolean {
  return v === 'true' || v === '1';
}

export function getFeatureFlags(): FeatureFlags {
  return {
    googleSignIn: true,
    phoneOtp: isOn(process.env.EXPO_PUBLIC_ENABLE_PHONE_OTP),
    appleSignIn: isOn(process.env.EXPO_PUBLIC_ENABLE_APPLE_SIGNIN),
  };
}

export const APP_NAME = 'Patri';
