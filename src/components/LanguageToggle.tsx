import { Pressable, Text, View } from 'react-native';
import { useStore } from '@/state/AppStore';
import { colors, fonts } from '@/theme';
import type { Language } from '@/domain/types';

const OPTIONS: { lang: Language; label: string; a11y: string }[] = [
  { lang: 'hi', label: 'हिं', a11y: 'हिंदी' },
  { lang: 'en', label: 'EN', a11y: 'English' },
];

/** Segmented हिं | EN switch from the mockups. */
export function LanguageToggle() {
  const { state, dispatch } = useStore();
  return (
    <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: colors.maroon, borderRadius: 999, padding: 3, backgroundColor: colors.cream }}>
      {OPTIONS.map((o) => {
        const on = state.language === o.lang;
        return (
          <Pressable
            key={o.lang}
            testID={`lang-${o.lang}`}
            accessibilityRole="button"
            accessibilityLabel={o.a11y}
            accessibilityState={{ selected: on }}
            onPress={() => dispatch({ type: 'setLanguage', language: o.lang })}
            style={{ minWidth: 44, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.maroon : 'transparent' }}
          >
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: on ? '#fff' : colors.maroon }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
