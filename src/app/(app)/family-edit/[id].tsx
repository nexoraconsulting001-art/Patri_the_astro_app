import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { BirthFormView, birthFromForm } from '@/components/BirthFormView';
import { ConfirmButton } from '@/components/ConfirmButton';
import { Screen, styles, Title } from '@/components/ui';
import { useStore } from '@/state/AppStore';

/** Edit birth details, or remove a family member. A user's own profile goes only with the account. */
export default function FamilyEdit() {
  const { state, dispatch, t } = useStore();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const profile = state.profiles.find((p) => p.id === id);
  if (!profile) return leaving ? null : <Redirect href="/family" />;
  const self = profile.relation === 'self';

  const run = async (change: Promise<boolean>) => {
    setFailed(false);
    if (await change) router.navigate('/family');
    else {
      setLeaving(false);
      setFailed(true);
    }
  };

  return (
    <Screen testID="screen-family-edit">
      <Title>{t('family.editTitle')}</Title>
      <BirthFormView
        initial={profile}
        showRelation={!self}
        submitLabel={t('family.save')}
        onSubmit={(f) =>
          run(dispatch({
            type: 'editProfile',
            profile: { ...profile, name: f.name.trim(), relation: self ? 'self' : (f.relation ?? 'other'), gender: f.gender || 'other', birth: birthFromForm(f) },
          }))
        }
      />
      {failed ? <Text style={styles.error} testID="family-error" accessibilityLiveRegion="polite">{t('account.notSaved')}</Text> : null}
      {self ? null : (
        <View style={{ marginTop: 18 }}>
          <ConfirmButton
            label={t('family.delete')}
            question={t('family.deleteAsk', { name: profile.name })}
            confirmLabel={t('family.deleteYes')}
            testID="family-delete"
            onConfirm={() => {
              setLeaving(true);
              return run(dispatch({ type: 'deleteProfile', id: profile.id }));
            }}
          />
        </View>
      )}
    </Screen>
  );
}
