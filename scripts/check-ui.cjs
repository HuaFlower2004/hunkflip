// npm ci --ignore-scripts, then npm run test:browser with Chrome installed.
// Each interaction uses local test fixtures in a fresh, offline browser context.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { resolve, join } = require('node:path');
const { tmpdir } = require('node:os');

async function verify() {
  const dir = fs.mkdtempSync(join(tmpdir(), 'web-smoke-'));
  const browser = await chromium.launch({
    channel: process.env.PW_CHANNEL || 'chrome',
    headless: true,
  });
  const errors = [];
  const ctx = await browser.newContext({
    offline: true,
    acceptDownloads: true,
    locale: 'en-US',
    viewport: { width: 1366, height: 900 },
  });
  ctx.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('Unexpected outbound HTTP request');
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => errors.push(error.message));
  const url = pathToFileURL(resolve('docs/index.html')).href;
  const get = async (selector, name) => {
    const dl = page.waitForEvent('download', { timeout: 60000 });
    await page.click(selector);
    const dest = join(dir, name);
    await (await dl).saveAs(dest);
    return fs.readFileSync(dest);
  };
  async function audit() {
    await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
    const violations = await page.evaluate(async () => {
      const r = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      });
      return r.violations.map((v) => [v.id, v.nodes.slice(0, 4).map((n) => n.target)]);
    });
    assert.deepEqual(violations, [], 'axe violations: ' + JSON.stringify(violations));
  }
  async function widths() {
    for (const width of [320, 390, 768, 950, 1366]) {
      await page.setViewportSize({ width, height: 900 });
      const size = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(size <= width + 1, 'Page overflows at ' + width + 'px');
      for (const d of await page.locator('dialog[open]').all())
        assert(
          await d.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          'Dialog overflows at ' + width + 'px',
        );
    }
  }
  try {
    await page.goto(url);
    await page.locator('#lang').waitFor();
    const plugin = require('../plugin.json');
    const installId = plugin.name + '@odk-' + plugin.name;
    await page.click('#odk-install');
    await widths();
    await audit();
    assert.ok((await page.innerText('#odk-steps')).includes('codex plugin add ' + installId));
    await page.click('[data-host="claude"]');
    assert.ok((await page.innerText('#odk-steps')).includes('claude plugin install ' + installId));
    await page.keyboard.press('Escape');
    const originalTheme = await page.locator('body').getAttribute('data-theme');
    await page.click('#odk-theme');
    await page.waitForTimeout(260);
    assert.notEqual(await page.locator('body').getAttribute('data-theme'), originalTheme);
    await audit();
    await page.click('#odk-theme');
    await page.waitForTimeout(240);
    await page.keyboard.press('Control+k');
    await page.fill('#odk-search', 'Claude Code');
    await page.keyboard.press('Enter');
    assert.equal(await page.getAttribute('[data-host="claude"]', 'aria-pressed'), 'true');
    await page.keyboard.press('Escape');

    await page.click('[data-phase="0.60"]');
    assert.equal(await page.inputValue('#seek'), '600');
    assert.equal(
      await page
        .locator('#afterLines')
        .innerText()
        .then((s) => s.split('\n').length),
      8,
    );
    await widths();
    await audit();
    await page.click('#lang');
    assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN');
    await page.click('#lang');
    await page.click('#openBoard');
    await page.click('#addExample');
    await widths();
    await audit();
    assert.equal(await page.locator('.chapter').count(), 3);
    await page.fill('#caption', 'Parallel reads <&>');
    await page.locator('#caption').blur();
    await page.selectOption('#sceneDuration', '3');
    await page.locator('#storyTime').fill('4');
    assert.equal(
      await page.locator('.chapter:nth-child(2) button').first().getAttribute('aria-pressed'),
      'true',
    );
    await page.click('.chapter:nth-child(2) button:nth-child(2)');
    const manifest = JSON.parse((await get('#storyJSON', 'board.json')).toString());
    assert.equal(manifest.scenes[0].name, 'scores.py');
    assert.equal(manifest.scenes[1].caption, 'Parallel reads <&>');
    const svg = (await get('#storySVG', 'board.svg')).toString();
    assert.match(svg, /Parallel reads &lt;&amp;&gt;/);
    await get('#storyHTML', 'story.html');
    const gif = await get('#storyGIF', 'story.gif');
    assert.equal(gif.subarray(0, 6).toString(), 'GIF89a');
    assert.ok(gif.length > 10000);
    await page.goto(pathToFileURL(join(dir, 'story.html')).href);
    await page.click('#play');
    await page.locator('#timeline').fill('6');
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector('#hf1')).opacity === '1',
    );
    assert.equal(await page.locator('article').count(), 3);
    const first = await page.locator('#hf0').evaluate((el) => getComputedStyle(el).opacity);
    assert.equal(first, '0');
    assert.deepEqual(errors, []);
    console.log('Offline browser, layout, export and automated accessibility checks passed.');
  } finally {
    await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
verify().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
