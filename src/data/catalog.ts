import type { LifeArea, ReportProduct } from '@/domain/types';

export interface SuggestedQuestion {
  lifeArea: LifeArea;
  en: string;
  hi: string;
}

/** The question bank shown as suggestions in Samvad. Tapping one fills the box; nothing is spent until it is sent (P6-11). */
export const SUGGESTED_QUESTIONS: SuggestedQuestion[] = [
  { lifeArea: 'career', en: 'Will I find a better job this year?', hi: 'क्या इस साल मुझे बेहतर नौकरी मिलेगी?' },
  { lifeArea: 'marriage', en: 'When will I get married?', hi: 'मेरी शादी कब होगी?' },
  { lifeArea: 'property', en: 'Is this a good time to buy a house?', hi: 'क्या यह घर खरीदने का अच्छा समय है?' },
  { lifeArea: 'peace', en: 'How do I handle stress at work?', hi: 'काम के तनाव को कैसे संभालूँ?' },
  { lifeArea: 'money', en: 'Should I change jobs for a higher salary?', hi: 'क्या मुझे अधिक वेतन के लिए नौकरी बदलनी चाहिए?' },
  { lifeArea: 'health', en: 'What should I watch for my health this year?', hi: 'इस साल स्वास्थ्य में किस बात का ध्यान रखूँ?' },
];

export const REPORT_PRODUCTS: ReportProduct[] = [
  { id: 'career-2027', title: { en: 'Career and money 2027', hi: 'करियर और धन 2027' }, blurb: { en: 'Job changes, growth windows, D10 chart', hi: 'नौकरी बदलाव, प्रगति के समय, D10 कुंडली' } },
  { id: 'marriage', title: { en: 'Marriage and love', hi: 'विवाह और प्रेम' }, blurb: { en: 'Timing, partner traits, D9 chart', hi: 'समय, साथी के गुण, D9 कुंडली' } },
  { id: 'property', title: { en: 'Property and vehicle', hi: 'संपत्ति और वाहन' }, blurb: { en: 'Best years to buy, 4th house', hi: 'खरीदने के अच्छे वर्ष, चौथा भाव' } },
  { id: 'health', title: { en: 'Health and wellbeing', hi: 'स्वास्थ्य' }, blurb: { en: '6th house, periods to take care', hi: 'छठा भाव, सावधानी के समय' } },
  { id: 'life', title: { en: 'Full life report', hi: 'पूर्ण जीवन रिपोर्ट' }, blurb: { en: 'Every dasha to age 80', hi: '80 वर्ष तक हर दशा' } },
];

export interface CalculatorDef {
  slug: string;
  title: { en: string; hi: string };
}

/** Calculators live in the menu, not on the home screen. Public web pages come in Phase 8. */
export const CALCULATORS: CalculatorDef[] = [
  { slug: 'free-kundli', title: { en: 'Free Kundli', hi: 'मुफ़्त कुंडली' } },
  { slug: 'kundli-milan', title: { en: 'Kundli Milan', hi: 'कुंडली मिलान' } },
  { slug: 'mangal-dosha', title: { en: 'Mangal Dosha', hi: 'मंगल दोष' } },
  { slug: 'sade-sati', title: { en: 'Sade Sati', hi: 'साढ़े साती' } },
  { slug: 'dasha', title: { en: 'Dasha periods', hi: 'दशा काल' } },
  { slug: 'nakshatra', title: { en: 'Nakshatra finder', hi: 'नक्षत्र खोजें' } },
  { slug: 'lagna', title: { en: 'Lagna (Ascendant)', hi: 'लग्न' } },
  { slug: 'moon-sign', title: { en: 'Moon sign (Rashi)', hi: 'चंद्र राशि' } },
  { slug: 'numerology', title: { en: 'Numerology', hi: 'अंक ज्योतिष' } },
];
