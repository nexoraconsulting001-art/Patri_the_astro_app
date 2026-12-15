import { expect, type Locator, type Page } from '@playwright/test';

/** Inactive tabs stay mounted but hidden, so always pick the visible match. */
export function byId(page: Page, id: string): Locator {
  return page.getByTestId(id).filter({ visible: true }).first();
}

export interface SignUpOptions {
  name?: string;
  date?: string;
  time?: string;
  place?: string;
  mobile?: string;
}

/** Stand-in Google sign-in plus birth details; ends on Today. */
export async function signUp(page: Page, o: SignUpOptions = {}) {
  await page.goto('/');
  await byId(page, 'signin-google').click();
  await expect(page).toHaveURL(/\/birth-details$/);
  await byId(page, 'field-name').fill(o.name ?? 'Ananya');
  if (o.mobile) await byId(page, 'field-mobile').fill(o.mobile);
  await byId(page, 'field-date').fill(o.date ?? '1995-08-21');
  await byId(page, 'field-time').fill(o.time ?? '06:45');
  await byId(page, 'field-place').fill(o.place ?? 'Pune');
  await byId(page, 'gender-female').click();
  await byId(page, 'birth-submit').click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(byId(page, 'screen-today')).toBeVisible();
}

export async function balanceOnAsk(page: Page): Promise<string> {
  await page.goto('/ask');
  const el = byId(page, 'bank-balance');
  await expect(el).toBeVisible();
  return (await el.innerText()).trim();
}

/** A fixed IST time as a Date, for page.clock. */
export const ist = (s: string) => new Date(`${s}+05:30`);
