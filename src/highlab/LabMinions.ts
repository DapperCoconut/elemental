import Phaser from 'phaser';
import { Sfx } from '../audio';
import type { Projectile } from '../combat/Projectile';
import { graftBoost, graftDamageMult, graftStacks, GRAFT_HP_MULT, GRAFT_MAX_STACKS } from '../combat/SummonGraft';
import type { Owner } from '../elements/kits/KitModule';
import type { Fighter } from '../entities/Fighter';
import { TroopBody } from '../entities/TroopBody';
import type { Cast, LabFight } from './LabFight';
import { type MinionKind, skill } from './Skill';

/**
 * What a lab champion's summoning techniques call up. Each is a `TroopBody`, so every element can hit one without
 * knowing they exist. Online the owner's machine runs them and sends a snapshot; the other draws it, and reports what
 * it does to them (`imx-mn` / `imx-mh`).
 */
interface Stats { r: number; speed: number; atk: number; wind: number; range: number; stand: number }
export const MINION: Record<MinionKind, Stats> = {
  squire: { r: 11, speed: 150, atk: 1000, wind: 200, range: 46, stand: 34 },
  archer: { r: 10, speed: 110, atk: 1000, wind: 280, range: 340, stand: 240 },
  bomber: { r: 9, speed: 175, atk: 400, wind: 260, range: 34, stand: 16 },
  wolf: { r: 11, speed: 220, atk: 1000, wind: 120, range: 42, stand: 28 },
  turret: { r: 13, speed: 0, atk: 1000, wind: 100, range: 310, stand: 0 },
};
const KINDS = Object.keys(MINION) as MinionKind[];
export interface Minion {
  id: number; owner: Owner; kind: MinionKind; c: Cast; body: TroopBody; x: number; y: number; facing: number; march: number; born: number; until: number;
  next: number; strike: number; swung: number; shots: number; seed: number; nx: number; ny: number; seen: number;
}
const RISE_MS = 380, SNAP_MS = 120, LOST_MS = 2500, CAP = 9;
const BOTH: readonly Owner[] = ['player', 'npc'];

export class LabMinions {
  readonly list: Minion[] = [];
  private nextId = 1; private seq = 0; private snapAt = 0; private had = false;
  constructor(private readonly fight: LabFight) {}
  get any(): boolean { return this.list.length > 0; }
  private get host() { return this.fight.host; }
  private hittable(o: Owner): boolean { return o === 'player' || !this.host.api.isInvasion; }

  reset(): void { for (const m of this.list) if (m.body.active) m.body.destroy(); this.list.length = 0; this.had = false; }

  call(c: Cast): void {
    const f = this.host.fighter(c.owner), s = c.s, kind = s.minion, far = kind === 'turret';
    for (let i = 0; i < s.n; i++) {
      const a = c.ang + (s.n > 1 ? (i / (s.n - 1) - 0.5) * 2.6 : 0), aim = { x: c.tx, y: c.ty }, d = Math.hypot(aim.x - f.x, aim.y - f.y), k = far && d > 260 ? 260 / d : 1;
      const p = far ? this.host.clamp(f.x + (aim.x - f.x) * k + Math.cos(a) * i * 40, f.y + (aim.y - f.y) * k + Math.sin(a) * i * 40, 24) : this.host.clamp(f.x + Math.cos(a) * 46, f.y + Math.sin(a) * 46, 20);
      this.spawn(c, kind, p.x, p.y, Math.max(4, s.hp * Math.max(0.5, c.k)), s.life);
    }
    // Too many of one side's: the oldest goes.
    let mine = this.list.filter((m) => m.owner === c.owner); while (mine.length > CAP) { this.remove(mine[0], true); mine = mine.slice(1); }
  }
  private spawn(c: Cast, kind: MinionKind, x: number, y: number, hp: number, life: number, id?: number): Minion {
    const st = MINION[kind], now = this.host.now, body = new TroopBody(this.host.api.scene, x, y, kind, c.color, hp, st.r);
    // Online, ours lose only what the other machine says it took: its attacks are played out here too.
    body.netAuthoritativeDamage = c.owner === 'player' && this.host.online;
    const m: Minion = { id: id ?? this.nextId++, owner: c.owner, kind, c, body, x, y, facing: c.ang, march: 0, born: now, until: now + life, next: now + RISE_MS + 150 + Math.random() * 250, strike: 0, swung: -9999, shots: 0, seed: Math.random() * 99, nx: x, ny: y, seen: now };
    body.onStruck = (lost) => { this.fight.fxAdd('spark', c, m.x, m.y - 4, { r: 13 }); if (m.owner === 'npc' && this.host.online) this.host.send(`imx-mh:${m.id}:${Math.round(lost)}:${this.seq++}`); };
    this.register(m); this.list.push(m); this.fight.fxAdd('puff', c, x, y, { r: 26, ms: 360 }); return m;
  }
  private register(m: Minion): void { if (!this.hittable(m.owner)) return; if (m.owner === 'npc') this.host.api.addEnemyBody(m.body); else this.host.api.player.bodySections.push(m.body); }
  private unregister(m: Minion): void { if (m.owner === 'npc') { if (this.hittable('npc')) this.host.api.removeEnemyBody(m.body); return; } const p = this.host.api.player; if (p) p.bodySections = p.bodySections.filter((b) => b !== m.body); }
  private remove(m: Minion, loud: boolean): void {
    const i = this.list.indexOf(m); if (i < 0) return; this.list.splice(i, 1); this.unregister(m);
    if (loud) { this.fight.fxAdd('puff', m.c, m.x, m.y, { r: 30, ms: 420 }); const n = m.c.s.burst; if (n > 0) { const r = m.kind === 'bomber' ? 62 : 54; this.fight.fxAdd('burst', m.c, m.x, m.y, { r, ms: 360 }); Sfx.playAt('explosion-small', m.x, { rate: 1.2, volume: 0.4 }); this.fight.blast(m.c, m.x, m.y, r, n * graftDamageMult(m)); } }
    if (m.body.active) m.body.destroy();
  }

  update(dt: number): void {
    const now = this.host.now;
    for (const m of [...this.list]) {
      if (this.host.simulates(m.owner)) this.think(m, dt);
      else { const k = Math.min(1, dt * 14); if (Math.hypot(m.nx - m.x, m.ny - m.y) > 1) m.march += dt * 10; m.x += (m.nx - m.x) * k; m.y += (m.ny - m.y) * k; if (now - m.seen > LOST_MS) this.remove(m, false); }
      if (!m.body.active) continue; m.body.place(m.x, m.y);
      const p = this.host.api.player; if (m.owner === 'player' && !p.bodySections.includes(m.body)) p.bodySections.push(m.body);
    }
    for (let i = 0; i < this.list.length; i++) for (let j = i + 1; j < this.list.length; j++) { const a = this.list[i], b = this.list[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, gap = MINION[a.kind].r + MINION[b.kind].r + 4 - d; if (gap <= 0) continue; const k = Math.min(gap / 2, 90 * dt); if (a.kind !== 'turret') { a.x -= (dx / d) * k; a.y -= (dy / d) * k; } if (b.kind !== 'turret') { b.x += (dx / d) * k; b.y += (dy / d) * k; } }
    this.catchShots(); this.relay();
  }

  private think(m: Minion, dt: number): void {
    const now = this.host.now, st = MINION[m.kind]; if (!m.body.active || m.body.hp <= 0 || now >= m.until) { this.remove(m, true); return; }
    if (now < m.born + RISE_MS) return; if (m.body.stunnedUntil > Date.now() || m.body.frozenUntil > now) { m.strike = 0; return; }
    const boss = this.host.fighter(m.owner), foe = this.fight.near(m.owner, m.x, m.y), s = m.c.s;
    if (!foe) { m.strike = 0; return; }
    const d = Math.hypot(foe.x - m.x, foe.y - m.y) - Math.max(0, this.fight.bodyR(foe) - 20), want = Math.atan2(foe.y - m.y, foe.x - m.x);
    if (m.strike > 0) { if (m.strike - now > 90) m.facing = want; if (now >= m.strike) { m.strike = 0; m.shots++; this.attack(m, true); } return; }
    m.facing += Phaser.Math.Angle.Wrap(want - m.facing) * Math.min(1, dt * 11);
    if (d <= st.range && now >= m.next) { m.strike = now + st.wind; m.next = now + st.atk * (s.tick / 400); return; }
    if (!st.speed) return;
    // Told to cling, it keeps near whoever called it and only fights what comes close.
    const stay = s.loyal && Math.hypot(boss.x - m.x, boss.y - m.y) > 190, a = stay ? Math.atan2(boss.y - m.y, boss.x - m.x) : want, dir = stay || d > st.stand ? 1 : m.kind === 'archer' && d < st.stand - 80 ? -0.7 : 0; if (!dir) return;
    const step = st.speed * m.body.emotionSlowMult() * dt * dir; m.march += dt * (6 + st.speed / 22); const p = this.host.clamp(m.x + Math.cos(a) * step, m.y + Math.sin(a) * step, 14); m.x = p.x; m.y = p.y;
  }

  private attack(m: Minion, real: boolean): void {
    const f = this.fight, s = m.c.s, dmg = s.dmg * graftDamageMult(m); m.swung = this.host.now;
    if (m.kind === 'bomber') { if (real) { m.body.hp = 0; this.remove(m, true); } return; }
    if (m.kind === 'archer' || m.kind === 'turret') {
      const look = m.kind === 'archer' ? 'arrow' as const : 'bullet' as const, c: Cast = { ...m.c, s: skill({ ...s, form: 'shot', look, dmg, n: 1, speed: 560, range: 400, r: 5, pierce: 0, burst: 0, boom: 0, pull: 0 }) };
      f.shots.push({ c, x: m.x + Math.cos(m.facing) * 16, y: m.y + Math.sin(m.facing) * 16, vx: Math.cos(m.facing) * 560, vy: Math.sin(m.facing) * 560, gone: 0, range: 400, r: 5, hits: new Set(), left: 0, bounces: 0, home: 0, back: 0, split: 0, phase: 0, born: this.host.now, lob: null, k: 1 });
      Sfx.playAt(m.kind === 'archer' ? 'crossbow' : 'musket', m.x, { rate: 1.6, volume: 0.22 }); return;
    }
    f.fxAdd('arc', m.c, m.x, m.y, { ang: m.facing, fan: 1.7, r: MINION[m.kind].range, ms: 170 }); Sfx.playAt('slash', m.x, { rate: m.kind === 'wolf' ? 1.8 : 1.4, volume: 0.24 }); if (!real) return;
    for (const t of this.host.targetsOf(m.owner)) { const d = Math.hypot(t.x - m.x, t.y - m.y); if (d < MINION[m.kind].range + 8 + Math.max(0, f.bodyR(t) - 20) && (d < 24 || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - m.y, t.x - m.x) - m.facing)) < 1.1)) f.strike(m.c, t, dmg, m.x, m.y, 0); }
  }

  /** The enemy's shots against the player's; the npc's are in the arena's own enemy group. */
  private catchShots(): void {
    const mine = this.list.filter((m) => m.owner === 'player'); if (!mine.length) return;
    for (const o of [...(this.host.api.projectiles?.getChildren?.() ?? [])]) {
      const p = o as Projectile; if (!p.active || p.isFromPlayer || p.isHeal) continue;
      const m = mine.find((q) => q.body.active && q.body.hp > 0 && Math.hypot(p.x - q.x, p.y - q.y) <= MINION[q.kind].r + 8); if (!m) continue;
      m.body.lastDamageOwner = 'npc'; m.body.takeDamage(Math.max(1, p.damage)); p.setActive(false).setVisible(false); (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
    }
  }

  private relay(): void {
    const now = this.host.now, mine = this.list.filter((m) => m.owner === 'player'); if (!this.host.online || now < this.snapAt || (!mine.length && !this.had)) return;
    this.snapAt = now + SNAP_MS; this.had = mine.length > 0;
    this.host.send(`imx-mn:${this.seq++}:${mine.map((m) => [m.id, KINDS.indexOf(m.kind), Math.round(m.x), Math.round(m.y), Math.max(0, Math.round(m.body.hp)), m.shots, Math.round(m.facing * 100), Math.round(m.until - now), m.c.slot].join(',')).join(';')}`);
  }
  /** Theirs, as their machine last had them. */
  hear(body: string): void {
    const now = this.host.now, seen = new Set<number>();
    for (const row of body ? body.split(';').slice(0, 16) : []) {
      const bits = row.split(','), v = bits.slice(0, 8).map(Number), kind = KINDS[v[1]]; if (v.length < 8 || v.some((n) => !Number.isFinite(n)) || !kind) continue;
      const [id, , rx, y, hp, shots, facing, left] = v, x = this.host.mx(rx), slot = bits[8] === 'e' || bits[8] === 'r' || bits[8] === 'f' || bits[8] === 'q' ? bits[8] : 'e'; seen.add(id);
      let m = this.list.find((q) => q.owner === 'npc' && q.id === id);
      if (!m) { if (hp <= 0) continue; const s = this.fight.skill('npc', slot) ?? skill({ form: 'minion', minion: kind }); m = this.spawn({ owner: 'npc', slot, s, color: this.fight.colorOf('npc'), k: 1, tx: x, ty: y, ang: 0, third: false, paid: false, seed: 0 }, kind, x, y, Math.min(900, hp), left, id); m.shots = shots; }
      m.nx = x; m.ny = y; m.seen = now; m.facing = Math.PI - facing / 100; m.until = now + left; if (m.body.active && m.body.hp > 0) m.body.hp = Math.max(1, hp); if (shots !== m.shots) { m.shots = shots; this.attack(m, false); }
    }
    for (const m of [...this.list]) if (m.owner === 'npc' && !seen.has(m.id)) this.remove(m, true);
  }
  hit(id: number, amount: number): void { const m = this.list.find((q) => q.owner === 'player' && q.id === id); if (!m?.body.active || m.body.hp <= 0) return; m.body.lastDamageOwner = 'npc'; m.body.takeDamage(Math.max(1, amount), { netApplied: true }); }

  purge(x: number, y: number, radius: number, except: Owner, report?: (px: number, py: number) => void): number {
    let n = 0; for (const o of BOTH) { if (o === except || !this.host.simulates(o)) continue; for (const m of this.list.filter((q) => q.owner === o)) { if (Math.hypot(m.x - x, m.y - y) > radius) continue; report?.(m.x, m.y); this.remove(m, true); n++; } } return n;
  }
  graft(x: number, y: number, radius: number, caster: Owner, report?: (px: number, py: number, converted: boolean) => void, dryRun = false): number {
    let n = 0;
    for (const m of [...this.list]) {
      if (Math.hypot(m.x - x, m.y - y) > radius || !m.body.active) continue; const turns = m.owner !== caster; if (!turns && (dryRun ? graftStacks(m) >= GRAFT_MAX_STACKS : !graftBoost(m))) continue;
      report?.(m.x, m.y, turns); n++; if (dryRun) continue; if (!turns) { m.body.maxHp *= GRAFT_HP_MULT; m.body.hp *= GRAFT_HP_MULT; continue; }
      this.unregister(m); m.owner = caster; m.c = { ...m.c, owner: caster }; m.id = this.nextId++; m.strike = 0; m.body.netAuthoritativeDamage = caster === 'player' && this.host.online; this.register(m);
    }
    return n;
  }
}
