import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import type { Owner } from './KitModule';
import type { ArcanaHost } from './ArcanaKit';
import {
  Pt, Rect, School, bakeCave, bakeDesert, bakeJungle, bakeOcean, bakeVolcano, drawAlgae, drawDesertTornado,
  drawMoltenRock, drawPiranha, drawStalagmite, drawStalagmiteWarn, drawThirst, drawVineGrab,
} from './ArcanaVisuals';
import { drawCloud } from './AirBladeVisuals';

const ID = (c: number): number => c;
const FADE_MS = 400;
/** How long a Teleportation realm stands. */
export const REALM_MS = 12000;
/** Wayfarer focus. */
const WAYFARER_MS = 18000;

// ── Volcano (Fire) ───────────────────────────────────────────────────────────
const LAVA_W = 14;
const LAVA_TICK_MS = 500;
const LAVA_DMG = 3;
const ERUPT_ROCKS = 12;
const ERUPT_SPREAD_MS = 1600;
const ERUPT_FLIGHT_MS = 700;
const ERUPT_R = 55;
const ERUPT_DMG = 12;
const ERUPT_AIM_R = 130;
// ── Ocean (Water) ────────────────────────────────────────────────────────────
const WAVE_EVERY_MS = 2600;
const WAVE_SPEED = 280;
const WAVE_HALF = 30;
const WAVE_DMG = 6;
const WAVE_SHOVE = 320;
const WAVE_SHOVE_MS = 350;
const THIRST_PS = 9;
const ALGAE_MS = 8000;
/** Algae on a foe: how much further a blast reaches them. */
export const ALGAE_EXTRA = 22;
const PIRANHAS = 3;
const PIRANHA_MS = 5000;
const PIRANHA_SPEED = 230;
const PIRANHA_BITE_MS = 500;
const PIRANHA_DMG = 4;
// ── Jungle (Life) ────────────────────────────────────────────────────────────
const VINE_EVERY_MS = 3200;
const VINE_WARN_MS = 700;
const VINE_R = 45;
const VINE_DMG = 8;
const VINE_STUN_MS = 1000;
// ── Desert (Air) ─────────────────────────────────────────────────────────────
const WIND_DRIFT = 22;
const DESERT_CLOUDS = 7;
const DESERT_CLOUD_R = 90;
const TWISTER_R = 60;
const TWISTER_SPEED = 120;
const TWISTER_HOLD_MS = 1400;
const TWISTER_THROW = 380;
const TWISTER_THROW_MS = 450;
const TWISTER_DMG = 10;
const TWISTER_AGAIN_MS = 2500;
const TWISTER_SHOT_HOLD_MS = 700;
// ── Cave (Earth) ─────────────────────────────────────────────────────────────
const CAVE_INSET_X = 90;
const CAVE_INSET_Y = 70;
const STALAG_WARN_MS = 650;
const STALAG_R = 32;
const STALAG_DMG = 14;
const STALAG_STUN_MS = 500;

interface Rock { sx: number; sy: number; tx: number; ty: number; t0: number }
interface Wave { dir: 1 | -1; x: number; hit: Set<Fighter> }
interface Piranha { x: number; y: number; ang: number; until: number; nextBite: number; target: Fighter }
interface Vine { f: Fighter; x: number; y: number; at: number; grabUntil: number }
interface DCloud { x: number; y: number; vx: number; seed: number }
interface Caught { f: Fighter; until: number; throwAng: number }
interface CaughtShot { tex: string; dmg: number; until: number; a: number }
interface Stalag { x: number; y: number; at: number }

interface Realm {
  owner: Owner;
  el: School;
  start: number;
  until: number;
  rt: Phaser.GameObjects.RenderTexture | null;
  // fire
  vx: number; vy: number; trails: Pt[][]; lavaTick: number; rocks: Rock[];
  // water
  waves: Wave[]; nextWave: number; piranhas: Piranha[];
  // life
  vines: Vine[]; nextVine: number;
  // air
  wind: number; clouds: DCloud[];
  twister: { x: number; y: number; tx: number; ty: number; retarget: number } | null;
  caught: Caught[]; thrownAt: Map<Fighter, number>; shots: CaughtShot[];
  // earth
  inner: Rect | null; saved: Rect | null; stalags: Stalag[];
}

/**
 * Teleportation's five realms. One realm at a time in the arena (a second cast replaces it), 12s
 * each, painted once into a RenderTexture laid over the floor, with their hazards on top:
 *
 * - **Volcano** — lava rivers boost a Fire familiar standing in them and burn foes; the familiar's
 *   Flame Body costs nothing; its Flame Nuke erupts the volcano into a barrage of molten rocks.
 * - **Ocean** — waves sweep across and shove; salt dries foes out until algae grows on them (every
 *   blast reaches them further and lands half again as hard); Pain Rain brings piranhas.
 * - **Jungle** — vines grab and stun; plants are fertilised, tougher and heal; Thrive! makes the
 *   familiar untouchable.
 * - **Desert** — steady wind, seven clouds to hide in (stealth twice as fast, Cloud Cover holds), and
 *   a wandering tornado that hurls foes and throws their shots back. Air's Q swallows it.
 * - **Cave** — the walls close in; stalagmites drop where the Earth familiar fights (Quake shakes the
 *   most loose); shields are crystal-ore and much tougher; Earth has no Q here.
 */
export class ArcanaRealms {
  private r: Realm | null = null;

  constructor(private h: ArcanaHost) {}

  get busy(): boolean { return !!this.r; }

  reset(): void {
    // `create()` sets the physics bounds afresh before this runs, so nothing to restore.
    this.r?.rt?.destroy();
    this.r = null;
  }

  private live(): boolean { return !!this.r && this.h.now < this.r.until; }

  realmOf(owner: Owner): School | null { return this.live() && this.r!.owner === owner ? this.r!.el : null; }

  onLava(owner: Owner, x: number, y: number): boolean {
    if (this.realmOf(owner) !== 'fire') return false;
    return this.lavaDist(x, y) < LAVA_W;
  }

  private lavaDist(x: number, y: number): number {
    let best = Infinity;
    for (const tr of this.r!.trails) {
      for (let i = 0; i < tr.length - 1; i++) best = Math.min(best, this.h.segDist(x, y, tr[i].x, tr[i].y, tr[i + 1].x, tr[i + 1].y));
    }
    return best;
  }

  inCloud(owner: Owner, x: number, y: number): boolean {
    if (this.realmOf(owner) !== 'air') return false;
    return this.r!.clouds.some((c) => Math.hypot(x - c.x, (y - c.y) / 0.62) < DESERT_CLOUD_R);
  }

  consumeTornado(owner: Owner): boolean {
    if (this.realmOf(owner) !== 'air' || !this.r!.twister) return false;
    const tw = this.r!.twister;
    this.h.fx[owner].air.flash(tw.x, tw.y, 60);
    this.r!.twister = null;
    for (const c of this.r!.caught) this.throwOut(c);
    this.r!.caught = [];
    return true;
  }

  algaeExtra(f: Fighter): number { return f.arcanaAlgaeUntil > this.h.now ? ALGAE_EXTRA : 0; }

  holds(f: Fighter): boolean { return !!this.r && this.r.caught.some((c) => c.f === f); }

  // ── Start / end ──────────────────────────────────────────────────────────

  start(owner: Owner, el: School): void {
    this.end();
    const h = this.h;
    const now = h.now;
    const b = h.api.bounds;
    const rect: Rect = { x: b.x, y: b.y, w: b.width, h: b.height };
    const r: Realm = {
      owner, el, start: now, until: now + (this.h.api.hasFocus(owner, 'arcana-wayfarer') ? WAYFARER_MS : REALM_MS), rt: null,
      vx: b.centerX, vy: b.top + b.height * 0.3, trails: [], lavaTick: now, rocks: [],
      waves: [], nextWave: now + 600, piranhas: [],
      vines: [], nextVine: now + 1200,
      wind: Math.random() < 0.5 ? 0 : Math.PI, clouds: [], twister: null, caught: [], thrownAt: new Map(), shots: [],
      inner: null, saved: null, stalags: [],
    };
    this.r = r;
    const scene = h.api.scene;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    switch (el) {
      case 'fire': {
        // Rivers run out from the cone's foot, mirrored about the arena's centre line (online flips x).
        const foot = { x: r.vx, y: r.vy + 14 };
        const make = (ang: number, len: number, wob: number): Pt[] => {
          const pts: Pt[] = [];
          for (let i = 0; i <= 8; i++) {
            const u = i / 8;
            const d = 40 + len * u;
            const off = Math.sin(u * 7 + wob) * 18 * u;
            pts.push({ x: foot.x + Math.cos(ang) * d - Math.sin(ang) * off, y: foot.y + Math.sin(ang) * d + Math.cos(ang) * off });
          }
          return pts;
        };
        const mirror = (pts: Pt[]): Pt[] => pts.map((p) => ({ x: 2 * foot.x - p.x, y: p.y }));
        const a = make(Math.PI * 0.18, b.width * 0.42, 1.3);
        const c = make(Math.PI * 0.42, b.height * 0.62, 2.1);
        r.trails = [a, mirror(a), c, mirror(c), make(Math.PI * 0.5, b.height * 0.55, 0)];
        bakeVolcano(g, rect, r.vx, r.vy, r.trails, 7);
        break;
      }
      case 'water': bakeOcean(g, rect, 11); break;
      case 'life': bakeJungle(g, rect, 13); break;
      case 'air': {
        bakeDesert(g, rect, 17);
        for (let i = 0; i < DESERT_CLOUDS; i++) {
          r.clouds.push({ x: b.left + 60 + Math.random() * (b.width - 120), y: b.top + 60 + Math.random() * (b.height - 120), vx: (r.wind === 0 ? 1 : -1) * (10 + Math.random() * 8), seed: Math.random() * 10 });
        }
        r.twister = { x: b.centerX, y: b.centerY, tx: b.centerX, ty: b.centerY, retarget: now };
        break;
      }
      case 'earth': {
        const inner: Rect = { x: b.x + CAVE_INSET_X, y: b.y + CAVE_INSET_Y, w: b.width - CAVE_INSET_X * 2, h: b.height - CAVE_INSET_Y * 2 };
        bakeCave(g, rect, inner, 19);
        r.saved = rect;
        r.inner = inner;
        scene.physics.world.setBounds(inner.x, inner.y, inner.w, inner.h);
        for (const f of [h.api.player, h.api.npc, ...h.api.enemies]) if (f?.active) h.place(f, f.x, f.y);
        h.api.scene.cameras.main.shake(300, 0.005);
        break;
      }
    }
    const rt = scene.add.renderTexture(0, 0, h.api.width, h.api.height).setOrigin(0, 0).setDepth(0.2).setAlpha(0);
    rt.draw(g);
    g.destroy();
    r.rt = rt;
  }

  private end(): void {
    const r = this.r;
    if (!r) return;
    if (r.saved && r.inner) {
      const wb = this.h.api.scene.physics.world.bounds;
      if (Math.abs(wb.x - r.inner.x) < 1 && Math.abs(wb.width - r.inner.w) < 1) {
        this.h.api.scene.physics.world.setBounds(r.saved.x, r.saved.y, r.saved.w, r.saved.h);
      }
    }
    for (const c of r.caught) this.throwOut(c);
    r.rt?.destroy();
    for (const f of this.allFighters()) f.arcanaThirst = 0;
    this.r = null;
  }

  private allFighters(): Fighter[] {
    const h = this.h;
    const out = new Set<Fighter>();
    if (h.api.player) out.add(h.api.player);
    if (h.api.npc) out.add(h.api.npc);
    for (const e of h.api.enemies) out.add(e);
    return [...out].filter((f) => !!f && f.active);
  }

  // ── Hazards ──────────────────────────────────────────────────────────────

  erupt(owner: Owner, target: Fighter | null): void {
    const r = this.r;
    if (!r || this.realmOf(owner) !== 'fire') return;
    const now = this.h.now;
    for (let i = 0; i < ERUPT_ROCKS; i++) {
      const t = target && this.h.alive(target) ? target : this.h.nearestTarget(owner, r.vx, r.vy);
      const a = Math.random() * Math.PI * 2, d = Math.random() * ERUPT_AIM_R;
      const b = this.h.api.bounds;
      const p = t ? this.h.clamp(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d)
        : { x: b.left + Math.random() * b.width, y: b.top + Math.random() * b.height };
      r.rocks.push({ sx: r.vx, sy: r.vy - 46, tx: p.x, ty: p.y, t0: now + (i / ERUPT_ROCKS) * ERUPT_SPREAD_MS });
    }
    this.h.fx[owner].fire.firePillar(r.vx, r.vy - 40, 30, 160);
    this.h.api.scene.cameras.main.shake(500, 0.007);
    this.h.sfx(owner, 'explosion-large', r.vx, 0.7, 0.6);
  }

  spawnPiranhas(owner: Owner, t: Fighter): void {
    const r = this.r;
    if (!r || this.realmOf(owner) !== 'water') return;
    for (let i = 0; i < PIRANHAS; i++) {
      const a = (i / PIRANHAS) * Math.PI * 2 + Math.random();
      const p = this.h.clamp(t.x + Math.cos(a) * 150, t.y + Math.sin(a) * 150);
      r.piranhas.push({ x: p.x, y: p.y, ang: a + Math.PI, until: this.h.now + PIRANHA_MS, nextBite: 0, target: t });
      this.h.fx[owner].water.splash(p.x, p.y, 24, { drops: 6, wet: false });
    }
  }

  stalagmite(owner: Owner, x: number, y: number): void {
    const r = this.r;
    if (!r || this.realmOf(owner) !== 'earth') return;
    const p = this.h.clamp(x, y, 10);
    r.stalags.push({ x: p.x, y: p.y, at: this.h.now + STALAG_WARN_MS });
  }

  private throwOut(c: Caught): void {
    const h = this.h;
    if (!this.r) return;
    h.push(c.f, Math.cos(c.throwAng) * TWISTER_THROW, Math.sin(c.throwAng) * TWISTER_THROW, TWISTER_THROW_MS);
    h.hurt(this.r.owner, c.f, TWISTER_DMG, c.f.x, c.f.y);
    this.r.thrownAt.set(c.f, h.now);
  }

  // ── Frame ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    const r = this.r;
    if (!r) return;
    const h = this.h;
    const now = h.now;
    if (now >= r.until + FADE_MS) { this.end(); return; }
    // Restore the walls the moment the cave ends, not after the fade.
    if (now >= r.until) {
      if (r.saved && r.inner) {
        const wb = h.api.scene.physics.world.bounds;
        if (Math.abs(wb.x - r.inner.x) < 1) h.api.scene.physics.world.setBounds(r.saved.x, r.saved.y, r.saved.w, r.saved.h);
        r.inner = null;
      }
      for (const c of r.caught) this.throwOut(c);
      r.caught = [];
      return;
    }
    const foes = h.targetsOf(r.owner);
    switch (r.el) {
      case 'fire': this.updateFire(r, foes); break;
      case 'water': this.updateWater(r, foes, dt); break;
      case 'life': this.updateLife(r, foes); break;
      case 'air': this.updateAir(r, foes, dt); break;
      case 'earth': this.updateEarth(r); break;
    }
  }

  private updateFire(r: Realm, foes: Fighter[]): void {
    const h = this.h;
    const now = h.now;
    if (now >= r.lavaTick) {
      r.lavaTick = now + LAVA_TICK_MS;
      for (const t of foes) if (this.lavaDist(t.x, t.y) < LAVA_W + h.bodyR(t) * 0.5) h.hurt(r.owner, t, LAVA_DMG, t.x, t.y, true);
    }
    for (let i = r.rocks.length - 1; i >= 0; i--) {
      const k = r.rocks[i];
      if (now < k.t0 + ERUPT_FLIGHT_MS) continue;
      h.aoe(r.owner, k.tx, k.ty, h.splash(r.owner, ERUPT_R), ERUPT_DMG);
      h.fx[r.owner].fire.explosion(k.tx, k.ty, h.splash(r.owner, ERUPT_R), { shards: 8, smoke: 2 });
      h.sfx(r.owner, 'explosion-small', k.tx, 0.9 + Math.random() * 0.2, 0.35);
      r.rocks.splice(i, 1);
    }
  }

  private updateWater(r: Realm, foes: Fighter[], dt: number): void {
    const h = this.h;
    const now = h.now;
    const b = h.api.bounds;
    if (now >= r.nextWave) {
      r.nextWave = now + WAVE_EVERY_MS;
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      r.waves.push({ dir, x: dir === 1 ? b.left - 20 : b.right + 20, hit: new Set() });
      h.sfx(r.owner, 'splash', b.centerX, 0.6, 0.35);
    }
    for (let i = r.waves.length - 1; i >= 0; i--) {
      const w = r.waves[i];
      w.x += w.dir * WAVE_SPEED * dt;
      if (w.x < b.left - 60 || w.x > b.right + 60) { r.waves.splice(i, 1); continue; }
      for (const t of foes) {
        if (w.hit.has(t) || Math.abs(t.x - w.x) > WAVE_HALF + h.bodyR(t)) continue;
        w.hit.add(t);
        h.hurt(r.owner, t, WAVE_DMG, w.x, t.y);
        h.push(t, w.dir * WAVE_SHOVE, 0, WAVE_SHOVE_MS);
      }
    }
    // Salt water: thirst, then algae.
    // Written on replicas too: the status mirror carries it to the victim's own sim.
    for (const t of foes) {
      t.arcanaThirst = Math.min(100, t.arcanaThirst + THIRST_PS * dt);
      if (t.arcanaThirst >= 100) {
        t.arcanaThirst = 0;
        t.arcanaAlgaeUntil = now + ALGAE_MS;
        h.sfx(r.owner, 'slime-splat', t.x, 0.8, 0.4);
      }
    }
    for (let i = r.piranhas.length - 1; i >= 0; i--) {
      const p = r.piranhas[i];
      if (now >= p.until || !h.alive(p.target)) { h.fx[r.owner].water.splash(p.x, p.y, 18, { drops: 4, wet: false }); r.piranhas.splice(i, 1); continue; }
      const a = Math.atan2(p.target.y - p.y, p.target.x - p.x);
      p.ang += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(a - p.ang), -6 * dt, 6 * dt);
      const d = Math.hypot(p.target.x - p.x, p.target.y - p.y);
      if (d > 18) { p.x += Math.cos(p.ang) * PIRANHA_SPEED * dt; p.y += Math.sin(p.ang) * PIRANHA_SPEED * dt; }
      if (d < 22 + h.bodyR(p.target) * 0.5 && now >= p.nextBite) {
        p.nextBite = now + PIRANHA_BITE_MS;
        h.hurt(r.owner, p.target, PIRANHA_DMG, p.x, p.y);
      }
    }
  }

  private updateLife(r: Realm, foes: Fighter[]): void {
    const h = this.h;
    const now = h.now;
    if (now >= r.nextVine && foes.length) {
      r.nextVine = now + VINE_EVERY_MS;
      const f = foes[Math.floor(Math.random() * foes.length)];
      r.vines.push({ f, x: f.x, y: f.y, at: now + VINE_WARN_MS, grabUntil: 0 });
    }
    for (let i = r.vines.length - 1; i >= 0; i--) {
      const v = r.vines[i];
      if (v.grabUntil > 0) {
        if (now >= v.grabUntil) r.vines.splice(i, 1);
        continue;
      }
      if (now < v.at) continue;
      if (h.alive(v.f) && Math.hypot(v.f.x - v.x, v.f.y - v.y) < VINE_R) {
        h.hurt(r.owner, v.f, VINE_DMG, v.x, v.y);
        h.stun(r.owner, v.f, VINE_STUN_MS);
        v.grabUntil = now + VINE_STUN_MS;
        v.x = v.f.x; v.y = v.f.y;
        h.sfx(r.owner, 'vine-grow', v.x, 0.9, 0.4);
      } else {
        r.vines.splice(i, 1);
      }
    }
  }

  private updateAir(r: Realm, foes: Fighter[], dt: number): void {
    const h = this.h;
    const now = h.now;
    const b = h.api.bounds;
    const wx = Math.cos(r.wind), wy = Math.sin(r.wind);
    for (const t of foes) if (!this.holds(t)) h.place(t, t.x + wx * WIND_DRIFT * dt, t.y + wy * WIND_DRIFT * dt, false);
    for (const c of r.clouds) {
      c.x += c.vx * dt;
      if (c.x > b.right + DESERT_CLOUD_R) c.x = b.left - DESERT_CLOUD_R;
      if (c.x < b.left - DESERT_CLOUD_R) c.x = b.right + DESERT_CLOUD_R;
    }
    const tw = r.twister;
    if (!tw) return;
    if (now >= tw.retarget) {
      tw.retarget = now + 2000;
      const t = foes.length && Math.random() < 0.6 ? foes[Math.floor(Math.random() * foes.length)] : null;
      tw.tx = t ? t.x : b.left + 80 + Math.random() * (b.width - 160);
      tw.ty = t ? t.y : b.top + 80 + Math.random() * (b.height - 160);
    }
    const d = Math.hypot(tw.tx - tw.x, tw.ty - tw.y);
    if (d > 4) { tw.x += (tw.tx - tw.x) / d * TWISTER_SPEED * dt; tw.y += (tw.ty - tw.y) / d * TWISTER_SPEED * dt; }
    // Suck foes up, spin them, throw them.
    for (const t of foes) {
      if (this.holds(t) || now - (r.thrownAt.get(t) ?? -1e9) < TWISTER_AGAIN_MS) continue;
      if (Math.hypot(t.x - tw.x, t.y - tw.y) > TWISTER_R * 0.6 + h.bodyR(t)) continue;
      r.caught.push({ f: t, until: now + TWISTER_HOLD_MS, throwAng: Math.random() * Math.PI * 2 });
      h.sfx(r.owner, 'tornado', t.x, 1.3, 0.35);
    }
    for (let i = r.caught.length - 1; i >= 0; i--) {
      const c = r.caught[i];
      if (!h.alive(c.f)) { r.caught.splice(i, 1); continue; }
      if (now >= c.until) { this.throwOut(c); r.caught.splice(i, 1); continue; }
      const a = now * 0.014 + i * 2;
      h.place(c.f, tw.x + Math.cos(a) * 14, tw.y - 10 + Math.sin(a) * 6);
      if (!c.f.netGhost) c.f.arcanaCaughtUntil = Math.max(c.f.arcanaCaughtUntil, now + 200);
    }
    // Enemy shots are swallowed, spun and thrown back.
    for (const o of h.api.projectiles.getChildren()) {
      const p = o as Projectile;
      if (!p.active || p.isHeal || h.projOwner(p) === r.owner) continue;
      if (Math.hypot(p.x - tw.x, p.y - tw.y) > TWISTER_R + 10) continue;
      r.shots.push({ tex: p.texture.key, dmg: p.damage, until: now + TWISTER_SHOT_HOLD_MS, a: Math.random() * Math.PI * 2 });
      h.spend(p);
    }
    for (let i = r.shots.length - 1; i >= 0; i--) {
      const s = r.shots[i];
      if (now < s.until) continue;
      const t = h.nearestTarget(r.owner, tw.x, tw.y);
      const a = t ? Math.atan2(t.y - tw.y, t.x - tw.x) : s.a;
      h.shoot(r.owner, s.tex, tw.x + Math.cos(a) * (TWISTER_R + 6), tw.y + Math.sin(a) * (TWISTER_R + 6), a, 540, s.dmg);
      r.shots.splice(i, 1);
    }
  }

  private updateEarth(r: Realm): void {
    const h = this.h;
    const now = h.now;
    for (let i = r.stalags.length - 1; i >= 0; i--) {
      const s = r.stalags[i];
      if (now < s.at) continue;
      h.aoe(r.owner, s.x, s.y, h.splash(r.owner, STALAG_R), STALAG_DMG, { stunMs: STALAG_STUN_MS });
      h.fx[r.owner].earth.impact(s.x, s.y, h.splash(r.owner, STALAG_R), { shards: 6 });
      h.sfx(r.owner, 'stone-slam', s.x, 1.2, 0.4);
      r.stalags.splice(i, 1);
    }
  }

  // ── Drawing ──────────────────────────────────────────────────────────────

  draw(): void {
    const h = this.h;
    const now = h.now;
    const t = h.t;
    const gg = h.groundGfx;
    const ag = h.airGfx;
    const sg = h.skyGfx;
    // Victim tells live past the realm (algae lasts its 8s).
    for (const f of this.allFighters()) {
      if (f.arcanaAlgaeUntil > now) drawAlgae(ag, f.x, f.y, h.bodyR(f) + ALGAE_EXTRA, t, Math.min(1, (f.arcanaAlgaeUntil - now) / 500));
    }
    const r = this.r;
    if (!r) return;
    const k = Math.min(1, (now - r.start) / FADE_MS) * Math.min(1, Math.max(0, (r.until + FADE_MS - now) / FADE_MS));
    r.rt?.setAlpha(k * 0.92);
    if (now >= r.until) return;
    switch (r.el) {
      case 'fire':
        for (const tr of r.trails) {
          for (let i = 0; i < 4; i++) {
            const u = ((t * 0.25 + i / 4) % 1) * (tr.length - 1);
            const j = Math.floor(u), f = u - j;
            const a = tr[j], b = tr[Math.min(tr.length - 1, j + 1)];
            gg.fillStyle(0xffee88, 0.7 * k);
            gg.fillCircle(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, 4);
          }
        }
        gg.fillStyle(0xff8800, (0.25 + 0.15 * Math.sin(t * 4)) * k);
        gg.fillEllipse(r.vx, r.vy - 46, 40, 14);
        for (const rk of r.rocks) {
          const u = (now - rk.t0) / ERUPT_FLIGHT_MS;
          if (u < 0) continue;
          const x = rk.sx + (rk.tx - rk.sx) * u;
          const y = rk.sy + (rk.ty - rk.sy) * u - Math.sin(u * Math.PI) * 160;
          gg.fillStyle(0x000000, 0.25);
          gg.fillEllipse(rk.tx, rk.ty, 30 * u, 10 * u);
          drawMoltenRock(sg, x, y, 8, t, 1);
        }
        break;
      case 'water':
        for (const w of r.waves) {
          const b = h.api.bounds;
          for (let y = b.top; y < b.bottom; y += 18) {
            const off = Math.sin(y * 0.05 + t * 6) * 8;
            ag.fillStyle(0x0088dd, 0.5 * k);
            ag.fillEllipse(w.x + off - w.dir * 14, y, 40, 22);
            ag.fillStyle(0xbbeeff, 0.85 * k);
            ag.fillEllipse(w.x + off, y, 16, 14);
          }
        }
        for (const p of r.piranhas) drawPiranha(ag, p.x, p.y, p.ang, t, 1);
        for (const f of this.allFighters()) {
          if (f.arcanaThirst > 1 && h.targetsOf(r.owner).includes(f)) drawThirst(sg, f.x, f.y - h.bodyR(f) - 14, f.arcanaThirst / 100, 0.9);
        }
        break;
      case 'life':
        for (const v of r.vines) {
          const grip = v.grabUntil > 0;
          const kk = grip ? 1 : 1 - (v.at - now) / VINE_WARN_MS;
          drawVineGrab(ag, grip && h.alive(v.f) ? v.f.x : v.x, grip && h.alive(v.f) ? v.f.y : v.y, kk, t, grip ? 1 : 0.4 + 0.6 * kk, grip);
        }
        break;
      case 'air': {
        const tw = r.twister;
        for (const c of r.clouds) drawCloud(ag, ID, c.x, c.y, DESERT_CLOUD_R, t, c.seed, false, 0.5 * k);
        const b = h.api.bounds;
        for (let i = 0; i < 12; i++) {
          const y = b.top + ((i * 53 + 17) % b.height);
          const x = b.left + ((t * 260 * (r.wind === 0 ? 1 : -1) + i * 97) % b.width + b.width) % b.width;
          gg.lineStyle(1.4, 0xf4e2b0, 0.5 * k);
          gg.lineBetween(x, y, x - 30 * Math.cos(r.wind), y);
        }
        if (tw) {
          drawDesertTornado(sg, tw.x, tw.y, TWISTER_R * 0.6, t, k);
          for (const s of r.shots) {
            const a = s.a + t * 9;
            sg.fillStyle(0xffffff, 0.9);
            sg.fillCircle(tw.x + Math.cos(a) * 26, tw.y - 30 + Math.sin(a) * 9, 3.5);
          }
        }
        break;
      }
      case 'earth':
        for (const s of r.stalags) {
          const u = 1 - (s.at - now) / STALAG_WARN_MS;
          drawStalagmiteWarn(gg, s.x, s.y, u, 1);
          if (u > 0.55) drawStalagmite(sg, s.x, s.y, (u - 0.55) / 0.45, 1);
        }
        break;
    }
  }
}
