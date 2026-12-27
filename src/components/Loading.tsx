import { ActivityIndicator, View } from 'react-native';
import { useStore } from '@/state/AppStore';
import { colors } from '@/theme';
import { Body, Button } from './ui';

/** Shown until the saved account is read; says so and offers a retry when it cannot be reached. */
export function Loading() {
  const { offline, reload, t } = useStore();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, padding: 24, gap: 16 }} testID="loading">
      {offline ? (
        <>
          <Body style={{ textAlign: 'center' }} testID="offline-note">{t('account.offline')}</Body>
          <Button label={t('account.retry')} testID="offline-retry" onPress={reload} />
        </>
      ) : (
        <ActivityIndicator color={colors.maroon} />
      )}
    </View>
  );
}
