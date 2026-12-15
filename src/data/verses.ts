import type { Verse } from '@/domain/types';

/**
 * Sample verse library. Every entry is 'pending' review: Phase 7 serves only
 * scholar-approved verses. Sanskrit text is shown as-is in every language.
 */
export const SAMPLE_VERSES: Verse[] = [
  {
    id: 'gita-2-47',
    source: 'gita',
    reference: 'Bhagavad Gita 2.47',
    sanskrit: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥',
    meaning: {
      en: 'Your right is to the work alone, never to its fruits. Do not let the fruit be your motive, and do not cling to inaction.',
      hi: 'तुम्हारा अधिकार केवल कर्म पर है, उसके फल पर कभी नहीं। फल को कर्म का कारण न बनाओ, और अकर्म में भी आसक्ति न हो।',
    },
    themes: ['work', 'career', 'anxiety'],
    reviewStatus: 'pending',
    clipUrl: null,
    audioUrl: null,
  },
  {
    id: 'ramayana-ayodhya-dharma',
    source: 'ramayana',
    reference: 'Valmiki Ramayana, Ayodhya Kanda',
    sanskrit: 'नाहमर्थपरो देवि लोकमावस्तुमुत्सहे।\nविद्धि मामृषिभिस्तुल्यं केवलं धर्ममास्थितम्॥',
    meaning: {
      en: 'O queen, I do not wish to live in this world devoted to wealth. Know me as equal to the sages, standing in dharma alone.',
      hi: 'हे देवी, मैं धन के लिए संसार में नहीं रहना चाहता। मुझे ऋषियों के समान, केवल धर्म में स्थित जानो।',
    },
    themes: ['duty', 'career', 'money'],
    reviewStatus: 'pending',
    clipUrl: null,
    audioUrl: null,
  },
];

export function findVerse(id: string): Verse | undefined {
  return SAMPLE_VERSES.find((v) => v.id === id);
}
