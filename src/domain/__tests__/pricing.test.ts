import { priceForNextReport } from '../pricing';

describe('report pricing', () => {
  it('charges ₹29 for the first report and ₹79 after', () => {
    expect(priceForNextReport(0)).toBe(29);
    expect(priceForNextReport(1)).toBe(79);
    expect(priceForNextReport(5)).toBe(79);
  });
});
