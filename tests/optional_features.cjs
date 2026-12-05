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
const feature = /\/features\/(?!art-(?:catalog|dock)-)|company-radio\.(css|js)|museum-slideshow\.js|company-slideshow\.css/;

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_BIN, args:['--enable-unsafe-swiftshader']});
  try {
    const ctx = await browser.newContext({ reducedMotion:'reduce' });
    const page = await ctx.newPage();
    const loaded = [], errors = [];
    page.on('request', request => {if (feature.test(request.url())) loaded.push(request.url());});
    page.on('pageerror', error => errors.push(error.message));
    let block = false, museumFixture = false;
    let failImages = true;
    let catalogIds = [123456,123457];
    const museumImage = 'https://openaccess-cdn.clevelandart.org/test/wallpaper.jpg';
    await ctx.route('**/*', route => {
      const url = new URL(route.request().url());
      if (museumFixture && url.hostname==='openaccess-api.clevelandart.org') {
        return route.fulfill({json:{data:catalogIds.map(id=>({id,title:'Painting '+id,type:'Painting',
          share_license_status:'CC0',accession_number:String(id), images:{print:{url:museumImage.replace("wallpaper",String(id))}}}))}});
      }
      if (museumFixture && url.origin===new URL(museumImage).origin && url.pathname.startsWith("/test/")) {
        if (failImages) return route.abort();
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
    museumFixture = true;
    const failed = () => page.waitForEvent('requestfailed',r=>r.url().startsWith(new URL("/test/",museumImage).href));
    await Promise.all([failed(),page.goto(company)]);
    await page.locator('[data-radio-disclosure]').waitFor();
    assert.equal(await page.locator('#wallpaper img').count(),0);
    assert.equal(await page.locator('.art-credit').getAttribute('href'),null);
    assert.notEqual(await page.locator('#wallpaper').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
    assert.deepEqual(loaded, []);
    await page.locator('[data-radio-disclosure]').click();
    await page.locator('#radio-details').waitFor();
    assert(loaded.some(url=>url.endsWith('company-radio.js')));
    assert(!loaded.some(url=>url.includes('slideshow')));
    await page.locator('[data-radio-disclosure]').click();
    await page.locator('[data-art-play]').click();
    await page.waitForFunction(()=>document.querySelector('[data-art-play]').ariaLabel==='Pause artwork slideshow');
    assert(loaded.some(url=>url.endsWith('museum-slideshow.js')));
    console.log('A failed museum image leaves the homepage color and controls available.');
    await Promise.all([failed(),page.goto(app+'/?entry=studio')]);
    assert.equal(await page.locator('.fv-opening-wallpaper img').count(),0);
    assert.notEqual(await page.locator('.fv-opening-wallpaper').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
    await page.goto(app+'/?entry=signin#theme=art');
    assert.equal(await page.locator('#wallpaper img').count(),0);

    failImages = false;
    await page.emulateMedia({reducedMotion:'no-preference'});
    for (const [url,selector,attribute] of [[company,'#wallpaper','data-art-id'],[app+'/?entry=studio','#fervor-home','data-opening-art']]) {
      let last;
      for(let visit=0; visit<2; visit++){
        // Hosted guest profiles start fresh on each visit. Exercise a different
        // museum batch there and the same two cached candidates on the homepage.
        if (url!==company && visit===1) catalogIds=[123458,123459];
        await page.goto(url);
        await page.waitForFunction(([sel,attr])=>document.querySelector(sel)?.getAttribute(attr)?.startsWith('cma:'),[selector,attribute]);
        const id=await page.locator(selector).getAttribute(attribute);
        assert.notEqual(id,last,url);
        last=id;
        if(url===company){
          assert.equal(await page.locator('.art-credit b').textContent(),'Painting '+id.slice(4));
          assert.equal(await page.locator('.art-credit').getAttribute('href'),'https://www.clevelandart.org/art/'+id.slice(4));
        }
      }
    }
    console.log('Homepage and Studio fade in museum art and choose another opening when available.');
    museumFixture = false;
    await page.emulateMedia({reducedMotion:'reduce'});
    block = true;
    for (const workspace of ['stitch','mold']) {
      loaded.length = 0;
      await page.goto(app+'/?entry=studio', {waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>document.documentElement.dataset.fvBoot==='ready');
      assert.equal(await page.locator('.fv-opening-wallpaper img').count(),0);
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
    const dock=page.locator('.fv-art-mini');
    await dock.getByRole('button',{name:'Artwork transition settings'}).click();
    await page.locator('#fv-art-wallpaper-interval').waitFor();
    await page.locator('#fv-art-bar [data-art=close]').click();
    await dock.getByRole('button',{name:'Fullscreen',exact:true}).click();
    await page.locator('#fv-art-viewer').waitFor();
    assert(await page.evaluate(()=>!!window.FervorArtPuzzle));
    assert.deepEqual(errors, []);
    console.log('Studio radio and artwork open without affecting each other.');
    if (!live) {
      const offline = await browser.newContext({offline:true});
      const p = await offline.newPage();
      await p.goto(pathToFileURL(path.join(dist,'offline/FERVOR_Studio.html')).href);
      await p.waitForFunction(()=>document.documentElement.dataset.fvBoot==='ready');
      assert.equal(await p.locator('.fv-opening-wallpaper img').count(),0);
      await p.getByRole('button',{name:'Art',exact:true}).click();
      await p.locator('#fv-art-viewer').waitFor();
      assert.equal(await p.evaluate(()=>FervorMachineFiles.write instanceof Function),true);
      await offline.close();
      console.log('Standalone artwork controls and editor start offline.');
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
