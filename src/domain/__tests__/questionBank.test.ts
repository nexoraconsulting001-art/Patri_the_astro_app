import {
  applyWeeklyTrim, creditTodayView, expiringAtNextTrim, newBank, refundQuestion, spendQuestion, type BankState,
} from '../questionBank';
import { istDayKey, istWeekStartKey } from '../time';

// 2026-12-14 is a Monday. Times are given in IST (+05:30).
const ist = (s: string) => new Date(`${s}+05:30`).getTime();
const TUE = ist('2026-12-15T10:00:00');

function viewDays(bank: BankState, days: string[]): BankState {
  return days.reduce((b, d) => creditTodayView(b, ist(`${d}T09:00:00`)).bank, bank);
}

describe('IST time helpers', () => {
  it('uses the IST calendar day, not UTC', () => {
    expect(istDayKey(ist('2026-12-15T00:10:00'))).toBe('2026-12-15'); // still 14 Dec in UTC
    expect(istDayKey(ist('2026-12-15T23:59:00'))).toBe('2026-12-15');
  });
  it('finds the Monday that starts the IST week', () => {
    expect(istWeekStartKey(ist('2026-12-14T00:00:00'))).toBe('2026-12-14');
    expect(istWeekStartKey(ist('2026-12-20T23:59:00'))).toBe('2026-12-14'); // Sunday
    expect(istWeekStartKey(ist('2026-12-21T00:00:00'))).toBe('2026-12-21'); // next Monday
  });
});

describe('P1-08 signup', () => {
  it('starts a new user with 3 questions', () => {
    expect(newBank(TUE).balance).toBe(3);
  });
  it('gives no extra credit for viewing Today on the signup day', () => {
    const r = creditTodayView(newBank(TUE), TUE + 60_000);
    expect(r.credited).toBe(false);
    expect(r.bank.balance).toBe(3);
  });
});

describe('P1-09 one credit per day viewed, not per view', () => {
  it('adds exactly 1 per day over 3 days, with 2 views on one day', () => {
    let b = newBank(TUE);
    b = creditTodayView(b, ist('2026-12-16T08:00:00')).bank;
    b = creditTodayView(b, ist('2026-12-16T20:00:00')).bank; // second view same day
    b = creditTodayView(b, ist('2026-12-17T08:00:00')).bank;
    b = creditTodayView(b, ist('2026-12-18T08:00:00')).bank;
    expect(b.balance).toBe(6);
  });
  it('treats 23:59 and 00:01 IST as two different days', () => {
    let b = newBank(ist('2026-12-15T09:00:00'));
    b = creditTodayView(b, ist('2026-12-16T23:59:00')).bank;
    b = creditTodayView(b, ist('2026-12-17T00:01:00')).bank;
    expect(b.balance).toBe(5);
  });
});

describe('P1-10 Monday trim', () => {
  it('trims 7 to 3 on Monday', () => {
    const b = viewDays(newBank(TUE), ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']);
    expect(b.balance).toBe(7);
    expect(applyWeeklyTrim(b, ist('2026-12-21T00:00:00')).balance).toBe(3);
  });
  it('leaves 2 at 2 (no top-up)', () => {
    let b = newBank(TUE);
    const r = spendQuestion(b, TUE);
    expect(r.ok).toBe(true);
    b = r.bank;
    expect(applyWeeklyTrim(b, ist('2026-12-21T00:00:00')).balance).toBe(2);
  });
  it('trims before crediting the Monday view: 7 becomes 3 then +1', () => {
    const b = viewDays(newBank(TUE), ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']);
    expect(creditTodayView(b, ist('2026-12-21T09:00:00')).bank.balance).toBe(4);
  });
  it('reaches the natural maximum of 10 by Sunday for an existing user', () => {
    let b = applyWeeklyTrim(newBank(TUE), ist('2026-12-21T00:00:00'));
    b = viewDays(b, ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
    expect(b.balance).toBe(10);
    expect(expiringAtNextTrim(b)).toBe(7);
    expect(applyWeeklyTrim(b, ist('2026-12-28T00:00:00')).balance).toBe(3);
  });
  it('applies the trim only once per week', () => {
    let b = viewDays(newBank(TUE), ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']);
    b = applyWeeklyTrim(b, ist('2026-12-21T00:00:00'));
    b = viewDays(b, ['2026-12-22', '2026-12-23']);
    expect(applyWeeklyTrim(b, ist('2026-12-24T10:00:00')).balance).toBe(5);
  });
  it('a Sunday signup has 3 on Sunday and still 3 after Monday', () => {
    const sun = ist('2026-12-20T18:00:00');
    const b = newBank(sun);
    expect(b.balance).toBe(3);
    expect(applyWeeklyTrim(b, ist('2026-12-21T00:00:00')).balance).toBe(3);
  });
});

describe('P1-11 asking', () => {
  it('spends 1 to reach 0, then blocks', () => {
    const b: BankState = { ...newBank(TUE), balance: 1 };
    const first = spendQuestion(b, TUE);
    expect(first.ok).toBe(true);
    expect(first.bank.balance).toBe(0);
    const second = spendQuestion(first.bank, TUE);
    expect(second.ok).toBe(false);
    expect(second.bank.balance).toBe(0);
  });
  it('refund puts a question back', () => {
    expect(refundQuestion({ ...newBank(TUE), balance: 0 }).balance).toBe(1);
  });
});
