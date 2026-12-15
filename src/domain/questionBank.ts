/**
 * Question bank rules (decided by Pardhan, 2026-12-15):
 *  - 3 welcome questions at signup.
 *  - +1 for each IST day the user views Today's reading (once per day, not per view).
 *    The signup day itself is covered by the welcome 3, so it earns no extra credit.
 *  - No separate cap; the natural maximum is 3 kept + 7 daily = 10 by Sunday.
 *  - Every Monday 00:00 IST, any balance above 3 is trimmed to 3. A balance below 3 is not topped up.
 *
 * Pure functions: `now` is always passed in, so the server can run the same rules in Phase 6.
 */
import { istDayKey, istWeekStartKey } from './time';

export const WELCOME_QUESTIONS = 3;
export const WEEKLY_KEEP = 3;

export interface BankState {
  balance: number;
  /** IST day the user signed up; no daily credit on this day. */
  signupDay: string;
  /** IST day of the last Today-view credit. */
  lastCreditDay: string | null;
  /** IST Monday of the week whose trim has already been applied. */
  trimmedWeek: string;
}

export function newBank(now: Date | number): BankState {
  return {
    balance: WELCOME_QUESTIONS,
    signupDay: istDayKey(now),
    lastCreditDay: null,
    trimmedWeek: istWeekStartKey(now),
  };
}

/** Applies the Monday trim if a new IST week has started since the last trim. */
export function applyWeeklyTrim(bank: BankState, now: Date | number): BankState {
  const week = istWeekStartKey(now);
  if (week === bank.trimmedWeek) return bank;
  return { ...bank, balance: Math.min(bank.balance, WEEKLY_KEEP), trimmedWeek: week };
}

export interface CreditResult {
  bank: BankState;
  credited: boolean;
}

/** Call whenever Today's reading is viewed. Credits at most once per IST day. */
export function creditTodayView(bank: BankState, now: Date | number): CreditResult {
  const trimmed = applyWeeklyTrim(bank, now);
  const day = istDayKey(now);
  if (day === trimmed.signupDay || day === trimmed.lastCreditDay) {
    return { bank: trimmed, credited: false };
  }
  return { bank: { ...trimmed, balance: trimmed.balance + 1, lastCreditDay: day }, credited: true };
}

export type SpendResult = { ok: true; bank: BankState } | { ok: false; bank: BankState; reason: 'empty' };

/** Takes one question. Never lets the balance go below zero. */
export function spendQuestion(bank: BankState, now: Date | number): SpendResult {
  const trimmed = applyWeeklyTrim(bank, now);
  if (trimmed.balance < 1) return { ok: false, bank: trimmed, reason: 'empty' };
  return { ok: true, bank: { ...trimmed, balance: trimmed.balance - 1 } };
}

/** Puts a question back, e.g. when an answer fails midway. */
export function refundQuestion(bank: BankState): BankState {
  return { ...bank, balance: bank.balance + 1 };
}

/** How many questions will be trimmed at the next Monday (shown as a reminder). */
export function expiringAtNextTrim(bank: BankState): number {
  return Math.max(0, bank.balance - WEEKLY_KEEP);
}
