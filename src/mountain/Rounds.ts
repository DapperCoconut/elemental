import Phaser from 'phaser';
import { Sfx } from '../audio';
import type { SecretApi, SecretBoss, SecretReturn } from '../boss/secret/SecretBoss';
import { battle, type Battle, type Turn } from './Battle';
import { BLADES } from './Blades';
import { Cutter } from './CutFx';
import { Field, ROOM, TAU, clamp, cos, hypot, min, random, sin, type G } from './Field';
import { paintPlateau, show, still } from './Paint';
import { Rig } from './Rig';
import { lead, persist } from './Run';
import { Petals, drawSplice } from './SpliceArt';

/**
 * One turn of a mountain battle, played for real: a plateau in the clouds, the foes standing on it, and the player with their
 * whole kit. In a foe's turn that foe is the arena's own opponent, with its real kit and its bot, and the player can only keep
 * out of the way; in the player's, the one they picked stands dazed in the open and nobody throws anything. Whoever is not in
 * the turn looks on. Splice is the exception: his moves are his own (`Blades`). The small screen gives the order
 * (`Battle.order`), reads what came of it, and starts a new arena for the next turn.
 */
interface Stand { id: string; rig: Rig | null; x: number; y: number; hx: number; hy: number; a: number; out: number; struck: number; cast: number }

export class Rounds implements SecretBoss {
  readonly f: Field; private b: Battle; private turn: Turn | null = null; private t = 0; private clock = 0; private stands: Stand[] = [];
  private low: G; private high: G; private hud: G; private air: Petals | null = null; private cutter: Cutter; private bits: Phaser.GameObjects.GameObject[] = [];
  private nextAt = 0; private turnOf = 0; private ending = -1; private goal = { x: 480, y: 250 }; private closing = false; 
  private onHurt = (n: number): void => { const s = this.chosen; if (n > 0 && s) s.struck = this.clock; }; private onDown = (): void => this.down();

  constructor(private api: SecretApi) {
    this.b = battle()!; const { scene, npc, player } = api, h = this.b?.enc.h ?? 0, k = 1.5, key = `mountain-plateau-${Math.round(h * 100)}`; this.f = new Field(scene, () => api.player);
    this.bits.push(show(scene, still(scene, key, 960, 640, k, (c) => paintPlateau(c, h, 11 + Math.round(h * 90))), 0, 0, k, -50)); scene.events.once('shutdown', () => { const { textures } = scene.game; if (textures.exists(key)) textures.remove(key); });
    const layer = (d: number): G => { const g = scene.add.graphics().setDepth(d); this.bits.push(g); return g; }; this.low = layer(2); this.high = layer(8); this.hud = layer(18); this.cutter = new Cutter(scene); if (h > 0.5) this.air = new Petals(h > 0.9 ? 44 : 22);
    const n = this.b?.foes.length ?? 0; this.b?.foes.forEach((q, i) => { const hx = 480 + (i - (n - 1) / 2) * 220, hy = n > 1 && i % 2 ? 150 : 126; this.stands.push({ id: q.id, rig: q.id === 'splice' ? null : new Rig(scene, q.id), x: hx, y: hy, hx, hy, a: Math.PI / 2, out: 0, struck: -9, cast: -9 }); });
    npc.isInvincible = true; npc.hideHealthBar(); const body = npc.body as Phaser.Physics.Arcade.Body; body.enable = true;
    if (this.boss) { npc.setAlpha(0); npc.forceInvisible = true; npc.setVisible(false); body.setCollideWorldBounds(false); body.setImmovable(true); body.moves = false; body.setCircle(32, npc.width / 2 - 32, npc.height / 2 - 32); } const mine = this.stands[this.last = Math.max(0, this.b?.foes.findIndex((q) => q.id === api.element.id) ?? 0)]; body.reset(mine?.x ?? 480, mine?.y ?? 130);
    const foe = this.b?.foes[this.last]; if (foe) { npc.setMaxHp(foe.max); npc.hp = foe.hp; }
    npc.on('damaged', this.onHurt); npc.on('defeated', this.onDown);
    const me = lead(); player.hp = Math.max(1, Math.round(player.maxHp * me.hp)); player.ultCharge = me.ult; (player.body as Phaser.Physics.Arcade.Body).reset(480, 430); if (this.b) { this.b.ready = true; this.b.over = null; }
  }

  /** Splice's battle: his body is drawn here, and his attacks are too. */
  private get boss(): boolean { return this.b?.enc.id === 'splice'; }
  private last = 0; private toll = 1; private hadHp = 0;
  /** The foe whose turn it is, when it fights for itself. */
  private get acting(): Stand | null { return !this.boss && this.turn?.kind === 'dodge' ? this.stands[this.turn.foe] : null; }
  private get chosen(): Stand | null { return this.turn?.kind === 'attack' ? this.stands[this.turn.foe] : null; }

  private take(o: Turn): void {
    const { api, f } = this, { player, npc } = api; this.turn = o; this.last = o.foe; this.b.order = null; this.b.over = null; this.t = 0; this.ending = -1; f.clear(); f.truce = false; f.spare(0.5); this.nextAt = 0.9; this.turnOf = 0; f.hits = 0; f.lost = 0;
    const q = this.b.foes[o.foe]; npc.setMaxHp(q.max); npc.hp = q.hp; npc.devotionFaith = q.faith;
    if (o.kind === 'dodge') {
      f.bite = this.boss && o.guard ? 0.5 : 1; npc.isInvincible = true; if (this.boss) return; const { h } = this.b.enc; this.toll = (0.36 + h * 0.22) * (o.guard ? 0.5 : 1); this.hadHp = player.hp;
      // High up they have their ultimate ready, every other time it is their turn.
      const ult = npc.element.abilities.find((a) => a.displayKey === 'Q'); npc.ultCharge = ult && h > 0.5 && Math.floor(this.b.round / this.b.foes.length) % 2 ? npc.ultCost(ult) : 0; return;
    }
    f.bite = 1; npc.isInvincible = false; npc.incomingDamageMultiplier = o.mult; player.isInvincible = true; this.goal = { x: 480, y: 260 };
    player.element.abilities.forEach((a, i) => { if (i < 4) player.resetCooldown(a.id); });
  }
  /** Splice's next move, from a set order that carries on from turn to turn. */
  private next(): void {
    const s = this.stands[0], q = this.b.foes[0], far = 1 - q.hp / q.max, order = ['rows', 'stars', 'ring', 'cuts', 'rows', 'halves', 'tunnel', 'roar'], id = order[(this.b.round * 2 + this.turnOf++) % order.length], a = BLADES.find((b) => b.id === id)!; s.cast = this.clock; a.cast(this.f, s, 0.2 + far * 0.55); this.nextAt = this.t + a.sec + 0.35;
  }
  private down(): void {
    const s = this.chosen; if (!s || this.turn?.kind !== 'attack' || this.ending >= 0) return; const { npc } = this.api; npc.hp = 1; npc.isInvincible = true; this.b.foes[this.turn.foe].hp = 0; this.ending = this.t + 1.1; s.out = 0.001;
    this.f.burst(s.x, s.y, 26, 330, 0xffffff, 7, 0.8); this.f.burst(s.x, s.y, 18, 220, 0xffd060, 6, 0.9); this.f.shake(260, 0.01); Sfx.play('death-npc');
  }
  private endTurn(): void {
    const { player, npc } = this.api, me = lead(); if (this.turn?.kind === 'attack') { const q = this.b.foes[this.turn.foe]; if (q.hp > 0) q.hp = Math.max(1, npc.hp); q.faith = npc.devotionFaith; } else this.b.round++;
    me.hp = clamp(player.hp / player.maxHp, 0.001, 1); me.ult = player.ultCharge; persist(); npc.isInvincible = true; npc.incomingDamageMultiplier = 1; this.turn = null; this.f.clear(); this.b.over = 'done';
  }

  update(_time: number, delta: number): void {
    if (this.closing || !this.b) return; const dt = min(0.05, delta / 1000), { player, npc } = this.api, { f } = this; this.clock += dt;
    if (!this.turn && this.b.order) this.take(this.b.order); const o = this.turn; if (o) this.t += dt;
    player.isInvincible = o?.kind !== 'dodge';
    if (o?.kind === 'dodge') { player.applyDisarm(300); if (!this.boss) player.gauntletDamageTakenMult = this.toll * (this.hadHp - player.hp > player.maxHp * 0.4 ? 0.35 : 1); /* One bad turn is not the end of a full bar. */ const sec = this.len(o); if (this.t < sec) { if (this.boss && this.t >= this.nextAt) this.next(); } else if (!this.boss || !f.busy || this.t > sec + 2.6) { f.truce = true; this.ending = this.ending < 0 ? this.t + 0.45 : this.ending; } if (this.ending >= 0 && this.t >= this.ending) this.endTurn(); }
    if (o?.kind === 'attack') { const s = this.chosen!; if (!s.out) { const d = hypot(this.goal.x - s.x, this.goal.y - s.y); if (d < 8) this.goal = { x: 250 + random() * 460, y: 150 + random() * 250 }; else { const v = (this.t < 0.6 ? 260 : 46) * dt; s.x += ((this.goal.x - s.x) / d) * min(d, v); s.y += ((this.goal.y - s.y) / d) * min(d, v); } } npc.applyDisarm(300); if (this.ending < 0 && this.t >= o.sec) this.ending = this.t; if (this.ending >= 0 && this.t >= this.ending) this.endTurn(); }
    f.step(dt); this.cutter.set(f.cuts, { ghost: f.cuts.length ? 3 : 0, edge: [1, 0.55, 0.75] }); this.air?.step(dt);
    for (const s of this.stands) { if (s.out) { s.out = min(1, s.out + dt * 1.3); continue; } if (s !== this.chosen && s !== this.acting) { s.x += (s.hx - s.x) * 4 * dt; s.y += (s.hy - s.y) * 4 * dt; } }
    // Their own turn is the bot's: this only watches where it goes. In the player's, and in none, the body is put where it stands.
    const s = this.chosen, own = this.acting; if (own) { own.x = npc.x; own.y = npc.y; } else { const at = s && !s.out ? s : this.boss ? { x: 480, y: -400 } : this.stands[this.last]; (npc.body as Phaser.Physics.Arcade.Body | null)?.reset(at.x, at.y); } if (this.boss && npc.scaleX !== 1) npc.setScale(1); if (!this.boss && s?.out) npc.setAlpha(1 - s.out);
    this.paint(dt);
  }
  private len(o: Turn): number { return o.kind === 'attack' ? o.sec : 8 + this.b.enc.h * 2 - (o.short ? 4 : 0); }

  private paint(dt: number): void {
    const { f, low, high, hud } = this, { player } = this.api; low.clear(); high.clear(); hud.clear(); const pick_ = this.chosen;
    this.stands.forEach((s, i) => {
      const gone = this.b.foes[i].hp <= 0 && !s.out; if (gone) { s.rig?.place(-500, -500, 0, 0, 0); return; }
      if (!this.boss && i === this.last) { s.rig?.place(-500, -500, 0, 0, 0); if (s === pick_ && !s.out) this.daze(s, i); return; } const aside = this.boss || (pick_ && pick_ === s) ? 1 : 0.45, al = (s.out ? 1 - s.out : 1) * aside, want = Math.atan2(player.y - s.y, player.x - s.x), bob = sin(this.clock * 2.2 + i) * 3, hit = this.clock - s.struck < 0.09; s.a = want;
      low.fillStyle(0x0c2420, 0.28 * al); low.fillEllipse(s.x, s.y + 32, 58, 16);
      if (s.rig) { if (s.out < 1) s.rig.place(s.x + (hit ? (random() - 0.5) * 7 : 0), s.y + bob - s.out * 20, want, dt, al, hit); else s.rig.place(-500, -500, 0, 0, 0); }
      else drawSplice(high, { x: s.x, y: s.y, a: want, t: this.clock, hold: s === pick_ ? 'kneel' : this.clock - s.cast < 0.7 ? 'cast' : 'guard', k: clamp((this.clock - s.cast) / 0.5, 0, 1), alpha: al, flat: hit ? 0xffffff : undefined });
      if (s === pick_ && !s.out) this.daze(s, i);
    });
    f.draw(low, high); this.air?.draw(high, 0.9);
    // How much of the turn is left, along the near edge of the plateau.
    const o = this.turn; if (o) { const k = clamp(1 - this.t / this.len(o), 0, 1), w = 360, x = 480 - w / 2, y = ROOM.b + 4, c = o.kind === 'attack' ? 0xffd84a : 0xff4a68; hud.fillStyle(0x10141c, 0.8); hud.fillRect(x - 4, y - 4, w + 8, 14); hud.fillStyle(c, 1); hud.fillRect(x, y, w * k, 6); hud.fillStyle(0xffffff, 0.5); hud.fillRect(x, y, w * k, 2); }
  }

  /** Stars round the head of the one who is open, and what they have left. */
  private daze(s: Stand, i: number): void { const { high, hud } = this; for (let j = 0; j < 4; j++) { const a = this.clock * 3.4 + (j / 4) * TAU; high.fillStyle(j % 2 ? 0xffffff : 0xffd84a, 1); const x = s.x + cos(a) * 30, y = s.y - 48 + sin(a) * 9, r = 5 + sin(a) * 1.6; high.fillPoints([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((p) => { const b = (p / 10) * TAU - Math.PI / 2, d = p % 2 ? r * 0.45 : r; return new Phaser.Math.Vector2(x + cos(b) * d, y + sin(b) * d); }), true); } const q = this.b.foes[i], w = 92, k = clamp(this.api.npc.hp / q.max, 0, 1); hud.fillStyle(0x10141c, 0.85); hud.fillRect(s.x - w / 2 - 3, s.y + 46, w + 6, 12); hud.fillStyle(k > 0.5 ? 0x58d868 : k > 0.2 ? 0xf0b830 : 0xe84848, 1); hud.fillRect(s.x - w / 2, s.y + 49, w * k, 6); }
  /** Taken by the small screen, which has somebody else to send in or ends the climb. */
  playerFell(): boolean { if (!this.turn) { this.api.player.hp = 1; return true; } const me = lead(); me.hp = 0; me.ult = 0; if (this.turn?.kind === 'attack') { const q = this.b.foes[this.turn.foe]; q.hp = Math.max(1, this.api.npc.hp); } persist(); this.f.truce = true; this.f.clear(); this.turn = null; this.b.over = 'fell'; this.b.ready = false; return true; }
  close(): void { if (this.closing) return; this.closing = true; this.cutter.close(); for (const s of this.stands) s.rig?.destroy(); this.api.npc.off('damaged', this.onHurt); this.api.npc.off('defeated', this.onDown); if (this.b) this.b.ready = false; }
  npcFights(): boolean { return !!this.acting && this.t > 0.35 && this.ending < 0; }
  owns(): boolean { return false; }
  holdsPlayer(): boolean { return !this.turn; }
  speedMult(): number { return 1; }
  /** The mountain is never settled through the arena: the small screen does that. */
  finish(): Omit<SecretReturn, 'id' | 'won'> { return {}; }
}
