import React from 'react';
import { Text } from 'react-native';
import { Body, Button, Card, Screen, Title } from '@/components/ui';
import { findVerse } from '@/data/verses';
import { fullCitation } from '@/domain/verseLibrary';
import { pick } from '@/i18n';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';

export default function SavedVerses() {
  const { state, dispatch, t } = useStore();
  return (
    <Screen testID="screen-saved-verses">
      <Title>{t('saved.title')}</Title>
      {state.savedVerses.length === 0 ? <Body muted testID="saved-empty">{t('saved.empty')}</Body> : null}
      {state.savedVerses.map((s) => {
        const v = findVerse(s.verseId);
        if (!v) return null;
        return (
          <Card key={s.verseId} testID={`saved-${v.id}`}>
            <Text style={{ fontFamily: fonts.sanskrit, fontSize: 17, lineHeight: 28, color: colors.ink }}>{v.sanskrit}</Text>
            <Body style={{ marginTop: 6 }}>{pick(state.language, v.meaning)}</Body>
            <Body muted style={{ fontSize: 13 }}>{fullCitation(v, state.language)}</Body>
            <Button variant="ghost" label={t('saved.remove')} testID={`unsave-${v.id}`} onPress={() => dispatch({ type: 'toggleSaveVerse', verseId: v.id, now: Date.now() })} />
          </Card>
        );
      })}
    </Screen>
  );
}
