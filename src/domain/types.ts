/**
 * Data models for Patri. Phase 1 keeps them on the device with sample data;
 * Phase 3 moves the same shapes into the database.
 */
import type { BankState } from './questionBank';

export type Language = 'en' | 'hi';
export type Gender = 'female' | 'male' | 'other';
export type Relation = 'self' | 'father' | 'mother' | 'partner' | 'child' | 'sibling' | 'other';
export type AuthProvider = 'google' | 'phone' | 'apple';

export interface User {
  id: string;
  name: string;
  email: string | null;
  /** Optional and unverified at launch (Google-only sign-in). */
  mobile: string | null;
  provider: AuthProvider;
  language: Language;
  createdAt: number;
}

export interface BirthDetails {
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM, 24-hour, or null when the time is unknown */
  time: string | null;
  timeUnknown: boolean;
  /** Display label, e.g. "Pune, Maharashtra" */
  place: string;
  /** GeoNames id, coordinates and IANA time zone of the chosen place */
  placeId: number | null;
  lat: number | null;
  lon: number | null;
  timeZone: string | null;
}

export interface Profile {
  id: string;
  userId: string;
  name: string;
  relation: Relation;
  gender: Gender;
  birth: BirthDetails;
}

export type Graha = 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn' | 'Rahu' | 'Ketu';

export interface GrahaPosition {
  graha: Graha;
  sign: number; // 0 = Mesha ... 11 = Meena
  degree: number; // 0..30 within the sign
  nakshatra: number; // 0..26
  pada: 1 | 2 | 3 | 4;
  retrograde: boolean;
  house: number; // 1..12
}

export interface DashaPeriod {
  lord: Graha;
  start: string; // YYYY-MM-DD
  end: string;
}

export interface Chart {
  profileId: string;
  /** null when birth time is unknown */
  lagna: number | null;
  rashi: number; // Moon sign
  nakshatra: number;
  grahas: GrahaPosition[];
  mahadasha: DashaPeriod[];
  current: { maha: Graha; antar: Graha; from: string; to: string; theme: string };
  /** true until the Phase 2 engine computes the real chart */
  isSample: boolean;
}

export interface Rashifal {
  rashi: number;
  day: string;
  text: { en: string; hi: string };
  /** Sample data only: the engine has no classical basis for these and leaves them out. */
  luckyColour?: { en: string; hi: string };
  luckyNumber?: number;
  mood: { en: string; hi: string };
  why: { en: string; hi: string };
  /** From the engine: supportive, mixed or needs_care */
  tone?: string;
  isSample: boolean;
}

export interface Panchang {
  day: string;
  place: string;
  tithi: string;
  nakshatra: string;
  vara: string;
  rahuKaal: string;
  abhijit: string;
  isSample: boolean;
}

export type VerseSource = 'ramayana' | 'gita';

/** Life areas used by suggested questions and verse tags. */
export const LIFE_AREAS = ['career', 'money', 'marriage', 'family', 'health', 'peace', 'education', 'property'] as const;
export type LifeArea = (typeof LIFE_AREAS)[number];

/** How the person feels or what they face: the second tag type. */
export const SITUATIONS = ['anxious', 'impatient', 'tempted', 'confused', 'low', 'stuck', 'conflict', 'loss'] as const;
export type Situation = (typeof SITUATIONS)[number];

/** Chart findings a verse answers: the third tag type. Rule ids from the rules engine map onto these. */
export const CHART_TRIGGERS = [
  'saturn-dasha', 'jupiter-dasha', 'rahu-dasha', 'mars-dasha', 'sade-sati',
  'moon-8th-transit', 'tenth-house-strong', 'seventh-house-afflicted', 'general',
] as const;
export type ChartTrigger = (typeof CHART_TRIGGERS)[number];

/** Exact place of a verse in its text, with the edition the numbering follows. */
export interface VerseCitation {
  work: 'Valmiki Ramayana' | 'Bhagavad Gita';
  /** Kanda number for the Ramayana (2 = Ayodhya), chapter for the Gita */
  book: number;
  /** Sarga for the Ramayana; absent for the Gita */
  chapter: number | null;
  verse: number;
  /** Edition or recension whose numbering is used */
  edition: string;
  speaker: string;
  addressee: string | null;
  /** "Shri Ram to Kaikeyi", shown beside the citation */
  context: { en: string; hi: string };
}

/** Meanings are always our own, written from the Sanskrit (decided 23 December). */
export interface TranslationSource {
  kind: 'own';
  /** e.g. "Patri team" */
  name: string;
}

/** What an entry is checked against: Sanskrit reference editions and published translations (compared, never copied). */
export interface VerseSources {
  editions: string[];
  translations: string[];
}

export interface VerseTags {
  lifeAreas: LifeArea[];
  situations: Situation[];
  triggers: ChartTrigger[];
}

/**
 * Result of the automated check that replaces the scholar review: Sanskrit and
 * citation compared word by word with the reference editions, meanings compared
 * with published translations for errors and copied sentences.
 */
export interface VerseCheck {
  status: 'pending' | 'passed' | 'flagged';
  checkedAt: string | null;
  issues: string[];
}

export interface Verse {
  id: string;
  source: VerseSource;
  citation: VerseCitation;
  sanskrit: string;
  meaning: { en: string; hi: string };
  translation: TranslationSource;
  sources: VerseSources;
  tags: VerseTags;
  /** Only entries whose check passed are served in production. Any edit returns an entry to pending (P4-16). */
  check: VerseCheck;
  clipUrl: string | null;
  audioUrl: string | null;
}

/** Aaj ka Rashifal guidance: one Ramayana and one Gita verse chosen from the day's horoscope. */
export interface DailyGuidance {
  day: string;
  ram: Verse;
  krishna: Verse;
  aajKaMarg: { en: string; hi: string };
  why: { en: string; hi: string };
  /** From the engine: the day's resolution line */
  sankalp?: { en: string; hi: string };
  isSample: boolean;
}

/** A verse beside a Samvad answer: the text and meaning come from the library by id. */
export interface SamvadVerse {
  id: string;
  /** How this verse's teaching applies to the question */
  why: string;
}

/**
 * One Samvad reply. An `answer` has the chart reading first, then one Gita and
 * one Ramayana verse and one step for today. `care` (someone may be at risk)
 * and `redirect` (not a question for Samvad) carry only `reading`.
 */
export interface SamvadAnswer {
  kind: 'answer' | 'care' | 'redirect';
  headline: string;
  reading: string;
  /** The placements and periods the reading rests on */
  points: string[];
  /** Dasha period that frames the answer, from the calculation */
  window: { from: string; to: string; maha: Graha; antar: Graha | null } | null;
  gita: SamvadVerse | null;
  ramayana: SamvadVerse | null;
  step: string;
  followUps: string[];
  /** Whether this reply costs one question */
  charge: boolean;
  /** template: built from the rules because Claude was not available */
  source: 'ai' | 'template' | 'fixed' | 'sample';
}

export interface Sankalp {
  day: string;
  text: string;
  done: boolean;
  /** Answer to "Did you do it?" asked the next day. */
  followedThrough?: boolean;
}

export interface SavedVerse {
  verseId: string;
  savedAt: number;
}

/** One asked Samvad question with its answer, per profile. */
export interface SamvadEntry {
  id: string;
  profileId: string;
  question: string;
  answer: SamvadAnswer;
  askedAt: number;
  isSample: boolean;
}

/** Which verses a profile's daily guidance used on a day, so they do not repeat (P4-17). */
export interface GuidanceLogEntry {
  profileId: string;
  day: string;
  verseIds: string[];
}

export type QuestionBank = BankState;

export interface ReportProduct {
  id: string;
  title: { en: string; hi: string };
  blurb: { en: string; hi: string };
}

export interface Report {
  id: string;
  productId: string;
  profileId: string;
  pricePaidInr: number;
  createdAt: number;
  status: 'pending' | 'ready';
}

export interface Payment {
  id: string;
  reportId: string;
  amountInr: number;
  provider: 'razorpay' | 'play' | 'apple' | 'placeholder';
  status: 'created' | 'confirmed' | 'failed';
  createdAt: number;
}

export interface MilanResult {
  aProfileId: string;
  bProfileId: string;
  total: number;
  max: 36;
  parts: { name: string; score: number; max: number }[];
  note: string;
  isSample: boolean;
}
