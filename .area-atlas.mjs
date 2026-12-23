// Pictures of isle areas with a coordinate grid, for anyone placing journey windows. Needs a dev server.
//   CHROME=... LD_LIBRARY_PATH=... URL=... node .area-atlas.mjs <isle> <out-dir> [shard] [shards]   (run the shards side by side)
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import { writeFileSync } from 'node:fs';
const [ISLE, OUT, SHARD = '0', OF = '1'] = process.argv.slice(2), T0 = Date.now();
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1200, height: 800 } });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 50000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 50000 });
const list = await page.evaluate(async (isle) => {
  const R = await import('/src/isles/IslesRegistry.ts'); window.R = R; window.Art = await import('/src/isles/art/IsleArt.ts');
  const b = R.ISLES.find((q) => q.id === isle); const ids = new Set(); const out = [];
  const walk = (id) => { if (ids.has(id)) return; const a = R.getArea(id); if (!a || a.isle !== isle) return; ids.add(id); out.push({ id, name: a.name, w: a.w, h: a.h, court: a.court, gloom: a.gloom }); for (const e of a.exits ?? []) walk(e.to); for (const p of a.pois ?? []) if (p.to) walk(p.to); };
  const all = R.allAreas ? R.allAreas() : []; for (const a of all) walk(a.id);
  return { out, hasAll: !!R.allAreas, keys: Object.keys(b ?? {}) };
}, ISLE);
if (!list.hasAll) { console.log('registry has no allAreas()', list); process.exit(1); }
for (const [n, a] of list.out.entries()) {
  if (n % +OF !== +SHARD) continue;
  const data = await page.evaluate(async ({ id, w, h }) => {
    const { hashStr, mulberry } = window.Art, area = window.R.getArea(id), scene = window.game.scene.getScenes(true)[0], K = Math.min(1, 1500 / Math.max(w, h));
    const rt = scene.make.renderTexture({ width: Math.round(w * K), height: Math.round(h * K) }, false);
    const cold = (c) => 'not' in c ? !cold(c.not) : 'all' in c ? c.all.every(cold) : 'any' in c ? c.any.some(cold) : 'fall' in c ? !c.fall : false;
    const bake = (paint) => { const g = scene.make.graphics({}, false); try { paint(g); } catch (e) { console.error(e); } g.setScale(K); rt.draw(g, 0, 0); g.destroy(); };
    bake((g) => { g.fillStyle(area.bg, 1); g.fillRect(0, 0, w, h); });
    bake((g) => area.painter.ground(g, mulberry(hashStr(`${area.id}:ground`))));
    const r = mulberry(hashStr(`${area.id}:pieces`));
    const drawn = (area.painter.pieces ?? []).map((p) => { const g = scene.make.graphics({}, false); try { p.draw(g, r); } catch (e) { console.error(e); } return { p, g }; });
    for (const { p, g } of drawn.sort((a, b) => a.p.y - b.p.y)) { if (!p.when || cold(p.when)) { g.setScale(K); rt.draw(g, 0, 0); } g.destroy(); }
    bake((g) => {
      for (const s of area.solids) { g.fillStyle(0xff2020, 0.22); g.lineStyle(3, 0xff4040, 0.9); if (s.kind === 'circle') { g.fillCircle(s.x, s.y, s.r); g.strokeCircle(s.x, s.y, s.r); } else { g.fillRect(s.x, s.y, s.w, s.h); g.strokeRect(s.x, s.y, s.w, s.h); } }
      for (let x = 0; x < w; x += 200) { g.lineStyle(x % 400 ? 1 : 3, 0xffffff, 0.45); g.lineBetween(x, 0, x, h); }
      for (let y = 0; y < h; y += 200) { g.lineStyle(y % 400 ? 1 : 3, 0xffffff, 0.45); g.lineBetween(0, y, w, y); }
    });
    const texts = []; for (let x = 0; x < w; x += 400) for (let y = 0; y < h; y += 400) { const t = scene.make.text({ x: 0, y: 0, text: `${x},${y}`, style: { fontSize: '15px', color: '#ffff66', stroke: '#000000', strokeThickness: 4 } }, false); rt.draw(t, x * K + 3, y * K + 3); texts.push(t); }
    const img = await new Promise((res) => rt.snapshot((i) => res(i.src))); rt.destroy(); texts.forEach((t) => t.destroy()); return img;
  }, a);
  writeFileSync(`${OUT}/${a.id}.png`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`${a.id} (${a.name}) ${a.w}x${a.h}${a.gloom ? ` gloom ${a.gloom}` : ''}  [${((Date.now() - T0) / 1000).toFixed(0)}s]`);
}
await browser.close();
