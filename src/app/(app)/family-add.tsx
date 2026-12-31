import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text } from 'react-native';
import { BirthFormView, birthFromForm, newId } from '@/components/BirthFormView';
import { Screen, styles, Title } from '@/components/ui';
import { useStore } from '@/state/AppStore';

export default function FamilyAdd() {
  const { state, dispatch, t } = useStore();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  return (
    <Screen testID="screen-family-add">
      <Title>{t('family.addTitle')}</Title>
      <BirthFormView
        showRelation
        submitLabel={t('family.save')}
        onSubmit={async (f) => {
          setFailed(false);
          const saved = await dispatch({
            type: 'addProfile',
            profile: {
              id: newId('p'),
              userId: state.user!.id,
              name: f.name.trim(),
              relation: f.relation ?? 'other',
              gender: f.gender || 'other',
              birth: birthFromForm(f),
            },
          });
          if (saved) router.back();
          else setFailed(true);
        }}
      />
      {failed ? <Text style={styles.error} testID="family-error" accessibilityLiveRegion="polite">{t('account.notSaved')}</Text> : null}
    </Screen>
  );
}
