import { expect, test } from '@playwright/test';

const problems = [];
test.beforeEach(async ({ page }) => {
  problems.length = 0;
  page.on('pageerror', (e) => problems.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/401/.test(m.text())) problems.push(m.text()); });
  if (/^visitors/.test(test.info().title)) return; await page.goto('/health/signin'); await expect(page.locator('.top')).toHaveCount(0); await page.getByRole('button', { name: 'Open the sandbox' }).click(); await expect(page.getByRole('heading', { name: 'Ogden Marathon' })).toBeVisible();
});
test.afterEach(async ({ page }) => { expect(problems).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0); });

test('home is one page: poster, roast, what I did, my body', async ({ page }) => {
  for (const h of ['What I did', 'My body']) await expect(page.getByRole('heading', { name: h })).toBeVisible();
  const line = page.locator('.coach .sr'); const go = page.getByRole('button', { name: 'Wise words from Coach' }); const told = new Set([await line.innerText()]);
  // The first press finishes the line he is on. The next one starts a new line.
  for (let i = 0; i < 10; i += 1) { await go.click(); if (told.has(await line.innerText())) await go.click(); told.add(await line.innerText()); }
  expect(told.size).toBe(11); await page.reload(); await expect(line).not.toBeEmpty(); expect(told.has(await line.innerText())).toBe(false); await expect(page.locator('.tag')).toHaveCount(3);
});
test('my numbers: totals, and each record opens its run', async ({ page }) => {
  await expect(page.locator('.tiles .stat')).toHaveCount(4); await expect(page.locator('.bests li')).toHaveCount(5); await expect(page.locator('.bests a')).toHaveCount(4); await expect(page.locator('.bests li').last()).toContainText('Marathon');
  await page.locator('.bests a').nth(3).click(); await expect(page.getByRole('heading', { name: 'Lakeside Half' })).toBeVisible();
});
/** Nobody rare turns up, so nothing gets between him and the next snack or friend. */
const quiet = async (page) => { test.setTimeout(45000); await page.addInitScript(() => { Math.random = () => 0.99; }); await page.reload(); await expect(page.locator('.arcade')).toBeVisible(); };
test('the runner jumps for snacks', async ({ page }) => { await quiet(page); const jump = page.getByRole('button', { name: 'Jump', exact: true }); await expect.poll(async () => { await jump.click(); return page.locator('.snacked').count(); }, { timeout: 28000, intervals: [350] }).toBe(1); });
test('click the game, then the keys run, jump and punch', async ({ page }) => {
  await quiet(page);
  await page.locator('.arcade').click({ position: { x: 200, y: 330 } }); await expect(page.locator('.arcade')).toBeFocused(); const top = await page.evaluate(() => window.scrollY); await page.keyboard.down('ArrowRight');
  await expect.poll(async () => { await page.keyboard.press(' '); return page.locator('.punched').count(); }, { timeout: 20000, intervals: [120] }).toBe(1); await page.keyboard.up('ArrowRight'); await page.keyboard.press('ArrowUp'); expect(await page.evaluate(() => window.scrollY)).toBe(top);
});
test('runs: the list, one run with its replay, and back to the same place', async ({ page }) => {
  await page.locator('a.panel').first().click(); await expect(page.getByRole('heading', { name: 'Runs', exact: true })).toBeVisible();
  const tiles = page.locator('.wall a'); const n = await tiles.count(); expect(n).toBeGreaterThan(60); await page.getByText('Longest', { exact: true }).click(); await expect(tiles.first()).toContainText('13.2'); await page.getByText('Newest', { exact: true }).click(); const row = tiles.nth(40); await row.scrollIntoViewIfNeeded(); const y = await page.evaluate(() => window.scrollY); await row.click();
  await expect(page.getByRole('heading', { name: 'Replay' })).toBeVisible(); await expect(page.getByRole('heading', { name: 'Splits' })).toBeVisible(); await page.getByRole('button', { name: 'Pause' }).click(); await page.getByLabel('Position in the run').fill('600'); await expect(page.locator('.live')).toContainText('10:00');
  await page.getByRole('link', { name: 'Older', exact: true }).click(); await expect(page.getByRole('link', { name: 'Newer', exact: true })).toBeVisible(); await page.goBack(); await page.goBack(); await expect(tiles).toHaveCount(n); await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(y - 400);
});
test('body: numbers, day one against now, and its charts', async ({ page }) => {
  await page.locator('a.panel').nth(1).click(); const h = page.locator('.me h1'); await expect(h).toHaveText(/^\d+ lb$/); const now = await h.innerText();
  await page.getByText('Day one').click(); await expect(h).not.toHaveText(now); await expect(page.locator('.chart')).toHaveCount(2); await expect(page.getByText(/sleep/i)).toHaveCount(0); await expect(page.locator('.scale').first()).toContainText('Everything but fat'); await expect(page.locator('.meter')).toHaveCount(2); await page.getByRole('button', { name: 'Body fat' }).click(); await expect(page.locator('.scale').nth(1)).toContainText('%'); await page.getByText('3 months').click(); expect(await page.locator('.months tbody tr').count()).toBeGreaterThan(12); await page.getByRole('link', { name: 'Home', exact: true }).click(); await expect(page.locator('.poster')).toBeVisible();
});
test('settings: units stick, and nothing asks for typed-in data', async ({ page }) => {
  await page.getByRole('link', { name: 'Settings' }).click(); await page.getByText('Kilometers, kilos').click(); await page.getByText('How to set it up').click(); await expect(page.locator('.steps').first().locator('li')).toHaveCount(6); await expect(page.locator('main input:not([type=radio])')).toHaveCount(0); await expect(page.locator('.feeds tbody tr.got')).toHaveCount(9);
  const file = await page.request.get(await page.getByRole('link', { name: 'Get the Shortcut' }).getAttribute('href')); expect(file.status()).toBe(200); expect((await file.body()).subarray(0, 4).toString()).toBe('AEA1');
  await page.goto('/health'); await expect(page.locator('.poster-goal')).toContainText('/km'); await expect(page.locator('a.panel').nth(1)).toContainText('kg');
});
test('reduced motion holds still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload(); await expect(page.locator('.poster')).toBeVisible(); const leg = () => page.locator('.world').evaluate((c) => c.toDataURL()); const a = await leg(); await page.waitForTimeout(400); expect(await leg()).toBe(a); await expect(page.getByRole('button', { name: 'Jump', exact: true })).toHaveCount(0);
});
test('keyboard reaches the page and signing out ends it', async ({ page, browserName }) => {
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab'); // Safari's Tab skips links
  await expect(page.getByText('Skip to content')).toBeFocused(); await page.getByRole('link', { name: 'Settings' }).click(); await page.getByRole('button', { name: 'Sign out' }).click(); await expect(page.getByRole('link', { name: 'Trev’s door' })).toBeVisible();
});
test('visitors see every number, and can change nothing', async ({ page }) => {
  const asked = []; page.on('request', (r) => { if (r.url().includes('/api/')) asked.push(`${r.method()} ${new URL(r.url()).pathname}`); }); await page.goto('/health'); await expect(page.getByRole('heading', { name: 'My numbers' })).toBeVisible(); await expect(page.locator('.coach .sr')).not.toBeEmpty(); await expect(page.getByRole('link', { name: 'Settings' })).toHaveCount(0); await expect(page.getByText(/connect/i)).toHaveCount(0);
  await page.getByRole('link', { name: 'Every run' }).click(); await page.locator('.wall a').first().click(); await expect(page.getByRole('heading', { name: 'Replay' })).toBeVisible(); await expect(page.locator('.strava-link')).toHaveCount(0); await page.goto('/health/body'); await expect(page.getByRole('heading', { name: 'What the scale says' })).toBeVisible();
  expect(asked.length).toBeGreaterThan(1); expect(asked.filter((a) => !a.startsWith('GET /api/health/open/'))).toEqual([]); await page.goto('/health'); await page.getByRole('link', { name: 'Trev’s door' }).click(); await expect(page.getByRole('button', { name: 'Open the sandbox' })).toBeVisible();
});
