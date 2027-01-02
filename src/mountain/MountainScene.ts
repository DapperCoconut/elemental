import Phaser from 'phaser';
import { Music, Sfx } from '../audio';
import { hash } from '../boss/venom/VenomShapes';
import { encounter, nameOf } from './Battle';
import { potionOf } from './Goods';
import { AIR, CHESTS, COLS, FOES, GATE, MAP, PLACES, ROWS, SHRINES, SIGNS, SOLID, START, TILE, height, tileAt } from './Map';
import { NIGHT, PAPER, PH, PINK_PAPER, PW, Screen, blocks, box, cursor, flat, sprite, text, wrap, type Pen } from './Pixels';
import { begin, climbing, endClimb, givePotion, isDone, lead, markDone, nextUp, persist, restTeam, run, setLead } from './Run';
import { boulder, chest, paintMap, signPost, skyAt, torii } from './Tiles';

/**
 * The climb. Walked from above on the small screen, foot to gate: nine foes stand on the path and will not be walked round,
 * the ground between them is full of traps, and a red gate every so often heals the five and is where a lost climb starts
 * again. Battles happen in `MountainBattleScene`; what has been done is kept by `Run`.
 */
const SPEED = 78, TRAP = 0.12, { floor, round, sin, abs, min, max, hypot } = Math;
interface Say { who: string; lines: string[]; at: number; then?: () => void }
interface Rock { x: number; y: number; hop: number; v: number }
let left: { x: number; y: number } | null = null;

export class MountainScene extends Phaser.Scene {
  private screen!: Screen; x = 0; y = 0; private t = 0; private step_ = 0; private face: 'left' | 'right' = 'right'; private moving = false; private safe = { x: 0, y: 0 }; private hurtUntil = 0; private fall = 0; private airFor = 0;
  say: Say | null = null; private shut = 1; private leaving: (() => void) | null = null; private rocks: Rock[] = []; private rockAt = 0; private loose = new Map<string, number>(); private alert: { id: string; at: number } | null = null; private place = ''; private placeAt = -9; private menu: number | null = null; private keys!: Record<string, Phaser.Input.Keyboard.Key>; private shake = 0; private rested = '';
  constructor() { super({ key: 'MountainScene' }); }

  init(data: { at?: 'shrine' | 'left'; note?: string }): void {
    if (!climbing()) begin(['fire', 'water', 'life', 'air', 'earth']); this.say = null; this.shut = 1; this.leaving = null; this.rocks = []; this.loose.clear(); this.alert = null; this.menu = null; this.fall = 0; this.airFor = 0; this.hurtUntil = 0; this.t = 0; this.place = ''; this.rested = '';
    const s = SHRINES[run().shrine] ?? SHRINES[0], at = data.at === 'left' && left ? left : run().shrine ? { x: s.c * TILE + 8, y: s.r * TILE + 30 } : { x: START.c * TILE + 8, y: START.r * TILE + 8 }; this.x = this.safe.x = at.x; this.y = this.safe.y = at.y; if (data.note) this.say = { who: '', lines: [data.note], at: 0 };
  }
  create(): void {
    Music.play('mountain', { intensity: 0.2 + this.h * 0.4 }); this.cameras.main.setBackgroundColor('#000000'); this.screen = new Screen(this, 'mountain-screen');
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT,ONE,TWO,THREE,FOUR,FIVE') as Record<string, Phaser.Input.Keyboard.Key>;
    for (const k of ['E', 'SPACE', 'ENTER']) this.input.keyboard!.on(`keydown-${k}`, () => this.press()); this.input.keyboard!.on('keydown-ESC', () => { if (this.leaving) return; Sfx.play('ui-click'); this.menu = this.menu === null ? 0 : null; });
    for (const [k, d] of [['UP', -1], ['W', -1], ['DOWN', 1], ['S', 1]] as const) this.input.keyboard!.on(`keydown-${k}`, () => { if (this.menu !== null) { this.menu = (this.menu + d + 3) % 3; Sfx.play('ui-hover'); } });
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'].forEach((k, i) => this.input.keyboard!.on(`keydown-${k}`, () => { const m = run().team[i]; if (m?.hp > 0 && !this.say && this.menu === null) { setLead(m.id); Sfx.play('ui-tab'); } }));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.menu !== null) { const i = floor((p.worldY / 4 - 52) / 16); if (i >= 0 && i < 3) this.menu = i; else return; } this.press(); });
    this.events.once('shutdown', () => this.input.removeAllListeners());
  }
  /** TAB would open the log over the climb. */
  ownsTab(): boolean { return true; }
  private get h(): number { return height(this.y / TILE); }

  private press(): void {
    if (this.leaving || this.shut > 0.2) return;
    if (this.menu !== null) { const i = this.menu; this.menu = null; Sfx.play('ui-click'); if (i === 1) this.go(() => this.scene.start('TitleScene')); if (i === 2) { endClimb(false); this.go(() => this.scene.start('MountainPickScene')); } return; }
    if (this.say) { const s = this.say, full = s.lines[0].length; if (s.at < full) { s.at = full; return; } s.lines.shift(); s.at = 0; Sfx.play('ui-click'); if (!s.lines.length) { this.say = null; s.then?.(); } return; }
    const near = (c: number, r: number): boolean => hypot(c * TILE + 8 - this.x, r * TILE + 8 - this.y) < 25; for (const s of SIGNS) if (near(s.c, s.r)) { this.tell('SIGN', s.says); return; }
    for (const s of CHESTS) if (near(s.c, s.r) && !isDone(s.id)) { markDone(s.id); for (const p of s.holds) givePotion(p); Sfx.play('reward-big'); this.say = { who: 'CHEST', lines: s.holds.map((p) => `Got a ${potionOf(p)!.name}. ${potionOf(p)!.text}`), at: 0 }; return; }
  }
  private tell(who: string, line: string, then?: () => void): void { this.say = { who, lines: [line], at: 0, then }; Sfx.play('ui-open'); }
  private go(to: () => void): void { this.leaving = to; Sfx.play('scene-transition'); }

  // ── Getting hurt ─────────────────────────────────────────────────────

  private hit(back = false): void {
    if (this.t < this.hurtUntil && !back) return; this.hurtUntil = this.t + 1.3; this.shake = 0.25; Sfx.play('hit-medium'); const m = lead(); m.hp = m.hp - TRAP < 0.005 ? 0 : m.hp - TRAP; persist();
    if (m.hp <= 0) { Sfx.play('death-player'); if (nextUp()) this.tell('', `${nameOf(m.id)} has fallen. ${nameOf(lead().id)} goes on.`); else this.lose(); }
  }
  private lose(): void { restTeam(); run().lead = 0; persist(); this.tell('', 'All five have fallen. Back to the last red gate.', () => this.go(() => this.scene.start('MountainScene', { at: 'shrine' }))); }

  private solid(x: number, y: number): boolean { for (const [dx, dy] of [[-5, -2], [5, -2], [-5, 5], [5, 5]]) { const c = floor((x + dx) / TILE), r = floor((y + dy) / TILE), t = tileAt(c, r); if (c < 0 || c >= COLS || r >= ROWS || r < 0) return true; if (SOLID.has(t)) return true; } return false; }
  private gust(c: number, r: number): number { const k = (this.t + floor(r / 2) * 1.1) % 3; return tileAt(c, r) === 'w' && k > 1.3 ? (floor(r / 2) % 2 ? 1 : -1) : 0; }
  private spikes(c: number, r: number): number { const k = (this.t + ((c + r) % 2) * 1.1) % 2.2; return k < 1.2 ? 0 : k < 1.55 ? 0.3 : 1; }
  private jet(c: number, r: number): number { const k = (this.t + hash(c * 3 + r * 7) * 2.9) % 2.9; return k < 1.5 ? 0 : k < 2.2 ? 0.3 : 1; }
  private sword(r: number): number { return ((this.t + r * 0.7) % 2.5) / 2.5; }

  private move(dt: number): void {
    const k = this.keys, down = (...n: string[]): boolean => n.some((q) => k[q].isDown); let dx = (down('D', 'RIGHT') ? 1 : 0) - (down('A', 'LEFT') ? 1 : 0), dy = (down('S', 'DOWN') ? 1 : 0) - (down('W', 'UP') ? 1 : 0); const d = hypot(dx, dy); this.moving = d > 0; if (d) { dx /= d; dy /= d; this.step_ += dt; } if (dx) this.face = dx > 0 ? 'right' : 'left';
    const c = floor(this.x / TILE), r = floor(this.y / TILE), t = tileAt(c, r), slow = t === ',' ? 0.8 : 1, nx = this.x + dx * SPEED * slow * dt + this.gust(c, r) * 62 * dt, ny = this.y + dy * SPEED * slow * dt; if (!this.solid(nx, this.y)) this.x = nx; if (!this.solid(this.x, ny)) this.y = ny;
    const C = floor(this.x / TILE), R = floor((this.y + 2) / TILE), u = tileAt(C, R), key = `${C},${R}`; if (u === 'x' && !this.loose.has(key)) { this.loose.set(key, this.t); Sfx.play('stone-rise', { rate: 1.8, volume: 0.4 }); }
    const gone = u === AIR || u === '~' || (u === 'x' && this.dropped(key)); this.airFor = gone ? this.airFor + dt : 0; if (this.airFor > 0.07) { this.fall = 0.001; Sfx.play(u === '~' ? 'splash' : 'whoosh', { rate: 0.7 }); return; } if (!gone && '.=_,bsf'.includes(u)) { if (hypot(this.safe.x - this.x, this.safe.y - this.y) > 20 && !this.solid(this.x, this.y) && [[-7, 0], [7, 0], [0, -7], [0, 7]].every(([a, b]) => ![AIR, '~', 'x', 'w'].includes(tileAt(floor((this.x + a) / TILE), floor((this.y + b) / TILE))))) this.safe = { x: this.x, y: this.y }; }
    if (u === '^' && this.spikes(C, R) === 1) this.hit(); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (tileAt(C + a, R + b) === 'j' && this.jet(C + a, R + b) === 1 && hypot((C + a) * TILE + 8 - this.x, (R + b) * TILE + 8 - this.y) < 15) this.hit();
    if (u === '/') { const s = this.sword(R); if (s > 0.8 && s < 0.9) this.hit(); } for (const q of this.rocks) if (q.hop <= 0 && hypot(q.x - this.x, q.y - this.y) < 15) this.hit();
  }
  private dropped(key: string): boolean { const at = this.loose.get(key); return at !== undefined && this.t - at > 0.62 && this.t - at < 3.4; }

  /** Foes, red gates and the way out. */
  private meet(): void {
    FOES.forEach((f) => { if (isDone(f.id) || this.alert || this.say) return; const fx = f.c * TILE + 8, fy = f.r * TILE + 8; if (this.y < fy + 46 && abs(this.x - fx) < 92 && this.y > fy - 60) { this.alert = { id: f.id, at: this.t }; Sfx.play('ability-ready'); Sfx.play('ui-toast'); } });
    SHRINES.forEach((s, i) => { const on = hypot(s.c * TILE + 8 - this.x, s.r * TILE + 8 - this.y) < 30; if (!on) { if (this.rested === s.id) this.rested = ''; return; } if (this.rested === s.id) return; this.rested = s.id; const r = run(), hurt = r.team.some((m) => m.hp < 1), fresh = i > r.shrine; if (fresh) r.shrine = i; if (hurt || fresh) { restTeam(); persist(); Sfx.play('holy-chord'); this.tell('RED GATE', hurt ? 'The five are healed. A lost climb starts from here.' : 'A lost climb starts from here.'); } });
    if (abs(this.x - (GATE.c * TILE + 16)) < 26 && this.y < (GATE.r + 1) * TILE + 12 && !this.leaving) { left = { x: this.x, y: (GATE.r + 3) * TILE }; if (run().cut) this.go(() => this.scene.start('GroveScene', { mode: 'walk' })); else this.go(() => this.scene.start('MountainBattleScene', { id: 'splice' })); }
  }

  update(_t: number, delta: number): void {
    const dt = min(0.05, delta / 1000); this.t += dt; this.shake = max(0, this.shake - dt); if (this.leaving) { this.shut = min(1, this.shut + dt * 1.9); if (this.shut >= 1) { const to = this.leaving; this.leaving = null; this.paint(); to(); this.leaving = null; this.shut = 1.01; return; } } else if (this.shut > 1) return; else this.shut = max(0, this.shut - dt * 1.9);
    const busy = !!this.say || this.menu !== null || !!this.leaving || !!this.alert || this.shut > 0.6;
    if (this.say) { const n = this.say.lines[0].length, was = floor(this.say.at); this.say.at = min(n, this.say.at + dt * 46); if (floor(this.say.at) !== was && floor(this.say.at) % 3 === 0) Sfx.play('ui-type', { volume: 0.4 }); }
    if (this.fall) { this.fall += dt; if (this.fall > 0.55) { this.fall = 0; this.airFor = 0; this.x = this.safe.x; this.y = this.safe.y; this.hit(true); } } else if (!busy) { this.move(dt); this.meet(); } else this.moving = false;
    if (this.menu === null && !this.say) this.stepRocks(dt); for (const [k, at] of this.loose) if (this.t - at > 3.4) this.loose.delete(k);
    if (this.alert && this.t - this.alert.at > 0.75 && !this.say && !this.leaving) { const { id } = this.alert, e = encounter(id); this.tell(e.who.map((w) => nameOf(w).toUpperCase()).join(' & '), e.say, () => { left = { x: this.x, y: this.y }; this.go(() => this.scene.start('MountainBattleScene', { id })); }); }
    const at = [...PLACES].reverse().find((p) => ROWS - 1 - this.y / TILE >= p.from)?.name ?? ''; if (at !== this.place) { this.place = at; this.placeAt = this.t; Music.setIntensity(0.2 + this.h * 0.4); } this.paint();
  }
  private stepRocks(dt: number): void {
    const top = MAP.findIndex((r) => r.includes('v')), end = top + 10; if (abs(this.y / TILE - top - 5) < 14 && this.t > this.rockAt) { this.rockAt = this.t + 0.72; const c = [4, 8, 12, 16][floor(Math.random() * 4)]; this.rocks.push({ x: c * TILE + 8 + (Math.random() - 0.5) * 20, y: top * TILE + 12, hop: 0, v: 84 + Math.random() * 30 }); }
    for (const q of this.rocks) { q.y += q.v * dt; q.hop -= dt; if (q.hop <= 0 && [-8, 8].some((d) => tileAt(floor((q.x + d) / TILE), floor((q.y + 12) / TILE)) === 'o')) { q.hop = 0.55; if (abs(q.y - this.y) < 90) Sfx.play('stone-slam', { volume: 0.25, rate: 1.5 }); } } this.rocks = this.rocks.filter((q) => q.y < end * TILE + 8);
  }

  // ── The picture ──────────────────────────────────────────────────────

  private paint(): void {
    const c = this.screen.pen, { t } = this, jolt = this.shake > 0 ? round(sin(t * 90) * 2) : 0, cx = round(max(0, min(COLS * TILE - PW, this.x - PW / 2))) + jolt, cy = round(max(0, min(ROWS * TILE - PH, this.y - PH * 0.58))), h = height((cy + 80) / TILE), [s0, s1] = skyAt(h); c.globalAlpha = 1;
    for (let i = 0; i < 8; i++) { c.fillStyle = i < 3 ? s0 : i < 5 ? blendHalf(s0, s1) : s1; c.fillRect(0, i * 20, PW, 20); } for (let i = 0; i < 9; i++) { const z = 0.25 + hash(i) * 0.3, w = 34 + floor(hash(i * 3) * 40), x = round(((hash(i * 7) * 400 + t * (4 + z * 14)) % 320) - 70 - cx * z), y = round((((hash(i * 5) * 400 - cy * z) % 200) + 200) % 200) - 20; c.fillStyle = s1; c.fillRect(x, y + 6, w, 7); c.fillRect(x + 6, y + 2, w - 16, 12); c.fillStyle = '#ffffff'; c.fillRect(x + 1, y + 6, w - 3, 4); c.fillRect(x + 7, y + 2, w - 19, 7); c.fillRect(x + 12, y, w * 0.4, 4); }
    const r0 = floor(cy / TILE), r1 = r0 + 11; this.ground(c, cx, cy, r0, r1); c.drawImage(paintMap(), cx, cy, PW, PH, 0, 0, PW, PH); this.things(c, cx, cy, r0, r1); this.me(c, cx, cy); this.above(c, cx, cy, r0, r1, h); this.hud(c, h); blocks(c, this.shut, '#14101c'); this.screen.show();
  }
  /** What lies under the painted map: water, and stone that drops. */
  private ground(c: Pen, cx: number, cy: number, r0: number, r1: number): void {
    for (let r = r0; r <= r1; r++) for (let q = 0; q < COLS; q++) { const k = tileAt(q, r), x = q * TILE - cx, y = r * TILE - cy; if (x < -16 || x > PW) continue; if (k === '~') { const a = floor(this.t * 3); c.fillStyle = '#3a90e0'; c.fillRect(x, y, 16, 16); c.fillStyle = '#6cc0f8'; c.fillRect(x + ((q * 5 + a * 2) % 12), y + 4, 5, 1); c.fillRect(x + ((q * 9 + r * 5 + a * 2) % 11), y + 11, 6, 1); c.fillStyle = '#e0f8ff'; if ((q * 3 + r * 5 + a) % 7 === 0) c.fillRect(x + 6, y + 7, 3, 1); if (tileAt(q, r - 1) !== '~' && tileAt(q, r - 1) !== 'b') { c.fillStyle = '#c8f0ff'; c.fillRect(x, y, 16, 2); } }
      if (k === 'x') { const key = `${q},${r}`, at = this.loose.get(key), age = at === undefined ? -1 : this.t - at; let dy = 0, dx = 0; if (age >= 0 && age <= 0.62) dx = round(sin(this.t * 60)); else if (age > 0.62 && age < 3.4) { dy = (age - 0.62) ** 2 * 400; if (dy > 170) continue; } c.fillStyle = '#6c6478'; c.fillRect(x + dx + 1, y + dy + 13, 14, 5); c.fillStyle = '#c8c0b8'; c.fillRect(x + dx + 1, y + dy + 1, 14, 13); c.fillStyle = '#948c98'; c.fillRect(x + dx + 4, y + dy + 5, 5, 1); c.fillRect(x + dx + 8, y + dy + 6, 1, 5); c.fillRect(x + dx + 1, y + dy + 13, 14, 1); } }
  }
  private things(c: Pen, cx: number, cy: number, r0: number, r1: number): void {
    const { t } = this; for (let r = r0; r <= r1; r++) for (let q = 0; q < COLS; q++) { const k = tileAt(q, r), x = q * TILE - cx, y = r * TILE - cy;
      if (k === '^') { const u = this.spikes(q, r); for (const [a, b] of [[3, 5], [10, 5], [3, 13], [10, 13]]) { c.fillStyle = '#3c3844'; c.fillRect(x + a - 1, y + b, 5, 2); if (u) { const n = u === 1 ? 7 : 2; c.fillStyle = '#e0e4ec'; c.fillRect(x + a, y + b - n, 2, n); c.fillStyle = '#8c90a4'; c.fillRect(x + a + 2, y + b - n + 2, 1, n - 2); } } }
      if (k === 'w') { const g = this.gust(q, r), on = g !== 0, d = floor(r / 2) % 2 ? 1 : -1; c.fillStyle = on ? '#ffffff' : '#98a0b4'; const o = floor(t * (on ? 130 : 14) * d + q * 16) % 48; if ((q + r * 5) % 3 === 0) { c.fillRect(x + ((o + 48) % 48) - 16, y + 5, on ? 12 : 5, 1); c.fillRect(x + ((o + 64) % 48) - 16, y + 11, on ? 8 : 3, 1); } }
      if (k === 'j') { const u = this.jet(q, r); c.fillStyle = '#3a90e0'; c.fillRect(x + 3, y + 5, 10, 7); c.fillStyle = '#1c5ca8'; c.fillRect(x + 5, y + 6, 6, 5); if (u === 0.3) { c.fillStyle = '#e0f8ff'; for (let i = 0; i < 3; i++) c.fillRect(x + 4 + i * 3, y + 5 - (floor(t * 14 + i * 3) % 4), 2, 2); } }
      if (k === '/') { const s = this.sword(r); if (s > 0.5 && s < 0.8) { c.fillStyle = floor(t * 12) % 2 ? '#ff2858' : '#ffffff'; c.fillRect(x, y + 8, 16, 1); } } }
    SHRINES.forEach((s, i) => c.drawImage(torii(run().shrine >= i), s.c * TILE - 10 - cx, s.r * TILE - 16 - cy)); for (const s of SIGNS) c.drawImage(signPost(), s.c * TILE - cx, s.r * TILE - cy); for (const s of CHESTS) c.drawImage(chest(isDone(s.id)), s.c * TILE - cx, s.r * TILE - cy);
    const gx = GATE.c * TILE - 4 - cx, gy = GATE.r * TILE - 18 - cy; if (gy > -60) { c.drawImage(torii(true), 0, 0, 36, 32, gx, gy, 40, 36); }
    for (const f of FOES) { if (isDone(f.id)) continue; const e = encounter(f.id), y = f.r * TILE + 8 - cy; if (y < -30 || y > PH + 30) continue; e.who.forEach((w, i) => { const x = f.c * TILE + 8 + (i - (e.who.length - 1) / 2) * 23 - cx; this.body(c, w, x, y, floor(t * 2 + i) % 2, this.x * 1 < x + cx ? 'left' : 'right'); }); if (this.alert?.id === f.id) { const k = min(1, (t - this.alert.at) * 6), x = f.c * TILE + 2 - cx; box(c, x - 1, y - 34 - round(sin(k * 3.14) * 6), 15, 16, PAPER); text(c, '!', x + 5, y - 30 - round(sin(k * 3.14) * 6), '#e83838', { size: 1 }); } }
  }
  private body(c: Pen, id: string, x: number, y: number, up: number, look: 'left' | 'right'): void { c.fillStyle = 'rgba(20,16,40,.35)'; c.fillRect(round(x) - 7, round(y) + 7, 14, 3); c.drawImage(sprite(this, id, 24, look), round(x) - 13, round(y) - 15 - up); }
  private me(c: Pen, cx: number, cy: number): void {
    const id = lead().id, x = this.x - cx, y = this.y - cy; if (this.fall) { const k = max(0, 1 - this.fall / 0.5), n = max(2, round(26 * k)); c.drawImage(sprite(this, id, 24, this.face), round(x - n / 2), round(y - n / 2 + (1 - k) * 10), n, n); return; }
    if (this.t < this.hurtUntil && floor(this.t * 14) % 2) { if (this.hurtUntil - this.t > 1.1) c.drawImage(flat(sprite(this, id, 24, this.face), '#ffffff'), round(x) - 13, round(y) - 15); return; } this.body(c, id, x, y, this.moving ? floor(this.step_ * 9) % 2 * 2 : floor(this.t * 2) % 2, this.face);
  }
  private above(c: Pen, cx: number, cy: number, r0: number, r1: number, h: number): void {
    const { t } = this; for (const q of this.rocks) { const k = q.hop > 0 ? sin((q.hop / 0.55) * Math.PI) * 15 : 0; c.fillStyle = 'rgba(20,16,40,.4)'; c.fillRect(round(q.x - cx) - 10, round(q.y - cy) + 8, 20, 4); c.drawImage(boulder(floor(q.y / 9) % 4), round(q.x - cx) - 12, round(q.y - cy - k) - 12); }
    for (let r = r0; r <= r1; r++) for (let q = 0; q < COLS; q++) { const k = tileAt(q, r), x = q * TILE - cx, y = r * TILE - cy; if (k === 'j' && this.jet(q, r) === 1) { const a = floor(t * 20) % 2; c.fillStyle = '#3a90e0'; c.fillRect(x + 2, y - 26 + a, 12, 36); c.fillStyle = '#a8e4ff'; c.fillRect(x + 4, y - 28 + a, 8, 37); c.fillStyle = '#ffffff'; c.fillRect(x + 6, y - 30 + a * 2, 3, 38); c.fillRect(x, y - 27 + a * 3, 4, 3); c.fillRect(x + 12, y - 25 - a * 2, 4, 3); } if (k === '/' && tileAt(q - 1, r) !== '/') { const s = this.sword(r); if (s > 0.8 && s < 0.93) { const u = (s - 0.8) / 0.13, w = 6 * TILE, e = round(w * min(1, u * 2.2)), b = round(w * max(0, u * 1.8 - 0.8)); c.fillStyle = '#ff5f98'; c.fillRect(x + b, y + 5, e - b, 7); c.fillStyle = '#ffffff'; c.fillRect(x + b, y + 7, e - b, 3); } } }
    if (h > 0.5) for (let i = 0; i < (h - 0.5) * 70; i++) { const x = ((hash(i) * 300 - t * (14 + hash(i * 3) * 16) - cx * 0.6) % 260 + 260) % 260 - 10, y = ((hash(i * 7) * 200 + t * (12 + hash(i * 5) * 12) - cy * 0.8) % 180 + 180) % 180 - 10; c.fillStyle = i % 3 ? '#ffc8dc' : '#ffffff'; c.fillRect(round(x), round(y), floor(t * 3 + i) % 2 ? 2 : 1, floor(t * 3 + i) % 2 ? 1 : 2); }
  }
  private hud(c: Pen, h: number): void {
    const r = run(), skin = h > 0.62 ? PINK_PAPER : PAPER, { t } = this; box(c, 2, 2, 78, 21, skin); r.team.forEach((m, i) => { const x = 6 + i * 14.6, on = i === r.lead; c.globalAlpha = m.hp > 0 ? 1 : 0.28; c.drawImage(sprite(this, m.id, 12), round(x) - 1, 4 - (on ? floor(t * 3) % 2 : 0)); c.globalAlpha = 1; c.fillStyle = '#27313b'; c.fillRect(round(x), 18, 12, 2); c.fillStyle = m.hp > 0.5 ? '#58d868' : m.hp > 0.2 ? '#f0b830' : '#e84848'; c.fillRect(round(x), 18, Math.ceil(12 * m.hp), 2); });
    const m = `${floor(h * 1480 + 320)}M`; box(c, PW - 40, 2, 38, 14, skin); text(c, m, PW - 6, 6, skin.ink, { align: 'right' }); if (r.bag.length) { box(c, PW - 40, 17, 38, 14, skin); c.fillStyle = skin.ink; c.fillRect(PW - 33, 20, 3, 2); c.fillStyle = '#ff6a8a'; c.fillRect(PW - 35, 22, 7, 6); text(c, `x${r.bag.length}`, PW - 6, 21, skin.ink, { align: 'right' }); }
    const pk = t - this.placeAt; if (pk < 2.6 && this.place && !this.say) { const k = min(1, pk * 4, (2.6 - pk) * 4), w = this.place.length * 6 + 20; box(c, round(PW / 2 - w / 2), round(-18 + 48 * k), w, 17, skin); text(c, this.place, PW / 2, round(-12 + 48 * k), skin.ink, { align: 'center' }); }
    const s = this.say; if (s) { box(c, 4, PH - 46, PW - 8, 42, skin); if (s.who) { box(c, 8, PH - 56, s.who.length * 6 + 11, 15, skin); text(c, s.who, 14, PH - 52, skin.ink); } const shown = wrap(s.lines[0], PW - 28); let n = floor(s.at); shown.slice(0, 3).forEach((l, i) => { text(c, l.slice(0, max(0, n)), 12, PH - 37 + i * 11, skin.ink); n -= l.length + 1; }); if (s.at >= s.lines[0].length && floor(t * 3) % 2) { c.fillStyle = skin.ink; for (let i = 0; i < 3; i++) c.fillRect(PW - 17 + i, PH - 13 + i, 5 - i * 2, 1); } }
    if (this.menu !== null) { box(c, 48, 42, 144, 66, NIGHT); ['KEEP CLIMBING', 'LEAVE FOR NOW', 'START OVER'].forEach((l, i) => text(c, l, 72, 56 + i * 16, i === this.menu ? NIGHT.ink : NIGHT.dim)); cursor(c, 60, 56 + this.menu * 16, t, NIGHT.line); text(c, this.menu === 1 ? 'You return to the last red gate.' : this.menu === 2 ? 'Pick five again, from the foot.' : 'Keys 1-5 change who leads.', PW / 2, 114, '#ffffff', { align: 'center', shadow: '#14101c' }); }
  }
}
const blendHalf = (a: string, b: string): string => `#${[1, 3, 5].map((i) => round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('')}`;
