// Validates the island journeys (src/invasion/journey): windows sit inside their areas, everything you
// must walk to can be walked to, ids resolve, text fits its box.
//   node .check-journeys.mjs
import { build } from 'esbuild';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'journeys-'));
const stub = join(dir, 'phaser-stub.mjs');
writeFileSync(stub, `
const deep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'prototype' ? {} : deep()), apply: () => deep(), construct: () => deep() });
export default deep();
`);
const entry = join(dir, 'entry.ts');
const from = (p) => JSON.stringify(join(process.cwd(), p));
writeFileSync(entry, `
export { getArea } from ${from('src/isles/IslesRegistry.ts')};
export { JourneyNav, PLAY } from ${from('src/invasion/journey/JourneyNav.ts')};
export { screenSolids } from ${from('src/invasion/journey/JourneyGround.ts')};
export { JOURNEYS, JOURNEY_CHART } from ${from('src/invasion/journey/content/index.ts')};
export { HUSK_VARIANTS } from ${from('src/invasion/HuskVariants.ts')};
export { ELEMENT_KIN } from ${from('src/invasion/HuskVariants.ts')};
`);
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.window = globalThis; globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
const out = join(dir, 'bundle.mjs');
await build({
  entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
  plugins: [{ name: 'stub-phaser', setup(b) { b.onResolve({ filter: /^phaser$/ }, () => ({ path: stub })); } }],
});
const { getArea, JourneyNav, PLAY, screenSolids, JOURNEYS, JOURNEY_CHART, HUSK_VARIANTS, ELEMENT_KIN } = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

let errors = 0, screens = 0;
const bad = (where, msg) => { errors++; console.log(`  ✗ ${where}: ${msg}`); };
const variants = new Set(HUSK_VARIANTS.map((v) => v.id));
const inPlay = (p) => p.x >= PLAY.x && p.x <= PLAY.x + PLAY.w && p.y >= PLAY.y && p.y <= PLAY.y + PLAY.h;

for (const [isle, j] of Object.entries(JOURNEYS)) {
  if (!JOURNEY_CHART.some((c) => c.isle === isle)) bad(isle, 'not on the chart');
  const ids = new Set(), areas = new Set();
  const all = j.sections.flatMap((s) => s.screens);
  if (all.at(-1).steps.at(-1).kind !== 'stand') bad(isle, 'the last step must be a final stand');
  for (const sec of j.sections) {
    if (!ELEMENT_KIN[sec.element]) console.log(`  · ${isle}/${sec.id}: element '${sec.element}' has no kin list (its dead draw from the whole pool)`);
    for (const s of sec.screens) {
      screens++;
      const at = `${isle}/${s.id}`;
      if (ids.has(s.id)) bad(at, 'duplicate id'); ids.add(s.id);
      const area = getArea(s.area);
      if (!area) { bad(at, `no area '${s.area}'`); continue; }
      areas.add(s.area);
      if (!s.backdrop) {
        if (!s.at) { bad(at, 'no window origin'); continue; }
        if (s.at.x < 0 || s.at.y < 0 || s.at.x + 960 > area.w || s.at.y + 640 > area.h) bad(at, `window runs off ${s.area} (${area.w}×${area.h})`);
      }
      // With every blocker gone, the way out has to be there; with them standing, everything before it.
      const nav = new JourneyNav(screenSolids(s), s.enter);
      const need = (what, p, slack = 45) => {
        if (!inPlay(p) && slack < 100) { bad(at, `${what} (${p.x},${p.y}) is off the floor`); return; }
        const n = nav.nearest(p.x, p.y), d = Math.hypot(n.x - p.x, n.y - p.y);
        if (d > slack) bad(at, `${what} (${p.x},${p.y}) can't be walked to: ${Math.round(d)}px short`);
      };
      const n0 = nav.nearest(s.enter.x, s.enter.y);
      if (Math.hypot(n0.x - s.enter.x, n0.y - s.enter.y) > 12 || !nav.reachable(n0.x, n0.y)) bad(at, `the way in (${s.enter.x},${s.enter.y}) is inside something`);
      need('exit', s.exit, 30);
      s.spawns.forEach((p, i) => need(`spawn ${i}`, p, 40));
      (s.notes ?? []).forEach((p, i) => { need(`note ${i}`, p, 30); if (p.text.length > 210) bad(at, `note ${i} is ${p.text.length} characters (max 210)`); });
      (s.crates ?? []).forEach((p, i) => need(`crate ${i}`, p));
      if (s.cannon) need('cannon', s.cannon);
      (s.barricades ?? []).forEach((b, i) => need(`barricade ${i}`, { x: b.rect.x + b.rect.w / 2, y: b.rect.y + b.rect.h / 2 }, 50));
      const lines = [...(s.intro ?? []), ...s.steps.flatMap((t) => [...(t.say ?? []), ...(t.after?.say ?? [])])];
      for (const l of lines) if (l.text.length > 200) bad(at, `line too long (${l.text.length}): ${l.text.slice(0, 40)}…`);
      const blockers = new Set((s.blockers ?? []).map((b) => b.id)), opened = new Set();
      if (!s.steps.length) bad(at, 'nothing to do');
      s.steps.forEach((t, i) => {
        const w = `step ${i} (${t.kind})`;
        if (t.goal.length > 62) bad(at, `${w}: goal is ${t.goal.length} characters (max 62)`);
        for (const id of Object.keys(t.mob?.mix ?? {})) if (!variants.has(id)) bad(at, `${w}: no husk '${id}'`);
        if (t.kind === 'boss' && !variants.has(t.variant)) bad(at, `${w}: no husk '${t.variant}'`);
        for (const id of t.after?.open ?? []) { if (!blockers.has(id)) bad(at, `${w}: opens unknown blocker '${id}'`); opened.add(id); }
        const pts = t.kind === 'fetch' ? [...t.from, t.to] : t.kind === 'relay' ? [t.source, ...t.at] : t.kind === 'push' ? t.path
          : t.kind === 'ride' ? [t.pump] : Array.isArray(t.at) ? t.at : t.at ? [t.at] : [];
        pts.forEach((p, k) => need(`${w} point ${k}`, p));
        (t.mob?.rise ?? []).forEach((p, k) => need(`${w} riser ${k}`, p, 30));
        if (t.kind === 'fetch' && (t.need ?? t.from.length) > t.from.length) bad(at, `${w}: needs more than there are`);
        if (t.kind === 'search' && t.loot.length !== t.at.length) bad(at, `${w}: loot and doors don't match`);
      });
      for (const id of blockers) if (!opened.has(id)) bad(at, `blocker '${id}' never opens`);
    }
  }
  const missing = [];
  console.log(`${j.name}: ${j.sections.length} sections, ${all.length} screens, areas ${[...areas].join(', ')}${missing}`);
}
console.log(errors ? `\n${errors} problem(s)` : `\nAll good: ${screens} screens.`);
process.exit(errors ? 1 : 0);
