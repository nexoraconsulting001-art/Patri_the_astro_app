/**
 * Service interfaces. Screens depend only on these. Each Phase 1 placeholder
 * is replaced by the real service in its phase without changing any screen:
 *   CalculationService  -> Phase 2 (Swiss Ephemeris server)
 *   RulesService        -> Phase 4 (rules engine)
 *   ExplanationService  -> Phase 4 (language model narrating findings only)
 *   AuthService         -> Phase 3 (Google sign-in, OTP/Apple behind switches)
 *   PaymentService      -> Phase 9 (Razorpay web, Play billing Android)
 */
import type {
  AuthProvider, Chart, ChartTrigger, DailyGuidance, Language, MilanResult, Panchang, Profile, Rashifal, SamvadAnswer, User,
} from '@/domain/types';

export interface CalculationService {
  chart(profile: Profile): Chart;
  rashifal(rashi: number, day: string): Rashifal;
  panchang(day: string, place: string): Panchang;
  milan(a: Profile, b: Profile): MilanResult;
}

export interface Finding {
  id: string;
  text: { en: string; hi: string };
  ruleId: string;
  /** Verse-library triggers this finding stands for */
  triggers: ChartTrigger[];
  /** Time window the finding covers, when it has one (YYYY-MM-DD) */
  window?: { from: string; to: string };
}

export interface RulesService {
  findings(chart: Chart, day: string): Finding[];
}

export interface ExplanationService {
  /** Samvad: reading and timing from the findings, then one library verse and one guidance line. */
  answer(question: string, findings: Finding[], lang: Language): Promise<SamvadAnswer>;
  /** Aaj ka Rashifal guidance: one Ramayana and one Gita verse chosen by the verse selector. */
  dailyGuidance(input: { profileId: string; day: string; findings: Finding[]; recentVerseIds: string[] }): DailyGuidance;
}

export interface AuthService {
  signIn(provider: AuthProvider): Promise<User>;
  signOut(): Promise<void>;
}

export type PaymentOutcome = { ok: true; paymentId: string } | { ok: false; reason: 'disabled' | 'failed' | 'cancelled' };

export interface PaymentService {
  buyReport(productId: string, amountInr: number): Promise<PaymentOutcome>;
}
