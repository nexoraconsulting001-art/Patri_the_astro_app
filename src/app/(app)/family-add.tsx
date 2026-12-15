import { useRouter } from 'expo-router';
import React from 'react';
import { BirthFormView, newId } from '@/components/BirthFormView';
import { Screen, Title } from '@/components/ui';
import { useStore } from '@/state/AppStore';

export default function FamilyAdd() {
  const { state, dispatch, t } = useStore();
  const router = useRouter();
  return (
    <Screen testID="screen-family-add">
      <Title>{t('family.addTitle')}</Title>
      <BirthFormView
        showRelation
        submitLabel={t('family.save')}
        onSubmit={(f) => {
          dispatch({
            type: 'addProfile',
            profile: {
              id: newId('p'),
              userId: state.user!.id,
              name: f.name.trim(),
              relation: f.relation ?? 'other',
              gender: f.gender || 'other',
              birth: { date: f.date, time: f.timeUnknown ? null : f.time, timeUnknown: f.timeUnknown, place: f.place.trim() },
            },
          });
          router.back();
        }}
      />
    </Screen>
  );
}
