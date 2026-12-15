import { Redirect, useRouter } from 'expo-router';
import React from 'react';
import { BirthFormView, newId } from '@/components/BirthFormView';
import { Loading } from '@/components/Loading';
import { Body, Card, Screen, Title } from '@/components/ui';
import { useStore } from '@/state/AppStore';
import { hasCompletedSignup } from '@/state/model';

export default function BirthDetails() {
  const { state, dispatch, hydrated, t } = useStore();
  const router = useRouter();
  if (!hydrated) return <Loading />;
  if (!state.user) return <Redirect href="/sign-in" />;
  if (hasCompletedSignup(state)) return <Redirect href="/today" />;
  const user = state.user;

  return (
    <Screen testID="screen-birth-details">
      <Title>{t('birth.title')}</Title>
      {user.email ? (
        <Body muted testID="signed-in-as">
          ✓ {t('birth.signedInAs')} · {user.email}
        </Body>
      ) : null}
      <Card style={{ marginTop: 12 }}>
        <Body style={{ fontSize: 20, marginBottom: 4 }}>{t('birth.heading')}</Body>
        <Body muted>{t('birth.sub')}</Body>
      </Card>
      <BirthFormView
        showMobile
        submitLabel={t('birth.submit')}
        onSubmit={(f) => {
          dispatch({
            type: 'completeSignup',
            name: f.name.trim(),
            mobile: f.mobile.trim() || null,
            now: Date.now(),
            profile: {
              id: newId('p'),
              userId: user.id,
              name: f.name.trim(),
              relation: 'self',
              gender: f.gender || 'other',
              birth: { date: f.date, time: f.timeUnknown ? null : f.time, timeUnknown: f.timeUnknown, place: f.place.trim() },
            },
          });
          router.replace('/today');
        }}
      />
      <Body muted style={{ textAlign: 'center', marginTop: 8 }}>
        {t('birth.welcome')}
      </Body>
    </Screen>
  );
}
