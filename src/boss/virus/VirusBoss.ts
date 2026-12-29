import Phaser from 'phaser';
import { Sfx } from '../../audio';
import * as PlayerData from '../../data/PlayerData';
import type { CastContext } from '../../elements/Ability';
import type { Fighter } from '../../entities/Fighter';
import { giveCrate } from '../../potions/PotionSave';
import { FONT_DISPLAY, FONT_UI } from '../../ui';
import type { SecretApi, SecretBoss, SecretReturn } from '../secret/SecretBoss';
import { hash } from '../venom/VenomShapes';
import { VirusBody, drawPatched, drawRoom, drawTear, missing, paintRoom, type Pose } from './VirusArt';
import { ATTACKS, PAIRS, attackOf, shuffled } from './VirusAttacks';
import { CYAN, FLOOR, GREEN, PINK, VirusField, clamp, cos, floor, hypot, random, sin, torn, type G } from './VirusField';
import type { Loan, LoanHands } from './VirusLoans';
import { has, mark } from './VirusSave';
import { KEY_OF, abilityId, dataFor, forget, lend, onCast, roll, takeCarry, type Carry } from './VirusSwap';

/**
 * The Virus. It throws other elements' attacks, broken (`VirusAttacks`), in a room nobody finished (`VirusArt`). At half
 * health it crashes the arena, which starts again with your element gone and five loans in its place (`VirusSwap`,
 * `VirusLoans`), and the second half is fought with those. Loose things and what they do: `VirusField`.
 */
const HP = 1300, HP_LOAN = 1700, INTRO = 2400, CRASH = 3300, DYING = 2800, HANG = 2700;
type Mode = 'intro' | 'fight' | 'hung' | 'crash' | 'brief' | 'dying' | 'done';

export class VirusBoss implements SecretBoss {
  readonly f: VirusField;
  mode: Mode = 'intro'; private modeAt = 0; readonly carry: Carry | null;
  private low!: G; private high!: G; private room!: G; private tear!: G; private bar!: G; private you: G | null = null; private body!: VirusBody; private bits: Phaser.GameObjects.GameObject[] = []; private card: Phaser.GameObjects.Container | null = null; private cardArt: G | null = null; private cover!: Phaser.GameObjects.Rectangle; private name!: Phaser.GameObjects.Text;
  private bag: string[] = []; private nextAt = 0; private count = 0; private jumpAt = 0; private to: { x: number; y: number } | null = null; private charge = 0; private hurtAt = -999; private closing = false; private leaving = false;
  // Your half of the second half.
  private past: LoanHands['past'] = []; private rush: { a: number; v: number; until: number } | null = null; private guardUntil = 0; private threwAt = -999; private stepK = 0; private was = { x: 0, y: 0 }; private ready = false;
  readonly cast: Record<string, number> = {};
  private onHurt = (n: number): void => { if (n > 0) this.hurtAt = this.f.now; }; private onDown = (): void => this.down();

  constructor(private api: SecretApi) {
    this.f = new VirusField(api); this.carry = takeCarry(api.player.element.id);
    const { scene, npc, player } = api, layer = (d: number): G => { const g = scene.add.graphics().setDepth(d); this.bits.push(g); return g; };
    const floorG = layer(-50); this.bits.push(...paintRoom(scene, floorG)); this.room = layer(-40); this.low = layer(2); this.body = new VirusBody(scene); this.high = layer(8); this.tear = layer(18); this.bar = layer(25);
    this.name = scene.add.text(230, 541, 'VIRUS', { fontFamily: FONT_DISPLAY, fontSize: '13px', color: '#c8ffdc', stroke: '#04080a', strokeThickness: 4 }).setOrigin(0, 0.5).setDepth(26); this.cover = scene.add.rectangle(480, 320, 960, 640, 0x000000).setDepth(60).setAlpha(this.carry ? 1 : 0); this.bits.push(this.name, this.cover);
    npc.setMaxHp(this.carry ? HP_LOAN : HP); npc.isInvincible = true; npc.setAlpha(0); npc.forceInvisible = true; npc.hideHealthBar(); npc.setVisible(false);
    const b = npc.body as Phaser.Physics.Arcade.Body; b.enable = true; b.setCollideWorldBounds(false); b.setImmovable(true); b.moves = false; b.setCircle(38, npc.width / 2 - 38, npc.height / 2 - 38); b.reset(this.f.bx, this.f.by);
    npc.on('damaged', this.onHurt); npc.on('defeated', this.onDown);
    if (this.carry) { this.you = layer(5); player.forceInvisible = true; player.setAlpha(0); player.hp = Math.max(1, Math.round(player.maxHp * Math.max(0.5, this.carry.hp))); onCast((l) => this.perform(l)); this.mode = 'brief'; this.brief(this.carry.loans); }
    else Sfx.play('error-popup', { rate: 0.6 });
  }
  private get age(): number { return this.f.now - this.modeAt; }
  private set(m: Mode): void { this.mode = m; this.modeAt = this.f.now; }
  /** 0 to 1 over the whole fight. */
  private get far(): number { const k = 1 - this.api.npc.hp / this.api.npc.maxHp; return this.carry ? 0.5 + k * 0.5 : k * 0.5; }

  // ── The Virus ────────────────────────────────────────────────────────

  private fight(dt: number): void {
    const { f } = this;
    if (this.to) { const d = hypot(this.to.x - f.bx, this.to.y - f.by), v = 62 * dt; if (d < v) this.to = null; else { f.bx += ((this.to.x - f.bx) / d) * v; f.by += ((this.to.y - f.by) / d) * v; } }
    if (f.now > this.jumpAt) { this.jumpAt = f.now + 4200 - this.far * 900 + random() * 900; this.jump(); }
    if (f.now < this.nextAt) { this.charge = clamp(1 - (this.nextAt - f.now) / 450, 0, 1); return; }
    this.charge = 0;
    // Every so often it stops responding. That is when to get close.
    if (this.count >= 5) { this.count = 0; this.set('hung'); f.sound('glitch', f.bx, { rate: 0.5 }); return; }
    this.count++; const h = this.far, id = this.draw(), pair = h > 0.27 && random() < 0.25 + h * 0.4 ? PAIRS.filter((p) => p.includes(id)).map((p) => p[0] === id ? p[1] : p[0]).find((q) => !this.bag.slice(-3).includes(q)) : undefined, a = attackOf(id);
    a.cast(f, h); if (pair) f.after(700, () => attackOf(pair).cast(f, h * 0.7)); f.sound('glitch', f.bx, { rate: 1.3, volume: 0.6 });
    this.nextAt = f.now + a.ms + 750 - h * 420 + (pair ? 900 : 0); this.name.setText(`VIRUS   ${a.from.toUpperCase()}.EXE${pair ? ` + ${attackOf(pair).from.toUpperCase()}.EXE` : ''}`);
  }
  private draw(): string { if (!this.bag.length) this.bag = shuffled(ATTACKS.map((a) => a.id)); return this.bag.pop()!; }
  /** Out of one place and into another, not on top of anybody. */
  private jump(): void {
    const { f } = this; let q = f.inside(480, 220, 90); for (let i = 0; i < 12; i++) { q = { x: FLOOR.l + 90 + random() * (FLOOR.r - FLOOR.l - 180), y: FLOOR.t + 90 + random() * (FLOOR.b - FLOOR.t - 190) }; const d = hypot(q.x - f.p.x, q.y - f.p.y); if (d > 170 && d < 420) break; }
    f.spark(f.bx, f.by, 80, CYAN); f.bx = q.x; f.by = q.y; f.spark(q.x, q.y, 80, PINK); f.sound('blink', q.x, { rate: 0.6 }); this.to = f.inside(q.x + (random() - 0.5) * 240, q.y + (random() - 0.5) * 160, 90);
  }
  private down(): void {
    if (this.mode === 'crash' || this.mode === 'dying' || this.mode === 'done') return;
    const { f, api } = this; api.npc.isInvincible = true; api.npc.hp = 1; f.truce = true; f.clear(); this.to = null; this.charge = 0; f.shake(700, 0.014); Sfx.play('boss-phase'); api.player.isInvincible = true; this.set(this.carry ? 'dying' : 'crash');
  }
  /** Half health: it tears at you, the picture goes, and the arena starts again without your element. */
  private crash(): void {
    const { f, api } = this, k = clamp(this.age / CRASH, 0, 1), { scene, player } = api;
    if (floor(this.age / 260) !== floor((this.age - 17) / 260)) { f.sound('glitch', 480, { rate: 0.5 + k, volume: 0.5 + k * 0.6 }); f.spark(player.x + (random() - 0.5) * 60, player.y + (random() - 0.5) * 60, 40, [CYAN, PINK, GREEN][floor(random() * 3)]); }
    this.cover.setAlpha(k > 0.9 ? 1 : 0); if (k < 1 || this.leaving) return;
    this.leaving = true; const run = (scene as unknown as { secretRun: Parameters<typeof dataFor>[0] }).secretRun;
    lend({ loans: roll(), hp: player.hp / player.maxHp, color: api.player.element.color, was: api.player.element.name }); this.closing = true; scene.scene.start('ArenaScene', dataFor(run));
  }

  // ── What you have left ───────────────────────────────────────────────

  private brief(loans: Loan[]): void {
    const { scene } = this.api, c = this.card = scene.add.container(0, 0).setDepth(62), bg = scene.add.graphics(), art = this.cardArt = scene.add.graphics(); c.add([bg, art]); this.bits.push(c);
    bg.fillStyle(0x05070a, 0.93); bg.fillRect(180, 62, 600, 460); bg.lineStyle(3, GREEN, 1); bg.strokeRect(180, 62, 600, 460); bg.fillStyle(GREEN, 1); bg.fillRect(180, 62, 600, 40); missing(bg, 744, 66, 32, 32, 8);
    const t = (x: number, y: number, s: string, size: number, col: string, font = FONT_UI, w = 0): void => { c.add(scene.add.text(x, y, s, { fontFamily: font, fontSize: `${size}px`, color: col, wordWrap: w ? { width: w } : undefined }).setOrigin(0, 0.5)); };
    t(196, 82, `${this.carry!.was.toUpperCase()} WAS DELETED. YOU HAVE THESE INSTEAD.`, 16, '#04140a', FONT_DISPLAY);
    loans.forEach((l, i) => { const y = 142 + i * 68; bg.fillStyle(0x101a18, 1); bg.fillRect(194, y - 30, 572, 60); bg.fillStyle(0x1e3a2c, 1); bg.fillRect(194, y - 30, 62, 60); t(268, y - 12, `${KEY_OF[l.slot].toUpperCase()}   ${l.name}`, 16, '#c8ffdc', FONT_DISPLAY); t(268, y + 13, l.text, 13, '#b8c4c0', FONT_UI, 490); });
    t(196, 497, 'Click to go on.', 14, '#7affa8');
  }
  private briefing(): void {
    const { f, api } = this; this.cover.setAlpha(clamp(1 - this.age / 500, 0, 1)); api.player.isInvincible = true; this.cardArt!.clear(); this.carry!.loans.forEach((l, i) => torn(f.t + i, 2, (dx, c) => l.icon(this.cardArt!, 225 + dx, 142 + i * 68, f.t, c)));
    const p = api.scene.input.activePointer; if (this.age > 700 && (p.isDown || this.age > 14000)) { this.card!.destroy(); this.card = null; this.cardArt = null; api.player.isInvincible = false; this.start(); }
  }
  private start(): void { const { f, api } = this; f.truce = false; api.npc.isInvincible = false; this.nextAt = f.now + 1100; this.jumpAt = f.now + 3000; this.set('fight'); f.sound('roar', f.bx, { rate: 0.6 }); f.shake(400, 0.01); }

  private hands(): LoanHands {
    const { f, api } = this, p = api.scene.input.activePointer, { player } = api;
    return { f, a: Math.atan2(p.worldY - player.y, p.worldX - player.x), tx: p.worldX, ty: p.worldY, past: this.past, color: this.carry!.color, put: (x, y) => (player.body as Phaser.Physics.Arcade.Body).reset(x, y), dash: (a, v, ms) => { this.rush = { a, v, until: f.now + ms }; }, guard: (n, ms) => { player.shieldHp = Math.max(player.shieldHp, n); this.guardUntil = f.now + ms; } };
  }
  private perform(l: Loan): void { this.cast[l.id] = (this.cast[l.id] ?? 0) + 1; this.threwAt = this.f.now; l.cast(this.hands()); }
  private borrowed(dt: number): void {
    const { f, api } = this, { player, keys } = api, p = api.scene.input.activePointer; if (!player.active || player.hp <= 0) return;
    this.past.push({ x: player.x, y: player.y, hp: player.hp, at: f.now }); while (this.past.length && this.past[0].at < f.now - 3000) this.past.shift();
    if (this.rush) { if (f.now > this.rush.until) { this.rush = null; player.isInvincible = false; } else { player.isInvincible = true; const q = f.inside(player.x + cos(this.rush.a) * this.rush.v * dt, player.y + sin(this.rush.a) * this.rush.v * dt, 14); (player.body as Phaser.Physics.Arcade.Body).reset(q.x, q.y); } }
    if (this.guardUntil && f.now > this.guardUntil) { this.guardUntil = 0; player.shieldHp = 0; }
    if (this.mode !== 'fight' && this.mode !== 'hung') return;
    if (!p.isDown) this.ready = true;
    const ctx = { targetX: p.worldX, targetY: p.worldY } as CastContext, held: Record<string, boolean> = { click: p.isDown && this.ready, e: keys.e.isDown, r: keys.r.isDown, f: keys.f.isDown, q: keys.q.isDown };
    for (const l of this.carry!.loans) if (held[l.slot]) player.castAbility(abilityId(l), ctx);
  }

  // ── Every frame ──────────────────────────────────────────────────────

  update(_time: number, delta: number): void {
    if (this.mode === 'done' || !this.low.active) return;
    const { f, api } = this, dt = Math.min(0.05, delta / 1000), { npc, player } = api;
    if (!player.active || player.hp <= 0 || api.gameEnded()) f.truce = true;
    f.step(dt); const stopped = f.frozen;
    npc.incomingDamageMultiplier = this.mode === 'hung' ? 1.3 : 1;
    switch (this.mode) {
      case 'intro': if (this.age > INTRO) this.start(); break;
      case 'fight': if (!stopped && !f.truce) this.fight(dt); else if (stopped) { this.nextAt += dt * 1000; this.jumpAt += dt * 1000; } break;
      case 'hung': if (this.age > HANG) { this.set('fight'); this.nextAt = f.now + 500; this.jumpAt = f.now + 600; } break;
      case 'crash': this.crash(); break;
      case 'brief': this.briefing(); break;
      case 'dying': if (floor(this.age / 170) !== floor((this.age - dt * 1000) / 170)) { f.spark(f.bx + (random() - 0.5) * 90, f.by + (random() - 0.5) * 110, 60, [CYAN, PINK, GREEN][floor(random() * 3)]); f.sound('glitch', f.bx, { rate: 0.4 + random() }); } if (this.age > DYING) { this.set('done'); this.body.show(false); api.victory(); return; } break;
    }
    if (this.carry) this.borrowed(dt);
    (npc.body as Phaser.Physics.Arcade.Body | null)?.reset(f.bx, f.by); if (npc.scaleX !== 1) npc.setScale(1);
    this.paint(dt);
  }
  private paint(dt: number): void {
    const { f, api } = this, { player, npc } = api, t = f.t, hurt = clamp(1 - (f.now - this.hurtAt) / 160, 0, 1), far = this.far;
    for (const g of [this.low, this.high, this.room, this.tear, this.bar]) g.clear();
    drawRoom(this.room, t, far); f.draw(this.low, this.high);
    const grow = this.mode === 'intro' ? clamp(this.age / 1500, 0, 1) : 1, pose: Pose = { t: f.frozen ? this.frozeT ??= t : (this.frozeT = null, t), a: f.aim(), charge: this.mode === 'crash' ? 1 : this.charge, hurt, hung: this.mode === 'hung' || f.frozen ? 1 : 0, sick: far, gone: this.mode === 'dying' ? clamp(this.age / DYING, 0, 1) : 1 - grow, reach: this.mode === 'crash' ? 1 : 0 };
    this.room.fillStyle(0x000000, 0.35); this.room.fillEllipse(f.bx, f.by + 78, 92 * grow, 24 * grow); this.body.draw(f.bx, f.by, pose);
    if (this.mode === 'crash') { const k = clamp(this.age / CRASH, 0, 1); for (let i = 0; i < 9; i++) { const u = (t * 1.3 + i / 9) % 1, s = 14 * (1 - u * 0.5), x = player.x + (f.bx - player.x) * u + sin(t * 9 + i) * 10, y = player.y + (f.by - player.y) * u + cos(t * 7 + i * 2) * 10; torn(t + i, 4, (dx, c) => { this.high.fillStyle(c(api.player.element.color), 0.9); this.high.fillRect(x - s / 2 + dx, y - s / 2, s, s); }); } drawTear(this.tear, t, k); }
    else drawTear(this.tear, t, this.mode === 'brief' ? clamp(1 - this.age / 900, 0, 1) : Math.max(hurt * 0.14, this.mode === 'dying' ? 0.3 : 0));
    if (this.you && player.active) {
      const moved = hypot(player.x - this.was.x, player.y - this.was.y) / Math.max(dt, 0.001); this.was = { x: player.x, y: player.y }; this.stepK += (clamp(moved / 160, 0, 1) - this.stepK) * Math.min(1, dt * 12); const p = api.scene.input.activePointer; if (player.alpha !== 0) player.setAlpha(0);
      this.you.clear(); drawPatched(this.you, player.x, player.y, 17, Math.atan2(p.worldY - player.y, p.worldX - player.x), this.carry!.color, t, this.stepK, clamp(1 - (f.now - this.threwAt) / 180, 0, 1)); if (player.shieldHp > 0) { torn(t, 3, (dx, c) => { this.you!.lineStyle(3, c(0xc08aff), 0.9); this.you!.strokeRect(player.x - 25 + dx, player.y - 25, 50, 50); }); this.you.fillStyle(0xc08aff, 0.16); this.you.fillRect(player.x - 25, player.y - 25, 50, 50); }
    }
    // Its health: one bar for each half, and the second is a blank until it is yours to see.
    const show = this.mode !== 'intro' || this.age > 900, w = 500, x = 230, y = 552, g = this.bar; this.name.setVisible(show && this.mode !== 'brief'); if (!show || this.mode === 'brief') return;
    const k = this.mode === 'crash' ? 0 : npc.hp / npc.maxHp, h = w / 2 - 4; g.fillStyle(0x04060a, 0.9); g.fillRect(x - 3, y - 3, w + 6, 15); for (const i of [0, 1]) { const mine = this.carry ? 0 : 1, fill = this.carry ? (i ? 0 : k) : i ? k : 1, bx = x + i * (h + 8); void mine; g.fillStyle(0x1a2230, 1); g.fillRect(bx, y, h, 9); if (this.carry && i) { missing(g, bx, y, h, 9, 4.5, 0.4); continue; } g.fillStyle(GREEN, 1); g.fillRect(bx, y, h * fill, 9); g.fillStyle(0xffffff, 0.4); g.fillRect(bx, y, h * fill, 3); for (let j = 0; j < 4; j++) { const q = hash(j + floor(t * 8)) * h * fill; g.fillStyle(PINK, 0.8); g.fillRect(bx + q, y, 6, 9); } }
  }
  private frozeT: number | null = null;

  // ── What the arena asks ──────────────────────────────────────────────

  owns(_f: Fighter): boolean { return false; }
  holdsPlayer(): boolean { return this.mode === 'brief' || this.mode === 'crash' || this.api.gameEnded(); }
  speedMult(): number { return this.f.speed; }
  finish(won: boolean): Omit<SecretReturn, 'id' | 'won'> {
    if (!won) return {};
    if (!has('beaten')) { mark('beaten'); mark('golden'); PlayerData.addElementShard('code'); return { shard: 'code', note: 'The computer pushed out a golden disc.' }; }
    giveCrate('treasure-epic'); return { crate: 'treasure-epic', note: 'You won an Epic Treasure Crate.' };
  }
  close(): void {
    this.api.npc?.off('damaged', this.onHurt); this.api.npc?.off('defeated', this.onDown); this.body.destroy(); for (const b of this.bits) b.destroy(); this.bits = [];
    // The next arena is about to need the loans; otherwise nothing of them is kept.
    if (!this.closing) forget(); else onCast(null);
  }
}
