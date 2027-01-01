// Validates the Ten Isles content tables: every cross-reference between areas, courts, NPCs,
// quests, items, scripts, gimmicks, fish, bakeries and bosses resolves, and exits pair up.
//   node .check-isles.mjs              (everything)
//   node .check-isles.mjs --only <id>  (print only messages naming <id>, e.g. a court id; totals still count all)
// Content marked `placeholder` (content/placeholder.ts — stand-ins while an isle's builders work) is
// skipped, and any still standing are listed at the end so an isle can't be called done with one left.
// Phaser is stubbed (content only touches it inside draw functions), so this runs in plain node.
import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'isles-'));
const stub = join(dir, 'phaser-stub.mjs');
writeFileSync(stub, `
const deep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'prototype' ? {} : deep()), apply: () => deep(), construct: () => deep() });
// Real math, so rules that clamp or measure actually progress in the smoke runs.
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const M = {
  Clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
  Linear: (a, b, t) => a + (b - a) * t,
  Between: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
  FloatBetween: (a, b) => a + Math.random() * (b - a),
  Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) },
  Angle: { Wrap: wrapA, Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1),
    RotateTo: (cur, tgt, lerp = 0.05) => { const d = wrapA(tgt - cur); return Math.abs(d) <= lerp ? tgt : cur + Math.sign(d) * lerp; } },
  DegToRad: (d) => d * Math.PI / 180, RadToDeg: (r) => r * 180 / Math.PI,
};
const Phaser = new Proxy(deep(), { get: (t, k) => (k === 'Math' ? new Proxy(M, { get: (m, kk) => (kk in m ? m[kk] : deep()) }) : t[k]) });
export default Phaser;
`);
const entry = join(dir, 'entry.ts');
writeFileSync(entry, `
export * as R from ${JSON.stringify(join(process.cwd(), 'src/isles/IslesRegistry.ts'))};
export { loadIsles } from ${JSON.stringify(join(process.cwd(), 'src/isles/IslesLoad.ts'))};
export { ELEMENT_DATA_MAP } from ${JSON.stringify(join(process.cwd(), 'src/data/ElementRoster.ts'))};
export { ALL_PERKS } from ${JSON.stringify(join(process.cwd(), 'src/data/Perks.ts'))};
export { BossToolkit } from ${JSON.stringify(join(process.cwd(), 'src/boss/framework/BossToolkit.ts'))};
export * as U from ${JSON.stringify(join(process.cwd(), 'src/isles/systems/Unrest.ts'))};
export * as SV from ${JSON.stringify(join(process.cwd(), 'src/isles/IslesSave.ts'))};
export * as UL from ${JSON.stringify(join(process.cwd(), 'src/isles/content/unrest/lines.ts'))};
export * as ST from ${JSON.stringify(join(process.cwd(), 'src/isles/content/stores.ts'))};
export * as PD from ${JSON.stringify(join(process.cwd(), 'src/potions/PotionDefs.ts'))};
export { CRATES } from ${JSON.stringify(join(process.cwd(), 'src/potions/Crates.ts'))};
export * as GD from ${JSON.stringify(join(process.cwd(), 'src/isles/trades/Goods.ts'))};
export * as WK from ${JSON.stringify(join(process.cwd(), 'src/isles/trades/Works.ts'))};
export * as TF from ${JSON.stringify(join(process.cwd(), 'src/isles/trades/TradeFights.ts'))};
export * as FB from ${JSON.stringify(join(process.cwd(), 'src/isles/trades/FishBoss.ts'))};
export * as DG from ${JSON.stringify(join(process.cwd(), 'src/isles/trades/DigGen.ts'))};
export { DIG_SITES } from ${JSON.stringify(join(process.cwd(), 'src/isles/trades/DigSites.ts'))};
export { FOCUSES } from ${JSON.stringify(join(process.cwd(), 'src/data/Focuses.ts'))};
`);
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.window = globalThis; globalThis.navigator = { userAgent: 'node' }; globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
const out = join(dir, 'bundle.mjs');
await build({
  entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
  plugins: [{ name: 'stub-phaser', setup(b) { b.onResolve({ filter: /^phaser$/ }, () => ({ path: stub })); } }],
});
const { loadIsles, R, ELEMENT_DATA_MAP, BossToolkit, ALL_PERKS, U, SV, UL, ST, PD, CRATES, GD, WK, TF, FB, DG, DIG_SITES, FOCUSES } = await import(pathToFileURL(out).href);
await loadIsles();
const PERK_IDS = new Set(ALL_PERKS.flatMap((e) => (e.perks ?? []).map((p) => p.id)));
rmSync(dir, { recursive: true, force: true });

const onlyAt = process.argv.indexOf('--only');
const ONLY = onlyAt > 0 ? process.argv[onlyAt + 1] : null;
let errors = 0, warns = 0;
// `--only <court>` also shows its prince's messages (they name `isle:<prince>` / `art-<prince>`), and
// `--only <dungeon>` its monarch's.
const ONLY_IDS = ONLY ? [ONLY] : [];
if (ONLY) {
  const court = R.allCourts().find((c) => c.id === ONLY || c.area === ONLY);
  if (court) ONLY_IDS.push(`isle:${court.prince.id}`, `art-${court.prince.id}`, `fallen-${court.id}-`);
  for (const isle of R.ISLES) {
    const dungeonArea = R.allAreas().find((a) => a.id === ONLY && a.isle === isle.id && !a.court && a.id !== isle.port);
    if (dungeonArea) ONLY_IDS.push(`isle:${isle.monarch.id}`);
  }
}
// The Pinnacle: `--only bench-fire` also shows its six seats, its relic and its intro; `--only pin-summit` and
// `--only king` the Obsidian King; `--only cine` every cinematic.
if (ONLY) {
  const seats = R.benchSeats(ONLY);
  if (ONLY.startsWith('bench-')) ONLY_IDS.push(...seats, `cine-${ONLY}`);
  if (ONLY === 'pin-summit' || ONLY === 'king') ONLY_IDS.push('isle:obsidian-king', 'art-obsidian-king', 'cine-throne');
  if (ONLY === 'pin-landing') ONLY_IDS.push('cine-landfall');
  if (ONLY === 'cine') ONLY_IDS.push('cine-');
  // The Fall: `--only fallpoint` shows the meteor's area, cinematics and artifact; `--only king` the Fallen King too.
  if (ONLY === 'fallpoint') ONLY_IDS.push('cine-meteor', 'cine-fall', 'art-fallen-star', 'meteor');
  if (ONLY === 'king') ONLY_IDS.push('Fallen King');
}
const say = (m) => { if (!ONLY || ONLY_IDS.some((id) => m.includes(id))) console.log(m); };
const err = (m) => { errors++; say(`  ✗ ${m}`); };
const warn = (m) => { warns++; say(`  ! ${m}`); };
const SFX = new Set(`hit-light hit-medium hit-heavy crit shield-block shield-break heal dash whoosh land explosion-small explosion-medium explosion-large status-burn status-freeze status-shock status-poison status-slow status-stun status-buff status-debuff fireball flame-burst inferno water-jet splash geyser rain bubble gust tornado beam-charge beam-fire rock-throw quake stone-slam stone-rise thorn spore ice-shard frost-blast ice-shatter zap thunder electric-charge plasma-arc chaos clang slash stab chain anvil gravity-slam meteor light-beam blink crystal-chime crystal-shatter prism portal teleport sonic-pulse screech drum-hit musket shotgun reload roar grenade-throw trap-set trap-snap sizzle slime-splat whip oil-splash engine drone-buzz train-horn magnet-pull glitch clock-tick time-warp dice jackpot sparkle curse-cast boing snap-back hush heartbeat money smoke judgement holy-chord wings hammer-forge gear-turn mortar-launch boss-intro boss-phase countdown-tick countdown-go`.split(' '));
// …plus every voice SoundLibrary actually defines, so a real voice the list above missed is not flagged.
for (const m of readFileSync('src/audio/SoundLibrary.ts', 'utf8').matchAll(/^\s*'([a-z0-9-]+)':/gm)) SFX.add(m[1]);

// Placeholders: their areas, courts, and the bosses/artifacts they stand in for are skipped.
const phAreas = new Set(R.allAreas().filter((a) => a.placeholder).map((a) => a.id));
const phCourts = new Set(R.allCourts().filter((c) => phAreas.has(c.area)).map((c) => c.id));
const phBosses = new Set(R.allCourts().filter((c) => phCourts.has(c.id)).map((c) => `isle:${c.prince.id}`));
for (const isle of R.ISLES) { const d = R.getIslesBoss(`isle:${isle.monarch.id}`); if (d && !d.phases.length) phBosses.add(d.worldId); }
{ const k = R.getIslesBoss(`isle:${R.PINNACLE.monarch.id}`); if (k && !k.phases.length) phBosses.add(k.worldId); }
const areas = R.allAreas().filter((a) => !a.placeholder);
const npcIds = new Map();
for (const a of areas) for (const n of a.npcs) { if (npcIds.has(n.id)) err(`duplicate npc id ${n.id}`); npcIds.set(n.id, a.id); }
for (const isle of R.ISLES) { const w = R.getWanderer(isle.id); if (w) npcIds.set(w.id, '*'); }
// What an errand can ask for: any size of a potion (`potion-heal`), or a fish.
const item = (id) => (id.startsWith('potion-') ? PD.getPotion(id.slice(7)) : R.getFish(id));
const reward = (at, r) => { for (const k of r.potions ?? []) if (!PD.parseBottle(k)) err(`${at}: no potion ${k}`); if (r.crate && !CRATES[r.crate]) err(`${at}: no crate ${r.crate}`); };

console.log(`Areas ${areas.length}, courts ${R.allCourts().length}, quests ${R.allQuests().length}, fish ${R.allFish().length}`);

// Areas & exits
for (const a of areas) {
  for (const e of a.exits) {
    const to = R.getArea(e.to);
    if (!to) { warn(`${a.id}: exit to unknown area ${e.to}`); continue; }
    const back = to.exits.find((x) => x.to === a.id);
    const opp = { n: 's', s: 'n', e: 'w', w: 'e' }[e.side];
    if (!back) err(`${a.id} → ${e.to}: ${e.to} has no exit back`);
    else if (back.side !== opp) err(`${a.id} exit ${e.side} → ${e.to} but ${e.to}'s return exit is on side ${back.side} (want ${opp})`);
  }
  for (const p of a.pois) {
    if (p.kind === 'encounter' && !R.getEncounter(p.id)) err(`${a.id}: poi encounter ${p.id} unknown`);
    if ((p.kind === 'prince' || p.kind === 'monarch') && !R.getIslesBoss(`isle:${p.id}`)) err(`${a.id}: ${p.kind} ${p.id} has no boss def`);
    if (p.kind === 'door' && !R.getArea(p.to)) err(`${a.id}: door to unknown area ${p.to}`);
    if (p.kind === 'water' && !R.getFishery(p.fishery)) err(`${a.id}: water uses unknown fishery ${p.fishery}`);
    if (p.kind === 'chest' && !CRATES[p.crate]) err(`${a.id}: chest ${p.id} holds unknown crate ${p.crate}`);
    const at = p.at ?? (p.shape ? { x: p.shape.x, y: p.shape.y } : null);
    if (at && (at.x < 0 || at.y < 0 || at.x > a.w || at.y > a.h)) err(`${a.id}: poi ${p.kind} out of bounds`);
  }
  if (!a.pois.some((p) => p.kind === 'waystone')) warn(`${a.id}: no waystone`);
  for (const n of a.npcs) {
    if (n.role) {
      if (!['shop', 'dock', 'angler'].includes(n.role.kind)) err(`${a.id}: npc ${n.id} keeps unknown ${n.role.kind}`);
    }
    if (!n.talks?.length) err(`${a.id}: npc ${n.id} has no talks`);
  }
}

// Placement: everything you walk up to must be reachable from walkable ground (mirrors IsleWorldScene:
// player radius 11, REACH for talk/use, 28 for pickups); arrivals and spawns must be walkable themselves.
{
  const PR = 11, REACH = 70;
  const blocked = (a, x, y) => {
    if (x < PR || y < PR || x > a.w - PR || y > a.h - PR) return true;
    return a.solids.some((so) => {
      if (so.kind === 'circle') return Math.hypot(x - so.x, y - so.y) < so.r + PR;
      const qx = Math.max(so.x, Math.min(x, so.x + so.w)), qy = Math.max(so.y, Math.min(y, so.y + so.h));
      return Math.hypot(x - qx, y - qy) < PR;
    });
  };
  const reachable = (a, pt, r) => {
    if (!blocked(a, pt.x, pt.y)) return true;
    for (let d = 6; d < r; d += 6) for (let k = 0; k < 24; k++) {
      const an = (k / 24) * Math.PI * 2;
      if (!blocked(a, pt.x + Math.cos(an) * d, pt.y + Math.sin(an) * d)) return true;
    }
    return false;
  };
  const place = (areaId, pt, what, r, soft = false) => {
    const a = R.getArea(areaId);
    if (!a || a.placeholder || !pt) return;
    if (reachable(a, pt, r)) return;
    let near = null;
    for (let d = 6; d < 400 && !near; d += 6) for (let k = 0; k < 24 && !near; k++) {
      const an = (k / 24) * Math.PI * 2, x = pt.x + Math.cos(an) * d, y = pt.y + Math.sin(an) * d;
      if (!blocked(a, x, y)) near = `${Math.round(x)},${Math.round(y)}`;
    }
    (soft ? warn : err)(`${areaId}: ${what} at ${Math.round(pt.x)},${Math.round(pt.y)} can't be reached (inside solids)${near ? ` — nearest walkable ${near}` : ''}`);
  };
  for (const a of areas) {
    place(a.id, a.spawn, 'spawn', 1);
    for (const n of a.npcs) place(a.id, n.at, `npc ${n.id}`, REACH);
    for (const c of a.checkpoints ?? []) place(a.id, c, 'checkpoint', 60);
    for (const p of a.pois) {
      if (p.kind === 'water' || p.kind === 'sign') continue;
      if (p.at) place(a.id, p.at, `poi ${p.kind}${p.id ? ' ' + p.id : ''}`, REACH - 10);
      if (p.kind === 'door') place(p.to, p.arrive, `door arrival from ${a.id}`, 1);
    }
    for (const path of a.crowd?.paths ?? []) for (const pt of path) place(a.id, pt, 'crowd waypoint', 1, true);
    // Exit strips: 140px wide around the exit, 120px deep from the edge.
    for (const e of a.exits) {
      const along = e.at ?? (e.side === 'n' || e.side === 's' ? a.w / 2 : a.h / 2);
      const r = e.side === 'n' ? { x: along - 70, y: 0, w: 140, h: 120 } : e.side === 's' ? { x: along - 70, y: a.h - 120, w: 140, h: 120 }
        : e.side === 'w' ? { x: 0, y: along - 70, w: 120, h: 140 } : { x: a.w - 120, y: along - 70, w: 120, h: 140 };
      const hit = a.solids.some((so) => so.kind === 'rect'
        ? so.x < r.x + r.w && so.x + so.w > r.x && so.y < r.y + r.h && so.y + so.h > r.y
        : Math.max(r.x, Math.min(so.x, r.x + r.w)) - so.x !== undefined && Math.hypot(Math.max(r.x, Math.min(so.x, r.x + r.w)) - so.x, Math.max(r.y, Math.min(so.y, r.y + r.h)) - so.y) < so.r);
      if (hit) err(`${a.id}: exit ${e.side} → ${e.to} — a solid blocks its edge strip`);
    }
  }
  for (const c of R.allCourts()) if (!phCourts.has(c.id)) for (const e of [...c.encounters, ...R.fallenFive(c.id)]) place(c.area, e.at, `champion ${e.id}`, REACH);
  for (const q of R.allQuests()) for (const st of q.stages) {
    const o = st.objective;
    if (o.kind === 'duel') place(o.area, o.foe.at, `duel foe ${o.foe.id}`, REACH);
    if (o.kind === 'collect') for (const pt of o.spots) place(o.area, pt, `collect spot (${q.id})`, 28);
    if (o.kind === 'visit') place(o.area, o.at, `visit spot (${q.id})`, o.r);
  }
}
// Dialogue length: keep world lines ≤ 110 characters (warning); > 140 is an error.
{
  // The box word-wraps at ~85 chars a row; past 140 a line spills onto a third row.
  const MAXL = 110, HARD = 140;
  const long = (who, l) => { if (l.length > HARD) err(`${who}: line over ${HARD} chars (${l.length}): "${l.slice(0, 40)}…"`); else if (l.length > MAXL) warn(`${who}: line over ${MAXL} chars (${l.length})`); };
  const lines = (who, talks) => { for (const t of talks ?? []) for (const l of t.lines) long(who, l); };
  for (const a of areas) {
    for (const n of a.npcs) { lines(`${a.id} npc ${n.id}`, n.talks); lines(`${a.id} npc ${n.id} barks`, n.barks); }
    lines(`${a.id} crowd`, a.crowd?.barks);
  }
  for (const isle of R.ISLES) { const w = R.getWanderer(isle.id); if (w) { for (const [k, t] of Object.entries(w.byArea)) lines(`wanderer ${w.id} @${k}`, t); lines(`wanderer ${w.id}`, w.general); } }
  const encs = [...R.allCourts().filter((c) => !phCourts.has(c.id)).flatMap((c) => c.encounters), ...R.allEncounters()];
  for (const e of new Map(encs.map((e) => [e.id, e])).values()) for (const l of [...(e.challenge ?? []), ...(e.beaten ?? [])]) long(`encounter ${e.id}`, l);
  for (const q of R.allQuests()) for (const l of [...(q.offer ?? []), ...(q.accept ?? []), ...(q.complete ?? [])]) long(`quest ${q.id}`, l);
}

// Courts & encounters
for (const c of R.allCourts()) {
  if (phCourts.has(c.id)) continue;
  const els = c.encounters.map((e) => e.foeElement);
  for (const el of new Set(els)) if (els.filter((x) => x === el).length > 1) err(`court ${c.id}: element ${el} fought twice`);
  if (!R.getArea(c.area)) err(`court ${c.id}: area ${c.area} missing`);
  if (c.encounters.length !== 5) err(`court ${c.id}: ${c.encounters.length} encounters (want 5)`);
  if (c.quests.length < 5) warn(`court ${c.id}: ${c.quests.length} quests (want 5)`);
  if (!R.getIslesBoss(`isle:${c.prince.id}`)) err(`court ${c.id}: no boss isle:${c.prince.id}`);
  const area = R.getArea(c.area);
  if (area && !area.pois.some((p) => p.kind === 'prince' && p.id === c.prince.id)) err(`court ${c.id}: area has no prince poi for ${c.prince.id}`);
  const gims = new Set();
  for (const e of c.encounters) {
    if (!R.getGimmick(e.gimmick)) err(`encounter ${e.id}: gimmick ${e.gimmick} missing`);
    if (gims.has(e.gimmick)) err(`court ${c.id}: gimmick ${e.gimmick} used twice`);
    gims.add(e.gimmick);
    if (!ELEMENT_DATA_MAP[e.foeElement]) err(`encounter ${e.id}: unknown element ${e.foeElement}`);
    if (area && (e.at.x < 0 || e.at.y < 0 || e.at.x > area.w || e.at.y > area.h)) err(`encounter ${e.id}: at out of bounds`);
  }
}
for (const isle of R.ISLES) {
  if (phBosses.has(`isle:${isle.monarch.id}`) || phAreas.has(isle.port)) continue;
  if (!R.getArea(isle.port)?.pois.some((p) => p.kind === 'mooring')) err(`isle ${isle.id}: port ${isle.port} has no mooring`);
  if (!R.allUbers().some((u) => u.isle === isle.id)) warn(`isle ${isle.id}: no sea-beast Uber-upgrade`);
  for (const c of isle.courts) if (!R.getCourt(c)) err(`isle ${isle.id}: court ${c} not registered`);
  if (!R.getIslesBoss(`isle:${isle.monarch.id}`)) err(`isle ${isle.id}: monarch boss missing`);
}

// The Fall (hard mode): every court's Fallen Five, Fallpoint and the Fallen King.
const fallPending = [];
{
  const names = new Map();
  for (const c of R.allCourts()) {
    if (phCourts.has(c.id)) continue;
    const five = R.fallenFive(c.id);
    if (!five.length) { fallPending.push(c.id); continue; }
    const area = R.getArea(c.area);
    if (five.length !== 5) err(`fallen-${c.id}-: ${five.length} Fallen champions (want 5)`);
    const gims = new Set();
    // Who else stands in the court: its five, its prince, its people — a Fallen champion needs room of its own.
    const others = [...c.encounters.map((e) => [e.id, e.at]), ...(area?.npcs ?? []).map((n) => [`npc ${n.id}`, n.at]),
      ...(area?.pois ?? []).filter((p) => p.at && p.kind !== 'sign').map((p) => [`${p.kind} poi`, p.at])];
    for (const e of five) {
      if (!e.id.startsWith(`fallen-${c.id}-`)) err(`${e.id}: Fallen id must start fallen-${c.id}-`);
      if (e.court !== c.id) err(`${e.id}: court is ${e.court} (want ${c.id})`);
      if (e.gimmick !== e.id) err(`${e.id}: gimmick id must equal the encounter id (got ${e.gimmick})`);
      if (!R.getGimmick(e.gimmick)) err(`${e.id}: gimmick ${e.gimmick} missing`);
      if (gims.has(e.gimmick)) err(`${e.id}: gimmick used twice`);
      gims.add(e.gimmick);
      if (!ELEMENT_DATA_MAP[e.foeElement]) err(`${e.id}: unknown element ${e.foeElement}`);
      if (e.difficulty < 4) err(`${e.id}: difficulty ${e.difficulty} (the Fallen are 4 or 5)`);
      if ((e.challenge?.length ?? 0) < 2 || (e.beaten?.length ?? 0) < 1) err(`${e.id}: needs 2+ challenge lines and 1+ beaten line`);
      if ((R.getGimmick(e.gimmick)?.rules ?? '').length > 150) err(`${e.id}: rules text over 150 chars`);
      if (area && (e.at.x < 0 || e.at.y < 0 || e.at.x > area.w || e.at.y > area.h)) err(`${e.id}: at out of bounds`);
      for (const [who, at] of others) if (Math.hypot(at.x - e.at.x, at.y - e.at.y) < 90) err(`${e.id}: stands ${Math.round(Math.hypot(at.x - e.at.x, at.y - e.at.y))}px from ${who} (keep 90+)`);
      for (const o of five) if (o !== e && Math.hypot(o.at.x - e.at.x, o.at.y - e.at.y) < 140) err(`${e.id}: stands within 140px of ${o.id}`);
      const k = e.name.toLowerCase();
      if (names.has(k)) err(`${e.id}: fight name "${e.name}" is already used by ${names.get(k)}`); else names.set(k, e.id);
    }
    // The court's own five keep their names too.
    for (const e of c.encounters) { const k = e.name.toLowerCase(); if (names.has(k) && names.get(k).startsWith('fallen-')) err(`${names.get(k)}: fight name "${e.name}" belongs to ${e.id}`); }
  }
  const fp = R.meteorArea();
  if (!fp.placeholder) {
    if (!fp.pois.some((p) => p.kind === 'meteor')) err(`fallpoint: no meteor poi`);
    if (!fp.pois.some((p) => p.kind === 'door' && p.to === 'emberport')) err(`fallpoint: no door back to emberport (the Ferryman's skiff)`);
    for (const id of ['cine-meteor', 'cine-fall', 'cine-fall-end']) if (!R.getCutscene(id)) err(`fallpoint: cutscene ${id} is not registered`);
    const m = R.getMeteor();
    for (const k of ['sealed', 'short', 'offer', 'inFall', 'won']) {
      if (!m[k]?.length) err(`fallpoint: meteor.${k} has no lines`);
      for (const l of m[k] ?? []) if (l.length > 140) err(`fallpoint: meteor.${k} line over 140 chars`);
    }
  }
  const king = R.getIslesBoss(`isle:${R.PINNACLE.monarch.id}`);
  if (king && king.phases.length && king.hard?.extraPhase) {
    for (const mv of king.hard.extraPhase.cycle) if (mv.startsWith('sig:') && !king.signatures[mv.slice(4)]) err(`isle:obsidian-king: the Fallen King's cycle ${mv} has no signature`);
  }
}

// The Obsidian Pinnacle: sixty seats, one per element, six to a bench.
{
  const benches = R.allAreas().filter((a) => a.id.startsWith('bench-') && !a.placeholder);
  const seen = new Map();
  for (const b of benches) {
    const seats = R.benchSeats(b.id).map((id) => R.getEncounter(id));
    if (seats.length !== 6) err(`${b.id}: ${seats.length} councilors (want exactly 6)`);
    for (const e of seats) {
      if (!e) continue;
      if (e.id !== `seat-${e.foeElement}`) err(`${b.id}: councilor ${e.id} must be id seat-${e.foeElement}`);
      if (seen.has(e.foeElement)) err(`${e.id}: element ${e.foeElement} already sits on ${seen.get(e.foeElement)}`);
      seen.set(e.foeElement, b.id);
      if (!e.gimmick) err(`${e.id}: a councilor needs a decree (gimmick)`);
      if (!e.seat) err(`${e.id}: no seat name`);
      if (e.difficulty !== 5) err(`${e.id}: councilors fight at difficulty 5`);
      if (e.perk && !PERK_IDS.has(e.perk)) err(`${e.id}: unknown perk ${e.perk}`);
      if (!b.pois.some((p) => p.kind === 'encounter' && p.id === e.id)) err(`${b.id}: no encounter poi for ${e.id}`);
    }
    if (!b.intro || !R.getCutscene(b.intro)) err(`${b.id}: intro cinematic ${b.intro ?? '(none)'} missing`);
    const up = b.exits.find((x) => x.side === 'n');
    if (!up?.open) err(`${b.id}: the stair up (north exit) must be gated on { courtReady: '${b.id}' }`);
  }
  // The climb must be walkable: flood-fill each Pinnacle area from its south stair (or spawn) and make sure the
  // north stair, every seat and every chest / waystone can be reached on foot (gates and hazards ignored).
  for (const a of R.allAreas().filter((x) => x.isle === 'pinnacle' && !x.placeholder)) {
    const PR = 11, STEP = 10;
    const cols = Math.ceil(a.w / STEP), rows = Math.ceil(a.h / STEP);
    const blockedAt = (x, y) => x < PR || y < PR || x > a.w - PR || y > a.h - PR || a.solids.some((so) => {
      if (so.kind === 'circle') return Math.hypot(x - so.x, y - so.y) < so.r + PR;
      const qx = Math.max(so.x, Math.min(x, so.x + so.w)), qy = Math.max(so.y, Math.min(y, so.y + so.h));
      return Math.hypot(x - qx, y - qy) < PR;
    });
    const exitPt = (e) => { const at = e.at ?? ((e.side === 'n' || e.side === 's') ? a.w / 2 : a.h / 2);
      return e.side === 'n' ? { x: at, y: 30 } : e.side === 's' ? { x: at, y: a.h - 30 } : e.side === 'w' ? { x: 30, y: at } : { x: a.w - 30, y: at }; };
    const seen = new Uint8Array(cols * rows);
    const start = a.spawn;
    const q = [[Math.floor(start.x / STEP), Math.floor(start.y / STEP)]];
    seen[q[0][1] * cols + q[0][0]] = 1;
    while (q.length) {
      const [cx, cy] = q.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen[ny * cols + nx]) continue;
        if (blockedAt(nx * STEP + STEP / 2, ny * STEP + STEP / 2)) continue;
        seen[ny * cols + nx] = 1; q.push([nx, ny]);
      }
    }
    const near = (pt, r) => { for (let dy = -r; dy <= r; dy += STEP) for (let dx = -r; dx <= r; dx += STEP) {
      if (Math.hypot(dx, dy) > r) continue;
      const cx = Math.floor((pt.x + dx) / STEP), cy = Math.floor((pt.y + dy) / STEP);
      if (cx >= 0 && cy >= 0 && cx < cols && cy < rows && seen[cy * cols + cx]) return true; } return false; };
    for (const e of a.exits) if (!near(exitPt(e), 60)) err(`${a.id}: cannot walk from the spawn to the ${e.side} exit`);
    for (const p of a.pois) {
      const at = p.kind === 'encounter' ? R.getEncounter(p.id)?.at : p.at;
      if (at && !near(at, 70)) err(`${a.id}: cannot walk from the spawn to ${p.kind} ${p.id ?? ''}`);
    }
    for (const n of a.npcs) if (!near(n.at, 70)) err(`${a.id}: cannot walk from the spawn to npc ${n.id}`);
  }
  for (const a of R.allAreas()) if (a.intro && !a.placeholder && !R.getCutscene(a.intro)) err(`${a.id}: intro cinematic ${a.intro} is not registered`);
  for (const c of R.allCutscenes()) {
    if (!c.shots.length) err(`cutscene ${c.id}: no shots`);
    c.shots.forEach((sh, i) => {
      for (const l of sh.lines ?? []) {
        if (l.text.length > 150) err(`cutscene ${c.id} shot ${i}: line over 150 chars (${l.text.length})`);
        else if (l.text.length > 120) warn(`cutscene ${c.id} shot ${i}: line over 120 chars (${l.text.length})`);
      }
      for (const q of sh.cues ?? []) if (q.sfx && !SFX.has(q.sfx)) warn(`cutscene ${c.id} shot ${i}: sfx '${q.sfx}' is not a known voice`);
    });
  }
}

// Quests
for (const q of R.allQuests()) {
  const last = q.stages[q.stages.length - 1]?.objective.kind;
  if (!['duel', 'defeat', 'prince'].includes(last)) err(`quest ${q.id}: does not end with a fight (last stage ${last})`);
  if (!npcIds.has(q.giver)) err(`quest ${q.id}: giver ${q.giver} unknown`);
  if (!R.getArea(q.area)) err(`quest ${q.id}: area ${q.area} unknown`);
  reward(`quest ${q.id}`, q.reward);
  q.stages.forEach((s, i) => {
    const o = s.objective;
    const at = `quest ${q.id} stage ${i}`;
    if ((o.kind === 'talk' || o.kind === 'deliver') && !npcIds.has(o.npc)) err(`${at}: npc ${o.npc} unknown`);
    if (o.kind === 'deliver' && !item(o.item)) err(`${at}: item ${o.item} unknown`);
    if (o.kind === 'defeat' && !R.getEncounter(o.encounter)) err(`${at}: encounter ${o.encounter} unknown`);
    if (o.kind === 'prince' && !R.courtOfPrince(o.prince)) err(`${at}: prince ${o.prince} unknown`);
    if (o.kind === 'duel') {
      const a = R.getArea(o.area), f = o.foe;
      if (!a) err(`${at}: duel area ${o.area} unknown`);
      else if (f.at.x < 0 || f.at.y < 0 || f.at.x > a.w || f.at.y > a.h) err(`${at}: duel foe out of bounds`);
      if (!ELEMENT_DATA_MAP[f.foeElement]) err(`${at}: duel foe element ${f.foeElement} unknown`);
      if (f.gimmick && !R.getGimmick(f.gimmick)) err(`${at}: duel gimmick ${f.gimmick} missing`);
      if (!R.getCourt(f.court) && !R.getFloor(f.court)) err(`${at}: duel court ${f.court} is neither a court nor a registered floor`);
      if (R.getEncounter(f.id)?.quest !== q.id) err(`${at}: duel foe id ${f.id} not registered to this quest`);
      if (!f.challenge?.length) err(`${at}: duel foe has no challenge lines`);
    }
    if (o.kind === 'fish' && !R.getFish(o.fish)) err(`${at}: fish ${o.fish} unknown`);
    if (o.kind === 'fish') { const f = R.getFish(o.fish), isle = R.isleOf(q.area); if (f?.isle && f.isle !== isle) err(`${at}: ${o.fish} does not swim off ${isle}`); }
    if (o.kind === 'brew') { const want = o.potion ?? o.id; if (!ST.anglerRecipes(R.isleOf(q.area)).some((r) => r.potion && PD.parseBottle(r.potion).parts[0] === want)) err(`${at}: no angler of ${R.isleOf(q.area)} brews ${want}`); }
    if ((o.kind === 'collect' || o.kind === 'visit') && !R.getArea(o.area)) err(`${at}: area ${o.area} unknown`);
    if (o.kind === 'collect') { const a = R.getArea(o.area); for (const p of o.spots) if (a && (p.x < 0 || p.y < 0 || p.x > a.w || p.y > a.h)) err(`${at}: spot out of bounds`); }
  });
}
// No element fights twice in one court — champions and quest duel foes together.
{
  const byCourt = new Map();
  const add = (court, el, who) => { if (!byCourt.has(court)) byCourt.set(court, []); byCourt.get(court).push([el, who]); };
  for (const c of R.allCourts()) for (const e of [...c.encounters, ...R.fallenFive(c.id)]) add(c.id, e.foeElement, e.id);
  for (const q of R.allQuests()) for (const st of q.stages) if (st.objective.kind === 'duel') add(st.objective.foe.court, st.objective.foe.foeElement, st.objective.foe.id);
  for (const [court, list] of byCourt) {
    const seen = new Map();
    for (const [el, who] of list) { if (seen.has(el)) err(`court ${court}: element ${el} used by both ${seen.get(el)} and ${who}`); else seen.set(el, who); }
  }
}
// The courts' trades: every token pays out, every deed can be done, every mine floor can be dug to its ladder.
{
  const ores = new Set(Object.values(DIG_SITES).flatMap((d) => d.ore.flat().map(([o]) => o)));
  const token = (at, t) => {
    const [k, a, n] = t.split(':');
    const ok = ['coins', 'shards', 'orbs', 'nuclei', 'keys'].includes(k) ? +a > 0 : k === 'crate' ? !!CRATES[a] : k === 'seed' ? GD.getPlant(a) && +n > 0 : k === 'good' ? GD.getGood(a) && +n > 0
      : k === 'fish' ? R.getFish(a) && +n > 0 : k === 'rod' ? R.getRod(a) : k === 'tool' ? GD.TOOLS.some((x) => x.id === a) : k === 'focus' ? FOCUSES.some((f) => f.id === t.slice(6)) : PD.parseBottle(t);
    if (!ok) err(`${at}: bad token ${t}`); else if (!WK.tokenName(t)) err(`${at}: ${t} has no name`);
  };
  const PLAIN = new Set(['lava', 'glass', 'fishfight', 'surge', 'mined', 'blast4', 'chest', 'harvest', 'stoke', 'comb', 'queen', 'bees', 'pest', 'mite', 'feed']);
  const done = (at, w) => {
    const [k, a, n] = w.split(':');
    const ok = PLAIN.has(w) || (k === 'fish' && R.getFish(a)) || (k === 'harvest' && GD.getPlant(a)) || (k === 'guard' && DIG_SITES[a] && TF.GUARD_FLOORS.includes(+n)) || (k === 'depth' && DIG_SITES[a] && +n <= TF.LAST_FLOOR) || (k === 'ore' && ores.has(a));
    if (!ok) err(`${at}: nobody ever does "${w}"`);
  };
  for (const p of GD.PLANTS) for (const [, bears] of p.bears) bears.forEach((t) => token(`plant ${p.id}`, t));
  for (const c of GD.CRAFTS) { token(`craft ${c.makes}`, c.makes); c.needs.forEach((t) => token(`craft ${c.makes}`, t)); if (!R.getCourt(c.court)) err(`craft ${c.makes}: no court ${c.court}`); }
  for (const [c, list] of Object.entries(GD.SEED_STOCK)) for (const id of list) if (!GD.getPlant(id) || !R.getCourt(c)) err(`seed stock ${c}: ${id}`);
  for (const g of GD.GOALS) { done(`goal ${g.id}`, g.what); g.gives.forEach((t) => token(`goal ${g.id}`, t)); }
  WK.HOARD.forEach((t) => token('hoard', t));
  const given = GD.GOALS.flatMap((g) => g.gives).filter((t) => t.startsWith('focus:'));
  if (new Set(given).size !== given.length) err('trades: a focus is given twice');
  for (const q of R.allQuests()) for (const st of q.stages) if (st.objective.kind === 'trade') done(`quest ${q.id}`, st.objective.what);
  // Isles whose courts have their trades. Add one here when it is built.
  for (const isle of ['fire']) for (const c of R.allCourts().filter((x) => R.isleOf(x.area) === isle)) {
    const pois = R.getArea(c.area).pois.filter((p) => p.kind === 'trade').map((p) => p.id.split(':')[0]);
    if (!pois.includes('board')) err(`court ${c.id}: no trade board`);
    if (!R.allQuests().some((q) => q.area === c.area && q.stages.some((x) => x.objective.kind === 'trade'))) err(`court ${c.id}: no quest about its trade`);
  }
  for (const f of ST.FISH.filter((x) => x.home === 'court')) {
    const b = FB.fishBoss(FB.fishBossId(f.id, f.water));
    if (!b) err(`fish ${f.id}: it cannot be fought in ${f.water}`);
  }
  let floors = 0;
  for (const site of Object.values(DIG_SITES)) {
    if (site.ore.length !== TF.LAST_FLOOR || site.twists.length !== TF.LAST_FLOOR) err(`mine ${site.id}: wants ${TF.LAST_FLOOR} floors`);
    for (const fl of TF.GUARD_FLOORS) if (!R.getEncounter(TF.guardId(site.id, fl))) err(`mine ${site.id}: no guardian on floor ${fl}`);
    for (let fl = 1; fl <= TF.LAST_FLOOR; fl++) for (let n = 0; n < 60; n++) {
      const f = DG.genFloor(site, fl, Math.random), seen = new Set([DG.at(...f.start)]), todo = [f.start];
      while (todo.length) { const [x, y] = todo.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = DG.at(x + dx, y + dy), c = f.cells[i]; if (!c || seen.has(i) || c.k === 'wall' || c.k === 'hard') continue; seen.add(i); todo.push([x + dx, y + dy]); } }
      const ore = f.cells.filter((c) => c.ore).length; floors++;
      if (!seen.has(DG.at(...f.ladder))) err(`mine ${site.id} floor ${fl}: the ladder is behind hard rock`);
      if (f.cells[DG.at(...f.ladder)].hides !== 'ladder') err(`mine ${site.id} floor ${fl}: the ladder's rock was replaced`);
      if (ore < 8) err(`mine ${site.id} floor ${fl}: only ${ore} ore`);
    }
  }
  if (!ONLY) console.log(`Trades: ${GD.PLANTS.length} plants, ${GD.CRAFTS.length} crafts, ${GD.GOALS.length} goals giving ${given.length} focuses, ${floors} mine floors dug`);
}
// Fish, rods and the anglers
for (const isle of R.ISLES) {
  const homes = ST.FISH.filter((f) => f.isle === isle.id && f.home !== 'court').map((f) => f.home).sort().join();
  if (homes !== 'isle,rare') err(`isle ${isle.id}: its own fish are "${homes}" (want one of its own and one rare)`);
  if (!ST.FISHERIES.some((f) => f.isle === isle.id && f.ocean)) err(`isle ${isle.id}: no sea to fish`);
  if (!phAreas.has(isle.port) && !R.getArea(isle.port)?.npcs.some((n) => n.role?.kind === 'angler')) err(`isle ${isle.id}: no angler at ${isle.port}`);
  if (R.allRods().filter((r) => r.isle === isle.id).length !== 1) err(`isle ${isle.id}: wants one rod of its own`);
  const makes = ST.anglerRecipes(isle.id);
  if (!makes.some((r) => r.rod) || !makes.some((r) => r.potion?.startsWith('sea@'))) err(`isle ${isle.id}: its angler makes no rod or no Sea Potion`);
  if (!makes.some((r) => r.potion?.startsWith(`${PD.ISLE_POTION[isle.id]}:x`))) err(`isle ${isle.id}: its angler makes no X of its own potion`);
  for (const r of makes) { if (r.potion && !PD.parseBottle(r.potion)) err(`${r.id}: no potion ${r.potion}`); for (const i of r.inputs) if (!R.getFish(i.fish)) err(`${r.id}: no fish ${i.fish}`); }
}

// Boss defs: signatures referenced exist; sfx names valid (best effort).
for (const c of R.allCourts()) {
  if (phCourts.has(c.id)) continue;
  const d = R.getIslesBoss(`isle:${c.prince.id}`);
  if (!d) continue;
  const phases = [...d.phases, ...(d.hard?.extraPhase ? [d.hard.extraPhase] : [])];
  if (d.phases.length < 2) err(`${d.worldId}: ${d.phases.length} phases`);
  if (!d.hard?.extraPhase) err(`${d.worldId}: no hard extra phase`);
  for (const p of phases) for (const m of p.cycle) if (m.startsWith('sig:') && !d.signatures[m.slice(4)]) err(`${d.worldId}: cycle ${m} has no signature`);
}
// ── Smoke: run every painter, gimmick, script and signature against stubs ──
{
  const G = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : G), apply: () => G, construct: () => G });
  const fighter = () => ({ x: 480, y: 320, hp: 300, maxHp: 300, active: true, shieldHp: 0, shieldCharges: 0, walkSpeedMult: 1,
    takeDamage() {}, heal() {}, setPosition(x, y) { this.x = x; this.y = y; }, reduceCooldown() {}, resetCooldown() {}, setMaxHp(n) { this.maxHp = n; },
    body: { velocity: { x: 0, y: 0 } } });
  const scene = new Proxy({ time: { now: 1000, delayedCall: () => G, addEvent: () => G }, scale: { width: 960, height: 640 } }, {
    get: (t, k) => (k in t ? t[k] : (k === 'add' || k === 'tweens' || k === 'cameras' || k === 'make' || k === 'sound') ? G : G),
  });
  const rng = (() => { let a = 7; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
  const tryRun = (what, fn) => { try { fn(); } catch (e) { err(`${what}: ${e?.message ?? e}`); } };
  for (const a of areas) {
    tryRun(`${a.id} ground`, () => a.painter.ground(G, rng));
    for (const pc of a.painter.pieces ?? []) tryRun(`${a.id} piece@${pc.x},${pc.y}`, () => pc.draw(G, rng));
    const view = { x: 0, y: 0, w: a.w, h: a.h };
    for (const t of [0.5, 3.3, 17]) {
      // Both halves of the story: every condition true, then every condition false.
      for (const world of [{ test: () => true }, { test: () => false }]) {
        tryRun(`${a.id} animate`, () => a.painter.animate?.(G, t, view, world));
        tryRun(`${a.id} animateOver`, () => a.painter.animateOver?.(G, t, view, world));
      }
    }
  }
  const bossDefs = [...R.allCourts().map((c) => R.getIslesBoss(`isle:${c.prince.id}`)), ...[...R.ISLES, R.PINNACLE].map((i) => R.getIslesBoss(`isle:${i.monarch.id}`))].filter((d) => d && !phBosses.has(d.worldId));
  // Cinematics: every shot painted at its start, middle and end, with and without the story told.
  for (const c of R.allCutscenes()) {
    c.shots.forEach((sh, i) => {
      for (const p of [0, 0.5, 1]) for (const yes of [true, false]) {
        const kit = { W: 960, H: 640, t: (sh.ms / 1000) * p, p, T: 3 + i, line: p > 0 ? 0 : -1, rng: () => rng, test: () => yes,
          hero: { element: 'fire', color: 0xff6a2a }, text: () => {} };
        tryRun(`cutscene ${c.id} shot ${i}`, () => sh.draw(G, kit));
      }
    });
  }
  console.log(`Smoke: ${bossDefs.length} bosses, ${bossDefs.reduce((n, d) => n + Object.keys(d.signatures).length, 0)} signatures`);
  for (const d of bossDefs) {
    const player = fighter();
    let bx = 480, by = 260;
    const host = { scene, W: 960, H: 640, player: () => player, bossX: () => bx, bossY: () => by, setBossPos: (x, y) => { bx = x; by = y; },
      stopped: () => false, addEnemy: () => {}, removeEnemy: () => {}, healBoss: () => {}, spawnHitFlash: () => {}, showFloatingText: () => {} };
    for (let pi = 0; pi < Math.max(1, d.phases.length); pi++) tryRun(`${d.worldId} drawArena p${pi}`, () => d.drawArena?.(G, 960, 640, pi));
    for (const [what, e] of [...d.phases.map((ph, pi) => [`entry p${pi}`, ph.entry]), ['outro', d.outro]]) {
      if (!e) continue;
      for (const p of [0, 0.3, 0.7, 1]) {
        const k = { p, t: e.ms * p, time: 1000 + e.ms * p, W: 960, H: 640, x: 480, y: 260, fromX: 480, fromY: 150, player: { x: 480, y: 480 } };
        tryRun(`${d.worldId} ${what}`, () => { e.drawGround?.(G, k); e.drawOver?.(G, k); });
      }
      for (const q of e.cues ?? []) if (q.sfx && !SFX.has(q.sfx)) warn(`${d.worldId} ${what}: sfx '${q.sfx}' is not a known voice`);
    }
    for (const hard of [false, true]) {
      const tk = new BossToolkit(host, { main: d.color, lit: d.colorLit, dark: d.colorDark, accent: d.accent }, hard);
      const sigs = Object.entries(d.signatures).map(([k, f]) => { let m = null; tryRun(`${d.worldId} sig ${k} build`, () => { m = f(tk); }); return [k, m]; });
      for (const [k, m] of sigs) {
        if (!m) continue;
        tryRun(`${d.worldId} sig ${k}`, () => {
          m.cast(1000);
          for (let i = 0; i < 240; i++) {
            const t = 1000 + i * 16;
            scene.time.now = t;
            tk.dark = i > 120;
            player.x = 480 + Math.sin(i / 15) * 250; player.y = 380 + Math.cos(i / 25) * 120;
            m.update?.(t, 0.016); tk.update(t, 16);
            m.drawGround?.(G, t); m.drawAir?.(G, t); tk.drawGround(G, t); tk.drawAir(G, t);
            m.takenMult?.();
            if (i % 40 === 0) { m.onBossHurt?.(12); tk.strikeTargetsNear(player.x, player.y, 400, 'player', 10); }
          }
          m.onPhaseEnd?.();
        });
      }
      for (let pi = 0; pi < d.phases.length + 1; pi++) {
        for (const inGloom of [false, true]) {
          const st = { x: 480, y: 260, t: 2, hpRatio: 0.5, enraged: pi > 1, hurt: false, phaseIdx: pi, hard,
            facing: 0, castGlow: 0.5, radius: 34, palette: { main: d.color, lit: d.colorLit, dark: d.colorDark, accent: d.accent }, look: d.look,
            hands: [{ x: 440, y: 270 }, { x: 520, y: 270 }, { x: 430, y: 300 }, { x: 530, y: 300 }], inGloom };
          tryRun(`${d.worldId} drawDecor p${pi}`, () => d.drawDecor?.(G, st));
          tryRun(`${d.worldId} drawLit p${pi}`, () => d.drawLit?.(G, st));
          tryRun(`${d.worldId} drawBackdrop p${pi}`, () => d.drawBackdrop?.(G, st, 960, 640));
        }
      }
    }
  }
  for (const c of R.allCourts().filter((c) => !phCourts.has(c.id))) tryRun(`${c.id} floor`, () => c.floor(G, 960, 640, rng));
  const STATIONS = [[150, 160], [480, 360], [810, 560], [810, 160], [150, 560], [480, 160], [480, 560], [150, 360], [810, 360]].map(([x, y]) => ({ x, y }));
  const encs = [...new Map([...R.allCourts().flatMap((c) => c.encounters), ...R.allEncounters()].map((e) => [e.gimmick, e])).values()].filter((e) => e.gimmick);
  // The unrest's street-fight rules are in no bundle: smoke them too (the `-strong` halves as hard).
  for (const g of R.allGimmicks()) if (g.id.startsWith('unrest-')) encs.push({ gimmick: g.id, fallen: g.id.endsWith('-strong') });
  for (const e of encs) {
    const g = R.getGimmick(e.gimmick);
    if (!g) continue;
    const player = fighter(), npc = fighter();
    npc.x = 700;
    // `acts` counts everything the rule does to the fight (toolkit spawns, damage, pushes, CC, words on
    // screen, multipliers off 1) so a rule that never fires in a long simulated fight is flagged.
    let acts = 0;
    const act = (f) => (...a) => { acts++; return f(...a); };
    for (const f of [player, npc]) { const td = f.takeDamage, hl = f.heal, sp = f.setPosition; f.takeDamage = (...a) => { acts++; return td.apply(f, a); }; f.heal = (...a) => { acts++; return hl.apply(f, a); }; f.setPosition = function (...a) { acts++; return sp.apply(f, a); }; }
    const tk = new Proxy({ bossX: 700, bossY: 320, player, W: 960, H: 640, now: 1000, palette: { main: 1, lit: 1, dark: 1, accent: 1 }, dark: false,
      spawnTarget: (def) => ctx.target(def), strikeTargetsNear: () => 0, shotsNear: (x, y, r) => ctx.shotsNear(x, y, r) }, {
      get: (t, k) => (k in t ? t[k] : (...a) => { if (typeof k === 'string' && /^(spawn|hit|pull|push|warn|ring|lane|zone|pool|bullet|beam|fire|burst|sfx)/i.test(k)) acts++; return G; }),
    });
    // Strike targets: whoever stands at one strikes it now and then, and the player's "shots"
    // strike a random one — so lever / prism / balloon rules get exercised.
    const targets = [];
    const aloft = new Map();
    const ctx = { scene, W: 960, H: 640, tk, player, npc, top: 96, hard: !!e.fallen, rng,
      hit: act((f, n) => { f.hp -= n; }), heal: act(() => {}), nudge: act((f, dx, dy) => { f.x += dx; f.y += dy; }), stun: act(() => {}), root: act(() => {}), silence: act(() => {}),
      float: act(() => {}), flash: act(() => {}), banner: act(() => {}), sfx: () => {}, victory: () => {},
      target: (def) => { const t = { def, x: def.x, y: def.y, alive: true, moveTo(x, y) { t.x = x; t.y = y; }, setRadius(r) { def.r = r; }, remove() { t.alive = false; } }; targets.push(t); return t; },
      facing: (f) => Math.atan2((f === player ? npc : player).y - f.y, (f === player ? npc : player).x - f.x),
      airborne: act((f, ms) => { aloft.set(f, scene.time.now + ms); }), isAirborne: (f) => (aloft.get(f) ?? 0) > scene.time.now,
      // The sim dashes a quarter of the time, so dash rules get exercised.
      dashing: (f) => Math.floor((scene.time.now + (f === npc ? 1250 : 0)) / 2500) % 4 === 0,
      shotsNear: (x, y, r) => (Math.hypot(player.x - x, player.y - y) < r + 80 ? [{ x, y, owner: 'player', damage: 10, block: act(() => {}), reflect: act(() => true) }] : []) };
    const strike = (t, by) => { acts++; t.def.onStruck(by, 10); };
    tryRun(`gimmick ${e.gimmick}`, () => {
      scene.time.now = 1000; // every rule starts its own clock at make()
      const gm = g.make(ctx);
      for (let i = 0; i < 2500; i++) {
        scene.time.now = 1000 + i * 16;
        // The player sweeps the whole floor; the bot walks toward whatever the rule tells it to seek.
        // (pausing ~3 s at each of nine stations, so dwell- and linger-rules get a chance to fire).
        const st = STATIONS[Math.floor(i / 180) % STATIONS.length];
        player.x += (st.x - player.x) * 0.08; player.y += (st.y - player.y) * 0.08;
        const seek = gm.npcSeek?.();
        if (seek) { const d = Math.hypot(seek.x - npc.x, seek.y - npc.y) || 1, st = Math.min(d, 3); npc.x += (seek.x - npc.x) / d * st; npc.y += (seek.y - npc.y) / d * st; }
        else { npc.x = 480 + Math.cos(i / 41) * 380; npc.y = 360 + Math.cos(i / 29) * 220; }
        tk.bossX = npc.x; tk.bossY = npc.y;
        gm.update(scene.time.now, 0.016);
        gm.drawGround?.(G, scene.time.now); gm.drawAir?.(G, scene.time.now); gm.drawHud?.(G, scene.time.now);
        gm.playerSpeedMult?.(); gm.npcSpeedMult?.(); gm.playerTakenMult?.(); gm.npcTakenMult?.(); gm.npcSeek?.();
        for (const m of [gm.playerSpeedMult?.(), gm.npcSpeedMult?.(), gm.playerTakenMult?.(), gm.npcTakenMult?.()]) if (m !== undefined && m !== 1) acts++;
        if (i % 50 === 0) { gm.onPlayerHurt?.(10); gm.onNpcHurt?.(10); }
        if (i % 35 === 0) { gm.onPlayerCast?.('x', ['click', 'e', 'r', 'f', 'q'][(i / 35) % 5]); gm.onNpcCast?.('y'); }
        for (const m of [gm.playerCooldownRate?.(), gm.npcCooldownRate?.()]) if (m !== undefined && m !== 1) acts++;
        if (i % 20 === 0) {
          for (const t of targets) {
            if (!t.alive) continue;
            if (Math.hypot(player.x - t.x, player.y - t.y) < t.def.r + 40) strike(t, 'player');
            if (Math.hypot(npc.x - t.x, npc.y - t.y) < t.def.r + 40) strike(t, 'npc');
          }
        }
        if (i % 90 === 45) { const live = targets.filter((t) => t.alive); if (live.length) strike(live[Math.floor(rng() * live.length)], 'player'); }
      }
      gm.destroy?.();
      if (!acts) warn(`gimmick ${e.gimmick}: did nothing to the fight in ~40 s of simulated play (no spawns, hits, pushes, CC, text or multipliers)`);
    });
  }
}

// ── The unrest: revolts, anarchy, the dark market (docs/ten-isles/unrest.md) ──
{
  const say2 = (m) => err(`unrest: ${m}`);
  for (const g of R.allGimmicks()) if (g.id.startsWith('unrest-') && g.rules.length > 150) say2(`${g.id}: rules text over 150 chars (${g.rules.length})`);
  // Every line anyone can say during it fits the dialogue box.
  const pools = Object.entries(UL).flatMap(([k, v]) => (Array.isArray(v) ? v.flat().map((l) => [k, l]) : k === 'ISLE_VOICES' ? Object.entries(v).flatMap(([isle, o]) => Object.values(o).map((l) => [`${k}.${isle}`, l])) : []));
  for (const [k, l] of pools) if (typeof l === 'string' && l.length > 140) say2(`${k}: line over 140 chars (${l.length}): ${l.slice(0, 40)}…`);
  for (const isle of R.ISLES) if (!UL.ISLE_VOICES[isle.id]) say2(`no unrest voice for isle ${isle.id}`);
  // A whole cycle on a finished save: a revolt rises, is ignored into anarchy, and is fought back.
  const real = Math.random;
  let seed = 12345;
  Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  try {
    for (const kingless of [false, true]) {
      SV.createSlot(0, 'check', 'fire');
      const s = SV.S();
      s.princes = R.allCourts().map((c) => c.prince.id);
      s.waystones = R.ISLES.map((i) => i.port);
      if (kingless) s.flags.push('king-fallen');
      const fight = { slot: 0, kind: 'encounter', id: 'x', area: 'emberport', pos: { x: 0, y: 0 }, hard: false };
      let rose = 0, fell = 0;
      for (let i = 0; i < 80; i++) {
        U.tick(fight);
        for (const { court, u } of U.active()) {
          const foes = U.standing(court.id);
          const want = u.state === 'revolt' ? 1 : U.insurgentsLeft(u) || 1;
          if (foes.length !== want) say2(`${court.id}: ${foes.length} rebels standing, want ${want}`);
          for (const e of foes) {
            if (R.getEncounter(e.id)?.foeName !== e.foeName) say2(`${e.id}: does not resolve to the same fight twice`);
            if (!R.getGimmick(e.gimmick)) say2(`${e.id}: gimmick ${e.gimmick} missing`);
            if (!ELEMENT_DATA_MAP[e.foeElement]) say2(`${e.id}: unknown element ${e.foeElement}`);
            if (e.perk && !PERK_IDS.has(e.perk)) say2(`${e.id}: unknown perk ${e.perk}`);
            const a = R.getArea(court.area);
            if (!a || e.at.x < 0 || e.at.y < 0 || e.at.x > a.w || e.at.y > a.h) say2(`${e.id}: stands outside ${court.area}`);
            for (const l of [...e.challenge, ...e.beaten]) if (l.length > 140) say2(`${e.id}: line over 140 chars (${l.length})`);
          }
          if (u.state === 'anarchy') {
            for (const k of ['gimmick', 'foeElement']) if (new Set(foes.map((e) => e[k])).size !== foes.length) say2(`${court.id}: two insurgents share a ${k}`);
            if (new Set(foes.map((e) => `${e.at.x},${e.at.y}`)).size !== foes.length) say2(`${court.id}: two insurgents share a post`);
          }
        }
        rose = Math.max(rose, U.active().length);
        fell = Math.max(fell, U.active().filter((x) => x.u.state === 'anarchy').length);
      }
      if (!rose) say2(`no revolt rose in 80 fights (${kingless ? 'kingless' : 'calm'})`);
      if (!fell) say2(`no ignored revolt became anarchy in 80 fights (${kingless ? 'kingless' : 'calm'})`);
      // Fight one court all the way back.
      const hot = U.active().find((x) => x.u.state === 'anarchy');
      if (hot) {
        const id = hot.court.id;
        const un = (what) => ({ ...fight, kind: 'unrest', id: `unrest:${id}:${what}`, court: id });
        for (let i = 0; i < U.insurgentCount(hot.u); i++) U.settle(un(`i${i}`), true);
        if (U.standing(id)[0]?.unrest?.role !== 'leader') say2(`${id}: the ringleader did not come out after the insurgents fell`);
        U.settle(un('leader'), true);
        if (U.stateOf(id)) say2(`${id}: still in unrest after its ringleader fell`);
        if (R.getEncounter(`unrest:${id}:leader`)) say2(`${id}: a settled unrest still resolves a fight`);
      }
      const calm = U.active().find((x) => x.u.state === 'revolt');
      if (calm) {
        U.settle({ ...fight, kind: 'unrest', id: `unrest:${calm.court.id}:revolt`, court: calm.court.id }, false);
        if (U.stateOf(calm.court.id)?.state !== 'anarchy') say2(`${calm.court.id}: losing to the agitator did not bring anarchy`);
      }
      SV.deleteSlot(0);
    }
  } catch (e) { say2(`cycle threw: ${e?.stack ?? e}`); }
  Math.random = real;
  console.log(`Unrest: ${R.allGimmicks().filter((g) => g.id.startsWith('unrest-')).length} street rules`);
}

// ── Co-op: a guest's view of the host's world never leaks into the guest's own save ──
{
  const bad = (m) => err(`co-op visit: ${m}`);
  try {
    SV.createSlot(0, 'guest', 'water');
    const own = SV.S();
    own.coins = 77; own.encounters.push('mine-1'); own.flags.push('mine-flag'); own.area = 'emberport'; own.pos = { x: 5, y: 6 };
    const host = { encounters: ['h1', 'h2'], princes: ['hp'], monarchs: [], quests: { q: { stage: 1 } }, flags: ['king-fallen'],
      unrest: { hearth: { state: 'anarchy', seed: 3, fuse: 0, down: [], strong: true } }, unrestClock: 4, hard: false,
      shelf: { encounters: [], princes: [], monarchs: [], flags: [] }, chests: ['c'], waystones: ['w'] };
    SV.setVisiting({ ...host, area: 'hearth', pos: { x: -1, y: -1 } });
    const v = SV.S();
    if (v.coins !== 77 || v.element !== 'water') bad('pockets are not the guest\'s own');
    if (v.encounters.length !== 2 || !SV.test({ prince: 'hp' }) || !SV.test({ unrest: 'hearth', state: 'anarchy' }) || SV.test({ encounter: 'mine-1' })) bad('the world is not the host\'s');
    SV.markEncounter('h3'); SV.setFlag('seen'); SV.setPlace('hearth', { x: 100, y: 100 }); SV.addCoins(3); SV.touchWaystone('x');
    if (SV.S().coins !== 80) bad('coins earned while visiting were lost');
    SV.refreshVisit({ ...host, encounters: ['h1', 'h2', 'h9'] });
    if (!SV.test({ encounter: 'h9' }) || SV.S().area !== 'hearth') bad('a fresh snapshot did not land, or moved the visitor');
    SV.setVisiting(null);
    const home = SV.S();
    if (home.encounters.join() !== 'mine-1' || home.flags.join() !== 'mine-flag' || home.area !== 'emberport' || home.pos.x !== 5 || home.waystones.includes('x')) bad('visiting wrote into the guest\'s own world');
    if (home.coins !== 80) bad('coins did not come home');
    SV.deleteSlot(0);
  } catch (e) { bad(`threw: ${e?.stack ?? e}`); }
}

// sfx scan over source text
import('node:child_process').then(({ execSync }) => {
  const txt = execSync("grep -rhoE \"(sfx|Sfx\\.play(At)?)\\('[a-z0-9-]+'\" src/isles || true").toString();
  for (const m of txt.matchAll(/'([a-z0-9-]+)'/g)) {
    if (!SFX.has(m[1]) && !/^ui-|^(reward-big|shard-gain|unlock|achievement|level-up|victory|defeat|craft-complete|potion-drink|nucleus-gain)$/.test(m[1])) warn(`sfx '${m[1]}' is not a known voice`);
  }
  const standing = [...phAreas];
  if (standing.length) console.log(`\n⚠ ${standing.length} placeholder(s) still standing (skipped): ${standing.join(', ')}`);
  // A clean `--only <court>` run prints nothing else, so say what was actually looked at.
  if (ONLY && R.getCourt(ONLY)) {
    const five = R.fallenFive(ONLY);
    console.log(five.length ? `☄ ${ONLY}: ${five.length} Fallen checked and smoke-run (${five.map((e) => e.name).join(' · ')})` : `☄ ${ONLY}: no Fallen Five registered yet`);
  }
  if (!ONLY || fallPending.includes(ONLY)) {
    const kingDef = R.getIslesBoss(`isle:${R.PINNACLE.monarch.id}`);
    const built = R.allCourts().length - fallPending.length;
    if (fallPending.length) console.log(`☄ Fallen Five: ${built}/${R.allCourts().length} courts built — pending: ${fallPending.join(', ')}`);
    if (!kingDef?.hard?.extraPhase) console.log('☄ The Fallen King (the Obsidian King\'s hard extra phase) is not built yet');
  }
  console.log(errors ? `\n${errors} error(s), ${warns} warning(s)` : `\nOK — ${warns} warning(s)`);
  process.exit(errors ? 1 : 0);
});
