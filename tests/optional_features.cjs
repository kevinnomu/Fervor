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
const feature = /\/features\/(?!art-catalog-)|company-radio\.(css|js)|museum-slideshow\.js|company-slideshow\.css/;

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_BIN, args:['--enable-unsafe-swiftshader']});
  try {
    const ctx = await browser.newContext({ reducedMotion:'reduce' });
    const page = await ctx.newPage();
    const loaded = [], errors = [];
    page.on('request', request => {if (feature.test(request.url())) loaded.push(request.url());});
    page.on('pageerror', error => errors.push(error.message));
    let block = false, museumFixture = false;
    const museumImage = 'https://openaccess-cdn.clevelandart.org/test/wallpaper.jpg';
    await ctx.route('**/*', route => {
      const url = new URL(route.request().url());
      if (museumFixture && url.hostname==='openaccess-api.clevelandart.org') {
        return route.fulfill({json:{data:[{id:123456,title:'Wallpaper test painting',type:'Painting',
          share_license_status:'CC0',accession_number:'test', images:{print:{url:museumImage}}}]}});
      }
      if (museumFixture && url.href===museumImage) {
        return route.fulfill({path:path.resolve(__dirname,'../wheat-field-cypresses.jpg'),
          headers:{'Content-Type':'image/jpeg','Access-Control-Allow-Origin':'*'}});
      }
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
    await page.waitForFunction(()=>document.querySelector('#wallpaper img')?.naturalWidth > 0);
    assert(await page.locator('.art-credit').getAttribute('href'));
    assert.deepEqual(loaded, []);
    await page.locator('[data-radio-disclosure]').click();
    await page.locator('#radio-details').waitFor();
    assert(loaded.some(url=>url.endsWith('company-radio.js')));
    assert(!loaded.some(url=>url.includes('slideshow')));
    await page.locator('[data-radio-disclosure]').click();
    const initialArt = await page.locator('#wallpaper').getAttribute('data-art-id');
    await page.locator('[data-art-next]').click();
    await page.waitForFunction(old=>document.querySelector('#wallpaper').dataset.artId !== old,initialArt);
    await page.locator('[data-art-play]').click();
    await page.waitForFunction(()=>!!window.FervorArtworkRepository);
    assert(loaded.some(url=>url.endsWith('museum-slideshow.js')));
    console.log('Company radio and slideshow load independently on first use.');

    museumFixture = true;
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.goto(company);
    await page.waitForFunction(()=>document.querySelector('#wallpaper').dataset.artId==='cma:123456');
    assert.equal(await page.locator('.art-credit b').textContent(),'Wallpaper test painting');
    assert.equal(await page.locator('.art-credit').getAttribute('href'),'https://www.clevelandart.org/art/test');
    await page.waitForFunction(()=>document.querySelector('#wallpaper').children.length===1);
    console.log('A museum record replaces the local wallpaper and carries its own credit.');
    await page.goto(app+'/?entry=studio');
    await page.waitForFunction(()=>document.querySelector('#fervor-home')?.dataset.openingArt==='cma:123456');
    await page.waitForFunction(()=>document.querySelector('.fv-opening-wallpaper')?.children.length===1);
    console.log('Studio home displays the sourced painting without opening the viewer.');
    museumFixture = false;
    await page.emulateMedia({reducedMotion:'reduce'});
    block = true;
    for (const workspace of ['stitch','mold']) {
      loaded.length = 0;
      await page.goto(app+'/?entry=studio', {waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>document.documentElement.dataset.fvBoot==='ready');
      await page.waitForFunction(()=>document.querySelector('.fv-opening-wallpaper img')?.naturalWidth > 0);
      await page.locator('#fv-theme-toggle').click();
      await page.locator('#fv-art-palette:popover-open').waitFor();
      assert.equal(await page.locator('.fv9-art-tint').count(),0);
      await page.keyboard.press('Escape');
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
      await p.waitForFunction(()=>document.querySelector('.fv-opening-wallpaper img')?.naturalWidth > 0);
      await p.getByRole('button',{name:'Art',exact:true}).click();
      await p.locator('#fv-art-viewer').waitFor();
      assert.equal(await p.evaluate(()=>FervorMachineFiles.write instanceof Function),true);
      await offline.close();
      console.log('Standalone artwork controls and editor start offline.');
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
