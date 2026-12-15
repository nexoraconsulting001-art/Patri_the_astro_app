import { Redirect } from 'expo-router';
import { Loading } from '@/components/Loading';
import { hasCompletedSignup, isSignedIn } from '@/state/model';
import { useStore } from '@/state/AppStore';

export default function Index() {
  const { state, hydrated } = useStore();
  if (!hydrated) return <Loading />;
  if (hasCompletedSignup(state)) return <Redirect href="/today" />;
  if (isSignedIn(state)) return <Redirect href="/birth-details" />;
  return <Redirect href="/sign-in" />;
}
