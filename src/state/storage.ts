import AsyncStorage from '@react-native-async-storage/async-storage';
import { migrate, type AppState } from './model';

// The key stays the same across versions; migrate() upgrades what is stored.
const KEY = 'patri:state:v1';

export async function loadState(): Promise<AppState | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    return migrate(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function saveState(state: AppState): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable: the app keeps working for this session.
  }
}
