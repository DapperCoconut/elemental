import Phaser from 'phaser';
import type { ArenaScene } from '../scenes/ArenaScene';
import { Fighter } from '../entities/Fighter';
import { isStrikeTarget } from '../boss/framework/StrikeTargets';
import { Projectile } from './Projectile';

/**
 * Everything on the field that is not a fighter, for Gunpowder's Blast Infuse: summons, buildings,
 * traps, shots, orbiting rocks, puddles, and the shields fighters hold.
 *
 * It is found, not registered. Every kit keeps its objects as plain `{ x, y, owner… }` records in
 * arrays, maps and per-side records, so the scan walks those and a new element is covered the day it
 * ships. What the walk cannot work out by itself goes in two short tables:
 *   - `SKIP`: field names that are effects, statuses or bookkeeping rather than things.
 *   - `SHIELDS`: things kept as numbers on their owner (a plate at an angle, a dome), with no x and y.
 *
 * `node .verify-gunpowder.mjs scan` plays every element and lists what was found for each.
 */

type Side = 'player' | 'npc';
type Obj = Record<string, unknown>;
type Loose = any; // eslint-disable-line @typescript-eslint/no-explicit-any

export interface Infusable {
  /** The kit's own object: stable while it lives. */
  key: object;
  /** `kit.field`, for the check script. */
  name: string;
  owner: Side | null;
  /** How big it is, for contact and for the glow. */
  r: number;
  /** Lies on the floor (a puddle, a cloud): a solid thing in reach is taken first. */
  flat: boolean;
  /** Where it is now, or null once it is gone. */
  pos(): { x: number; y: number } | null;
  /** Long things (a string, a root) only: move `pos` to the part of it nearest this point. */
  reach?(x: number, y: number): void;
  /** Take it off the field. */
  destroy(): void;
}

/** Effects, statuses and bookkeeping: they have a position but nothing is there. */
const SKIP = new RegExp('^(' + [
  // drawing
  'fx', '.*[fF]x', 'blasts', '.*Gfx', '.*Graphics', 'flash(es)?', 'booms?', 'bursts?', 'casings', 'puffs', 'flecks', 'floats', 'sparks', 'sparkles',
  'arcs', 'tracers', 'cuts', 'afterimages', 'afterShocks', 'trails?', '.*Trail', 'scars', 'cracks', 'stains', 'drops', 'shatters', 'loves',
  'scorch(es)?', 'muzzles?', 'dabFx', 'motes', 'glitches', 'fragments', 'beams', 'beamFlash', 'embers', 'flakes', 'dust', 'dusts', 'fading',
  'guessReveals', 'clips', 'wrecks', 'texts?', '.*Texts?', '.*Shadows?', '.*Labels?', 'labels', 'layers', 'swings?', 'slashes', 'lashes', 'jolts', 'glow(ing)?',
  'swipes', 'breath', 'drips', 'solo', 'gun', 'tail', 'buckets', 'poly', 'nodes', 'pts', '.*Objs', 'tv', 'overCv',
  'confetti', 'petals', 'fireflies', 'chips', 'cinders', 'tears', 'hearts', 'notes', 'ripples', 'crowdStars', 'skyStars', 'spectators',
  // statuses, movement and history
  'yanks?', 'shoves?', 'knocks?', 'pushes', 'flings?', 'dash', 'lunge', 'recoil', 'rush', 'aims?', 'aimPoint', 'target', 'dest', 'home',
  'fallen', 'last.*', 'prev.*', 'hist', 'history', '.*History', 'corpseQueue', 'struck', 'pending.*', 'windups', 'marks', 'victims?', 'tracks',
  'kebabRiders', 'npcKebabRiders', 'ghosts', 'extras', 'decor', 'props', 'views?', 'slots', 'menu.*', 'picker.*', 'hud.*', 'strip.*',
  // engine, links and other kits
  'api', 'arena', 'scene', 'host', 'h', 'k', 'kit', 'player', 'npc', 'fighter', 'f', 'body', 'cam', 'camera', 'cameras', 'pointer', '.*Keys?', '.*Avatars?',
  'avatars', 'auras?', '.*Aura', 'data', 'events', 'tweens', 'input', 'bounds', 'journey', 'map', 'room',
].join('|') + ')$');

/** Floor things. */
const FLAT = /puddle|pool|cloud|field|gas|mist|patch|fire(s|d)?$|footprint|smoke|sear|scorch|zone|spot|splotch|dab|scrap|pile|ore|shroom|square|mark|site|whirl|pit|stat(ic)|circle|geyser|trail|ground|tile|floor|rift/i;

/** Kits that hold rules, menus or art, not things. */
const NOT_KITS = new Set([
  'charmsKit', 'npcCharmsKit', 'focusKit', 'mutationKit', 'potionsKit', 'npcPotionsKit', 'skinsKit', 'statusHudKit', 'quantumKit',
  'onlineKit', 'invasionCoopKit', 'duoKit', 'pairKit', 'legendsKit', 'artifactsKit', 'itemsKit',
]);

/** Gunpowder's own short-lived bits that the hands should not catch on. */
const NOT_FIELDS = new Set(['gunpowder.fires', 'gunpowder.infusions', 'gunpowder.balls', 'gunpowder.powders', 'gunpowder.burns', 'lead.sides.arsenal', 'lead.sides.pistols', 'lead.sides.flames', 'lead.timed', 'leather.sides.guns',
  // A bank job is only its owner's to break, and loose cash lies there until it is picked up.
  'subterfuge.heist.loot', 'subterfuge.heist.safes',
  // Earth's plates: shieldsOf has them, with the right way to break one.
  'earth.sides.main', 'earth.sides.back', 'earth.sides.left', 'earth.sides.right',
  // Likewise Clay's and Magic's.
  'clay.sides.shield', 'arcana.spells.orbits.shields',
  // Space's great cubes hang outside its world and always come back; splinters are gone at once.
  'space.world.w.bigs', 'space.world.w.shards']);

/** Looked into, but not a thing itself: Space's little world is a place. */
const PLACES = new Set(['space.world.w']);

/**
 * Per-side lists whose things come and go. Any other list inside a side or a thing may be a fixed set of
 * parts (Slime's three slimes, the points of a strand): those are never taken out of it.
 */
const SIDE_LISTS = /^(snow\.sides\.(balls|piles|machines|walls|spikes)|joviality\.sides\.(ornaments|gifts|presents|mimics|rolls|canes)|space\.sides\.blocks|space\.world\.w\.(litter|saws)|mute\.sides\.(bullets|knives)|flint\.sides\.shards|silence\.sides\.grenades|gas\.sides\.ghouls|slime\.sides\.bubbles|air\.sides\.clouds|stone\.sides\.slabs|earth\.sides\.rocks|memory\.sides\.echoes|friction\.sides\.zones|leather\.sides\.bullets|lead\.sides\.(rockets|grenades)|laser\.sides\.missiles)$/;

const RADII = ['r', 'radius', 'size', 'rad', 'len'];
/** Its own clock: put to zero and the kit clears it away by itself, sprites and all. */
const EXPIRY = ['until', 'expiresAt', 'expireAt', 'dieAt', 'endsAt', 'endAt', 'diesAt', 'deadAt'];

const other = (s: Side): Side => (s === 'player' ? 'npc' : 'player');
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;
const isNode = (v: unknown): v is Phaser.GameObjects.GameObject => v instanceof Phaser.GameObjects.GameObject;
/** Phaser's own parts (cameras, keys, groups, timers): never walked into. */
const isEngine = (v: object): boolean => '_events' in v || v instanceof Phaser.Time.TimerEvent || v instanceof Phaser.Scene;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** A long thing's line: a rope of points, or two ends. */
function lineOf(o: Obj): { x: number; y: number }[] | null {
  for (const k of ['nodes', 'pts', 'points']) {
    const v = o[k];
    if (Array.isArray(v) && v.length > 1 && isObj(v[0]) && num(v[0].x) && num(v[0].y)) return v as { x: number; y: number }[];
  }
  if (num(o.ax) && num(o.ay) && num(o.bx) && num(o.by)) return [{ x: o.ax, y: o.ay }, { x: o.bx, y: o.by }];
  return null;
}
/** How far along its line a long thing was touched, 0 to 1. */
const touchedAt = new WeakMap<object, number>();

/** Where a record says it is: its own x and y, a point inside it, or the sprite it moves. */
function posOf(o: Obj): { x: number; y: number } | null {
  if (num(o.x) && num(o.y)) {
    if (!isNode(o) || o.x !== 0 || o.y !== 0) return { x: o.x, y: o.y };
    return null;
  }
  for (const k of ['pos', 'at', 'head']) {
    const p = o[k];
    if (isObj(p) && !(p instanceof Fighter) && num(p.x) && num(p.y)) return { x: p.x, y: p.y };
  }
  // A sprite the kit moves. One left at 0,0 is a sheet of absolute drawing, not a place.
  for (const k of ['sprite', 'g', 'gfx', 'container', 'img', 'image', 'view', 'obj', 'hitbox', 'node']) {
    const p = o[k];
    if (isObj(p) && num(p.x) && num(p.y) && (p.x !== 0 || p.y !== 0)) return { x: p.x, y: p.y };
  }
  // Ground cut into a shape: its middle.
  if (num(o.cx) && num(o.cy)) return { x: o.cx, y: o.cy };
  if (Array.isArray(o.poly) && o.poly.length > 2 && isObj(o.poly[0]) && num(o.poly[0].x)) {
    const pts = o.poly as { x: number; y: number }[];
    return { x: pts.reduce((n, q) => n + q.x, 0) / pts.length, y: pts.reduce((n, q) => n + q.y, 0) / pts.length };
  }
  const line = lineOf(o);
  if (line) {
    const u = (touchedAt.get(o) ?? 0.5) * (line.length - 1);
    const i = Math.min(line.length - 2, Math.floor(u)), k = u - i;
    return { x: line[i].x + (line[i + 1].x - line[i].x) * k, y: line[i].y + (line[i + 1].y - line[i].y) * k };
  }
  return null;
}

function radiusOf(o: Obj): number {
  for (const k of RADII) if (num(o[k]) && (o[k] as number) > 4) return Phaser.Math.Clamp(o[k] as number, 12, 80);
  if (isNode(o)) return Phaser.Math.Clamp(Math.max(Number((o as unknown as Obj).displayWidth) || 0, 24) / 2, 12, 60);
  return 16;
}

function ownerOfRecord(o: Obj, from: Side | null): Side | null {
  for (const k of ['owner', 'by', 'side']) if (o[k] === 'player' || o[k] === 'npc') return o[k] as Side;
  if (typeof o.isFromPlayer === 'boolean') return o.isFromPlayer ? 'player' : 'npc';
  return from;
}

/** Dead, spent, or never really out. */
function gone(o: Obj): boolean {
  if (o.dead === true || o.gone === true || o.done === true || o.destroyed === true || o.spent === true) return true;
  if (num(o.diedAt) && (o.diedAt as number) > 0) return true;
  if (num(o.hp) && (o.hp as number) <= 0) return true;
  return isNode(o) && !o.active;
}

/** Destroy the sprites a record carries, never a fighter or anything shared. */
function dropSprites(o: Obj): void {
  for (const [k, v] of Object.entries(o)) {
    if (!isNode(v) || v instanceof Fighter || SKIP.test(k)) continue;
    try { v.destroy(); } catch { /* already gone */ }
  }
}

class Scan {
  readonly out: Infusable[] = [];
  private seen = new Set<object>();
  constructor(private arena: ArenaScene) {}

  /** One record, held in `holder[field]` (a list, or the thing itself). */
  private add(o: Obj, holder: Obj, field: string, name: string, owner: Side | null): void {
    if ((isEngine(o) && !isNode(o)) || gone(o) || o instanceof Fighter) return;
    if (!posOf(o)) return;
    const { arena } = this;
    const held = (): boolean => {
      const v = holder[field];
      if (v === o) return true;
      if (Array.isArray(v)) return v.includes(o);
      if (v instanceof Set) return v.has(o);
      if (v instanceof Map) { for (const x of v.values()) if (x === o) return true; }
      return false;
    };
    const pos = (): { x: number; y: number } | null => (!gone(o) && held() ? posOf(o) : null);
    this.out.push({
      key: o, name, owner: ownerOfRecord(o, owner), r: radiusOf(o), flat: FLAT.test(field), pos,
      reach: num(o.x) || !lineOf(o) ? undefined : (x, y) => {
        const line = lineOf(o);
        if (!line) return;
        let best = 0.5, bd = Infinity;
        for (let i = 0; i < line.length - 1; i++) {
          const a = line[i], b = line[i + 1];
          const dx = b.x - a.x, dy = b.y - a.y;
          const k = Phaser.Math.Clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
          const d = Math.hypot(x - a.x - dx * k, y - a.y - dy * k);
          if (d < bd) { bd = d; best = (i + k) / (line.length - 1); }
        }
        touchedAt.set(o, best);
      },
      destroy: () => {
        const p = pos();
        const own = ownerOfRecord(o, owner);
        if (!p) return;
        // The kit's own way first: it hands back whatever the thing had hold of.
        if (own) arena.purgeSummonsInCircle(p.x, p.y, 3, other(own));
        if (!pos()) return;
        // A string is cut where it was touched, the way anything else cuts one.
        if (name === 'string.strands') { (holder as Loose).snap(o, null, p.x, p.y); return; }
        const clock = EXPIRY.find((k) => num(o[k]) && (o[k] as number) > 1000);
        if (clock) { o[clock] = 1; return; }
        if (name.split('.').length > 2 && !SIDE_LISTS.test(name)) return;
        const list = holder[field];
        if (!Array.isArray(list) && !(list instanceof Set) && !(list instanceof Map)) return;
        dropSprites(o);
        if (isNode(o)) o.destroy();
        if (Array.isArray(list)) { const i = list.indexOf(o); if (i >= 0) list.splice(i, 1); }
        else if (list instanceof Set) list.delete(o);
        else if (list instanceof Map) { for (const [k, v] of list) if (v === o) list.delete(k); }
      },
    });
  }

  /** Every list of things under `host`, down through its per-side records. */
  walk(host: object, name: string, owner: Side | null, depth = 0, plays?: (s: Side) => boolean): void {
    if (this.seen.has(host) || isEngine(host)) return;
    this.seen.add(host);
    const h = host as Obj;
    for (const field of Object.keys(h)) {
      const isSide = field === 'player' || field === 'npc';
      if (!isSide && SKIP.test(field)) continue;
      if (NOT_FIELDS.has(`${name}.${field}`)) continue;
      if (Object.getOwnPropertyDescriptor(h, field)?.get) continue;
      const v = h[field];
      if (!isObj(v) || v instanceof Fighter || typeof v === 'function') continue;
      // A side that is not playing this element has only spares, parked wherever they were last.
      if (isSide && plays && !plays(field)) continue;
      const own: Side | null = isSide ? field : /^npc[A-Z]/.test(field) ? 'npc' : /^player[A-Z]/.test(field) ? 'player' : owner;
      if (Array.isArray(v) || v instanceof Set || v instanceof Map) {
        for (const e of v instanceof Map ? v.entries() : v.values()) {
          // A map from fighters is a status on them, not a thing.
          let item: unknown = e;
          if (v instanceof Map) { const [k, x] = e as [unknown, unknown]; if (k instanceof Fighter || k instanceof Projectile) break; item = x; }
          if (Array.isArray(item)) { for (const x of item) if (isObj(x) && Object.keys(x).length > 2) this.add(x, { [field]: item }, field, `${name}.${field}`, own); continue; }
          // A bare point is a path or a grid, not a thing.
          if (!isObj(item) || item instanceof Projectile || Object.keys(item).length <= 2) continue;
          this.add(item, h, field, `${name}.${field}`, ownerOfRecord(item, own));
          if (depth < 3 && !isEngine(item)) this.inner(item, `${name}.${field}`, ownerOfRecord(item, own), depth + 1);
        }
        continue;
      }
      if (isEngine(v)) continue;
      // One thing per side (a cannon, a comet, a golem): it has an owner, a clock or health.
      const keys = Object.keys(v);
      const thing = !isSide && keys.length > 3 && !!posOf(v) && keys.some((k) => /^(owner|by|born.*|start.*|until|expiresAt|hp|seed|r|radius)$/.test(k));
      if (thing && !PLACES.has(`${name}.${field}`)) this.add(v, h, field, `${name}.${field}`, own);
      if (depth < 3) this.walk(v, isSide ? name : `${name}.${field}`, own, depth + 1, plays);
    }
  }

  /** Lists inside a thing (the soldiers of a squad, the segments of a train). */
  private inner(o: Obj, name: string, owner: Side | null, depth: number): void {
    if (Object.values(o).some((v) => Array.isArray(v) && isObj(v[0]))) this.walk(o, name, owner, depth);
  }
}

/** The shields and orbiting parts kept as numbers on their owner. Private kit fields, read by name. */
interface Held { key: object; name: string; r: number; pos: () => { x: number; y: number } | null; destroy: () => void }

function shieldsOf(arena: ArenaScene, owner: Side, f: Fighter): Held[] {
  const out: Held[] = [];
  const el = owner === 'player' ? arena.elementId : arena.npcElement.id;
  const now = (): number => arena.time.now;
  const at = (a: number, d: number): { x: number; y: number } => ({ x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d });
  const live = (): boolean => f.active && f.hp > 0;
  const dome = (key: object, name: string, up: () => boolean, destroy: () => void, r = 34): void => {
    if (live() && up()) out.push({ key, name, r, pos: () => (live() && up() ? { x: f.x, y: f.y } : null), destroy });
  };
  const kit = (id: string): Loose => (arena.kits.get(id) as Loose) ?? null;

  switch (el) {
    case 'earth': {
      const k = kit('earth');
      for (const p of k.livePlates(owner)) {
        out.push({
          key: p, name: 'earth.shield', r: 24,
          pos: () => (live() && !p.broken ? at(k.plateAngle(owner, p), 28) : null),
          destroy: () => { k.breakPlate(owner, p, p.regrowMs || 8000, true); },
        });
      }
      break;
    }
    case 'authority': {
      const k = kit('authority');
      const s = k.shield(owner);
      // Riot shields do not break; the blast still goes off on whoever holds it.
      if (s) out.push({ key: k, name: 'authority.shield', r: 28, pos: () => { const q = k.shield(owner); return q ? { x: q.x, y: q.y } : null; }, destroy: () => undefined });
      break;
    }
    case 'arcana': {
      const sp = kit('arcana')?.spells;
      for (const o of sp?.orbits ?? []) {
        if (o.owner !== owner) continue;
        o.shields.forEach((s: Loose, i: number) => {
          if (s.hp <= 0) return;
          out.push({ key: s, name: 'arcana.orbit', r: 18, pos: () => (live() && s.hp > 0 && sp.orbits.includes(o) ? sp.orbitPos(o, i) : null), destroy: () => { s.hp = 0; } });
        });
      }
      break;
    }
    case 'glass': {
      const s = kit('glass')?.sides?.[owner];
      for (const o of s?.orbiters ?? []) {
        out.push({ key: o, name: 'glass.orbiter', r: 14, pos: () => (live() && s.orbiters.includes(o) ? at(o.ang, 50) : null), destroy: () => { s.orbiters = s.orbiters.filter((x: Loose) => x !== o); } });
      }
      break;
    }
    case 'atom': {
      const s = kit('atom')?.sides?.[owner];
      for (const e of s?.electrons ?? []) {
        if (!num(e.px) || (e.px === 0 && e.py === 0)) continue;
        out.push({ key: e, name: 'atom.electron', r: 12, pos: () => (live() && s.electrons.includes(e) ? { x: e.px, y: e.py } : null), destroy: () => { const i = s.electrons.indexOf(e); if (i >= 0) s.electrons.splice(i, 1); } });
      }
      break;
    }
    case 'goo': { const k = kit('goo'); const s = k?.sides?.[owner]; if (s?.shield) { const sh = s.shield; dome(sh, 'goo.shield', () => s.shield === sh, () => k.breakShield(owner)); } break; }
    case 'metal': { const s = kit('metal')?.sides?.[owner]; if (s?.shield) { const sh = s.shield; dome(sh, 'metal.shield', () => s.shield === sh, () => { sh.until = 0; }); } break; }
    case 'immortality': { const k = kit('immortality'); const s = k?.sides?.[owner]; if (s) dome(s, 'immortality.shield', () => s.shield > 0 && now() < s.shieldUntil, () => k.breakShield(owner)); break; }
    case 'sand': {
      const a = kit('sand')?.arsenal; const s = a?.sides?.[owner];
      if (s && a.on(owner, 'roman')) dome(s, 'time.scutum', () => s.shield > 0 && a.on(owner, 'roman'), () => { s.shield = 0; s.shieldBackAt = now() + 6000; });
      break;
    }
    case 'clay': {
      const k = arena.clayKit as Loose; const s = k.sides?.[owner];
      const n = s?.shield?.[0];
      if (n) for (const node of s.shield.filter((_: Loose, i: number) => i % 4 === 0)) {
        out.push({ key: node, name: 'clay.shield', r: 18, pos: () => (s.shield.includes(node) ? k.shieldWorld(owner, node) : null), destroy: () => { const p = k.shieldWorld(owner, node); k.erodeShield(owner, p.x, p.y); } });
      }
      break;
    }
    case 'gluttony': { const k = kit('gluttony'); if (k?.wallAt(owner)) out.push({ key: k.wall, name: 'gluttony.wall', r: 40, pos: () => (live() ? k.wallAt(owner) : null), destroy: () => k.breakWall(owner) }); break; }
    case 'bind': { const s = kit('bind')?.sides?.[owner]; for (const h of s?.shields ?? []) { const a = s.souls.find((x: Loose) => x.id === h.a), b = s.souls.find((x: Loose) => x.id === h.b); if (a && b) out.push({ key: h, name: 'bind.shield', r: 40, pos: () => (s.shields.includes(h) ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null), destroy: () => { s.shields = s.shields.filter((k: Loose) => k !== h); } }); } break; }
  }
  // Whatever the element, a shield on the body: health in front of health, or blocks waiting to be spent.
  dome(f, 'shield', () => f.shieldHp > 0 || f.shieldCharges > 0, () => { f.shieldHp = 0; f.shieldCharges = 0; });
  return out;
}

/**
 * Everything on the field that Blast Infuse can be put into. `shieldsOfSide` is whose shields count:
 * the caster's enemy's, never their own.
 */
export function findInfusables(arena: ArenaScene, shieldsOfSide: Side): Infusable[] {
  if (!arena.projectiles?.children) return []; // the match is over
  const scan = new Scan(arena);
  const own = arena as unknown as Obj;
  for (const kit of arena.kits.all) scan.walk(kit, kit.id, null, 0, (s) => (s === 'player' ? arena.playerIs(kit.id) : arena.npcElement.id === kit.id));
  for (const key of Object.keys(own)) {
    const v = own[key];
    if (/Kit$/.test(key) && !NOT_KITS.has(key) && isObj(v)) scan.walk(v, key.slice(0, -3), null);
  }
  // The arena's own puddles, geysers and the like: lists only, never its engine parts.
  const lists: Obj = {};
  for (const key of Object.keys(own)) if (Array.isArray(own[key]) && key !== 'enemies') lists[key] = own[key];
  // Lists are read through the scene so a reassigned one is still followed.
  const live = new Proxy(lists, { get: (_t, k) => own[k as string] });
  scan.walk(live, 'arena', null, 3);
  const out = scan.out;

  for (const p of [...arena.projectiles.getChildren()] as Projectile[]) {
    if (!p.active || !p.visible) continue;
    out.push({
      key: p, name: 'projectile', owner: p.isFromPlayer ? 'player' : 'npc', r: radiusOf(p as unknown as Obj), flat: false,
      pos: () => (p.active ? { x: p.x, y: p.y } : null),
      destroy: () => { if (p.active) p.destroy(); },
    });
  }
  // A boss's things on the floor are bodies, but they are not the boss.
  for (const e of arena.enemies) {
    if (!isStrikeTarget(e) || !e.active) continue;
    out.push({ key: e, name: 'strike-target', owner: 'npc', r: radiusOf(e as unknown as Obj), flat: false, pos: () => (e.active ? { x: e.x, y: e.y } : null), destroy: () => undefined });
  }
  const holders = shieldsOfSide === 'npc' ? arena.enemies.filter((e) => e.active && !isStrikeTarget(e)) : [arena.player];
  for (const f of holders) {
    const main = f === arena.npc || f === arena.player;
    for (const s of main ? shieldsOf(arena, shieldsOfSide, f) : f.shieldHp > 0 || f.shieldCharges > 0
      ? [{ key: f as object, name: 'shield', r: 34, pos: () => (f.active && (f.shieldHp > 0 || f.shieldCharges > 0) ? { x: f.x, y: f.y } : null), destroy: () => { f.shieldHp = 0; f.shieldCharges = 0; } }] : []) {
      out.push({ ...s, owner: shieldsOfSide, flat: false });
    }
  }
  return out;
}

/**
 * The first thing a pair of hands at (hx, hy) has touched, on the side of (sx, sy) that `ang` points
 * to: what is behind the caster is not run into. Solid things before floor things, then the nearest.
 */
export function touchInfusable(list: Infusable[], hx: number, hy: number, reach: number, sx: number, sy: number, ang: number): Infusable | null {
  let best: Infusable | null = null;
  let score = Infinity;
  const c = Math.cos(ang), s = Math.sin(ang);
  for (const it of list) {
    it.reach?.(hx, hy);
    const p = it.pos();
    if (!p || (p.x - sx) * c + (p.y - sy) * s < 6) continue;
    const d = Math.hypot(p.x - hx, p.y - hy);
    if (d > reach + Math.min(it.r, it.flat ? 26 : 40)) continue;
    const v = d + (it.flat ? 1000 : 0);
    if (v < score) { score = v; best = it; }
  }
  return best;
}
