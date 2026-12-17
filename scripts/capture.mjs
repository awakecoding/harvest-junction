import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const url = process.env.GAME_URL ?? 'http://127.0.0.1:4391/';
const path = 'test-artifacts';
await mkdir(path, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  for (const [name, width, height] of [
    ['tablet', 1180, 820], ['portrait', 820, 1180], ['phone', 390, 844],
    ['landscape', 844, 390], ['desktop', 1440, 900]
  ]) {
    const mobile = name !== 'desktop';
    const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
    page.on('pageerror', e => console.error(e));
    page.on('console', m => { if (m.type() === 'error') console.error(m.text().slice(0, 240)); });
    const capture = async part => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => !document.querySelector('#notice.show, #promotion.show'));
      await page.waitForTimeout(620);
      await page.screenshot({ path: `${path}/${name}${part}.png` });
    };
    await page.goto(url);
    await page.waitForSelector('#boot[hidden]', { state: 'attached', timeout: 20000 });
    await capture('');
    console.log(name, await page.locator('#lower').evaluate(el => Array.from(el.querySelectorAll('button')).map(b => {
      const r = b.getBoundingClientRect();
      return [b.dataset.act, Math.round(r.left), Math.round(r.top), Math.round(r.width)].join(':');
    }).join(' ')));
    if (name === 'tablet' || name === 'phone') {
      const hit = (selector, action) => page.locator(`${selector} [data-act="${action}"]`).first().tap();
      await hit('#guide', 'journey');
      await capture('-journey');
      await hit('#sheet', 'close');
      await hit('#lower', 'harvest');
      await hit('#lower', 'orders');
      await capture('-orders');
      await hit('#sheet', 'deliver:0');
      await hit('#lower', 'rail');
      await hit('#lower', 'roll');
      await capture('-rail');
      await hit('#guide', 'album');
      await capture('-stamps');
      await hit('#sheet', 'close');
      await hit('#lower', 'ride:0');
      await hit('#guide', 'back');
      await hit('#guide', 'journey');
      await capture('-market-repair');
      await hit('#sheet', 'complete:4');
      await hit('#camera', 'home');
      await capture('-rebuilt');
      await hit('#lower', 'map');
      await capture('-routes');
      await hit('#sheet', 'visit:1');
      await capture('-port');
    } else if (name === 'landscape' || name === 'portrait') {
      await page.locator('#lower [data-act="map"]').tap();
      await capture('-routes');
    }
    await page.close();
  }
} finally { await browser.close(); }
