import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Gender, Relation } from '@/domain/types';
import { toDateString } from '@/domain/dateFormat';
import { hasErrors, validateBirthForm, type BirthErrors, type BirthForm } from '@/domain/validation';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';
import { DateTimeField } from './DateTimeField';
import { Body, Button, Chip, Field, Row, styles } from './ui';

const RELATIONS: Relation[] = ['father', 'mother', 'partner', 'child', 'sibling', 'other'];

export function BirthFormView({
  submitLabel, onSubmit, showMobile, showRelation,
}: {
  submitLabel: string;
  onSubmit: (form: BirthForm) => void;
  showMobile?: boolean;
  showRelation?: boolean;
}) {
  const { t } = useStore();
  const [f, setF] = useState<BirthForm>({ name: '', mobile: '', date: '', time: '', timeUnknown: false, place: '', gender: '', relation: showRelation ? 'other' : 'self' });
  const [errors, setErrors] = useState<BirthErrors>({});
  const [today] = useState(() => toDateString(new Date()));
  const set = (patch: Partial<BirthForm>) => setF((x) => ({ ...x, ...patch }));
  const err = (k: keyof BirthErrors) => (errors[k] ? t(errors[k]!) : undefined);

  const submit = () => {
    const e = validateBirthForm(f);
    setErrors(e);
    if (!hasErrors(e)) onSubmit(f);
  };

  return (
    <View testID="birth-form">
      <Field label={t('birth.name')} testID="field-name" value={f.name} onChangeText={(name) => set({ name })} error={err('name')} autoComplete="name" />
      {showMobile ? (
        <Field
          label={t('birth.mobile')}
          hint={t('birth.mobileHint')}
          testID="field-mobile"
          value={f.mobile}
          onChangeText={(mobile) => set({ mobile })}
          error={err('mobile')}
          keyboardType="phone-pad"
          placeholder="+91 98765 43210"
        />
      ) : null}
      {showRelation ? (
        <View style={{ marginBottom: 14 }}>
          <Text style={styles.label}>{t('family.relation')}</Text>
          <Row>
            {RELATIONS.map((r) => (
              <Chip key={r} label={t(`relation.${r}`)} testID={`relation-${r}`} selected={f.relation === r} onPress={() => set({ relation: r })} />
            ))}
          </Row>
        </View>
      ) : null}
      <DateTimeField
        mode="date"
        label={t('birth.date')}
        testID="field-date"
        value={f.date}
        onChange={(date) => set({ date })}
        error={err('date')}
        placeholder={t('birth.datePick')}
        min="1900-01-01"
        max={today}
      />
      {!f.timeUnknown ? (
        <DateTimeField
          mode="time"
          label={t('birth.time')}
          testID="field-time"
          value={f.time}
          onChange={(time) => set({ time })}
          error={err('time')}
          placeholder={t('birth.timePick')}
        />
      ) : null}
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: f.timeUnknown }}
        testID="field-time-unknown"
        onPress={() => set({ timeUnknown: !f.timeUnknown, time: '' })}
        style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 }}
      >
        <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: colors.gold, backgroundColor: f.timeUnknown ? colors.maroon : colors.card }} />
        <Text style={{ fontFamily: fonts.body, color: colors.ink }}>{t('birth.timeUnknown')}</Text>
      </Pressable>
      {f.timeUnknown ? <Body muted style={{ fontSize: 13, marginBottom: 12 }}>{t('birth.timeUnknownNote')}</Body> : null}
      <Field label={t('birth.place')} testID="field-place" value={f.place} onChangeText={(place) => set({ place })} error={err('place')} placeholder="Pune, Maharashtra" />
      <View style={{ marginBottom: 14 }}>
        <Text style={styles.label}>{t('birth.gender')}</Text>
        <Row>
          {(['female', 'male', 'other'] as Gender[]).map((g) => (
            <Chip key={g} label={t(`gender.${g}`)} testID={`gender-${g}`} selected={f.gender === g} onPress={() => set({ gender: g })} />
          ))}
        </Row>
        {errors.gender ? (
          <Text style={styles.error} testID="field-gender-error">
            {t(errors.gender)}
          </Text>
        ) : null}
      </View>
      <Button label={submitLabel} testID="birth-submit" onPress={submit} />
    </View>
  );
}

let counter = 0;
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}
