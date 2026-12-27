// Run only against a disposable test database, never production.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.TEST_BASE_URL;
const username = process.env.TEST_ADMIN_USERNAME;
const password = process.env.TEST_ADMIN_PASSWORD;
const filterName = `Test collection ${Date.now()}`;
if (!base || !username || !password || !process.env.CHROMIUM_PATH) throw new Error('Set TEST_BASE_URL, TEST_ADMIN_USERNAME, TEST_ADMIN_PASSWORD, and CHROMIUM_PATH for a disposable test environment.');

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { window.open = (url) => { window.__testOpened = url; return null; }; });
  await page.route('https://player.vimeo.com/**', (route) => route.abort());
  await page.goto(base);
  await page.getByRole('heading', { name: 'Mariam Noor' }).waitFor();
  await page.getByRole('link', { name: 'Alaa Negm', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Menu' }).click();
  assert.equal(await page.locator('#mn').evaluate((nav) => nav.getBoundingClientRect().width < innerWidth), true);
  await page.getByRole('link', { name: /News & Exhibitions/ }).first().click();
  await page.getByRole('link', { name: 'See Work' }).first().click();
  await page.getByText('Works from Echoes of Place').waitFor();
  assert.equal(await page.getByText('Midsummer Memory').count(), 1);
  assert.equal(await page.getByText('Clay and Sun').count(), 0);
  await page.getByText('Midsummer Memory').click();
  assert.equal(await page.getByText(/EGP|See it on a wall/).count(), 0);
  await page.getByRole('button', { name: 'Close' }).click();

  await page.goto(`${base}/admin`);
  await page.getByPlaceholder('Username').fill(username);
  await page.getByPlaceholder('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: 'Alaa Negm' }).waitFor();
  await page.getByText(`Signed in as ${username}`).waitFor();
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByRole('button', { name: '+ Add Filter' }).click();
  await page.getByLabel('Filter name').last().fill(filterName);
  await page.getByRole('button', { name: 'Works', exact: true }).click();
  const artwork = page.locator('section.panel').filter({ has: page.getByRole('heading', { name: 'Midsummer Memory' }) });
  await artwork.getByLabel(filterName, { exact: true }).check();
  await artwork.getByLabel('Open Studio Weekend').check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByText('Changes saved and published.').waitFor();
  await page.getByRole('button', { name: 'TV interviews', exact: true }).click();
  await page.getByLabel('Video link (YouTube, Vimeo, or another https:// link)').first().fill('https://vimeo.com/123456789');
  await page.getByRole('button', { name: 'Contact', exact: true }).click();
  await page.getByLabel('WhatsApp number with country code (digits only)').fill('201001234567');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByText('Changes saved and published.').waitFor();
  await page.goto(`${base}/#works`);
  await page.getByRole('button', { name: filterName, exact: true }).click();
  assert.equal(await page.getByText('Midsummer Memory').count(), 1);
  assert.equal(await page.getByText('Clay and Sun').count(), 0);
  await page.goto(`${base}/#news`);
  await page.locator('.rw').filter({ hasText: 'Open Studio Weekend' }).getByRole('link', { name: 'See Work' }).click();
  await page.getByText('Works from Open Studio Weekend').waitFor();
  assert.equal(await page.getByText('Midsummer Memory').count(), 1);
  await page.goto(`${base}/#contact`);
  await page.getByLabel('Your message').fill('Hello from the test');
  await page.getByRole('button', { name: /Continue to WhatsApp/ }).click();
  assert.equal(await page.evaluate(() => window.__testOpened), 'https://wa.me/201001234567?text=Hello%20from%20the%20test');
  await page.screenshot({ path: '/tmp/artist-gallery-contact.png' });
  await page.goto(`${base}/#tv`);
  await page.getByRole('link', { name: 'Open video' }).waitFor();
  assert.equal(await page.locator('iframe.video').first().getAttribute('src'), 'https://player.vimeo.com/video/123456789');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  await page.getByRole('button', { name: 'Menu' }).click();
  assert.equal(await page.locator('#mn').evaluate((nav) => nav.getBoundingClientRect().width < innerWidth), true);
  assert.deepEqual(errors, []);
  console.log('Browser checks passed: sidebar, exhibition links, filters, admin editing, saved content, contact, and no prices.');
} finally {
  await browser.close();
}
