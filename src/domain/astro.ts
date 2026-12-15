/** Fixed names used across screens. These are reference lists, not calculations. */
export const RASHI = [
  { en: 'Mesha', hi: 'मेष', west: 'Aries' },
  { en: 'Vrishabh', hi: 'वृषभ', west: 'Taurus' },
  { en: 'Mithun', hi: 'मिथुन', west: 'Gemini' },
  { en: 'Kark', hi: 'कर्क', west: 'Cancer' },
  { en: 'Simha', hi: 'सिंह', west: 'Leo' },
  { en: 'Kanya', hi: 'कन्या', west: 'Virgo' },
  { en: 'Tula', hi: 'तुला', west: 'Libra' },
  { en: 'Vrishchik', hi: 'वृश्चिक', west: 'Scorpio' },
  { en: 'Dhanu', hi: 'धनु', west: 'Sagittarius' },
  { en: 'Makar', hi: 'मकर', west: 'Capricorn' },
  { en: 'Kumbh', hi: 'कुम्भ', west: 'Aquarius' },
  { en: 'Meena', hi: 'मीन', west: 'Pisces' },
] as const;

export const NAKSHATRA = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada',
  'Uttara Bhadrapada', 'Revati',
] as const;

export const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'] as const;

export const GRAHA_HI: Record<(typeof GRAHAS)[number], string> = {
  Sun: 'सूर्य', Moon: 'चन्द्र', Mars: 'मंगल', Mercury: 'बुध', Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु',
};

/** Vimshottari order and years. Used only to lay out the sample timeline in Phase 1. */
export const VIMSHOTTARI: { lord: (typeof GRAHAS)[number]; years: number }[] = [
  { lord: 'Ketu', years: 7 }, { lord: 'Venus', years: 20 }, { lord: 'Sun', years: 6 }, { lord: 'Moon', years: 10 },
  { lord: 'Mars', years: 7 }, { lord: 'Rahu', years: 18 }, { lord: 'Jupiter', years: 16 }, { lord: 'Saturn', years: 19 },
  { lord: 'Mercury', years: 17 },
];

export const KOOTAS = [
  { name: 'Varna', max: 1 }, { name: 'Vashya', max: 2 }, { name: 'Tara', max: 3 }, { name: 'Yoni', max: 4 },
  { name: 'Graha Maitri', max: 5 }, { name: 'Gana', max: 6 }, { name: 'Bhakoot', max: 7 }, { name: 'Nadi', max: 8 },
] as const;
