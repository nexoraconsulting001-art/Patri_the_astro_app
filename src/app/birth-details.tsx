import { Redirect, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { BirthFormView, birthFromForm, newId } from '@/components/BirthFormView';
import { Loading } from '@/components/Loading';
import { Text, View } from 'react-native';
import { Body, Screen, styles } from '@/components/ui';
import { colors, fonts } from '@/theme';
import { useStore } from '@/state/AppStore';
import { hasCompletedSignup } from '@/state/model';

export default function BirthDetails() {
  const { state, dispatch, hydrated, t } = useStore();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  if (!hydrated) return <Loading />;
  if (!state.user) return <Redirect href="/sign-in" />;
  if (hasCompletedSignup(state)) return <Redirect href="/today" />;
  const user = state.user;

  return (
    <Screen testID="screen-birth-details">
      <Text accessibilityRole="header" style={{ fontFamily: fonts.heading, fontSize: 18, color: colors.ink, textAlign: 'center', marginBottom: 12 }}>{t('birth.title')}</Text>
      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 14 }} accessibilityLabel={t('birth.step')}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < 2 ? colors.maroon : colors.line }} />
        ))}
      </View>
      {user.email ? (
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ok }} testID="signed-in-as">
          ✓ {t('birth.signedInAs')} · {user.email}
        </Text>
      ) : null}
      <Text style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 34, color: colors.ink, marginTop: 8 }}>{t('birth.heading')}</Text>
      <Body style={{ marginBottom: 16 }}>{t('birth.sub')}</Body>
      <BirthFormView
        showMobile
        submitLabel={t('birth.submit')}
        initialName={user.name}
        onSubmit={async (f) => {
          setFailed(false);
          const saved = await dispatch({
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
              birth: birthFromForm(f),
            },
          });
          if (saved) router.replace('/today');
          else setFailed(true);
        }}
      />
      {failed ? <Text style={styles.error} testID="signup-error" accessibilityLiveRegion="polite">{t('account.notSaved')}</Text> : null}
      <Body muted style={{ textAlign: 'center', marginTop: 8 }}>
        {t('birth.welcome')}
      </Body>
    </Screen>
  );
}
