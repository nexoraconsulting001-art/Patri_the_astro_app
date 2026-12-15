import { expect, test } from '@playwright/test';
import { balanceOnAsk, byId, choosePlace, ist, signUp } from './helpers';

test.describe('Phase 1: app structure', () => {
  test('P1-01 layout fits the window with nothing overflowing', async ({ page }) => {
    const noOverflow = async () => {
      const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      expect(scroll).toBeLessThanOrEqual(client);
    };
    await page.goto('/sign-in');
    await expect(byId(page, 'signin-google')).toBeVisible();
    await noOverflow();
    await signUp(page);
    for (const path of ['/today', '/ask', '/samvad', '/kundli', '/family', '/menu', '/reports', '/milan']) {
      await page.goto(path);
      await expect(page.getByTestId(/^screen-/).filter({ visible: true }).first()).toBeVisible();
      await noOverflow();
    }
    // The content column is capped so desktop reads like a phone-width page.
    const box = await byId(page, 'sample-data-mark').locator('..').boundingBox();
    expect(box!.width).toBeLessThanOrEqual(480);
  });

  test('P1-02 inner screens redirect to sign-in before signup', async ({ page }) => {
    for (const path of ['/today', '/kundli', '/ask', '/samvad', '/family', '/menu', '/milan', '/reports', '/calculators/free-kundli']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/sign-in$/);
      await expect(page.getByTestId('screen-today')).toHaveCount(0);
    }
  });

  test('P1-02 a signed-in user without birth details is held on birth details', async ({ page }) => {
    await page.goto('/sign-in');
    await byId(page, 'signin-google').click();
    await expect(page).toHaveURL(/\/birth-details$/);
    await page.goto('/kundli');
    await expect(page).toHaveURL(/\/birth-details$/);
  });

  test('P1-03 only Google sign-in is visible', async ({ page }) => {
    await page.goto('/sign-in');
    await expect(byId(page, 'signin-google')).toBeVisible();
    await expect(page.getByTestId('signin-phone')).toHaveCount(0);
    await expect(page.getByTestId('signin-apple')).toHaveCount(0);
  });

  test('P1-05 stand-in sign-in and birth details land on Today; mobile is optional', async ({ page }) => {
    await signUp(page); // no mobile number entered
    await expect(byId(page, 'today-greeting')).toContainText('Ananya');
  });

  test('P1-05 an entered mobile number is accepted without verification', async ({ page }) => {
    await signUp(page, { mobile: '9876543210' });
    await page.goto('/menu');
    await expect(byId(page, 'screen-menu')).toContainText('9876543210');
  });

  test('P1-06 missing date, time or place shows a message per field and blocks', async ({ page }) => {
    await page.goto('/sign-in');
    await byId(page, 'signin-google').click();
    await byId(page, 'field-name').fill('Ananya');
    await byId(page, 'gender-female').click();
    await byId(page, 'birth-submit').click();
    await expect(byId(page, 'field-date-error')).toBeVisible();
    await expect(byId(page, 'field-time-error')).toBeVisible();
    await expect(byId(page, 'field-place-error')).toBeVisible();
    await expect(page).toHaveURL(/\/birth-details$/);
    // Fixing one field clears only that message on the next try.
    await byId(page, 'field-date').fill('1995-08-21');
    await byId(page, 'birth-submit').click();
    await expect(page.getByTestId('field-date-error')).toHaveCount(0);
    await expect(byId(page, 'field-time-error')).toBeVisible();
  });

  test('birth date and time use the browser date and time pickers', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-15T10:00:00+05:30') });
    await page.goto('/sign-in');
    await byId(page, 'signin-google').click();
    const date = byId(page, 'field-date');
    const time = byId(page, 'field-time');
    await expect(date).toHaveAttribute('type', 'date');
    await expect(date).toHaveAttribute('max', '2026-12-15');
    await expect(date).toHaveAttribute('min', '1900-01-01');
    await expect(time).toHaveAttribute('type', 'time');
    await date.fill('1995-08-21');
    await time.fill('18:45');
    await expect(date).toHaveValue('1995-08-21');
    await expect(time).toHaveValue('18:45');
    // A future date typed past the picker is still refused by validation.
    await date.fill('2030-01-01');
    await byId(page, 'birth-submit').click();
    await expect(byId(page, 'field-date-error')).toBeVisible();
    // "I don't know" hides the time picker.
    await byId(page, 'field-time-unknown').click();
    await expect(page.getByTestId('field-time')).toHaveCount(0);
  });

  test('place search gives coordinates and time zone, and a typed place must be chosen', async ({ page }) => {
    await page.goto('/sign-in');
    await byId(page, 'signin-google').click();
    await byId(page, 'field-place').fill('Aurangabad, Bihar');
    await expect(byId(page, 'place-option-0')).toContainText('Bihar');
    await byId(page, 'place-option-0').click();
    await expect(byId(page, 'field-place')).toHaveValue(/Bihar/);
    await expect(byId(page, 'field-place-chosen')).toContainText('Asia/Kolkata');
    // Births abroad keep their own time zone.
    await byId(page, 'field-place').fill('London, United Kingdom');
    await byId(page, 'place-option-0').click();
    await expect(byId(page, 'field-place-chosen')).toContainText('Europe/London');
    // Typing without choosing is refused.
    await byId(page, 'field-place').fill('Zzqx town');
    await expect(byId(page, 'field-place-none')).toBeVisible();
    await byId(page, 'birth-submit').click();
    await expect(byId(page, 'field-place-error')).toBeVisible();
    await expect(byId(page, 'geonames-credit')).toContainText('GeoNames');
  });

  test('P1-07 every tab and menu item opens, and back returns', async ({ page }) => {
    await signUp(page);
    for (const tab of ['ask', 'samvad', 'kundli', 'family', 'today']) {
      await byId(page, `tab-${tab}`).click();
      await expect(page).toHaveURL(new RegExp(`/${tab}$`));
      await expect(byId(page, `screen-${tab}`)).toBeVisible();
    }
    const menuItems: [string, string][] = [
      ['menu-reports', 'screen-reports'], ['menu-saved', 'screen-saved-verses'], ['menu-milan', 'screen-milan'],
      ['menu-settings', 'screen-settings'], ['menu-help', 'screen-help'], ['calc-free-kundli', 'screen-calculator'],
      ['calc-numerology', 'screen-calculator'],
    ];
    for (const [item, screen] of menuItems) {
      await byId(page, 'open-menu').click();
      await expect(byId(page, 'screen-menu')).toBeVisible();
      await byId(page, item).click();
      await expect(byId(page, screen)).toBeVisible();
      await page.goBack();
      await expect(byId(page, 'screen-menu')).toBeVisible();
      await page.goBack();
      await expect(byId(page, 'screen-today')).toBeVisible();
    }
    // Links inside screens
    await byId(page, 'tab-kundli').click();
    await byId(page, 'kundli-to-milan').click();
    await expect(byId(page, 'screen-milan')).toBeVisible();
    await page.goBack();
    await expect(byId(page, 'screen-kundli')).toBeVisible();
    await byId(page, 'tab-samvad').click();
    await byId(page, 'verse-krishna-listen').click();
    await expect(byId(page, 'recite-sanskrit')).toContainText('कर्मण्येवाधिकारस्ते');
    await expect(byId(page, 'recite-no-clip')).toBeVisible();
  });

  test('P1-08 a new user has 3 questions', async ({ page }) => {
    await signUp(page);
    await expect(byId(page, 'bank-pill-count')).toHaveText('3');
    expect(await balanceOnAsk(page)).toBe('3');
  });

  test('P1-09 the bank rises by exactly 1 per day viewed, not per view', async ({ page }) => {
    await page.clock.install({ time: ist('2026-12-15T10:00:00') }); // Tuesday
    await signUp(page);
    const viewToday = async (when: string) => {
      await page.clock.setSystemTime(ist(when));
      await page.goto('/today');
      await expect(byId(page, 'today-credit-notice')).toBeVisible();
    };
    await viewToday('2026-12-16T08:00:00');
    await viewToday('2026-12-16T20:00:00'); // second view, same day
    await expect(byId(page, 'today-credit-notice')).toContainText('already');
    await viewToday('2026-12-17T08:00:00');
    await viewToday('2026-12-18T08:00:00');
    expect(await balanceOnAsk(page)).toBe('6');
  });

  test('P1-10 on Monday a balance of 7 is trimmed to 3', async ({ page }) => {
    await page.clock.install({ time: ist('2026-12-15T10:00:00') });
    await signUp(page);
    for (const d of ['16', '17', '18', '19']) {
      await page.clock.setSystemTime(ist(`2026-12-${d}T09:00:00`));
      await page.goto('/today');
      await expect(byId(page, 'today-credit-notice')).toBeVisible();
    }
    expect(await balanceOnAsk(page)).toBe('7');
    await expect(byId(page, 'bank-expiring')).toBeVisible();
    await page.clock.setSystemTime(ist('2026-12-21T00:05:00')); // Monday
    expect(await balanceOnAsk(page)).toBe('3');
  });

  test('P1-10 on Monday a balance of 2 stays 2', async ({ page }) => {
    await page.clock.install({ time: ist('2026-12-15T10:00:00') });
    await signUp(page);
    await page.goto('/ask');
    await byId(page, 'suggested-0').click();
    await byId(page, 'ask-submit').click();
    await expect(byId(page, 'bank-balance')).toHaveText('2');
    await page.clock.setSystemTime(ist('2026-12-21T00:05:00'));
    expect(await balanceOnAsk(page)).toBe('2');
  });

  test('P1-11 asking with balance 1 succeeds, with 0 is blocked', async ({ page }) => {
    await signUp(page);
    await page.goto('/ask');
    for (const expected of ['2', '1', '0']) {
      await byId(page, 'ask-input').fill(`Question leaving ${expected}`);
      await byId(page, 'ask-submit').click();
      await expect(byId(page, 'bank-balance')).toHaveText(expected);
    }
    await expect(page.getByTestId('ask-history-item').filter({ visible: true })).toHaveCount(3);
    await byId(page, 'ask-input').fill('One more?');
    await byId(page, 'ask-submit').click();
    await expect(byId(page, 'ask-message')).toBeVisible();
    await expect(byId(page, 'bank-balance')).toHaveText('0');
    await expect(page.getByTestId('ask-history-item').filter({ visible: true })).toHaveCount(3);
  });

  test('P1-12 Hindi changes labels; Sanskrit verse stays Sanskrit', async ({ page }) => {
    await signUp(page);
    await byId(page, 'tab-samvad').click();
    const sanskrit = await byId(page, 'verse-krishna-sanskrit').innerText();
    const meaningEn = await byId(page, 'verse-krishna-meaning').innerText();
    await byId(page, 'lang-hi').click();
    await expect(byId(page, 'tab-today')).toContainText('आज');
    await expect(byId(page, 'verse-krishna-sanskrit')).toHaveText(sanskrit);
    await expect(byId(page, 'verse-krishna-meaning')).not.toHaveText(meaningEn);
    await expect(byId(page, 'sample-data-mark')).toContainText('नमूना');
    // Language is kept after a reload
    await page.reload();
    await expect(byId(page, 'tab-today')).toContainText('आज');
  });

  test('P1-13 add a family profile and switch to it', async ({ page }) => {
    await signUp(page);
    await byId(page, 'tab-family').click();
    await byId(page, 'family-add').click();
    await expect(byId(page, 'screen-family-add')).toBeVisible();
    await byId(page, 'field-name').fill('Ramesh');
    await byId(page, 'relation-father').click();
    await byId(page, 'field-date').fill('1965-01-10');
    await byId(page, 'field-time-unknown').click();
    await choosePlace(page, 'Nagpur');
    await byId(page, 'gender-male').click();
    await byId(page, 'birth-submit').click();
    await expect(byId(page, 'family-Ramesh')).toBeVisible();
    const kundliBefore = await (async () => {
      await byId(page, 'tab-kundli').click();
      return byId(page, 'kundli-profile-name').innerText();
    })();
    expect(kundliBefore).toContain('Ananya');
    await byId(page, 'tab-family').click();
    await byId(page, 'family-Ramesh').click();
    await byId(page, 'tab-kundli').click();
    await expect(byId(page, 'kundli-profile-name')).toContainText('Ramesh');
    await expect(byId(page, 'kundli-lagna')).toContainText('birth time'); // unknown time -> no lagna
    await byId(page, 'tab-today').click();
    await expect(byId(page, 'today-greeting')).toContainText('Ramesh');
  });

  test('P1-14 every placeholder screen shows the sample data mark', async ({ page }) => {
    await signUp(page);
    for (const path of ['/today', '/ask', '/samvad', '/kundli', '/family', '/milan', '/reports', '/calculators/sade-sati', '/recite/gita-2-47']) {
      await page.goto(path);
      await expect(byId(page, 'sample-data-mark')).toBeVisible();
    }
  });

  test('state survives a reload, and sign out returns to sign-in', async ({ page }) => {
    await signUp(page);
    await page.reload();
    await expect(byId(page, 'screen-today')).toBeVisible();
    await page.goto('/menu');
    await byId(page, 'sign-out').click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await page.goto('/kundli');
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test('reports show ₹29 first and buying charges nothing yet', async ({ page }) => {
    await signUp(page);
    await page.goto('/reports');
    await expect(byId(page, 'reports-price')).toHaveText('₹29');
    await byId(page, 'buy-career-2027').click();
    await expect(byId(page, 'reports-notice')).toBeVisible();
  });

  test('Samvad: save a verse and take the sankalp', async ({ page }) => {
    await signUp(page);
    await byId(page, 'tab-samvad').click();
    await byId(page, 'verse-krishna-save').click();
    await byId(page, 'sankalp-take').click();
    await expect(byId(page, 'sankalp-take')).toContainText('taken');
    await page.goto('/saved-verses');
    await expect(byId(page, 'saved-gita-2-47')).toBeVisible();
    await byId(page, 'unsave-gita-2-47').click();
    await expect(byId(page, 'saved-empty')).toBeVisible();
  });
});
