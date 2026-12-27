import { router } from 'expo-router';
import { Platform } from 'react-native';
import { ENGINE_URL } from '@/config/features';
import { callAccount } from './account';
import type { AuthService } from './types';

/**
 * Sign-in through the server. Google and Apple open their own page and return
 * to the site signed in. Web only for now: the phone apps also need the
 * provider's native sign-in, which comes with the store builds.
 */
export const serverAuth: AuthService = {
  async signIn(provider) {
    if (provider === 'phone') router.push('/sign-in-phone');
    else if (Platform.OS === 'web') window.location.assign(`${ENGINE_URL}/auth/${provider}/start`);
    else throw new Error('Sign-in in the phone apps is not built yet');
    return null;
  },
  async signOut() {
    const r = await callAccount({ method: 'POST', path: '/auth/sign-out' });
    if (!r.ok && r.reason === 'offline') throw new Error('Sign-out did not reach the server');
  },
};
