import type { Profile } from '@/domain/types';
import { placeholderCalculation, placeholderExplanation, placeholderPayment, placeholderRules } from '../placeholder';

const a: Profile = { id: 'p1', userId: 'u', name: 'A', relation: 'self', gender: 'female', birth: { date: '1995-08-21', time: '06:45', timeUnknown: false, place: 'Pune', placeId: 1259229, lat: 18.5196, lon: 73.8554, timeZone: 'Asia/Kolkata' } };
const b: Profile = { ...a, id: 'p2', name: 'B', birth: { date: '1993-03-02', time: '22:10', timeUnknown: false, place: 'Delhi', placeId: 1259229, lat: 18.5196, lon: 73.8554, timeZone: 'Asia/Kolkata' } };

describe('placeholder services (P1-14: always marked as sample)', () => {
  it('returns the same chart for the same input', () => {
    expect(placeholderCalculation.chart(a)).toEqual(placeholderCalculation.chart({ ...a }));
  });
  it('marks every result as sample data', () => {
    expect(placeholderCalculation.chart(a).isSample).toBe(true);
    expect(placeholderCalculation.rashifal(1, '2026-12-15').isSample).toBe(true);
    expect(placeholderCalculation.panchang('2026-12-15', 'Pune').isSample).toBe(true);
    expect(placeholderCalculation.milan(a, b).isSample).toBe(true);
    const chart = placeholderCalculation.chart(a);
    expect(placeholderExplanation.samvad('q', placeholderRules.findings(chart, '2026-12-15'), 'en').isSample).toBe(true);
  });
  it('gives a chart with 9 grahas, the Moon in the rashi, and no lagna when time is unknown', () => {
    const c = placeholderCalculation.chart(a);
    expect(c.grahas).toHaveLength(9);
    expect(c.grahas.find((g) => g.graha === 'Moon')?.sign).toBe(c.rashi);
    expect(placeholderCalculation.chart({ ...a, birth: { ...a.birth, time: null, timeUnknown: true } }).lagna).toBeNull();
  });
  it('lays out 9 consecutive mahadasha periods', () => {
    const d = placeholderCalculation.chart(a).mahadasha;
    expect(d).toHaveLength(9);
    for (let i = 1; i < d.length; i++) expect(d[i].start).toBe(d[i - 1].end);
  });
  it('Milan totals its eight parts, stays within 36, and is the same either way round', () => {
    const m = placeholderCalculation.milan(a, b);
    expect(m.parts).toHaveLength(8);
    expect(m.total).toBe(m.parts.reduce((n, p) => n + p.score, 0));
    expect(m.total).toBeLessThanOrEqual(36);
    expect(placeholderCalculation.milan(b, a).total).toBe(m.total);
  });
  it('Samvad uses one Ramayana and one Gita verse with references', () => {
    const r = placeholderExplanation.samvad('q', [], 'en');
    expect(r.ram.source).toBe('ramayana');
    expect(r.krishna.source).toBe('gita');
    expect(r.krishna.reference).toBe('Bhagavad Gita 2.47');
  });
  it('payments are switched off and charge nothing', async () => {
    await expect(placeholderPayment.buyReport('career-2027', 29)).resolves.toEqual({ ok: false, reason: 'disabled' });
  });
});
