// The Hunter's Journal photographs and a check of its live previews, against the dev server on :5173.
//   node .snap-journal.mjs fire            takes src/assets/journal/<element>-<ability>.webp for every script of that element
//   OUT=/dir node .snap-journal.mjs fire   also leaves full screenshots there; DRY=1 writes no photographs
//   ONLY=fire:fireball,fire:flame-dash     just those
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import { mkdirSync, writeFileSync } from 'fs';
const root = new URL('.', import.meta.url).pathname, OUT = process.env.OUT, el = process.argv[2] ?? 'fire';
if (OUT) mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 120000,
});
let bad = 0;
/** Written once the browser is shut: a new file in src makes the dev server reload every open page. */
const taken = new Map();
/** A page with the game's clock in our hands. */
async function boot() {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 90000 });
  await page.evaluate(() => {
    const g = window.game, d0 = Date.now(), t0 = (window.__t = g.loop.now);
    g.loop.raf.stop(); g.loop.smoothStep = false; Date.now = () => d0 + (window.__t - t0);
    const sm = g.scene, r = sm.render.bind(sm); window.__draw = true; sm.render = (x) => { if (window.__draw) r(x); };
  });
  const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) { window.__draw = i === n - 1; window.__t += 16; window.game.loop.step(window.__t); } }, n);
  return { page, errs, step };
}
const probe = (page) => page.evaluate(() => {
  const g = window.game, a = g.scene.getScene('ArenaScene');
  return { live: g.scene.getScenes(true).map((s) => s.scene.key), t: a.showcase?.now.t ?? null, you: [Math.round(a.player.x), Math.round(a.player.y)], hp: a.player.hp, dealt: window.__dealt ?? 0, hits: (window.__hits ?? []).join(' ') };
});
async function shoot(b, id, s) {
  const { page, step, errs } = b;
  await page.evaluate((id) => { window.__dealt = 0; window.__hits = []; const m = window.game.scene; for (const s of m.getScenes(true)) if (s.scene.key !== 'TitleScene') m.stop(s.scene.key); m.getScene('TitleScene').scene.pause(); m.start('JournalPreviewScene', { id, from: 'TitleScene' }); }, id);
  await step(3);
  await page.evaluate(() => { window.game.scene.getScene('ArenaScene').npc.on('damaged', (n) => { window.__dealt += n; (window.__hits ??= []).push(Math.round(n)); }); });
  const until = async (t) => { for (let k = 0; k < 900; k++) { const now = await page.evaluate(() => window.game.scene.getScene('JournalPreviewScene').show.now.t); if (now >= t) return; await step(Math.max(1, Math.min(20, Math.floor((t - now) / 16)))); } throw new Error('clock stuck'); };
  await until(s.photo.at);
  // The photograph is of the fight alone: no cursor over it.
  await page.evaluate(() => window.game.scene.getScene('JournalPreviewScene').cursor.setVisible(false));
  await step(1);
  const { x, y, w } = s.photo, k = 816 / 768, h = w * 2 / 3;
  const clip = { x: 72 + (x - w / 2 - 96) * k, y: 16 + (y - h / 2 - 64) * k, width: w * k, height: h * k };
  const png = await page.screenshot({ clip, encoding: 'base64', captureBeyondViewport: false });
  const webp = await page.evaluate(async (d) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = 384; c.height = 256; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.filter = 'sepia(0.22) contrast(1.06) brightness(1.18) saturate(0.95)'; x.drawImage(i, 0, 0, 384, 256); x.filter = 'none';
    // An old print: lifted blacks, darker corners.
    x.fillStyle = 'rgba(120,80,50,0.13)'; x.fillRect(0, 0, 384, 256); const v = x.createRadialGradient(192, 128, 90, 192, 128, 240); v.addColorStop(0, 'rgba(20,8,0,0)'); v.addColorStop(1, 'rgba(20,8,0,0.5)'); x.fillStyle = v; x.fillRect(0, 0, 384, 256); return c.toDataURL('image/webp', 0.82).split(',')[1]; }, png);
  const bytes = Buffer.from(webp, 'base64');
  taken.set(id, bytes);
  await page.evaluate(() => window.game.scene.getScene('JournalPreviewScene').cursor.setVisible(true));
  if (OUT) { writeFileSync(`${OUT}/${id.replace(':', '-')}.webp`, bytes); await step(1); await page.screenshot({ path: `${OUT}/${id.replace(':', '-')}-window.png` }); }
  await until(s.length - 40);
  const end = await probe(page);
  // Round again: it must start over from a fresh fight.
  await step(60);
  const again = await probe(page), ok = !errs.length && again.t !== null && again.t < 1500 && (end.dealt > 0 || end.hp < 400);
  if (!ok) bad++;
  console.log(ok ? 'ok ' : 'BAD', id, `${(bytes.length / 1024).toFixed(1)}KB dealt ${end.dealt} (${end.hits.slice(0, 90)}) you ${end.you} hp ${end.hp} | loop t=${again.t && Math.round(again.t)}`, errs.splice(0).slice(0, 2).join(' | '));
}
try {
  const first = await boot();
  const scripts = await first.page.evaluate(async () => (await import('/src/journal/MoveScripts.ts')).MOVE_SCRIPTS);
  const ids = Object.keys(scripts).filter((id) => (process.env.ONLY ? process.env.ONLY.split(',').includes(id) : id.startsWith(el + ':')));
  const pages = [first, ...await Promise.all(ids.slice(1, 6).map(() => boot()))];
  await Promise.all(pages.map(async (b) => { for (let id; (id = ids.shift());) await shoot(b, id, scripts[id]).catch((e) => { bad++; console.log('BAD', id, e.message.slice(0, 300), b.errs.splice(0)[0] ?? ''); }); }));
} finally { await browser.close(); }
if (!process.env.DRY) { mkdirSync(root + 'src/assets/journal', { recursive: true }); for (const [id, b] of taken) writeFileSync(`${root}src/assets/journal/${id.replace(':', '-')}.webp`, b); }
process.exit(bad ? 1 : 0);
