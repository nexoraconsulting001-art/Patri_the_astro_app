/** Report pricing (decided 2026-12-15): first report ₹29 launch offer, then ₹79 each. */
export const FIRST_REPORT_PRICE_INR = 29;
export const REPORT_PRICE_INR = 79;

export function priceForNextReport(reportsAlreadyBought: number): number {
  return reportsAlreadyBought <= 0 ? FIRST_REPORT_PRICE_INR : REPORT_PRICE_INR;
}
