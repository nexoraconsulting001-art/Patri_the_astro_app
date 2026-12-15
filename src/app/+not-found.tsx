import { Link } from 'expo-router';
import { Body, Screen, Title } from '@/components/ui';
import { useStore } from '@/state/AppStore';

export default function NotFound() {
  const { t } = useStore();
  return (
    <Screen testID="screen-not-found">
      <Title>{t('notFound.title')}</Title>
      <Link href="/">
        <Body>{t('notFound.home')}</Body>
      </Link>
    </Screen>
  );
}
