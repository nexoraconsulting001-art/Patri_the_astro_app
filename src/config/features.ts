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

export type FlagEnv = Record<string, string | undefined>;

/** Pure: turns configuration values into switches. */
export function readFeatureFlags(env: FlagEnv): FeatureFlags {
  return {
    googleSignIn: true,
    phoneOtp: isOn(env.EXPO_PUBLIC_ENABLE_PHONE_OTP),
    appleSignIn: isOn(env.EXPO_PUBLIC_ENABLE_APPLE_SIGNIN),
  };
}

export function getFeatureFlags(): FeatureFlags {
  // Expo inlines EXPO_PUBLIC_* values at build time, so each must be read by its full name.
  return readFeatureFlags({
    EXPO_PUBLIC_ENABLE_PHONE_OTP: process.env.EXPO_PUBLIC_ENABLE_PHONE_OTP,
    EXPO_PUBLIC_ENABLE_APPLE_SIGNIN: process.env.EXPO_PUBLIC_ENABLE_APPLE_SIGNIN,
  });
}

export const APP_NAME = 'Patri';

/**
 * Where the calculation engine's API lives, e.g. "/api" on the web build that
 * nginx serves next to the engine, or a full https URL for the phone apps.
 * Empty (the default) keeps the placeholder sample data, as in CI.
 */
export const ENGINE_URL: string = (process.env.EXPO_PUBLIC_ENGINE_URL ?? '').replace(/\/$/, '');

/**
 * Real sign-in and saved accounts (EXPO_PUBLIC_ACCOUNTS=true). Needs the engine
 * API with a database, on the same address as the website. Off: the stand-in
 * sign-in, with everything kept on the device.
 */
export const ACCOUNTS_ON: boolean = isOn(process.env.EXPO_PUBLIC_ACCOUNTS) && ENGINE_URL.length > 0;

/**
 * Phase 1 sample build: the verse library holds only placeholder entries that
 * await the automated text and meaning check, so pending entries are shown under the sample mark.
 * Set to false before launch: then only approved verses are served (P4-14).
 */
export const SERVE_PENDING_SAMPLE_VERSES = true;
