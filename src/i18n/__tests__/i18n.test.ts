import { SAMPLE_VERSES } from '@/data/verses';
import { pick, translate } from '..';
import { en, hi } from '../strings';

describe('P1-12 language switch', () => {
  it('has a Hindi string for every English key', () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
    for (const k of Object.keys(en) as (keyof typeof en)[]) expect(hi[k].length).toBeGreaterThan(0);
  });
  it('changes labels between languages', () => {
    expect(translate('en', 'tab.today')).toBe('Aaj ka Rashifal');
    expect(translate('hi', 'tab.today')).toBe('आज का राशिफल');
  });
  it('fills in variables', () => {
    expect(translate('en', 'reports.buy', { price: 29 })).toBe('Buy for ₹29');
  });
  it('keeps Sanskrit verse text the same in every language, only the meaning changes', () => {
    for (const v of SAMPLE_VERSES) {
      expect(v.sanskrit).toMatch(/[ऀ-ॿ]/);
      expect(pick('en', v.meaning)).not.toBe(pick('hi', v.meaning));
    }
  });
});
