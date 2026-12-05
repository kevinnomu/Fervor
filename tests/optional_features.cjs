// Run after building Studio and the company site, with Playwright and Chromium.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const dist = path.resolve(__dirname, '../dist');
const live = process.argv.includes('--live');
const company = 'https://usefervor.com';
const app = 'https://app.usefervor.com';
const feature = /\/features\/|company-radio\.(css|js)|museum-slideshow\.js|company-slideshow\.css/;

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_BIN, args:['--enable-unsafe-swiftshader']});
  try {
    const ctx = await browser.newContext({ reducedMotion:'reduce' });
    const page = await ctx.newPage();
    const loaded = [], errors = [];
    page.on('request', request => {if (feature.test(request.url())) loaded.push(request.url());});
    page.on('pageerror', error => errors.push(error.message));
    let block = false;
    await ctx.route('**/*', route => {
      const url = new URL(route.request().url());
      if (block && feature.test(url.href)) return route.abort();
      if (!live && [app, company].includes(url.origin)) {
        const file = path.join(dist, url.origin === app ? 'app' : 'landing', url.pathname === '/' ? 'index.html' : url.pathname);
        return fs.existsSync(file) ? route.fulfill({path:file}) : route.abort();
      }
      if (live && [app, company].includes(url.origin)) return route.continue();
      return route.abort(); // No radio stream or museum connection is required for these controls.
    });
    await page.goto(company, {waitUntil:'domcontentloaded'});
    await page.locator('[data-radio-disclosure]').waitFor();
    assert.deepEqual(loaded, []);
    await page.locator('[data-radio-disclosure]').click();
    await page.locator('#radio-details').waitFor();
    assert(loaded.some(url=>url.endsWith('company-radio.js')));
    assert(!loaded.some(url=>url.includes('slideshow')));
    await page.locator('[data-radio-disclosure]').click();
    await page.locator('[data-art-play]').click();
    await page.waitForFunction(()=>!!window.FervorArtworkRepository);
    assert(loaded.some(url=>url.endsWith('museum-slideshow.js')));
    console.log('Company radio and slideshow load independently on first use.');

    block = true;
    for (const workspace of ['stitch','mold']) {
      loaded.length = 0;
      await page.goto(app+'/?entry=studio', {waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>document.documentElement.dataset.fvBoot==='ready');
      await page.evaluate(kind=>FervorNewProject.show(kind), workspace);
      await page.locator('#fv-new-project [data-primary]').click();
      if (workspace==='mold') await page.waitForFunction(()=>document.querySelector('#md-stage')?.dataset.builderRenderer==='studio');
      else await page.locator('#stitch-lab').waitFor();
      assert.deepEqual(loaded, []);
    }
    console.log('Stitch and Mold open with all optional assets blocked.');
    block = false;
    await page.locator('.fv-radio-icon:visible').first().click();
    await page.locator('#fv-radio-popup').waitFor();
    assert(!loaded.some(url=>url.includes('/features/art-')));
    await page.locator('.fv-radio-icon[aria-expanded=true]').click();
    await page.goto(app+'/?entry=studio');
    await page.waitForFunction(()=>document.documentElement.dataset.fvBoot==='ready');
    await page.getByRole('button',{name:'Art',exact:true}).click();
    await page.locator('#fv-art-viewer').waitFor();
    assert(await page.evaluate(()=>!!window.FervorArtPuzzle));
    assert.deepEqual(errors, []);
    console.log('Studio radio and artwork open without affecting each other.');
    if (!live) {
      const offline = await browser.newContext({offline:true});
      const p = await offline.newPage();
      await p.goto(pathToFileURL(path.join(dist,'offline/FERVOR_Studio.html')).href);
      await p.waitForFunction(()=>document.documentElement.dataset.fvBoot==='ready');
      await p.getByRole('button',{name:'Art',exact:true}).click();
      await p.locator('#fv-art-viewer').waitFor();
      assert.equal(await p.evaluate(()=>FervorMachineFiles.write instanceof Function),true);
      await offline.close();
      console.log('Standalone artwork controls and editor start offline.');
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
