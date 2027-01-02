// Every element's normal and mastered look, side by side. node .shot-masteries.mjs [ids,comma] , against the dev server on :5173.
// OUT=folder, COLS=pairs per row, SCALE=rig zoom, GEST=gesture to hold mid-play, LOOK=left|right, ALL=1 for elements without a mastery too. 24 pairs a sheet.
import puppeteer from 'puppeteer-core';
const out = process.env.OUT ?? '.', ask = process.argv[2]?.split(','), cols = +(process.env.COLS ?? 6), scale = +(process.env.SCALE ?? 1.5);
const W = 1920, H = 1280;
const b = await puppeteer.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: W, height: H }, protocolTimeout: 120000 });
const page = await b.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message, (e.stack ?? '').split('\n').slice(1, 4).join(' < ')));
const t0 = Date.now(), lap = (n) => console.log(n, ((Date.now() - t0) / 1000).toFixed(1));
await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 60000 });
const ids = await page.evaluate(async ({ ask, all }) => {
  const { MASTERY_DEFS } = await import('/src/data/Mastery.ts'), { ELEMENT_DATA_MAP } = await import('/src/data/ElementRoster.ts');
  const has = new Set(Object.keys(MASTERY_DEFS));
  return ask ?? Object.keys(ELEMENT_DATA_MAP).filter((id) => all || has.has(id));
}, { ask, all: !!process.env.ALL });
console.log(ids.length, ids.join(' '));
lap("loaded");
const rows = Math.max(1, Math.round(cols * 2 / 3)), per = cols * rows;
for (let p = 0; p * per < ids.length; p++) {
  await page.evaluate(async ({ ids, cols, rows, scale, gest, look }) => {
    const { ElementPortrait } = await import('/src/ui/ElementPortrait.ts');
    const s = window.game.scene.getScenes(true)[0]; (window.__made ?? []).forEach((o) => o.destroy());
    const made = window.__made = [], cw = 960 / cols, ch = 640 / rows, z = scale * 6 / cols;
    made.push(s.add.rectangle(480, 320, 960, 640, 0x3a4250).setDepth(9000));
    ids.forEach((id, i) => {
      const cx = (i % cols) * cw, cy = Math.floor(i / cols) * ch;
      made.push(s.add.rectangle(cx + cw / 2, cy + ch / 2, cw - 2, ch - 2, 0x59637a).setDepth(9001));
      made.push(s.add.text(cx + 4, cy + 3, id, { fontSize: '10px', color: '#ffffff' }).setDepth(9100));
      for (const m of [0, 1]) {
        const a = new ElementPortrait(s, { x: cx + cw * (m ? 0.75 : 0.25), y: cy + ch / 2, w: cw / 2 - 1, h: ch - 2, elementId: id, mastered: !!m, depth: 9050, scale: z / 1.5, skinId: null, look: look || undefined, foot: 0.58 });
        a.nextIdleAt = 1e12; made.push(a);
        if (gest) setTimeout(() => a.avatar?.play(gest, 0, 900), 1500);
      }
    });
  }, { ids: ids.slice(p * per, (p + 1) * per), cols, rows, scale, gest: process.env.GEST ?? '', look: process.env.LOOK ?? '' });
  await new Promise((r) => setTimeout(r, 2200));
  await page.screenshot({ path: `${out}/masteries-${p}.png` });
}
lap("shot");
await b.close();
