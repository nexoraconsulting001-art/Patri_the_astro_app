import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, Text, TextInput, View } from 'react-native';
import { loadPlaceIndex, placeLabel, searchPlaces, type Place, type PlaceIndex } from '@/domain/places';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';
import { styles } from './ui';

export interface PlaceValue {
  place: string;
  placeId: number | null;
  lat: number | null;
  lon: number | null;
  timeZone: string | null;
}

/** Type-ahead over the offline GeoNames list. Only a place chosen from the list counts. */
export function PlaceField({ value, onChange, error, testID }: { value: PlaceValue; onChange: (v: PlaceValue) => void; error?: string; testID: string }) {
  const { t } = useStore();
  const [index, setIndex] = useState<PlaceIndex | null>(null);
  const [query, setQuery] = useState(value.place);
  const [open, setOpen] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    loadPlaceIndex().then((i) => alive.current && setIndex(i));
    return () => {
      alive.current = false;
    };
  }, []);

  const results: Place[] = open && index ? searchPlaces(index, query) : [];
  const chosen = value.placeId !== null;

  const type = (text: string) => {
    setQuery(text);
    setOpen(true);
    onChange({ place: text, placeId: null, lat: null, lon: null, timeZone: null });
  };

  const choose = (p: Place) => {
    const label = placeLabel(p);
    setQuery(label);
    setOpen(false);
    onChange({ place: label, placeId: p.id, lat: p.lat, lon: p.lon, timeZone: p.timeZone });
  };

  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.label}>
        {t('birth.place')} <Text style={styles.hint}>{t('birth.placeHint')}</Text>
      </Text>
      <TextInput
        value={query}
        onChangeText={type}
        onFocus={() => setOpen(true)}
        testID={testID}
        accessibilityLabel={t('birth.place')}
        placeholder="Pune"
        placeholderTextColor={colors.goldSoft}
        autoCorrect={false}
        autoComplete="off"
        style={[styles.input, !!error && { borderColor: colors.error }]}
      />
      {open && query.trim().length >= 2 ? (
        <View testID={`${testID}-results`} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.card, marginTop: 4, overflow: 'hidden' }}>
          {!index ? <Text style={{ padding: 10, color: colors.muted, fontFamily: fonts.body }}>{t('birth.placeLoading')}</Text> : null}
          {index && results.length === 0 ? (
            <Text style={{ padding: 10, color: colors.muted, fontFamily: fonts.body }} testID={`${testID}-none`}>
              {t('birth.placeNone')}
            </Text>
          ) : null}
          {results.map((p, i) => (
            <Pressable
              key={p.id}
              testID={`place-option-${i}`}
              accessibilityRole="button"
              onPress={() => choose(p)}
              style={({ pressed }) => ({ paddingVertical: 9, paddingHorizontal: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line, backgroundColor: pressed ? colors.glow : colors.card })}
            >
              <Text style={{ fontFamily: fonts.bodyBold, color: colors.ink }}>{p.name}</Text>
              <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 13 }}>{[p.region, p.country].filter(Boolean).join(', ')}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {chosen ? (
        <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 12, marginTop: 4 }} testID={`${testID}-chosen`}>
          {value.lat!.toFixed(2)}°, {value.lon!.toFixed(2)}° · {value.timeZone}
        </Text>
      ) : null}
      {error ? (
        <Text style={styles.error} testID={`${testID}-error`} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Pressable onPress={() => Linking.openURL('https://www.geonames.org/')} accessibilityRole="link" testID="geonames-credit">
        <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 11, marginTop: 4 }}>{t('birth.placeCredit')}</Text>
      </Pressable>
    </View>
  );
}
