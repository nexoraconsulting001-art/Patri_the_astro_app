import type { Verse } from '@/domain/types';
import libraryJson from './verses.generated.json';

/**
 * Sample entries in the library format (plan Phase 4). These are PLACEHOLDERS:
 * every entry is 'pending' until the automated check passes (Sanskrit and
 * citation against 3 reference editions, meanings against 3 published
 * translations, compared and never copied), and production serves passed
 * entries only. Meanings are our own drafts. Sanskrit is shown as written in
 * every language. The launch library is 50 checked verses.
 *
 * Ramayana numbering differs between editions, so each entry names the one it
 * follows. The two Ramayana verses here were checked against the southern
 * recension numbering used by valmikiramayan.net and vedapath.app.
 */
const RAMAYANA_EDITION = 'Southern recension numbering (as on valmikiramayan.net)';
const GITA_EDITION = 'Standard 700-verse numbering (as in Gita Press, Gorakhpur)';
const OWN = { kind: 'own', name: 'Patri team' } as const;

/** What each entry is compared with: reference editions for the Sanskrit, and published translations (compared, never copied). */
const GITA_SOURCES = {
  editions: ['Gita Press, Gorakhpur', 'Gita Supersite, IIT Kanpur', 'Sanskrit Wikisource'],
  translations: ['Kashinath Trimbak Telang (1882)', 'Edwin Arnold (1885)', 'Annie Besant (1895)'],
};
const RAMAYANA_SOURCES = {
  editions: ['valmikiramayan.net', 'vedapath.app', 'Sanskrit Wikisource'],
  translations: ['Ralph T. H. Griffith (1870–1874)', 'Manmatha Nath Dutt (1891–1894)', 'valmikiramayan.net word glosses'],
};

const base = { check: { status: 'pending', checkedAt: null, issues: [] as string[] }, clipUrl: null, audioUrl: null } as const;

export const SAMPLE_VERSES: Verse[] = [
  {
    ...base,
    id: 'ramayana-2-19-20',
    source: 'ramayana',
    citation: {
      work: 'Valmiki Ramayana', book: 2, chapter: 19, verse: 20, edition: RAMAYANA_EDITION,
      speaker: 'Shri Ram', addressee: 'Kaikeyi', context: { en: 'Shri Ram to Kaikeyi', hi: 'कैकेयी से श्रीराम' },
    },
    sanskrit: 'नाहमर्थपरो देवि लोकमावस्तुमुत्सहे।\nविद्धि मामृषिभिस्तुल्यं केवलं धर्ममास्थितम्॥',
    meaning: {
      en: 'I do not wish to live in the world as a follower of wealth. Know me, like the sages, as standing in dharma alone.',
      hi: 'देवी, मैं धन का अनुयायी बनकर संसार में नहीं रहना चाहता। मुझे ऋषियों के समान, केवल धर्म में स्थित जानो।',
    },
    translation: OWN,
    sources: RAMAYANA_SOURCES,
    tags: { lifeAreas: ['career', 'money'], situations: ['tempted', 'conflict'], triggers: ['moon-8th-transit', 'saturn-dasha', 'general'] },
  },
  {
    ...base,
    id: 'ramayana-2-18-30',
    source: 'ramayana',
    citation: {
      work: 'Valmiki Ramayana', book: 2, chapter: 18, verse: 30, edition: RAMAYANA_EDITION,
      speaker: 'Shri Ram', addressee: 'Kaikeyi', context: { en: 'Shri Ram to Kaikeyi', hi: 'कैकेयी से श्रीराम' },
    },
    sanskrit: 'तद्ब्रूहि वचनं देवि राज्ञो यदभिकाङ्क्षितम्।\nकरिष्ये प्रतिजाने च रामो द्विर्नाभिभाषते॥',
    meaning: {
      en: 'So tell me, O queen, what the king wishes. I will do it, I promise: Ram does not speak twice.',
      hi: 'देवी, राजा जो चाहते हैं वह मुझे बताइए। मैं वह करूँगा, यह मेरा वचन है: राम दो बार नहीं बोलता।',
    },
    translation: OWN,
    sources: RAMAYANA_SOURCES,
    tags: { lifeAreas: ['family', 'marriage', 'career'], situations: ['conflict', 'confused'], triggers: ['seventh-house-afflicted', 'jupiter-dasha', 'general'] },
  },
  {
    ...base,
    id: 'gita-2-47',
    source: 'gita',
    citation: {
      work: 'Bhagavad Gita', book: 2, chapter: null, verse: 47, edition: GITA_EDITION,
      speaker: 'Shri Krishna', addressee: 'Arjuna', context: { en: 'Shri Krishna to Arjuna', hi: 'अर्जुन से श्रीकृष्ण' },
    },
    sanskrit: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥',
    meaning: {
      en: "Your right is to your work alone, never to its fruits. Don't make the fruit your motive, and don't cling to inaction either.",
      hi: 'तुम्हारा अधिकार केवल कर्म पर है, उसके फल पर कभी नहीं। फल को उद्देश्य मत बनाओ, और कर्म न करने में भी आसक्त मत हो।',
    },
    translation: OWN,
    sources: GITA_SOURCES,
    tags: { lifeAreas: ['career', 'education', 'money'], situations: ['anxious', 'impatient'], triggers: ['saturn-dasha', 'moon-8th-transit', 'tenth-house-strong', 'general'] },
  },
  {
    ...base,
    id: 'gita-6-5',
    source: 'gita',
    citation: {
      work: 'Bhagavad Gita', book: 6, chapter: null, verse: 5, edition: GITA_EDITION,
      speaker: 'Shri Krishna', addressee: 'Arjuna', context: { en: 'Shri Krishna to Arjuna', hi: 'अर्जुन से श्रीकृष्ण' },
    },
    sanskrit: 'उद्धरेदात्मनात्मानं नात्मानमवसादयेत्।\nआत्मैव ह्यात्मनो बन्धुरात्मैव रिपुरात्मनः॥',
    meaning: {
      en: 'Lift yourself by your own self; do not let yourself sink. You alone are your own friend, and you alone your own enemy.',
      hi: 'मनुष्य स्वयं अपना उद्धार करे, स्वयं को गिरने न दे। मनुष्य स्वयं ही अपना मित्र है और स्वयं ही अपना शत्रु।',
    },
    translation: OWN,
    sources: GITA_SOURCES,
    tags: { lifeAreas: ['career', 'education', 'peace', 'health'], situations: ['low', 'stuck'], triggers: ['tenth-house-strong', 'jupiter-dasha', 'rahu-dasha', 'general'] },
  },
  {
    ...base,
    id: 'gita-2-14',
    source: 'gita',
    citation: {
      work: 'Bhagavad Gita', book: 2, chapter: null, verse: 14, edition: GITA_EDITION,
      speaker: 'Shri Krishna', addressee: 'Arjuna', context: { en: 'Shri Krishna to Arjuna', hi: 'अर्जुन से श्रीकृष्ण' },
    },
    sanskrit: 'मात्रास्पर्शास्तु कौन्तेय शीतोष्णसुखदुःखदाः।\nआगमापायिनोऽनित्यास्तांस्तितिक्षस्व भारत॥',
    meaning: {
      en: 'Contact with the world brings cold and heat, pleasure and pain, O son of Kunti. They come and go and do not last: bear them patiently, O Bharata.',
      hi: 'हे कुन्तीपुत्र, संसार के संपर्क से सर्दी-गर्मी और सुख-दुख आते हैं। वे आते-जाते हैं, टिकते नहीं: हे भारत, उन्हें धैर्य से सहो।',
    },
    translation: OWN,
    sources: GITA_SOURCES,
    tags: { lifeAreas: ['health', 'peace', 'marriage', 'family'], situations: ['anxious', 'loss', 'impatient'], triggers: ['sade-sati', 'saturn-dasha', 'moon-8th-transit', 'general'] },
  },
  {
    ...base,
    id: 'gita-3-35',
    source: 'gita',
    citation: {
      work: 'Bhagavad Gita', book: 3, chapter: null, verse: 35, edition: GITA_EDITION,
      speaker: 'Shri Krishna', addressee: 'Arjuna', context: { en: 'Shri Krishna to Arjuna', hi: 'अर्जुन से श्रीकृष्ण' },
    },
    sanskrit: 'श्रेयान्स्वधर्मो विगुणः परधर्मात्स्वनुष्ठितात्।\nस्वधर्मे निधनं श्रेयः परधर्मो भयावहः॥',
    meaning: {
      en: "Better your own duty done imperfectly than another's duty done well. Better to fall in your own duty; another's duty brings fear.",
      hi: 'अपना धर्म, अधूरा निभाया भी, दूसरे के अच्छे से निभाए धर्म से श्रेष्ठ है। अपने धर्म में मरना भी श्रेष्ठ है; दूसरे का धर्म भय देता है।',
    },
    translation: OWN,
    sources: GITA_SOURCES,
    tags: { lifeAreas: ['career', 'family', 'property'], situations: ['confused', 'tempted'], triggers: ['rahu-dasha', 'mars-dasha', 'general'] },
  },
];

/**
 * The launch library: 50 checked verses exported from the engine
 * (engine/scripts/export_app_verses.py; the engine's data/verses.json is the
 * source of truth). Each passed 3 Sanskrit editions and 3 translations.
 */
export const LIBRARY_VERSES = libraryJson as unknown as Verse[];

export function findVerse(id: string): Verse | undefined {
  return LIBRARY_VERSES.find((v) => v.id === id) ?? SAMPLE_VERSES.find((v) => v.id === id);
}
