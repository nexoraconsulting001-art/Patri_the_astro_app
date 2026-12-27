import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Gender, Profile, Relation } from '@/domain/types';
import { toDateString } from '@/domain/dateFormat';
import { hasErrors, validateBirthForm, type BirthErrors, type BirthForm } from '@/domain/validation';
import { useStore } from '@/state/AppStore';
import { colors, fonts, radius } from '@/theme';
import { DateTimeField } from './DateTimeField';
import { PlaceField } from './PlaceField';
import { Body, Button, Chip, Field, Row, styles } from './ui';

const RELATIONS: Relation[] = ['father', 'mother', 'partner', 'child', 'sibling', 'other'];

export function BirthFormView({
  submitLabel, onSubmit, showMobile, showRelation, initial, initialName = '',
}: {
  submitLabel: string;
  /** The button waits for this to finish, so one press saves once. */
  onSubmit: (form: BirthForm) => void | Promise<void>;
  showMobile?: boolean;
  showRelation?: boolean;
  /** Fills the form to edit a saved profile */
  initial?: Profile;
  initialName?: string;
}) {
  const { t } = useStore();
  const [f, setF] = useState<BirthForm>(() => initial
    ? { ...initial.birth, name: initial.name, mobile: '', time: initial.birth.time ?? '', gender: initial.gender, relation: initial.relation }
    : { name: initialName, mobile: '', date: '', time: '', timeUnknown: false, place: '', placeId: null, lat: null, lon: null, timeZone: null, gender: '', relation: showRelation ? 'other' : 'self' });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<BirthErrors>({});
  const [today] = useState(() => toDateString(new Date()));
  const set = (patch: Partial<BirthForm>) => setF((x) => ({ ...x, ...patch }));
  const err = (k: keyof BirthErrors) => (errors[k] ? t(errors[k]!) : undefined);

  const submit = async () => {
    const e = validateBirthForm(f);
    setErrors(e);
    if (hasErrors(e)) return;
    setBusy(true);
    try {
      await onSubmit(f);
    } finally {
      setBusy(false);
    }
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
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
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
        </View>
        <View style={{ flex: 1 }}>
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
        </View>
      </View>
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
      <PlaceField
        testID="field-place"
        value={{ place: f.place, placeId: f.placeId, lat: f.lat, lon: f.lon, timeZone: f.timeZone }}
        onChange={(v) => set(v)}
        error={err('place')}
      />
      <View style={{ marginBottom: 14 }}>
        <Text style={styles.label}>{t('birth.gender')}</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {(['female', 'male', 'other'] as Gender[]).map((g) => {
            const on = f.gender === g;
            return (
              <Pressable
                key={g}
                testID={`gender-${g}`}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => set({ gender: g })}
                style={{ flex: 1, minHeight: 48, borderRadius: radius.input, borderWidth: on ? 2 : 1, borderColor: on ? colors.maroon : colors.line, backgroundColor: on ? colors.amberSoft : 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ fontFamily: fonts.bodyBold, color: colors.ink }}>{t(`gender.${g}`)}</Text>
              </Pressable>
            );
          })}
        </View>
        {errors.gender ? (
          <Text style={styles.error} testID="field-gender-error">
            {t(errors.gender)}
          </Text>
        ) : null}
      </View>
      <Button label={submitLabel} testID="birth-submit" disabled={busy} onPress={submit} />
    </View>
  );
}

/** Birth details as stored on a profile. */
export function birthFromForm(f: BirthForm) {
  return {
    date: f.date,
    time: f.timeUnknown ? null : f.time,
    timeUnknown: f.timeUnknown,
    place: f.place.trim(),
    placeId: f.placeId,
    lat: f.lat,
    lon: f.lon,
    timeZone: f.timeZone,
  };
}

let counter = 0;
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}
