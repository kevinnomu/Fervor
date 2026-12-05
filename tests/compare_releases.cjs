const fs = require('fs'),
  path = require('path'),
  assert = require('assert/strict'),
  { chromium } = require('playwright');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
if (!process.argv[2])
  throw Error('Pass the original, built frontend directory as the first argument.');
const base = path.resolve(process.argv[2]),
  fresh = path.resolve(__dirname, '..');
const cssFiles = [
  'studio/examples/gallery.css',
  'studio/styles/01-base.css',
  'studio/styles/03-themes.css',
  'studio/styles/04-vector.css',
  'studio/styles/08-arcade-polish.css',
  'studio/styles/workspace-visibility.css'
];
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
    args: ['--enable-unsafe-swiftshader']
  });
  try {
    const blank = await browser.newPage();
    for (const name of cssFiles) {
      async function cascade(root) {
        return blank.evaluate(
          (text) => {
            const sheet = new CSSStyleSheet();
            sheet.replaceSync(text);
            // Compare ordered declarations, folding only identical assignments in the same rule context.
            function signature(rules) {
              const seen = new Set(),
                out = [];
              for (const rule of [...rules].reverse()) {
                if (rule instanceof CSSStyleRule) {
                  for (const prop of [...rule.style].reverse()) {
                    const token = [
                      rule.selectorText,
                      prop,
                      rule.style.getPropertyValue(prop),
                      rule.style.getPropertyPriority(prop)
                    ];
                    const id = JSON.stringify(token);
                    if (!seen.has(id)) {
                      seen.add(id);
                      out.push(token);
                    }
                  }
                } else if (rule.cssRules) {
                  out.push([rule.cssText.split('{')[0], signature(rule.cssRules)]);
                } else out.push(rule.cssText);
              }
              return out;
            }
            return signature(sheet.cssRules);
          },
          fs.readFileSync(path.join(root, name), 'utf8')
        );
      }
      assert.deepEqual(await cascade(fresh), await cascade(base), name);
    }
    console.log('Browser cascade matches for all edited stylesheets.');
    async function offline(root) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fervor-offline-'));
      const ctx = await browser.newContext({ offline: true });
      try {
        const guard =
          '<script>if (!window.FervorHostedSession) location.replace("./" + location.search + location.hash)</script>';
        const html = fs.readFileSync(path.join(root, 'dist/app/studio.html'), 'utf8');
        assert.equal(html.split(guard).length, 2);
        const file = path.join(dir, 'FERVOR_Studio.html');
        const standalone = path.join(root, 'dist/offline/FERVOR_Studio.html');
        fs.writeFileSync(file, fs.existsSync(standalone) ? fs.readFileSync(standalone) : html.replace(guard, ''));
        const page = await ctx.newPage();
        await page.goto(pathToFileURL(file).href);
        await page.waitForFunction(() => document.documentElement.dataset.fvBoot === 'ready');
        return page.evaluate(() => ({
          location: location.protocol,
          previewContainsUnits: FervorPreviewSource.render().includes('window.FervorUnits'),
          unit: FervorUnits.unit,
          inch: FervorUnits.toMM(1, 1, 'in'),
          formats: typeof FervorMachineFiles.write
        }));
      } finally {
        await ctx.close();
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
    const originalOffline = await offline(base);
    assert.equal(originalOffline.formats, 'function');
    assert.equal(originalOffline.previewContainsUnits, true);
    assert.deepEqual(await offline(fresh), originalOffline);
    console.log(
      'Both standalone editors boot and reconstruct their preview with networking disabled.'
    );
    async function sample(root, previousArchive) {
      const ctx = await browser.newContext({
        viewport: { width: 1200, height: 840 },
        deviceScaleFactor: 1,
        locale: 'en-US',
        reducedMotion: 'reduce'
      });
      const page = await ctx.newPage(),
        errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await ctx.route('**/*', (r) => {
        let u = new URL(r.request().url());
        if (u.origin !== 'https://app.usefervor.com') return r.abort();
        let f = path.join(root, 'dist/app', u.pathname.replace(/^\/$/, 'index.html'));
        return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ path: f }) : r.abort();
      });
      await page.goto('https://app.usefervor.com/?entry=studio');
      await page.waitForFunction(() => document.documentElement.dataset.fvBoot === 'ready');
      await page.evaluate(() => FervorNewProject.show('mold'));
      await page.locator('#fv-new-project [data-primary]').click();
      await page.waitForFunction(
        () => document.querySelector('#md-stage')?.dataset.builderRenderer === 'studio'
      );
      await page
        .locator('#md-inspector')
        .getByRole('button', { name: 'Materials', exact: true })
        .first()
        .click();
      await page.locator('[data-material-family=metal]:visible').click();
      await page.locator('#md-mat-finish:visible').selectOption('fp_steel_black_pvd');
      await page.locator('#md-stage').hover({ position: { x: 2, y: 2 } });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const stage = await page.locator('#md-stage').screenshot({ animations: 'disabled' });
      const snapshot = await page.evaluate(() => {
        const v = FervorUnits,
          sequence = [];
        for (const u of ['in', 'cm', 'mm']) {
          v.set(u);
          const input = document.getElementById('md-height');
          sequence.push([
            v.unit,
            input.value,
            input.valueAsNumber,
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').get.call(input),
            v.dimensionText('12 × 40 mm'),
            v.number(3.125)
          ]);
        }
        const shader = MoldSurface.glsl,
          samples = Object.fromEntries(
            Object.keys(MoldLook.presets).map((k) => [k, MoldSurface.settings(k, 0.18, 'brushed')])
          );
        return { sequence, shader, samples, finish: FervorMold.builderDefinition().material };
      });
      // Hash the real binary STL, including every triangle and normal.
      const meshHash = () =>
        page.evaluate(async () => {
          const bytes = await FervorMold.builderMesh().arrayBuffer();
          const buffer = new DataView(bytes);
          if (bytes.byteLength !== 84 + 50 * buffer.getUint32(80, true))
            throw Error('Incomplete STL');
          return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).join(',');
        });
      const originalMesh = await meshHash();
      await page.locator('#md-emboss').click();
      const pane = page.locator('#md-emboss-section');
      await pane.getByRole('button', { name: 'Emboss', exact: true }).click();
      await pane.getByRole('button', { name: 'Pattern', exact: true }).click();
      await page.locator('#md-band-style').selectOption('dashes');
      await page.locator('#md-band-z').fill('22');
      await page.locator('#md-band-z').press('Enter');
      const band = await page.evaluate(() => FervorMold.builderDefinition().bands);
      const controls = await page
        .locator('#md-band-section')
        .screenshot({ animations: 'disabled' });
      const editedMesh = await meshHash();
      assert.notEqual(editedMesh, originalMesh);
      await page.locator('#md-undo').click();
      assert.equal(await meshHash(), originalMesh);
      await page.locator('#md-redo').click();
      assert.equal(await meshHash(), editedMesh);
      const archive = await page.evaluate(async () => {
        const packet = await FervorObjectEngine.prepare('mold');
        return await new Response(packet.blob).bytes().then((bytes) => Array.from(bytes));
      });
      for (const saved of previousArchive ? [archive, previousArchive] : [archive]) {
        await page.reload();
        await page.waitForFunction(() => document.documentElement.dataset.fvBoot === 'ready');
        await page.evaluate(
          (bytes) => FervorObjectEngine.restore(Uint8Array.from(bytes).buffer).then(() => true),
          saved
        );
        assert.equal(await meshHash(), editedMesh);
        assert.deepEqual(await page.evaluate(() => FervorMold.builderDefinition().bands), band);
        await page.locator('#md-undo').click();
        assert.equal(await meshHash(), originalMesh);
        await page.locator('#md-redo').click();
        assert.equal(await meshHash(), editedMesh);
      }
      const damagedFile = await page.evaluate(async () => {
        try {
          await FervorObjectEngine.restore(new Uint8Array([70, 69, 82]).buffer);
        } catch (error) {
          return error.message;
        }
      });
      assert(damagedFile, 'A truncated file must fail to open');
      assert.equal(await meshHash(), editedMesh);
      await page.evaluate(() => FervorNewProject.show('stitch'));
      await page.locator('#fv-new-project [data-primary]').click();
      const drawing = page.locator('#design-canvas');
      await drawing.waitFor({ state: 'visible' });
      const stitchDesktop = await drawing.screenshot({ animations: 'disabled' });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      );
      const stitchMobile = await drawing.screenshot({ animations: 'disabled' });
      assert.deepEqual(errors, []);
      await ctx.close();
      return {
        archive,
        stage,
        controls,
        snapshot,
        band,
        originalMesh,
        editedMesh,
        stitchDesktop,
        stitchMobile
      };
    }
    const old = await sample(base),
      next = await sample(fresh, old.archive);
    assert.deepEqual(next.snapshot, old.snapshot);
    assert.deepEqual(next.band, old.band);
    assert.equal(next.originalMesh, old.originalMesh);
    assert.equal(next.editedMesh, old.editedMesh);
    console.log(
      'Binary STL matches before and after the edit, undo, redo, reload and project restore.'
    );
    console.log(
      'Unit conversions, rendered input values, shader, all ' +
        Object.keys(old.snapshot.samples).length +
        ' finishes, and wrap geometry match'
    );
    for (const key of ['stage', 'controls', 'stitchDesktop', 'stitchMobile'])
      assert(old[key].equals(next[key]), key + ' screenshot differs');
    console.log('Mold, Wrap around, and desktop and mobile Stitch screenshots are identical');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(String(e).slice(0, 1300));
  process.exitCode = 1;
});
