import { expect, test, type Page } from '@playwright/test';
import { once } from 'node:events';
import { createServer, get } from 'node:http';

const act = (page: Page, action: string) => page.locator(`[data-act="${action}"]:visible`).first();
const tap = (page: Page, action: string) => act(page, action).tap();
const drawer = (page: Page, action: string) => page.locator(`#sheet [data-act="${action}"]`).first().tap();
const bottom = (page: Page, action: string) => page.locator(`#lower [data-act="${action}"]`).tap();
const start = new Date('2026-07-10T10:00:00Z');

async function load(page: Page, url = '/') {
  await page.goto(url);
  await expect(page.locator('#boot')).toBeHidden();
  await expect(page.locator('#warning')).toBeHidden();
  await expect(page.locator('#world')).toBeVisible();
}

async function saveRevision(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('cloverline');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return new Promise<number>((resolve, reject) => {
      const request = db.transaction('files').objectStore('files').get('cloverline.db');
      request.onsuccess = () => {
        const slot = request.result;
        if (new TextDecoder().decode(slot.current.file.slice(0, 16)) !== 'SQLite format 3\0') {
          reject(new Error('Not a database image'));
        }
        resolve(slot.revision);
      };
      request.onerror = () => reject(request.error);
      db.close();
    });
  });
}

async function unobstructed(page: Page, selector: string) {
  const problems = await page.locator(selector).evaluateAll(nodes => nodes.flatMap(node => {
    const r = node.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(node).visibility === 'hidden') return [];
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const reason = r.width < 43.9 || r.height < 43.9 ? 'small' :
      r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ? 'outside' :
      node !== hit && !node.contains(hit) ? `blocked by ${hit?.getAttribute('data-act') ?? hit?.id}` : '';
    return reason ? [`${node.getAttribute('data-act')}: ${reason} (${Math.round(r.width)}x${Math.round(r.height)})`] : [];
  }));
  expect(problems).toEqual([]);
}

test('desktop mouse and keyboard can work the farm', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await load(page);
  await act(page, 'plot:1').click();
  await expect(act(page, 'seed:wheat')).toHaveText('2');
  await page.keyboard.press('2');
  await expect(act(page, 'seed:carrot')).toHaveAttribute('aria-pressed', 'true');
  await act(page, 'plot:1').focus();
  await page.keyboard.press('Enter');
  await expect(act(page, 'plot:1')).toHaveAttribute('aria-label', /Carrots/);
  await act(page, 'settings').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#sheet')).toBeHidden();
});

test.describe('Touch', () => {
  test.use({ hasTouch: true, isMobile: true, deviceScaleFactor: 1, contextOptions: { reducedMotion: 'reduce' } });

  test('a lost startup graphics context can recover without losing the farm', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await load(page);
    await tap(page, 'plot:1');
    await expect(page.locator('#guide')).toContainText('1/2');
    // A discarded WebKit context reports no shader precision on startup.
    await page.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype;
      const precision = proto.getShaderPrecisionFormat;
      let discarded: WebGL2RenderingContext | undefined;
      proto.getShaderPrecisionFormat = function (shader, format) {
        discarded ??= this;
        return this === discarded ? null : precision.call(this, shader, format);
      };
    });
    await page.reload();
    await expect(page.locator('#boot')).toBeHidden();
    await expect(page.locator('#guide')).toContainText('1/2');
    await tap(page, 'plot:2');
    await expect(page.locator('.level-no')).toHaveText('Lv2');
    await expect(act(page, 'seed:wheat')).toHaveText('4');
    expect(await saveRevision(page)).toBe(3);
  });

  test('tablet, phone and rotation keep the active controls reachable', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width: 1180, height: 820 });
    await load(page);
    for (const [width, height] of [[1180, 820], [820, 1180], [1024, 768], [768, 1024], [390, 844], [844, 390], [320, 568], [568, 320]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
      await test.step(`${width} x ${height}`, async () => {
        await unobstructed(page, '#lower button, #guide button, #camera button, #top button, .plot');
      });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await tap(page, 'plot:1');
    await tap(page, 'plot:2');
    await expect(act(page, 'seed:wheat')).toHaveText('4');
    await bottom(page, 'orders');
    await drawer(page, 'deliver:0');
    await bottom(page, 'rail');
    await tap(page, 'roll');
    await expect(page.locator('.route')).toHaveCount(2);
    await unobstructed(page, '.route, .back, .album');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('.route')).toHaveCount(2);
    await bottom(page, 'ride:0');
    await expect(act(page, 'back')).toBeEnabled();
    await tap(page, 'back');
    await bottom(page, 'build');
    await drawer(page, 'build:cottage');
    await tap(page, 'lot:0');
    await expect(page.locator('#game')).toHaveAttribute('data-mode', 'farm');
    expect(errors, info.project.name).toEqual([]);
  });

  test('Turso resumes production and a pending train choice after reload', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.clock.setFixedTime(start);
    await load(page);
    await bottom(page, 'harvest');
    await bottom(page, 'seed:berry');
    await bottom(page, 'sow');
    await tap(page, 'plot:1');
    await expect(act(page, 'plot:1')).toHaveText('9s');
    await bottom(page, 'make');
    await drawer(page, 'produce:flour');
    await expect(page.locator('.cooking')).toContainText('10s');
    await drawer(page, 'close');
    await bottom(page, 'orders');
    await drawer(page, 'deliver:0');
    await bottom(page, 'rail');
    await tap(page, 'roll');
    await expect(page.locator('.route')).toHaveCount(2);
    const routes = await page.locator('.route').allTextContents();
    expect(await saveRevision(page)).toBe(7);
    await page.clock.setFixedTime(new Date(+start + 20_000));
    await page.reload();
    await expect(page.locator('#boot')).toBeHidden();
    await expect(page.locator('.plot.ripe')).toHaveCount(9);
    await bottom(page, 'rail');
    await expect(page.locator('.route')).toHaveText(routes);
    await tap(page, 'album');
    await expect(page.locator('.stamp.visited')).toHaveCount(1);
    await drawer(page, 'close');
    await bottom(page, 'ride:1');
    await expect(act(page, 'back')).toBeEnabled();
    await tap(page, 'album');
    await expect(page.locator('.stamp.visited')).toHaveCount(2);
    await drawer(page, 'close');
    await tap(page, 'back');
    await bottom(page, 'make');
    await drawer(page, 'collect:mill');
    await expect(page.locator('#sheet [data-act="collect:mill"]')).toHaveCount(0);
    await expect(page.locator('#warning')).toBeHidden();
  });

  test('a first-edition town keeps its farm and booked train when upgraded', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await load(page);
    await tap(page, 'settings');
    const chooser = page.waitForEvent('filechooser');
    await drawer(page, 'upload');
    await (await chooser).setFiles('tests/fixtures/cloverline-v1.db');
    await expect(page.locator('#file-summary')).toContainText('Level 3 · 7 harvests, 2 orders');
    await drawer(page, 'replace');
    await expect(page.locator('.level-no')).toHaveText('Lv3');
    await expect(page.locator('.plot.ripe')).toHaveCount(9);
    await expect(act(page, 'seed:carrot')).toHaveText('2');
    await expect(page.locator('#top .resource').first()).toHaveText('88');
    await bottom(page, 'rail');
    await expect(page.locator('.route .die').first()).toHaveAttribute('aria-label', '5 stops');
    await expect(page.locator('.route .die').last()).toHaveAttribute('aria-label', '6 stops');
    await bottom(page, 'ride:0');
    await tap(page, 'back');
    await page.reload();
    await expect(page.locator('.level-no')).toHaveText('Lv4');
    await expect(page.locator('#guide')).toContainText('Old Market');
    await bottom(page, 'make');
    await expect(page.locator('#sheet [data-act="collect:mill"]')).toBeVisible();
  });

  test('restore Harvest Junction and use standing freight to reopen the port', async ({ page }) => {
    await page.setViewportSize({ width: 1180, height: 820 });
    await page.clock.setFixedTime(start);
    await load(page);
    const level = (n: number) => expect(page.locator('.level-no')).toHaveText(`Lv${n}`);
    const book = () => page.locator('#guide [data-act="journey"]').tap();
    await level(1);
    await tap(page, 'plot:1');
    await expect(page.locator('#guide')).toContainText('1/2');
    await page.reload();
    await expect(page.locator('#guide')).toContainText('1/2');
    await bottom(page, 'harvest');
    await level(2);
    await bottom(page, 'orders');
    await drawer(page, 'deliver:0');
    await level(3);
    await bottom(page, 'rail');
    await tap(page, 'roll');
    await bottom(page, 'ride:0');
    await tap(page, 'back');
    await level(4);
    await book();
    await drawer(page, 'complete:4');
    await level(5);
    await bottom(page, 'map');
    await expect(page.locator('.town-pin.shut')).toHaveCount(4);
    await drawer(page, 'exchange:0');
    await expect(page.locator('.shop-sign')).toContainText('1 in barn');
    await drawer(page, 'close');
    await level(6);
    await book();
    await drawer(page, 'council');
    await drawer(page, 'appoint:bea');
    await expect(page.locator('.member [data-act^="appoint:"]')).toHaveCount(0);
    await drawer(page, 'close');
    await bottom(page, 'make');
    await drawer(page, 'produce:flour');
    await drawer(page, 'rush');
    await drawer(page, 'collect:mill');
    await drawer(page, 'close');
    await level(7);
    await book();
    await drawer(page, 'complete:7');
    await drawer(page, 'complete:8');
    await level(9);
    await bottom(page, 'map');
    await drawer(page, 'hire');
    await expect(page.locator('.crew')).toContainText('Crew rank 1');
    await drawer(page, 'close');
    await bottom(page, 'seed:carrot');
    await bottom(page, 'sow');
    await page.clock.setFixedTime(new Date(+start + 181000));
    await page.reload();
    await expect(page.locator('#lower .map .badge')).toHaveText('2');
    const carrots = Number(await act(page, 'seed:carrot').textContent());
    await bottom(page, 'harvest');
    await expect(act(page, 'seed:carrot')).toHaveText(String(carrots + 27));
    await level(10);
    await bottom(page, 'map');
    await drawer(page, 'unload');
    await expect(page.locator('.shop-sign')).toContainText('2 in barn');
    await expect(page.locator('[data-act="unload"]')).toHaveCount(0);
    await drawer(page, 'exchange:0');
    await drawer(page, 'close');
    await bottom(page, 'seed:wheat');
    await bottom(page, 'sow');
    await book();
    await drawer(page, 'complete:10');
    await level(11);
    await page.setViewportSize({ width: 390, height: 844 });
    await tap(page, 'home');
    await page.clock.setFixedTime(new Date(+start + 200000));
    await bottom(page, 'harvest');
    await bottom(page, 'map');
    await expect(page.locator('.shop-sign')).toContainText('Port Marigold');
    await expect(page.locator('.town-pin.shut')).toHaveCount(3);
    await drawer(page, 'exchange:0');
    await drawer(page, 'close');
    await level(12);
    await bottom(page, 'make');
    await drawer(page, 'produce:chowder');
    await drawer(page, 'rush');
    await drawer(page, 'collect:kitchen');
    await drawer(page, 'close');
    await page.reload();
    await level(13);
    await bottom(page, 'barn');
    await expect(page.locator('[data-act="sell:chowder"]').locator('..').locator('b')).toHaveText('2');
    await expect(page.locator('#warning')).toBeHidden();
  });

  test('the county map stays usable across tablet and phone rotation', async ({ page }) => {
    await page.setViewportSize({ width: 1180, height: 820 });
    await load(page);
    const name = await page.title();
    await expect(page.locator('.village-name')).toHaveText(name);
    await expect(page.locator('#stage')).toHaveAccessibleName(name);
    await bottom(page, 'map');
    await expect(page.locator('.town-pin.hub')).toHaveText(name);
    for (const [width, height] of [[1180, 820], [820, 1180], [390, 844], [320, 568], [844, 390], [568, 320]]) {
      await page.setViewportSize({ width, height });
      await expect(page.locator('.town-pin')).toHaveCount(6);
      await drawer(page, 'visit:4');
      await expect(page.locator('.shop-sign')).toContainText('Grand Union');
      await drawer(page, 'visit:0');
      await expect(page.locator('.shop-sign')).toContainText('Timber Hollow');
      const overflow = await page.locator('.atlas, .trade-layout, .market').evaluateAll(
        regions => regions.filter(region => region.scrollWidth > region.clientWidth + 1).map(region => region.className)
      );
      expect(overflow, `${width} x ${height}`).toEqual([]);
      if (height >= 541) await unobstructed(page, '.town-pin, .journey-tab, .sheet-head .close');
    }
    await drawer(page, 'journey');
    await expect(page.locator('#sheet-title')).toHaveText('Level 1');
    await expect(page.locator('.mission h3')).toHaveText(`Welcome to ${name}`);
  });

  test('a four-digit town can revisit earlier counties and keep advancing', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await load(page);
    await tap(page, 'settings');
    const chooser = page.waitForEvent('filechooser');
    await drawer(page, 'upload');
    await (await chooser).setFiles('tests/fixtures/cloverfield-1051.db');
    await expect(page.locator('#file-summary')).toContainText('Level 1051');
    await drawer(page, 'replace');
    await expect(page.locator('.level-no')).toHaveText('Lv1,051');
    for (const [width, height] of [[390, 844], [320, 568], [844, 390], [611, 900], [740, 1000], [820, 1180], [1180, 820]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
      await unobstructed(page, '#top button, #guide button, #lower button, .plot');
    }
    await bottom(page, 'map');
    await expect(page.locator('.county-pager')).toContainText('County 22 of 22');
    await expect(page.locator('.town-pin.shut')).toHaveCount(4);
    await drawer(page, 'county:-1');
    await expect(page.locator('.county-pager')).toContainText('County 21 of 22');
    await expect(page.locator('.town-pin.shut')).toHaveCount(0);
    await drawer(page, 'visit:4');
    const held = await page.locator('.shop-sign span').textContent();
    await drawer(page, 'exchange:0');
    await expect(page.locator('.shop-sign span')).not.toHaveText(held!);
    await drawer(page, 'latest');
    await expect(page.locator('.county-pager')).toContainText('County 22 of 22');
    await drawer(page, 'close');
    await bottom(page, 'rail');
    for (let i = 0; i < 2; ++i) {
      await tap(page, 'roll');
      await bottom(page, 'ride:1');
      await expect(act(page, 'back')).toBeEnabled();
    }
    await tap(page, 'back');
    await expect(page.locator('.level-no')).toHaveText('Lv1,052');
    await page.reload();
    await expect(page.locator('.level-no')).toHaveText('Lv1,052');
    await expect(page.locator('#warning')).toBeHidden();
  });

  test('a tablet can sweep and replant with the order book still open', async ({ page }) => {
    await page.setViewportSize({ width: 1180, height: 820 });
    await load(page);
    await bottom(page, 'orders');
    await expect(page.locator('#game')).toHaveClass(/docked/);
    await unobstructed(page, '#lower .seed, #lower .bulk, .plot');
    const a = await act(page, 'plot:1').boundingBox(), b = await act(page, 'plot:2').boundingBox();
    await page.mouse.move(a!.x + a!.width / 2, a!.y + a!.height / 2);
    await page.mouse.down();
    await page.mouse.move(b!.x + b!.width / 2, b!.y + b!.height / 2, { steps: 7 });
    await page.mouse.up();
    await expect(act(page, 'seed:wheat')).toHaveText('4');
    await expect(page.locator('#sheet [data-act="deliver:0"]')).toBeEnabled();
    await tap(page, 'plot:1');
    await tap(page, 'plot:1');
    await expect(act(page, 'plot:1')).toHaveAttribute('aria-label', /Growing Wheat/);
    await expect(act(page, 'plot:1')).toHaveAttribute('aria-label', /Pick Wheat/, { timeout: 9000 });
    await tap(page, 'plot:1');
    await expect(act(page, 'seed:wheat')).toHaveText('6');
    await expect(page.locator('#sheet')).toBeVisible();
  });

  test('exported town needs explicit confirmation before replacement', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await load(page);
    await tap(page, 'plot:1');
    await tap(page, 'settings');
    const download = page.waitForEvent('download');
    await drawer(page, 'download');
    const file = await download;
    expect(file.suggestedFilename()).toBe('harvest-junction.db');
    const path = await file.path();
    await drawer(page, 'close');
    await tap(page, 'plot:2');
    await tap(page, 'settings');
    const restore = async () => {
      const chooser = page.waitForEvent('filechooser');
      await drawer(page, 'upload');
      await (await chooser).setFiles(path);
      await expect(page.locator('#file-summary')).toContainText('1 harvest');
    };
    await restore();
    await drawer(page, 'settings');
    await expect(act(page, 'seed:wheat')).toHaveText('4');
    await restore();
    await drawer(page, 'replace');
    await expect(act(page, 'seed:wheat')).toHaveText('2');
    await expect(act(page, 'plot:2')).toHaveAttribute('aria-label', /Pick Wheat/);
  });

  test('two tabs never overwrite a more recent harvest', async ({ page, context }) => {
    await load(page);
    const other = await context.newPage();
    await load(other);
    await tap(page, 'plot:1');
    expect(await saveRevision(page)).toBe(2);
    await tap(other, 'plot:0');
    await expect(other.locator('#warning')).toBeVisible();
    await other.reload();
    await expect(act(other, 'seed:wheat')).toHaveText('2');
    await expect(act(other, 'seed:carrot')).toHaveText('0');
    await other.close();
  });

  test('an interrupted turn replays once on the same checkpoint only', async ({ page }) => {
    await load(page);
    // Stop the first write before it starts, as on a reload that interrupts
    // a transaction. Leave the actual Turso file and its revision untouched.
    await page.evaluate(() => {
      const original = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (...args) {
        if (args[1] === 'readwrite') throw new DOMException('Interrupted write', 'AbortError');
        return original.apply(this, args);
      };
    });
    await tap(page, 'plot:1');
    await expect(page.locator('#warning')).toBeVisible();
    const pending = await page.evaluate(() => sessionStorage.getItem('cloverline:pending-turn'));
    expect(pending).toContain('"revision":1');
    expect(await saveRevision(page)).toBe(1);
    await page.reload();
    await expect(page.locator('#guide')).toContainText('1/2');
    await expect(act(page, 'seed:wheat')).toHaveText('2');
    expect(await saveRevision(page)).toBe(2);
    await page.evaluate(turn => sessionStorage.setItem('cloverline:pending-turn', turn!), pending);
    await page.reload();
    await expect(act(page, 'plot:1')).toHaveAttribute('aria-label', /Plant on plot/);
    expect(await saveRevision(page)).toBe(2);
    await expect(page.locator('#warning')).toBeHidden();
  });

  test('a damaged current checkpoint recovers the last good harvest', async ({ page }) => {
    await load(page);
    await tap(page, 'plot:1');
    await tap(page, 'plot:2');
    expect(await saveRevision(page)).toBe(3);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('cloverline');
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('files', 'readwrite');
        const store = tx.objectStore('files'), get = store.get('cloverline.db');
        get.onsuccess = () => {
          const slot = get.result;
          slot.current.file[0] = 0;
          store.put(slot, 'cloverline.db');
        };
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    }));
    await page.reload();
    await expect(page.locator('#notice')).toContainText('Recovered');
    await expect(act(page, 'seed:wheat')).toHaveText('2');
    await tap(page, 'plot:2');
    expect(await saveRevision(page)).toBe(4);
    await page.reload();
    await expect(act(page, 'seed:wheat')).toHaveText('4');
  });

  test('installed game reopens and plays without a network', async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // WebKit's setOffline may abort navigation before the worker sees it. Shut
    // down a real, isolated origin instead, without disturbing the other tests.
    const origin = createServer((request, response) => {
      const upstream = get({ host: '127.0.0.1', port: new URL(baseURL!).port, path: request.url }, result => {
        response.writeHead(result.statusCode!, result.headers);
        result.pipe(response);
      });
      upstream.on('error', error => response.destroy(error));
    });
    origin.listen(0, '127.0.0.1');
    await once(origin, 'listening');
    try {
      const address = origin.address();
      if (!address || typeof address === 'string') throw new Error('Test origin has no TCP port');
      await load(page, `http://127.0.0.1:${address.port}/`);
      await tap(page, 'plot:1');
      await page.evaluate(async () => { await navigator.serviceWorker.ready; });
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    } finally {
      const closed = once(origin, 'close');
      origin.close();
      origin.closeAllConnections();
      await closed;
    }
    const offline = await page.evaluate(() => fetch('./uncached', { cache: 'no-store' }).then(() => false, () => true));
    expect(offline).toBe(true);
    await page.reload();
    await expect(act(page, 'seed:wheat')).toHaveText('2');
    await tap(page, 'plot:2');
    await expect(act(page, 'seed:wheat')).toHaveText('4');
    expect(await saveRevision(page)).toBe(3);
  });

  test('a fresh farm can open the fair with touch controls alone', async ({ page }) => {
    test.setTimeout(200_000);
    await page.setViewportSize({ width: 1180, height: 820 });
    let clock = +start;
    const grow = async () => {
      clock += 21_000;
      await page.clock.setFixedTime(new Date(clock));
    };
    await page.clock.setFixedTime(start);
    await load(page);
    await bottom(page, 'harvest');
    for (const crop of ['wheat', 'wheat', 'carrot', 'berry']) {
      await bottom(page, `seed:${crop}`);
      await bottom(page, 'sow');
      await grow();
      await expect(page.locator('.plot.ripe')).toHaveCount(9);
      await bottom(page, 'harvest');
    }
    await bottom(page, 'orders');
    await drawer(page, 'deliver:0');
    await bottom(page, 'orders');
    for (let i = 1; i < 15; i++) await drawer(page, 'deliver:0');
    await drawer(page, 'deliver:1');
    await drawer(page, 'close');
    for (const [i, name] of ['cottage', 'bakery', 'dairy'].entries()) {
      await bottom(page, 'build');
      await drawer(page, `build:${name}`);
      await bottom(page, `lot:${i}`);
    }
    await bottom(page, 'build');
    await drawer(page, 'build:fields');
    await expect(page.locator('.plot')).toHaveCount(12);
    await bottom(page, 'make');
    for (const good of ['egg', 'flour', 'milk']) await drawer(page, `produce:${good}`);
    await grow();
    for (const station of ['coop', 'mill', 'dairy']) await drawer(page, `collect:${station}`);
    for (const good of ['bread', 'cake']) {
      await drawer(page, `produce:${good}`);
      await grow();
      await drawer(page, 'collect:bakery');
    }
    await drawer(page, 'close');
    await bottom(page, 'rail');
    for (let i = 0; i < 6 && (await page.locator('.trip-info span').textContent()) === '0 laps'; ++i) {
      await tap(page, 'roll');
      await expect(page.locator('.route .die')).toHaveCount(2);
      const distances = await page.locator('.route .die').evaluateAll(icons => icons.map(icon => parseInt(icon.getAttribute('aria-label')!, 10)));
      await bottom(page, `ride:${distances[0] > distances[1] ? 0 : 1}`);
      await expect(act(page, 'back')).toBeEnabled();
    }
    await expect(page.locator('.trip-info span')).toHaveText('1 lap');
    await tap(page, 'back');
    await bottom(page, 'build');
    await drawer(page, 'build:fair');
    await expect(page.locator('#sheet')).toContainText('The carousel is open!');
    await drawer(page, 'back');
    await expect(page.locator('#guide')).toContainText('Clover Fair 2');
    await page.reload();
    await expect(page.locator('#guide')).toContainText('Clover Fair 2');
    if (process.env.CAPTURE_FAIR) {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: 'test-artifacts/fair.png' });
    }
    await expect(page.locator('#warning')).toBeHidden();
  });
});
