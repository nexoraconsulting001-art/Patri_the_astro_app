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
  AuthProvider, Chart, Language, MilanResult, Panchang, Profile, Rashifal, SamvadResult, User,
} from '@/domain/types';

export interface CalculationService {
  chart(profile: Profile): Chart;
  rashifal(rashi: number, day: string): Rashifal;
  panchang(day: string, place: string): Panchang;
  milan(a: Profile, b: Profile): MilanResult;
}

export interface Finding {
  id: string;
  text: string;
  ruleId: string;
}

export interface RulesService {
  findings(chart: Chart, day: string): Finding[];
}

export interface ExplanationService {
  answer(question: string, findings: Finding[], lang: Language): Promise<string>;
  samvad(question: string, findings: Finding[], lang: Language): SamvadResult;
}

export interface AuthService {
  signIn(provider: AuthProvider): Promise<User>;
  signOut(): Promise<void>;
}

export type PaymentOutcome = { ok: true; paymentId: string } | { ok: false; reason: 'disabled' | 'failed' | 'cancelled' };

export interface PaymentService {
  buyReport(productId: string, amountInr: number): Promise<PaymentOutcome>;
}
