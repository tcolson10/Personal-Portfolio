import { expect, test } from '@playwright/test';

const problems = [];
test.beforeEach(async ({ page }) => {
  problems.length = 0;
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/401/.test(m.text())) problems.push(m.text()); });
  await page.goto('/health');
  await expect(page.locator('.top')).toHaveCount(0);
  await page.getByRole('button', { name: 'Open the sandbox' }).click();
  await expect(page.getByRole('heading', { name: 'Ogden Marathon' })).toBeVisible();
});
test.afterEach(async ({ page }) => {
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
const nav = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();

test('every section opens, fits the screen and keeps its state', async ({ page }) => {
  await nav(page, 'Runs'); await page.getByLabel('Search names and notes').fill('harbor'); await expect(page.getByText(/^1 of \d+ runs$/)).toBeVisible();
  for (const [name, h] of [['Race plan', 'Race plan'], ['Body', 'Body and recovery'], ['Settings', 'Settings']]) { await nav(page, name); await expect(page.getByRole('heading', { name: h, level: 1 })).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), name).toBeLessThanOrEqual(0); }
  await nav(page, 'Runs'); await expect(page.getByLabel('Search names and notes')).toHaveValue('harbor');
  for (const v of ['Trends', 'Calendar', 'Records']) await page.getByText(v, { exact: true }).click();
  await page.goBack(); await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
});
test('coach explains itself and has more than one joke', async ({ page }) => {
  const joke = page.locator('.joke'); const first = await joke.textContent(); await page.getByRole('button', { name: 'Roast me again' }).click(); await expect(joke).not.toHaveText(first);
  await page.getByText('How I scored it').click(); await expect(page.getByText(/not medical advice/)).toBeVisible(); await expect(page.getByText(/no AI is used/)).toBeVisible();
});
test('replay plays, pauses and scrubs', async ({ page }) => {
  await nav(page, 'Runs'); await page.locator('.run-list button').first().click(); const slider = page.getByLabel('Position in the run'); await slider.scrollIntoViewIfNeeded(); // it pauses while off screen
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(5); await page.getByRole('button', { name: 'Pause' }).click(); const v = await slider.inputValue(); await page.waitForTimeout(250); expect(await slider.inputValue()).toBe(v);
  await slider.focus(); await page.keyboard.press('End'); await expect(page.getByRole('button', { name: 'Replay', exact: true })).toBeVisible();
});
test('pacing always lands on the goal', async ({ page }) => {
  await nav(page, 'Race plan'); await page.locator('#neg').focus(); for (let i = 0; i < 4; i += 1) await page.keyboard.press('ArrowRight');
  await expect(page.locator('.checkpoints li').last()).toContainText('3:59:59'); await page.getByText('Every split').click(); await expect(page.locator('.splits tr').last()).toContainText('3:59:59');
});
test('a manual run with a hostile name is stored as text, then deleted and undone', async ({ page }, info) => {
  const name = `<img src=x onerror=alert(1)> ${info.project.name}`; await page.getByRole('button', { name: 'Add a run or reading' }).click(); const box = page.getByRole('dialog'); await box.getByText('Run', { exact: true }).click();
  await box.getByLabel('Date').fill(`2026-03-0${1 + ['phone', 'tablet', 'desktop', 'phone-webkit'].indexOf(info.project.name)}`); await box.getByLabel('Distance').fill('6.2'); await box.getByLabel('Moving time').fill('nope'); await box.getByRole('button', { name: 'Save' }).click(); await expect(box.getByRole('alert')).toContainText('52:10');
  await box.getByLabel('Moving time').fill('54:34'); await expect(box.getByText('8:48/mi')).toBeVisible(); await box.getByLabel('Name').fill(name); await box.getByRole('button', { name: 'Save' }).click(); await expect(box).toHaveCount(0);
  await nav(page, 'Runs'); await page.getByLabel('Search names and notes').fill(info.project.name); await page.locator('.run-list button').first().click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await page.getByRole('button', { name: 'Delete run' }).click(); await page.getByRole('button', { name: 'Undo' }).click(); await expect(page.getByText(name)).toBeVisible();
});
test('a scale file is previewed before it is saved', async ({ page }, info) => {
  const yr = 2010 + ['phone', 'tablet', 'desktop', 'phone-webkit'].indexOf(info.project.name); await page.getByRole('button', { name: 'Add a run or reading' }).click();
  await page.locator('input[type=file]').setInputFiles([{ name: 'scale.csv', mimeType: 'text/csv', buffer: Buffer.from(`\uFEFFTime of Measurement,Weight(lb),Body Fat(%),BMI\n"01/${String(5 + info.repeatEachIndex).padStart(2, '0')}/${yr}, 06:30:00 AM",170.0,18.5,22\nbad,1,2,3`) }, { name: 'x.gpx', mimeType: 'text/xml', buffer: Buffer.from('<!DOCTYPE a><gpx/>') }]);
  const box = page.getByRole('dialog'); await expect(box.getByText('Not used: BMI')).toBeVisible(); await expect(box.getByText('1 rows left out')).toBeVisible(); await expect(box.getByText(/DOCTYPE/)).toBeVisible(); await box.getByRole('button', { name: 'Save 2 items' }).click(); await expect(page.getByText(/2 added/)).toBeVisible();
});
test('cartoon lab moves the figure and writes nothing', async ({ page }) => {
  const writes = []; page.on('request', (r) => { if (r.method() !== 'GET') writes.push(r.url()); }); await nav(page, 'Body'); await page.getByText('Cartoon Lab', { exact: true }).click(); const torso = page.locator('.lab-stage .trev'); const before = await torso.innerHTML();
  await page.getByLabel(/^Weight \d/).focus(); await page.keyboard.press('End'); await page.waitForTimeout(600); expect(await torso.innerHTML()).not.toBe(before); expect(writes.filter((w) => !w.includes('celebrated'))).toEqual([]);
});
test('dialogs trap focus and close with Escape', async ({ page }) => {
  const add = page.getByRole('button', { name: 'Add a run or reading' }); await add.focus(); await page.keyboard.press('Enter'); await expect(page.getByRole('dialog')).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0); await expect(add).toBeFocused();
});
test('reduced motion holds the figure still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload(); const rig = page.locator('.scene .trev'); await expect(rig).toBeVisible(); await page.waitForTimeout(200); const a = await rig.innerHTML(); await page.waitForTimeout(300); expect(await rig.innerHTML()).toBe(a);
});
