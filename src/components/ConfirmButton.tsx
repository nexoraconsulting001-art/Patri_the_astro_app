import React, { useState } from 'react';
import { View } from 'react-native';
import { useStore } from '@/state/AppStore';
import { colors, radius } from '@/theme';
import { Body, Button, Row } from './ui';

/** A button for something that cannot be undone: the first press only asks. */
export function ConfirmButton({
  label, question, confirmLabel, testID, onConfirm,
}: { label: string; question: string; confirmLabel: string; testID: string; onConfirm: () => unknown }) {
  const { t } = useStore();
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button variant="secondary" label={label} testID={testID} onPress={() => setAsking(true)} />;
  return (
    <View style={{ backgroundColor: colors.amberSoft, borderRadius: radius.card, padding: 14 }} testID={`${testID}-ask`} accessibilityLiveRegion="polite">
      <Body style={{ marginBottom: 10 }}>{question}</Body>
      <Row>
        <Button label={confirmLabel} testID={`${testID}-yes`} onPress={() => { setAsking(false); void onConfirm(); }} />
        <Button variant="secondary" label={t('common.cancel')} testID={`${testID}-no`} onPress={() => setAsking(false)} />
      </Row>
    </View>
  );
}
