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
  luckyColour: { en: string; hi: string };
  luckyNumber: number;
  mood: { en: string; hi: string };
  why: { en: string; hi: string };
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

export interface Verse {
  id: string;
  source: VerseSource;
  reference: string;
  sanskrit: string;
  meaning: { en: string; hi: string };
  themes: string[];
  /** Only scholar-approved verses may be served in production (Phase 7). */
  reviewStatus: 'pending' | 'approved' | 'rejected';
  clipUrl: string | null;
  audioUrl: string | null;
}

export interface SamvadResult {
  question: string;
  ram: Verse;
  krishna: Verse;
  aajKaMarg: { en: string; hi: string };
  why: { en: string; hi: string };
  isSample: boolean;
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

export interface AskEntry {
  id: string;
  profileId: string;
  question: string;
  answer: string;
  verseRefs: string[];
  askedAt: number;
  isSample: boolean;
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
