import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import type { ArmHold } from './ElementVisuals';
import type { Owner } from './KitModule';
import { StoneShield } from './EarthVisuals';
import type { ArcanaHost } from './ArcanaKit';
import { School, drawPhoenixWings, drawRescueBeam, drawSpellTornado } from './ArcanaVisuals';
import { knockBlast } from './AirBladeVisuals';

const BOTH: Owner[] = ['player', 'npc'];

// ── Crux: Earth ──────────────────────────────────────────────────────────────
/** The small stone shield that rides in front of Magic in Earth mode. */
const FRONT_HP = 40;
const FRONT_HP_CAVE = 80;
const FRONT_REGROW_MS = 7000;
const FRONT_DIST = 26;
const FRONT_HALF = Math.PI / 3;
const BASH_MS = 140;
const BASH_W = 30;

// ── E: Spellbook ─────────────────────────────────────────────────────────────
const PHOENIX_DIST = 260;
const PHOENIX_MS = 240;
const PHOENIX_HALF_W = 35;
const PHOENIX_DMG = 26;
/** What Phoenix Flight does to your own familiar if you fly through it. */
const PHOENIX_FAMILIAR_DMG = 20;

const BURST_CHARGE_MS = 700;
const BURST_SHOTS = 16;
const BURST_SPEED = 520;
const BURST_LIFE_MS = 1300;
const BURST_R = 48;
const BURST_DMG = 7;

const BEAM_MS = 3000;
const BEAM_LEN = 440;
const BEAM_TURN = 2.0;
const BEAM_HEAL_PS = 16;
const BEAM_DPS = 8;
const BEAM_TICK_MS = 250;
const BEAM_FAM_W = 22;

const TORNADO_SPEED = 300;
const TORNADO_R = 46;
const TORNADO_TRAVEL_MS = 1700;
const TORNADO_TICK_MS = 250;
const TORNADO_TICK_DMG = 3;
const TORNADO_BLAST_R = 90;
const TORNADO_BLAST_DMG = 22;
const TORNADO_FOLLOW_MS = 3500;
const TORNADO_FOLLOW_R = 80;
const TORNADO_FOLLOW_DMG = 4;
const TORNADO_FOLLOW_TICK_MS = 500;
const TORNADO_PULL = 120;
const TORNADO_BOOST_MS = 4000;

const ORBIT_COUNT = 3;
const ORBIT_HP = 30;
const ORBIT_HP_CAVE = 50;
const ORBIT_MS = 10000;
const ORBIT_R = 50;
const ORBIT_SPIN = 2.2;
const ORBIT_DMG = 6;
const ORBIT_HIT_MS = 600;
const SHARE_R = 170;

// ── R: Side-Spell ────────────────────────────────────────────────────────────
/** A Side-Spell is the selected Spellbook spell, cast small: these scale its numbers. */
interface Pw { dmg: number; size: number; time: number; alpha: number; count: number }
const FULL: Pw = { dmg: 1, size: 1, time: 1, alpha: 1, count: 1 };
const MINOR: Pw = { dmg: 0.45, size: 0.65, time: 0.6, alpha: 0.6, count: 0.5 };

type ShotKind = 'burst';
interface KShot {
  owner: Owner; kind: ShotKind;
  x: number; y: number; vx: number; vy: number;
  dieAt: number; r: number; dmg: number; born: number; aoeR: number;
  img: Phaser.GameObjects.Image | null;
}

interface Dash {
  owner: Owner; kind: 'phoenix' | 'bash';
  sx: number; sy: number; ex: number; ey: number; ang: number;
  t0: number; dur: number; dmg: number; hit: Set<Fighter>; famHit: boolean; halfW: number; pw: Pw;
}

interface Beam { owner: Owner; until: number; ang: number; nextTick: number; onFam: boolean; ex: number; ey: number; healMode: boolean; pw: Pw }
interface Charge { owner: Owner; until: number; tx: number; ty: number; pw: Pw }
interface Tornado {
  owner: Owner; x: number; y: number; vx: number; vy: number;
  phase: 'travel' | 'follow'; until: number; nextTick: number;
  captured: Fighter[]; follow: Fighter | null; born: number; pw: Pw;
}
interface OrbitShield { hp: number; max: number; obj: StoneShield | null; hitAt: Map<Fighter, number> }
interface Orbit { owner: Owner; until: number; phase: number; shields: OrbitShield[]; pw: Pw }
interface Front { hp: number; brokeAt: number; obj: StoneShield | null }

/** Magic's Spellbook (E), Side-Spells (R), the Earth Crux bash and the shields. Damage on the owner's sim. */
export class ArcanaSpells {
  private shots: KShot[] = [];
  private dashes: Dash[] = [];
  private beams: Beam[] = [];
  private charges: Charge[] = [];
  private tornados: Tornado[] = [];
  private orbits: Orbit[] = [];
  private fronts: Record<Owner, Front> = { player: { hp: FRONT_HP, brokeAt: -1e9, obj: null }, npc: { hp: FRONT_HP, brokeAt: -1e9, obj: null } };

  constructor(private h: ArcanaHost) {}

  get busy(): boolean {
    return this.shots.length + this.dashes.length + this.beams.length + this.charges.length + this.tornados.length + this.orbits.length > 0;
  }

  reset(): void {
    for (const s of this.shots) s.img?.destroy();
    for (const o of this.orbits) for (const s of o.shields) s.obj?.destroy();
    for (const o of BOTH) this.fronts[o].obj?.destroy();
    this.shots = [];
    this.dashes = [];
    this.beams = [];
    this.charges = [];
    this.tornados = [];
    this.orbits = [];
    this.fronts = { player: { hp: FRONT_HP, brokeAt: -1e9, obj: null }, npc: { hp: FRONT_HP, brokeAt: -1e9, obj: null } };
  }

  // ── Reads ────────────────────────────────────────────────────────────────

  beamLive(owner: Owner): boolean { return this.beams.some((b) => b.owner === owner); }
  beamOnFamiliar(owner: Owner): boolean { return this.beams.some((b) => b.owner === owner && b.onFam); }
  beamAngle(owner: Owner): number | null { return this.beams.find((b) => b.owner === owner)?.ang ?? null; }
  waterCharging(owner: Owner): boolean { return this.charges.some((c) => c.owner === owner); }
  dashing(owner: Owner): boolean { return this.dashes.some((d) => d.owner === owner); }
  holds(f: Fighter): boolean { return this.tornados.some((t) => t.phase === 'travel' && t.captured.includes(f)); }

  holdOf(owner: Owner): ArmHold {
    if (this.beamLive(owner)) return 'spray';
    if (this.waterCharging(owner)) return 'charge';
    if (this.dashes.some((d) => d.owner === owner && d.kind === 'phoenix')) return 'ride';
    return null;
  }

  /** Would a Phoenix Flight at (tx, ty) clip the caster's own familiar? Side-effect free. */
  familiarInPath(owner: Owner, tx: number, ty: number): boolean {
    const f = this.h.fighter(owner);
    const fam = this.h.familiars.bodyOf(owner);
    if (!fam) return false;
    const a = Math.atan2(ty - f.y, tx - f.x);
    return this.h.segDist(fam.x, fam.y, f.x, f.y, f.x + Math.cos(a) * PHOENIX_DIST, f.y + Math.sin(a) * PHOENIX_DIST) < PHOENIX_HALF_W + 16;
  }

  // ── Crux: Earth bash ─────────────────────────────────────────────────────

  cruxBash(owner: Owner, ang: number, dist: number, dmg: number): void {
    const f = this.h.fighter(owner);
    const end = this.h.clamp(f.x + Math.cos(ang) * dist, f.y + Math.sin(ang) * dist);
    this.dashes = this.dashes.filter((d) => d.owner !== owner);
    this.dashes.push({ owner, kind: 'bash', sx: f.x, sy: f.y, ex: end.x, ey: end.y, ang, t0: this.h.now, dur: BASH_MS, dmg, hit: new Set(), famHit: true, halfW: BASH_W, pw: FULL });
    this.h.fx[owner].earth.dustCone(f.x, f.y, ang, 90, 0.4);
    this.h.sfx(owner, 'stone-slam', f.x, 1.25, 0.45);
  }

  // ── E: Spellbook ─────────────────────────────────────────────────────────

  castSpellbook(owner: Owner, sc: School, tx: number, ty: number): void { this.castSpell(owner, sc, tx, ty, FULL); }

  /** R: the same spell, smaller and weaker, in a paler look. */
  castSide(owner: Owner, sc: School, tx: number, ty: number): void { this.castSpell(owner, sc, tx, ty, MINOR); }

  private castSpell(owner: Owner, sc: School, tx: number, ty: number, pw: Pw): void {
    const h = this.h;
    const f = h.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const now = h.now;
    switch (sc) {
      case 'fire': {
        const dist = PHOENIX_DIST * pw.size;
        const end = h.clamp(f.x + Math.cos(ang) * dist, f.y + Math.sin(ang) * dist);
        this.dashes = this.dashes.filter((d) => d.owner !== owner);
        this.dashes.push({
          owner, kind: 'phoenix', sx: f.x, sy: f.y, ex: end.x, ey: end.y, ang, t0: now, dur: PHOENIX_MS * (0.5 + pw.time * 0.5),
          dmg: Math.round(PHOENIX_DMG * pw.dmg), hit: new Set(), famHit: false, halfW: PHOENIX_HALF_W * pw.size, pw,
        });
        h.fx[owner].fire.flash(f.x, f.y, 40 * pw.size);
        h.sfx(owner, 'wings', f.x, 0.9 / pw.size, 0.55 * pw.alpha);
        h.sfx(owner, 'flame-burst', f.x, 1 / pw.size, 0.45 * pw.alpha);
        break;
      }
      case 'water':
        this.charges = this.charges.filter((c) => c.owner !== owner);
        this.charges.push({ owner, until: now + BURST_CHARGE_MS * pw.time, tx, ty, pw });
        h.sfx(owner, 'beam-charge', f.x, 1.3 / pw.size, 0.4 * pw.alpha);
        break;
      case 'life':
        this.beams = this.beams.filter((b) => b.owner !== owner);
        {
          // Aimed at the familiar (the bot's heal): the beam keeps tracking it rather than the target.
          const fam = h.familiars.bodyOf(owner);
          const healMode = owner !== 'player' && !!fam && Math.hypot(fam.x - tx, fam.y - ty) < 40;
          this.beams.push({ owner, until: now + BEAM_MS * pw.time, ang, nextTick: now, onFam: false, ex: f.x, ey: f.y, healMode, pw });
        }
        h.sfx(owner, 'beam-fire', f.x, 1.4 / pw.size, 0.4 * pw.alpha);
        break;
      case 'air': {
        const sx = f.x + Math.cos(ang) * 36, sy = f.y + Math.sin(ang) * 36;
        this.tornados.push({
          owner, x: sx, y: sy, vx: Math.cos(ang) * TORNADO_SPEED, vy: Math.sin(ang) * TORNADO_SPEED,
          phase: 'travel', until: now + TORNADO_TRAVEL_MS * pw.time, nextTick: now, captured: [], follow: null, born: now, pw,
        });
        h.sfx(owner, 'tornado', f.x, 1.1 / pw.size, 0.5 * pw.alpha);
        break;
      }
      case 'earth': {
        const cave = h.realms.realmOf(owner) === 'earth';
        const hp = Math.round((cave ? ORBIT_HP_CAVE : ORBIT_HP) * pw.dmg);
        const ms = ORBIT_MS * pw.time;
        this.orbits = this.orbits.filter((o) => {
          if (o.owner !== owner) return true;
          for (const s of o.shields) s.obj?.destroy();
          return false;
        });
        this.orbits.push({
          owner, until: now + ms, phase: 0, pw,
          shields: Array.from({ length: ORBIT_COUNT }, () => ({ hp, max: hp, obj: null, hitAt: new Map() })),
        });
        if (h.familiarNear(owner)) h.familiars.giveOrbit(owner, ORBIT_COUNT, hp, ms);
        h.fx[owner].earth.impact(f.x, f.y, 50 * pw.size, { crater: false });
        h.sfx(owner, 'stone-rise', f.x, 1 / pw.size, 0.5 * pw.alpha);
        break;
      }
    }
    h.avatar(owner)?.play(pw === FULL ? (sc === 'earth' ? 'slam' : sc === 'fire' ? 'dash' : 'raise') : 'punch', ang);
  }

  /** Life recast: swap places with the familiar if the beam is on it. */
  recastBeam(owner: Owner, fromNet = false): void {
    const b = this.beams.find((x) => x.owner === owner);
    if (!b) return;
    const fam = this.h.familiars.bodyOf(owner);
    if ((!b.onFam && !fromNet) || !fam) return;
    const f = this.h.fighter(owner);
    const fx = fam.x, fy = fam.y;
    this.h.familiars.moveTo(owner, f.x, f.y);
    if (!f.netGhost) f.setPosition(fx, fy);
    this.beams = this.beams.filter((x) => x !== b);
    this.h.fx[owner].life.healBloom(fx, fy, 30);
    this.h.fx[owner].life.healBloom(fam.x, fam.y, 30);
    this.h.sfx(owner, 'teleport', fx, 1.3, 0.45);
    if (!fromNet) this.h.relay(owner, 'arc-sw');
  }

  private addShot(owner: Owner, kind: ShotKind, x: number, y: number, ang: number, speed: number, life: number, r: number, dmg: number, aoeR: number, pw: Pw): void {
    const img = this.h.api.scene.add.image(x, y, 'proj-water').setDepth(4).setRotation(ang).setScale(pw.size + (1 - pw.size) * 0.4).setAlpha(0.5 + pw.alpha * 0.5);
    this.shots.push({ owner, kind, x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, dieAt: this.h.now + life, r, dmg, born: this.h.now, img, aoeR: this.h.splash(owner, aoeR) });
  }

  // ── Shields ──────────────────────────────────────────────────────────────

  private frontUp(owner: Owner): boolean {
    return this.h.isArcana(owner) && this.h.school(owner) === 'earth' && this.fronts[owner].hp > 0 && this.h.alive(this.h.fighter(owner));
  }

  /** An enemy shot meeting one of Magic's shields: the shield eats it. */
  shieldCatch(proj: Projectile): boolean {
    if (!proj.active || proj.isHeal) return false;
    const h = this.h;
    const po = h.projOwner(proj);
    for (const owner of BOTH) {
      if (po === owner) continue;
      const f = h.fighter(owner);
      if (this.frontUp(owner)) {
        const d = Math.hypot(proj.x - f.x, proj.y - f.y);
        const a = Math.atan2(proj.y - f.y, proj.x - f.x);
        if (d < FRONT_DIST + 22 && Math.abs(Phaser.Math.Angle.Wrap(a - h.aimOf(owner))) < FRONT_HALF) {
          this.hitFront(owner, proj.damage);
          h.spend(proj);
          return true;
        }
      }
      for (const o of this.orbits) {
        if (o.owner !== owner) continue;
        for (let i = 0; i < o.shields.length; i++) {
          const s = o.shields[i];
          if (s.hp <= 0) continue;
          const p = this.orbitPos(o, i);
          if (Math.hypot(proj.x - p.x, proj.y - p.y) < 22) {
            s.hp -= proj.damage;
            if (s.hp <= 0) this.breakOrbit(o, i);
            h.sfx(owner, 'shield-block', p.x, 1.2, 0.35);
            h.spend(proj);
            return true;
          }
        }
      }
    }
    return false;
  }

  private hitFront(owner: Owner, dmg: number): void {
    const fr = this.fronts[owner];
    fr.hp -= dmg;
    const f = this.h.fighter(owner);
    if (fr.hp <= 0) {
      fr.hp = 0;
      fr.brokeAt = this.h.now;
      if (fr.obj) fr.obj.shatter(this.h.fx[owner].earth);
      this.h.sfx(owner, 'shield-break', f.x, 1.1, 0.45);
    } else {
      this.h.sfx(owner, 'shield-block', f.x, 1.2, 0.35);
    }
  }

  private orbitPos(o: Orbit, i: number): { x: number; y: number; ang: number } {
    const f = this.h.fighter(o.owner);
    const a = o.phase + (i / o.shields.length) * Math.PI * 2;
    const r = ORBIT_R * (0.7 + o.pw.size * 0.3);
    return { x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r, ang: a };
  }

  private breakOrbit(o: Orbit, i: number): void {
    const s = o.shields[i];
    s.hp = 0;
    if (s.obj) { s.obj.shatter(this.h.fx[o.owner].earth); s.obj.destroy(); s.obj = null; }
    this.h.sfx(o.owner, 'shield-break', this.h.fighter(o.owner).x, 1.3, 0.35);
  }

  // ── Frame ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    const h = this.h;
    const now = h.now;
    this.updateFronts();
    this.updateDashes();
    this.updateCharges();
    this.updateBeams(dt);
    this.updateTornados(dt);
    this.updateOrbits(dt);
    this.updateShots(dt);
    // Stamp the tornado's victims for the status tray (and the online mirror).
    for (const t of this.tornados) {
      if (t.phase !== 'travel') continue;
      for (const f of t.captured) if (!f.netGhost) f.arcanaCaughtUntil = Math.max(f.arcanaCaughtUntil, now + 250);
    }
  }

  private updateFronts(): void {
    const h = this.h;
    for (const owner of BOTH) {
      const fr = this.fronts[owner];
      const cave = h.realms.realmOf(owner) === 'earth';
      const max = cave ? FRONT_HP_CAVE : FRONT_HP;
      if (fr.hp <= 0 && h.now - fr.brokeAt > FRONT_REGROW_MS) fr.hp = max;
      if (fr.hp > max) fr.hp = max;
      if (cave && fr.hp > 0 && fr.hp < max && h.now - fr.brokeAt > FRONT_REGROW_MS) fr.hp = Math.min(max, fr.hp + 0.05);
      if (this.frontUp(owner)) {
        if (!fr.obj) fr.obj = new StoneShield(h.api.scene, (c) => c, { depth: 7 });
        const f = h.fighter(owner);
        const a = h.aimOf(owner);
        fr.obj.setEnhanced(cave);
        fr.obj.setHp(fr.hp / max);
        fr.obj.setPose(f.x + Math.cos(a) * FRONT_DIST, f.y + Math.sin(a) * FRONT_DIST, a);
        fr.obj.update(h.api.scene.game.loop.delta);
      } else if (fr.obj) {
        fr.obj.destroy();
        fr.obj = null;
      }
    }
  }

  private updateDashes(): void {
    const h = this.h;
    const now = h.now;
    for (let i = this.dashes.length - 1; i >= 0; i--) {
      const d = this.dashes[i];
      const f = h.fighter(d.owner);
      const k = Math.min(1, (now - d.t0) / d.dur);
      const x = d.sx + (d.ex - d.sx) * k, y = d.sy + (d.ey - d.sy) * k;
      if (h.simulates(d.owner)) h.place(f, x, y);
      const halfW = d.halfW;
      for (const t of h.targetsOf(d.owner)) {
        if (d.hit.has(t)) continue;
        if (h.segDist(t.x, t.y, d.sx, d.sy, x, y) > halfW + h.bodyR(t)) continue;
        d.hit.add(t);
        h.hurt(d.owner, t, d.dmg, x, y);
        if (d.kind === 'bash') {
          h.fx[d.owner].earth.impact(t.x, t.y, 30, { crater: false });
          if (d.kind === 'bash') { d.ex = x; d.ey = y; d.dur = Math.max(1, now - d.t0); }
        } else {
          h.fx[d.owner].fire.explosion(t.x, t.y, 40 * d.pw.size, { scorch: false });
        }
      }
      h.familiars.lineHit(h.other(d.owner), d.sx, d.sy, x, y, halfW, d.dmg, d);
      // Phoenix Flight burns your own familiar too.
      if (d.kind === 'phoenix' && !d.famHit) {
        const fam = h.familiars.bodyOf(d.owner);
        if (fam && h.segDist(fam.x, fam.y, d.sx, d.sy, x, y) < halfW + 16) {
          d.famHit = true;
          h.familiars.damage(d.owner, Math.round(PHOENIX_FAMILIAR_DMG * d.pw.dmg), x, y, false);
        }
      }
      if (k >= 1) {
        this.dashes.splice(i, 1);
        if (d.kind === 'phoenix') {
          h.fx[d.owner].fire.dashTrail(d.sx, d.sy, d.ex, d.ey);
          h.fx[d.owner].fire.explosion(d.ex, d.ey, 46 * d.pw.size, { shards: Math.round(8 * d.pw.size), smoke: d.pw === FULL ? 2 : 0 });
        }
      }
    }
  }

  private updateCharges(): void {
    const h = this.h;
    for (let i = this.charges.length - 1; i >= 0; i--) {
      const c = this.charges[i];
      const f = h.fighter(c.owner);
      if (!h.alive(f)) { this.charges.splice(i, 1); continue; }
      if (h.now < c.until) continue;
      this.charges.splice(i, 1);
      const pw = c.pw;
      const n = Math.round(BURST_SHOTS * pw.count);
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2;
        this.addShot(c.owner, 'burst', f.x + Math.cos(a) * 24, f.y + Math.sin(a) * 24, a, BURST_SPEED * (0.8 + Math.random() * 0.4), BURST_LIFE_MS * (0.5 + pw.time * 0.5), 8 * pw.size, Math.max(1, Math.round(BURST_DMG * pw.dmg)), BURST_R * pw.size, pw);
      }
      h.fx[c.owner].water.splash(f.x, f.y, 60 * pw.size, { drops: n });
      h.sfx(c.owner, 'geyser', f.x, 1.1 / pw.size, 0.55 * pw.alpha);
      h.avatar(c.owner)?.play(pw === FULL ? 'clap' : 'punch');
    }
  }

  private updateBeams(dt: number): void {
    const h = this.h;
    const now = h.now;
    const bd = h.api.bounds;
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      const f = h.fighter(b.owner);
      if (!h.alive(f) || now >= b.until || (b.pw === FULL && h.school(b.owner) !== 'life')) { this.beams.splice(i, 1); continue; }
      const famAt = h.familiars.bodyOf(b.owner);
      const want = b.healMode && famAt ? Math.atan2(famAt.y - f.y, famAt.x - f.x) : h.aimOf(b.owner);
      const diff = Phaser.Math.Angle.Wrap(want - b.ang);
      b.ang += Phaser.Math.Clamp(diff, -BEAM_TURN * dt, BEAM_TURN * dt);
      const c = Math.cos(b.ang), s = Math.sin(b.ang);
      const tx = c > 1e-6 ? (bd.right - f.x) / c : c < -1e-6 ? (bd.left - f.x) / c : Infinity;
      const ty = s > 1e-6 ? (bd.bottom - f.y) / s : s < -1e-6 ? (bd.top - f.y) / s : Infinity;
      const len = Math.max(0, Math.min(BEAM_LEN * (0.5 + b.pw.size * 0.5), tx, ty));
      b.ex = f.x + c * len;
      b.ey = f.y + s * len;
      const fam = h.familiars.bodyOf(b.owner);
      b.onFam = !!fam && h.segDist(fam.x, fam.y, f.x, f.y, b.ex, b.ey) < BEAM_FAM_W;
      if (b.onFam) h.familiars.heal(b.owner, BEAM_HEAL_PS * b.pw.dmg * dt);
      if (now >= b.nextTick) {
        b.nextTick = now + BEAM_TICK_MS;
        for (const t of h.targetsOf(b.owner)) {
          if (h.segDist(t.x, t.y, f.x, f.y, b.ex, b.ey) <= h.bodyR(t) + 6) h.hurt(b.owner, t, BEAM_DPS * b.pw.dmg * BEAM_TICK_MS / 1000, f.x, f.y);
        }
        h.familiars.lineHit(h.other(b.owner), f.x, f.y, b.ex, b.ey, 6, BEAM_DPS * b.pw.dmg * BEAM_TICK_MS / 1000);
      }
    }
  }

  private updateTornados(dt: number): void {
    const h = this.h;
    const now = h.now;
    const bd = h.api.bounds;
    for (let i = this.tornados.length - 1; i >= 0; i--) {
      const t = this.tornados[i];
      const pw = t.pw;
      const tr = TORNADO_R * pw.size;
      if (t.phase === 'travel') {
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        // Catch whoever it reaches; they ride it.
        for (const v of h.targetsOf(t.owner)) {
          if (t.captured.includes(v)) continue;
          if (Math.hypot(v.x - t.x, v.y - t.y) <= tr + h.bodyR(v)) {
            t.captured.push(v);
            if (!t.follow) { t.follow = v; h.speedBoost(t.owner, TORNADO_BOOST_MS * pw.time); }
            h.sfx(t.owner, 'gust', v.x, 0.8, 0.4);
          }
        }
        for (const v of t.captured) {
          const a = now * 0.012 + t.captured.indexOf(v) * 2;
          if (h.simulates(t.owner)) h.place(v, t.x + Math.cos(a) * 8, t.y + Math.sin(a) * 8);
        }
        if (now >= t.nextTick) {
          t.nextTick = now + TORNADO_TICK_MS;
          for (const v of t.captured) h.hurt(t.owner, v, TORNADO_TICK_DMG * pw.dmg, t.x, t.y);
        }
        const wall = t.x < bd.left + tr * 0.5 || t.x > bd.right - tr * 0.5 || t.y < bd.top + tr * 0.5 || t.y > bd.bottom - tr * 0.5;
        if (wall || now >= t.until) {
          const c = h.clamp(t.x, t.y, 10);
          t.x = c.x; t.y = c.y;
          h.aoe(t.owner, t.x, t.y, h.splash(t.owner, TORNADO_BLAST_R * pw.size), Math.round(TORNADO_BLAST_DMG * pw.dmg));
          h.fx[t.owner].air.flash(t.x, t.y, 60 * pw.size);
          knockBlast(h.fx[t.owner].air, (c2) => c2, t.x, t.y, 0, h.splash(t.owner, TORNADO_BLAST_R * pw.size), Math.PI);
          h.sfx(t.owner, 'explosion-small', t.x, 1.2 / pw.size, 0.45 * pw.alpha);
          t.captured = [];
          if (t.follow && h.alive(t.follow)) {
            t.phase = 'follow';
            t.until = now + TORNADO_FOLLOW_MS * pw.time;
            t.nextTick = now;
          } else {
            this.tornados.splice(i, 1);
          }
        }
      } else {
        const v = t.follow;
        if (!v || !h.alive(v) || now >= t.until) { this.tornados.splice(i, 1); continue; }
        t.x += (v.x - t.x) * Math.min(1, dt * 3);
        t.y += (v.y - t.y) * Math.min(1, dt * 3);
        for (const e of h.targetsOf(t.owner)) {
          const d = Math.hypot(e.x - t.x, e.y - t.y);
          if (d < 110 * pw.size && d > 6) {
            const a = Math.atan2(t.y - e.y, t.x - e.x);
            if (h.simulates(t.owner)) h.place(e, e.x + Math.cos(a) * TORNADO_PULL * pw.size * dt, e.y + Math.sin(a) * TORNADO_PULL * pw.size * dt, false);
          }
        }
        if (now >= t.nextTick) {
          t.nextTick = now + TORNADO_FOLLOW_TICK_MS;
          h.aoe(t.owner, t.x, t.y, h.splash(t.owner, TORNADO_FOLLOW_R * pw.size), Math.max(1, Math.round(TORNADO_FOLLOW_DMG * pw.dmg)));
        }
      }
    }
  }

  private updateOrbits(dt: number): void {
    const h = this.h;
    const now = h.now;
    for (let i = this.orbits.length - 1; i >= 0; i--) {
      const o = this.orbits[i];
      const f = h.fighter(o.owner);
      if (!h.alive(f) || now >= o.until || o.shields.every((s) => s.hp <= 0)) {
        for (const s of o.shields) s.obj?.destroy();
        this.orbits.splice(i, 1);
        continue;
      }
      o.phase += ORBIT_SPIN * dt;
      const cave = h.realms.realmOf(o.owner) === 'earth';
      o.shields.forEach((s, k) => {
        if (s.hp <= 0) return;
        const p = this.orbitPos(o, k);
        if (!s.obj) s.obj = new StoneShield(h.api.scene, (c) => c, { depth: 7 });
        s.obj.setEnhanced(cave);
        s.obj.setHp(s.hp / s.max);
        s.obj.setPose(p.x, p.y, p.ang);
        s.obj.update(dt * 1000);
        for (const t of h.targetsOf(o.owner)) {
          if (Math.hypot(t.x - p.x, t.y - p.y) > 20 + h.bodyR(t)) continue;
          if ((s.hitAt.get(t) ?? -1e9) + ORBIT_HIT_MS > now) continue;
          s.hitAt.set(t, now);
          h.hurt(o.owner, t, Math.max(1, Math.round(ORBIT_DMG * o.pw.dmg)), p.x, p.y);
          h.fx[o.owner].earth.debris(p.x, p.y, 4);
        }
      });
    }
  }

  private updateShots(dt: number): void {
    const h = this.h;
    const now = h.now;
    const bd = h.api.bounds;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.img?.setPosition(s.x, s.y);
      let hit: Fighter | null = null;
      for (const t of h.targetsOf(s.owner)) {
        if (Math.hypot(t.x - s.x, t.y - s.y) <= h.bodyR(t) + s.r) { hit = t; break; }
      }
      const famHit = !hit && h.familiars.pointHit(h.other(s.owner), s.x, s.y, s.r);
      const wall = s.x < bd.left || s.x > bd.right || s.y < bd.top || s.y > bd.bottom;
      const expired = now >= s.dieAt;
      if (!hit && !famHit && !wall && !expired) continue;
      const c = h.clamp(s.x, s.y, 2);
      if (hit || wall || famHit) {
        h.aoe(s.owner, c.x, c.y, s.aoeR, s.dmg);
        h.fx[s.owner].water.splash(c.x, c.y, s.aoeR * 0.8, { drops: 6, mist: 1 });
      }
      s.img?.destroy();
      this.shots.splice(i, 1);
    }
  }

  // ── Drawing ──────────────────────────────────────────────────────────────

  draw(): void {
    const h = this.h;
    const ag = h.airGfx;
    const now = h.now;
    const t = h.t;
    for (const d of this.dashes) {
      if (d.kind !== 'phoenix') continue;
      const f = h.fighter(d.owner);
      drawPhoenixWings(ag, f.x, f.y, d.ang, 58 * d.pw.size, t, d.pw.alpha);
    }
    for (const c of this.charges) {
      const f = h.fighter(c.owner);
      const z = c.pw.size, al = c.pw.alpha;
      const k = 1 - (c.until - now) / (BURST_CHARGE_MS * c.pw.time);
      ag.lineStyle(3 * z, 0x55ccff, 0.8 * al);
      ag.strokeCircle(f.x, f.y, (60 * (1 - k) + 26) * z);
      const dots = c.pw === FULL ? 8 : 5;
      for (let i = 0; i < dots; i++) {
        const a = (i / dots) * Math.PI * 2 + t * 4;
        const r = (70 * (1 - k) + 18) * z;
        ag.fillStyle(0x88ddff, 0.8 * al);
        ag.fillCircle(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 3 * z);
      }
    }
    for (const b of this.beams) {
      const f = h.fighter(b.owner);
      drawRescueBeam(ag, f.x, f.y, b.ex, b.ey, t, b.pw.alpha, b.onFam);
    }
    for (const tn of this.tornados) drawSpellTornado(ag, tn.x, tn.y, TORNADO_R * tn.pw.size * (tn.phase === 'travel' ? 1 : 0.8), t, tn.pw.alpha, tn.captured.length > 0);
  }
}
