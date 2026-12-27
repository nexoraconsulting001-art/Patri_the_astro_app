/**
 * Phase 1 placeholder services. Nothing here is astrology: values are picked
 * deterministically from a hash of the input so screens show stable sample
 * data. Every result carries isSample: true and the screens show a mark.
 */
import { GRAHAS, KOOTAS, NAKSHATRA, VIMSHOTTARI } from '@/domain/astro';
import type {
  Chart, ChartTrigger, DailyGuidance, DashaPeriod, Graha, GrahaPosition, LifeArea, MilanResult, Panchang, Profile, Rashifal, SamvadAnswer, User,
} from '@/domain/types';
import { SERVE_PENDING_SAMPLE_VERSES } from '@/config/features';
import { SUGGESTED_QUESTIONS } from '@/data/catalog';
import { SAMPLE_VERSES } from '@/data/verses';
import { lifeAreaOfQuestion, selectVerse } from '@/domain/verseLibrary';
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

const DASHA_TRIGGER: Partial<Record<Graha, ChartTrigger>> = {
  Saturn: 'saturn-dasha', Jupiter: 'jupiter-dasha', Rahu: 'rahu-dasha', Mars: 'mars-dasha',
};

export const placeholderRules: RulesService = {
  findings(chart: Chart, day: string): Finding[] {
    const { maha, antar, from, to } = chart.current;
    const out: Finding[] = [
      {
        id: `f-${chart.profileId}-${day}-dasha`,
        ruleId: 'sample-dasha',
        text: { en: `${maha}–${antar} dasha (sample)`, hi: `${maha}–${antar} दशा (नमूना)` },
        triggers: [DASHA_TRIGGER[maha] ?? 'general'],
        window: { from, to },
      },
    ];
    if (hash(`${chart.profileId}|${day}`) % 3 === 0) {
      out.push({
        id: `f-${chart.profileId}-${day}-moon8`,
        ruleId: 'sample-moon-8th',
        text: { en: 'Transit Moon in the 8th from your Moon sign (sample)', hi: 'गोचर चंद्र आपकी राशि से 8वें भाव में (नमूना)' },
        triggers: ['moon-8th-transit'],
      });
    }
    return out;
  },
};

/** Sample teaching and daily step for each placeholder verse. Phase 7 replaces these with reviewed text. */
const VERSE_NOTES: Record<string, { teaching: { en: string; hi: string }; marg: { en: string; hi: string } }> = {
  'ramayana-2-19-20': {
    teaching: { en: 'dharma before profit', hi: 'लाभ से पहले धर्म' },
    marg: { en: 'Stop counting the gain today. Finish one pending task, honestly.', hi: 'आज लाभ का हिसाब छोड़िए। एक अधूरा काम ईमानदारी से पूरा कीजिए।' },
  },
  'ramayana-2-18-30': {
    teaching: { en: 'keep your word', hi: 'अपना वचन निभाइए' },
    marg: { en: 'Keep one promise today that you have been putting off.', hi: 'आज एक टाला हुआ वचन पूरा कीजिए।' },
  },
  'gita-2-47': {
    teaching: { en: 'mind the work, not the fruit', hi: 'फल नहीं, कर्म पर ध्यान' },
    marg: { en: 'Give your full attention to one piece of work today, and let the result be.', hi: 'आज एक काम पर पूरा ध्यान दीजिए, और परिणाम छोड़ दीजिए।' },
  },
  'gita-6-5': {
    teaching: { en: 'lift yourself by your own effort', hi: 'अपने प्रयास से स्वयं को उठाइए' },
    marg: { en: 'Take one small step today that you have been waiting for someone else to start.', hi: 'आज वह एक छोटा कदम खुद उठाइए जिसके लिए आप किसी और का इंतज़ार कर रहे थे।' },
  },
  'gita-2-14': {
    teaching: { en: 'bear what comes and goes with patience', hi: 'आने-जाने वाले सुख-दुख धैर्य से सहिए' },
    marg: { en: "When today feels heavy, pause and remember it will pass. Don't decide in a hurry.", hi: 'आज मन भारी लगे तो रुकिए और याद रखिए, यह भी बीत जाएगा। जल्दबाज़ी में निर्णय न लें।' },
  },
  'gita-3-35': {
    teaching: { en: 'your own path, even imperfect', hi: 'अपना मार्ग, अधूरा भी, श्रेष्ठ' },
    marg: { en: "Do today's task your own way. Don't copy someone else's path.", hi: 'आज अपना काम अपने ढंग से कीजिए। किसी और के मार्ग की नकल न करें।' },
  },
};

const noteFor = (id: string) =>
  VERSE_NOTES[id] ?? { teaching: { en: 'a teaching for today', hi: 'आज की सीख' }, marg: { en: 'Take one honest step today.', hi: 'आज एक ईमानदार कदम उठाइए।' } };

const DAILY_AREAS: LifeArea[] = ['career', 'money', 'family', 'peace'];

const SAMPLE_HEADLINES: Record<LifeArea, { en: string; hi: string }> = {
  career: { en: 'Yes, openings will come, but not in a rush.', hi: 'हाँ, अवसर बनेंगे, पर जल्दबाज़ी में नहीं।' },
  money: { en: 'Gains are steady if you avoid quick shortcuts.', hi: 'जल्दी के रास्तों से बचें तो लाभ स्थिर रहेगा।' },
  marriage: { en: 'The coming period favours talks; go step by step.', hi: 'आने वाला समय बातचीत के लिए अनुकूल है; धीरे-धीरे आगे बढ़ें।' },
  family: { en: 'Patience at home brings the change you want.', hi: 'घर में धैर्य से वह बदलाव आएगा जो आप चाहते हैं।' },
  health: { en: 'Steady routines matter more than quick fixes now.', hi: 'अभी जल्दी के उपायों से अधिक नियमित दिनचर्या ज़रूरी है।' },
  peace: { en: 'This pressure is a phase; your steadiness carries you through.', hi: 'यह दबाव एक दौर है; आपकी स्थिरता आपको पार ले जाएगी।' },
  education: { en: 'Effort now pays off in the next window.', hi: 'अभी का परिश्रम अगले समय में फल देगा।' },
  property: { en: 'Prepare now; decide when the window opens.', hi: 'अभी तैयारी करें; समय आने पर निर्णय लें।' },
};

/** The sample dasha finding reads "Saturn–Venus dasha (sample)". */
const chartLord = (f: Finding) => f.text.en.split('–')[0] as Graha;

export const placeholderExplanation: ExplanationService = {
  async answer(question: string, findings: Finding[], lang): Promise<SamvadAnswer> {
    const area = lifeAreaOfQuestion(question);
    const triggers = findings.flatMap((f) => f.triggers);
    const opts = { allowPending: SERVE_PENDING_SAMPLE_VERSES };
    const gita = selectVerse(SAMPLE_VERSES, { source: 'gita', lifeArea: area, triggers, seed: question }, opts);
    const ramayana = selectVerse(SAMPLE_VERSES, { source: 'ramayana', lifeArea: area, triggers, seed: question }, opts);
    if (!gita || !ramayana) throw new Error('No servable verse in the library');
    const dasha = findings.find((f) => f.window);
    const hi = lang === 'hi';
    const why = (id: string) => (hi ? `इस उत्तर के लिए सीख: ${noteFor(id).teaching.hi}।` : `The teaching for this answer: ${noteFor(id).teaching.en}.`);
    return {
      kind: 'answer',
      headline: SAMPLE_HEADLINES[area][lang],
      reading: hi
        ? 'नमूना उत्तर। असली उत्तर आपकी कुंडली के भाव, ग्रह और दशा से बनता है।'
        : 'Sample answer. The real reading comes from the houses, planets and dasha of your chart.',
      points: findings.map((f) => f.text[lang]),
      window: dasha?.window ? { ...dasha.window, maha: chartLord(dasha), antar: null } : null,
      gita: { id: gita.id, why: why(gita.id) },
      ramayana: { id: ramayana.id, why: why(ramayana.id) },
      step: noteFor(gita.id).marg[lang],
      followUps: SUGGESTED_QUESTIONS.filter((s) => s[lang] !== question).slice(0, 2).map((s) => s[lang]),
      charge: true,
      source: 'sample',
    };
  },

  dailyGuidance({ profileId, day, findings, recentVerseIds }): DailyGuidance {
    const triggers = findings.flatMap((f) => f.triggers);
    const lifeArea = DAILY_AREAS[hash(`${profileId}|${day}|area`) % DAILY_AREAS.length];
    const opts = { allowPending: SERVE_PENDING_SAMPLE_VERSES };
    const seed = `${profileId}|${day}`;
    const ram = selectVerse(SAMPLE_VERSES, { source: 'ramayana', lifeArea, triggers, avoid: recentVerseIds, seed }, opts);
    const krishna = selectVerse(SAMPLE_VERSES, { source: 'gita', lifeArea, triggers, avoid: recentVerseIds, seed }, opts);
    if (!ram || !krishna) throw new Error('No servable verse in the library');
    const r = noteFor(ram.id).teaching;
    const k = noteFor(krishna.id).teaching;
    return {
      day,
      ram,
      krishna,
      aajKaMarg: noteFor(krishna.id).marg,
      why: {
        en: `Ram: ${r.en}. Krishna: ${k.en}. One step for today from both.`,
        hi: `राम: ${r.hi}। कृष्ण: ${k.hi}। दोनों से आज का एक कदम।`,
      },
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
