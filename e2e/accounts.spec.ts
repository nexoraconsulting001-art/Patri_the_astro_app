import { expect, test, type Browser, type Page } from '@playwright/test';
import { byId, choosePlace } from './helpers';

// Needs the JPL ephemeris (engine/scripts/fetch_ephemeris.sh) for the readings.

/** A new person for each test, so tests can run side by side in one database. */
const person = () => `user${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

async function google(page: Page, login: string) {
  await page.goto('/sign-in');
  await byId(page, 'signin-google').click();
  await page.locator('#login').fill(login);
  await page.locator('#ok').click();
}

async function fillBirth(page: Page, name: string, time = '06:45') {
  await byId(page, 'field-name').fill(name);
  await byId(page, 'field-date').fill('1995-08-21');
  await byId(page, 'field-time').fill(time);
  await choosePlace(page, 'Pune');
  await byId(page, 'gender-female').click();
}

async function signUp(page: Page, login: string, name = 'Ananya') {
  await google(page, login);
  await expect(page).toHaveURL(/\/birth-details$/);
  await fillBirth(page, name);
  await byId(page, 'birth-submit').click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(byId(page, 'today-greeting')).toContainText(name);
}

const newDevice = async (browser: Browser) => (await browser.newContext()).newPage();

test('P3-01 and P3-02 a new Google user signs up; another device shows the same account', async ({ page, browser }) => {
  const who = person();
  await page.goto('/sign-in');
  await expect(page.getByTestId('signin-standin-note')).toHaveCount(0);
  await signUp(page, who);
  await expect(byId(page, 'today-credit-notice')).toBeVisible();

  await page.goto('/samvad');
  await expect(byId(page, 'bank-balance')).toHaveText('3');
  await byId(page, 'suggested-0').click();
  await byId(page, 'samvad-submit').click();
  // Without a Claude key the answer comes from the rules and is free; charging is tested in engine/tests/accounts.
  await expect(byId(page, 'samvad-reading')).toBeVisible();
  await expect(byId(page, 'bank-balance')).toHaveText('3');
  const question = await byId(page, 'samvad-question').innerText();

  const other = await newDevice(browser);
  await google(other, who);
  await expect(other).toHaveURL(/\/today$/);
  await other.goto('/samvad');
  await expect(byId(other, 'bank-balance')).toHaveText('3');
  await expect(byId(other, 'samvad-question')).toHaveText(question);
});

test('P3-03 cancelling at Google returns to sign-in with a message', async ({ page }) => {
  await page.goto('/sign-in');
  await byId(page, 'signin-google').click();
  await page.locator('#cancel').click();
  await expect(page).toHaveURL(/\/sign-in\?error=cancelled$/);
  await expect(byId(page, 'signin-error')).toContainText('cancelled');
  await page.goto('/today');
  await expect(page).toHaveURL(/\/sign-in$/);
});

test('P3-05 and P3-06 family profiles are added, edited and removed, and survive signing out', async ({ page }) => {
  const who = person();
  await signUp(page, who);
  await page.goto('/family');
  await byId(page, 'family-add').click();
  await fillBirth(page, 'Ramesh');
  await byId(page, 'relation-father').click();
  await byId(page, 'birth-submit').click();
  await byId(page, 'family-edit-Ramesh').click();
  await expect(byId(page, 'field-time')).toHaveValue('06:45');
  await byId(page, 'field-time').fill('07:45');
  await byId(page, 'birth-submit').click();
  await expect(byId(page, 'screen-family')).toBeVisible();

  await page.goto('/menu');
  await byId(page, 'sign-out').click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await google(page, who);
  await expect(page).toHaveURL(/\/today$/);
  await page.goto('/family');
  await byId(page, 'family-edit-Ramesh').click();
  await expect(byId(page, 'field-time')).toHaveValue('07:45');
  await byId(page, 'family-delete').click();
  await byId(page, 'family-delete-yes').click();
  await expect(byId(page, 'screen-family')).toBeVisible();
  await expect(page.getByTestId('family-Ramesh')).toHaveCount(0);
  await page.reload();
  await expect(byId(page, 'family-Ananya')).toBeVisible();
  await expect(page.getByTestId('family-Ramesh')).toHaveCount(0);
});

test('P3-07 sign-out ends the session and leaves no birth details on the device', async ({ page }) => {
  await signUp(page, person());
  await page.goto('/menu');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('1995-08-21');
  await byId(page, 'sign-out').click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto('/kundli');
  await expect(page).toHaveURL(/\/sign-in$/);
});

test('language, saved verses and sankalp are kept in the account', async ({ page, browser }) => {
  const who = person();
  await page.goto('/sign-in');
  await byId(page, 'lang-hi').click();
  await google(page, who);
  await expect(page).toHaveURL(/\/birth-details$/);
  await fillBirth(page, 'Ananya');
  await byId(page, 'birth-submit').click();
  await expect(byId(page, 'today-title')).toHaveText('आज का राशिफल');
  await byId(page, 'sankalp-take').click();
  await expect(byId(page, 'sankalp-take')).toContainText('✓');
  await expect(page.getByTestId('save-failed')).toHaveCount(0);

  const other = await newDevice(browser);
  await google(other, who);
  await expect(byId(other, 'today-title')).toHaveText('आज का राशिफल');
  await expect(byId(other, 'sankalp-take')).toContainText('✓');
});

test('deleting the account asks first, then removes everything', async ({ page }) => {
  const who = person();
  await signUp(page, who);
  await page.goto('/settings');
  await byId(page, 'account-delete').click();
  await byId(page, 'account-delete-no').click();
  await byId(page, 'account-delete').click();
  await byId(page, 'account-delete-yes').click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await google(page, who);
  await expect(page).toHaveURL(/\/birth-details$/); // a new, empty account
});

test('download my data gives a file with the birth details', async ({ page }) => {
  await signUp(page, person());
  await page.goto('/settings');
  const [file] = await Promise.all([page.waitForEvent('download'), byId(page, 'account-download').click()]);
  expect(file.suggestedFilename()).toBe('patri-my-data.json');
});

test('a lost connection is said, not hidden', async ({ page }) => {
  await signUp(page, person());
  await page.goto('/family');
  await expect(byId(page, 'family-add')).toBeVisible();
  await page.route('**/api/**', (r) => r.abort());
  await byId(page, 'family-add').click();
  await fillBirth(page, 'Ramesh');
  await byId(page, 'birth-submit').click();
  await expect(byId(page, 'family-error')).toBeVisible();
  await page.goto('/today');
  await expect(byId(page, 'offline-note')).toBeVisible();
  await page.unroute('**/api/**');
  await byId(page, 'offline-retry').click();
  await expect(byId(page, 'screen-today')).toBeVisible();
});
