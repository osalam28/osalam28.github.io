const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const width of [320, 390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: true, locale: 'en-US', timezoneId: 'America/Los_Angeles' });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.clock.install({ time: new Date('2026-12-04T12:00:00-08:00') });
      await page.route('**/rest/v1/**', route => route.fulfill({ json: [] }));
      await page.route('**/account-config.js*', route => route.fulfill({ contentType: 'text/javascript', body: 'window.PepsAccountConfig = { enabled: false };' }));
      await page.goto(pathToFileURL(path.join(__dirname, '../peps/index.html')).href);
      await page.evaluate(() => {
        PepsCore.state.stack = [];
        PepsCore.state.checkins = {};
        const h = PepsCore.helpers;
        for (let i = 0; i < 95; i++) PepsCore.state.checkins[h.dateStr(h.addDays(h.parseDate('2026-09-01'), i))] = { weight: Number((240 - i * .2 + Math.sin(i) * .3).toFixed(1)) };
        PepsCore.unlock = async () => ({ ok: true });
      });
      await page.locator('#passwordInput').fill('synthetic-test');
      await page.locator('#unlockForm button[type=submit]').click();
      const before = await page.evaluate(() => JSON.stringify(PepsCore.state.checkins));
      const tapPoint = async (chart, index) => {
        const point = page.locator(`${chart} [data-weight-point]`).nth(index);
        await point.scrollIntoViewIfNeeded();
        const date = await point.getAttribute('data-weight-point');
        const weight = await point.getAttribute('data-weight');
        const box = await point.locator('circle').boundingBox();
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        assert.equal(await page.locator(`${chart} .weight-point-detail time`).getAttribute('datetime'), date);
        assert.equal(await page.locator(`${chart} .weight-point-detail strong`).textContent(), `${weight} lb`);
        assert.match(await page.locator(`${chart} .weight-point-detail`).textContent(), /2026/);
        assert.equal(await point.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator(`${chart} [aria-pressed="true"]`).count(), 1);
      };
      assert.equal(await page.locator('#dashboardWeightChart [data-weight-point]').count(), 95);
      for (const index of [0, 1, 47, 48, 93, 94]) await tapPoint('#dashboardWeightChart', index);
      const keyboardPoint = page.locator('#dashboardWeightChart [data-weight-point]').nth(20);
      await keyboardPoint.focus();
      await page.keyboard.press('Enter');
      assert.equal(await keyboardPoint.getAttribute('aria-pressed'), 'true');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('#dashboardWeightChart [data-weight-point]').nth(21).getAttribute('aria-pressed'), 'true');
      await page.keyboard.press('Home');
      await page.keyboard.press(' ');
      assert.equal(await page.locator('#dashboardWeightChart .weight-point-detail time').textContent(), 'September 1, 2026');
      await page.evaluate(() => PepsExperience.drawCharts());
      assert.equal(await page.locator('#dashboardWeightChart .weight-point-detail time').getAttribute('datetime'), '2026-09-01');
      await page.locator('#dashboardWeightChart').scrollIntoViewIfNeeded();
      await page.locator('#dashboardWeightChart').screenshot({ path: `/tmp/peps-chart-${width}.png` });
      await page.locator('[data-chart-period="28"]').click();
      await tapPoint('#dashboardWeightChart', 0);
      assert((await page.locator('#dashboardWeightChart .weight-point-detail time').getAttribute('datetime')) >= '2026-11-06');
      await page.evaluate(() => PepsApp.navigate('progress'));
      await tapPoint('#weightChart', 0);
      await tapPoint('#weightChart', 94);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.equal(await page.evaluate(() => JSON.stringify(PepsCore.state.checkins)), before, 'Chart selection never changes check-ins');
      await page.evaluate(() => { PepsCore.state.checkins = { '2026-12-04': { weight: 209.5 } }; PepsRender(); });
      await tapPoint('#weightChart', 0);
      assert.equal(await page.locator('#weightChart .weight-point-detail time').textContent(), 'December 4, 2026');
      await page.evaluate(() => { PepsCore.state.checkins = {}; PepsRender(); });
      assert.equal(await page.locator('#weightChart [data-weight-point]').count(), 0);
      assert.equal(await page.locator('#weightChart .weight-point-detail').count(), 0);
      assert.deepEqual(errors, []);
      await page.close();
      console.log(`PASS ${width}px: dense touch targets, exact weight/date, keyboard, retained selection, period filter, progress view, one/zero readings, no data changes or overflow`);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
