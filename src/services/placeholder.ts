/**
 * Phase 1 placeholder services. Nothing here is astrology: values are picked
 * deterministically from a hash of the input so screens show stable sample
 * data. Every result carries isSample: true and the screens show a mark.
 */
import { GRAHAS, KOOTAS, NAKSHATRA, VIMSHOTTARI } from '@/domain/astro';
import type {
  Chart, DashaPeriod, Graha, GrahaPosition, MilanResult, Panchang, Profile, Rashifal, SamvadResult, User,
} from '@/domain/types';
import { SAMPLE_VERSES } from '@/data/verses';
import type {
  AuthService, CalculationService, ExplanationService, Finding, PaymentService, RulesService,
} from './types';

/** FNV-1a 32-bit hash: stable across platforms. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function addYears(date: string, years: number): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCFullYear(d.getUTCFullYear() + Math.floor(years));
  d.setUTCMonth(d.getUTCMonth() + Math.round((years % 1) * 12));
  return d.toISOString().slice(0, 10);
}

export const placeholderCalculation: CalculationService = {
  chart(profile: Profile): Chart {
    const b = profile.birth;
    const seed = hash(`${b.date}|${b.time ?? ''}|${b.place.trim().toLowerCase()}`);
    const rashi = seed % 12;
    const nakshatra = (seed >>> 4) % 27;
    const lagna = b.timeUnknown ? null : (seed >>> 8) % 12;
    const grahas: GrahaPosition[] = GRAHAS.map((g, i) => {
      const s = hash(`${seed}-${g}`);
      const sign = g === 'Moon' ? rashi : s % 12;
      return {
        graha: g as Graha,
        sign,
        degree: (s >>> 5) % 30,
        nakshatra: g === 'Moon' ? nakshatra : (s >>> 9) % 27,
        pada: (((s >>> 13) % 4) + 1) as 1 | 2 | 3 | 4,
        retrograde: g === 'Rahu' || g === 'Ketu' ? true : i > 1 && (s >>> 15) % 5 === 0,
        house: lagna === null ? ((sign - rashi + 12) % 12) + 1 : ((sign - lagna + 12) % 12) + 1,
      };
    });
    // Sample Vimshottari layout starting from the nakshatra lord. Real balance-at-birth comes in Phase 2.
    const startIdx = nakshatra % 9;
    const mahadasha: DashaPeriod[] = [];
    let cursor = b.date;
    for (let k = 0; k < 9; k++) {
      const { lord, years } = VIMSHOTTARI[(startIdx + k) % 9];
      const end = addYears(cursor, k === 0 ? years * (((seed >>> 12) % 90) + 10) / 100 : years);
      mahadasha.push({ lord, start: cursor, end });
      cursor = end;
    }
    const today = new Date().toISOString().slice(0, 10);
    const cur = mahadasha.find((p) => p.start <= today && today < p.end) ?? mahadasha[0];
    const antar = VIMSHOTTARI[(VIMSHOTTARI.findIndex((v) => v.lord === cur.lord) + 1 + (seed % 8)) % 9].lord;
    return {
      profileId: profile.id,
      lagna,
      rashi,
      nakshatra,
      grahas,
      mahadasha,
      current: { maha: cur.lord, antar, from: cur.start, to: cur.end, theme: 'home, partnership and patience' },
      isSample: true,
    };
  },

  rashifal(rashi: number, day: string): Rashifal {
    const s = hash(`${rashi}|${day}`);
    const texts = [
      { en: "A patient day. Finish what's pending before starting anything new.", hi: 'धैर्य का दिन। नया शुरू करने से पहले अधूरा काम पूरा करें।' },
      { en: 'Good for talks with family. Speak softly and listen first.', hi: 'परिवार से बात के लिए अच्छा दिन। धीरे बोलें और पहले सुनें।' },
      { en: 'Effort at work is noticed. Avoid lending money today.', hi: 'काम में मेहनत दिखेगी। आज पैसा उधार देने से बचें।' },
      { en: 'A calm mind brings the right answer. Take a short walk.', hi: 'शांत मन सही उत्तर लाता है। थोड़ा टहलें।' },
    ];
    const colours = [{ en: 'White', hi: 'सफ़ेद' }, { en: 'Saffron', hi: 'केसरिया' }, { en: 'Green', hi: 'हरा' }, { en: 'Blue', hi: 'नीला' }];
    const moods = [{ en: 'Steady', hi: 'स्थिर' }, { en: 'Hopeful', hi: 'आशावान' }, { en: 'Focused', hi: 'एकाग्र' }];
    return {
      rashi,
      day,
      text: texts[s % texts.length],
      luckyColour: colours[(s >>> 3) % colours.length],
      luckyNumber: ((s >>> 6) % 9) + 1,
      mood: moods[(s >>> 9) % moods.length],
      why: { en: 'Sample reason. The real transit behind this line arrives with the calculation engine.', hi: 'नमूना कारण। असली गोचर कारण गणना इंजन के साथ आएगा।' },
      isSample: true,
    };
  },

  panchang(day: string, place: string): Panchang {
    const s = hash(`${day}|${place}`);
    const tithis = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima'];
    const vara = ['Ravivar', 'Somvar', 'Mangalvar', 'Budhvar', 'Guruvar', 'Shukravar', 'Shanivar'][new Date(day + 'T12:00:00Z').getUTCDay()];
    return {
      day,
      place,
      tithi: tithis[s % tithis.length],
      nakshatra: NAKSHATRA[(s >>> 4) % 27],
      vara,
      rahuKaal: '15:14–16:36',
      abhijit: '11:59–12:43',
      isSample: true,
    };
  },

  milan(a: Profile, b: Profile): MilanResult {
    const s = hash(`${a.id}|${b.id}`) ^ hash(`${b.id}|${a.id}`); // symmetric
    const parts = KOOTAS.map((k, i) => ({ name: k.name, max: k.max, score: Math.min(k.max, ((s >>> (i * 3)) % (k.max + 1))) }));
    const total = parts.reduce((n, p) => n + p.score, 0);
    return {
      aProfileId: a.id,
      bProfileId: b.id,
      total,
      max: 36,
      parts,
      note: total >= 18 ? 'Sample: 18 or more is traditionally accepted.' : 'Sample: below 18 needs a closer look.',
      isSample: true,
    };
  },
};

export const placeholderRules: RulesService = {
  findings(chart: Chart, day: string): Finding[] {
    return [
      { id: `f-${chart.profileId}-${day}-1`, ruleId: 'sample-dasha', text: `Running ${chart.current.maha}–${chart.current.antar} dasha (sample).` },
    ];
  },
};

export const placeholderExplanation: ExplanationService = {
  async answer(question: string, findings: Finding[], lang) {
    const f = findings.map((x) => x.text).join(' ');
    return lang === 'hi'
      ? `नमूना उत्तर: "${question}" का असली उत्तर आपकी कुंडली के नियमों से चरण 4 में बनेगा। ${f}`
      : `Sample answer: the real answer to "${question}" will come from your chart's rules in Phase 4. ${f}`;
  },
  samvad(question: string, _findings: Finding[]): SamvadResult {
    const ram = SAMPLE_VERSES.find((v) => v.source === 'ramayana')!;
    const krishna = SAMPLE_VERSES.find((v) => v.source === 'gita')!;
    return {
      question,
      ram,
      krishna,
      aajKaMarg: {
        en: 'Do your present work fully today. Decide on the new role by what it teaches you and whether it keeps you in dharma, not by the salary alone.',
        hi: 'आज अपना वर्तमान कार्य पूरे मन से करें। नई नौकरी का निर्णय केवल वेतन से नहीं, इससे करें कि वह क्या सिखाती है और क्या आपको धर्म में रखती है।',
      },
      why: { en: 'Sample: joined from both verses for your current dasha.', hi: 'नमूना: आपकी वर्तमान दशा के लिए दोनों श्लोकों से जोड़ा गया।' },
      isSample: true,
    };
  },
};

/** Stand-in sign-in: returns a fixed test user. Phase 3 replaces it with real Google sign-in. */
export const placeholderAuth: AuthService = {
  async signIn(provider): Promise<User> {
    return {
      id: `test-${provider}-user`,
      name: '',
      email: provider === 'google' ? 'test.user@example.com' : null,
      mobile: null,
      provider,
      language: 'en',
      createdAt: Date.now(),
    };
  },
  async signOut() {},
};

export const placeholderPayment: PaymentService = {
  async buyReport() {
    return { ok: false, reason: 'disabled' };
  },
};
