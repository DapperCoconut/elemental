import Phaser from 'phaser';
import { Music, Sfx } from '../audio';
import * as PlayerData from '../data/PlayerData';
import { hash } from '../boss/venom/VenomShapes';
import { nameOf, openBattle, shutBattle, type Battle, type Turn } from './Battle';
import { Cutter, type Cut } from './CutFx';
import { potionOf, type MountainPotion, type PotionId } from './Goods';
import { NIGHT, PAPER, PH, PINK_PAPER, PW, Screen, bar, blend, blocks, box, cursor, flat, once, sprite, spriteOf, text, wrap, type Pen, type Skin } from './Pixels';
import { firstTime, lead, markDone, persist, restTeam, run, setLead, standing, takePotion } from './Run';
import { drawSplice } from './SpliceArt';
import { cherryTile, grass, pineTile, skyAt } from './Tiles';
import { ROWS } from './Map';

/**
 * A battle on the mountain, as it looks on the small screen: who is there, what is said, and what to do next. The foes go
 * first. Their turn and yours are both played for real in the arena (`Rounds`) lying under this scene, which opens like a
 * shutter to let them happen and shuts again after. The arena is started once and held between turns; only sending
 * somebody else in starts it again.
 */
const { floor, round, sin, min, max, PI } = Math;
type Mode = 'open' | 'talk' | 'menu' | 'target' | 'bag' | 'who' | 'swap' | 'out' | 'play' | 'in' | 'cut' | 'bye';
const ATTACK = 10;

export class MountainBattleScene extends Phaser.Scene {
  mode: Mode = 'open'; private id = ''; b!: Battle; private screen!: Screen; private t = 0; private at = 0; private pick_ = 0; private lines: string[] = []; private typed = 0; private then: (() => void) | null = null; private turn: Turn | null = null;
  private used = { potion: false, swap: false }; private next = { mult: 1, extra: 0, guard: false, slow: false }; private potion: PotionId | null = null; private shown: number[] = []; private mine = 1; private faint: number[] = []; private myFaint = -9; private shakeUntil = [0, 0, 0]; private cutter!: Cutter; private cuts: Cut[] = []; private holding = false; private wantTurn = false; private forced = false; private over = false; private cutAt = 0; private hurt = 0;
  constructor() { super({ key: 'MountainBattleScene' }); }

  init(data: { id: string }): void { this.id = data.id; this.mode = 'open'; this.t = this.at = 0; this.pick_ = 0; this.lines = []; this.then = null; this.turn = null; this.used = { potion: false, swap: false }; this.next = { mult: 1, extra: 0, guard: false, slow: false }; this.cuts = []; this.holding = false; this.wantTurn = false; this.forced = false; this.over = false; this.cutAt = 0; this.hurt = -9; this.myFaint = -9; }
  create(): void {
    this.b = openBattle(this.id); this.shown = this.b.foes.map(() => 1); this.faint = this.b.foes.map(() => -9); this.mine = lead().hp; this.screen = new Screen(this, 'mountain-battle'); this.cutter = new Cutter(this); Music.play(this.id === 'splice' ? 'splice' : 'encounter', { intensity: this.id === 'splice' ? 0.35 : 0.5 });
    const kb = this.input.keyboard!; for (const [k, dx, dy] of [['LEFT', -1, 0], ['A', -1, 0], ['RIGHT', 1, 0], ['D', 1, 0], ['UP', 0, -1], ['W', 0, -1], ['DOWN', 0, 1], ['S', 0, 1]] as const) kb.on(`keydown-${k}`, () => this.steer(dx, dy)); for (const k of ['E', 'SPACE', 'ENTER', 'Z']) kb.on(`keydown-${k}`, () => this.press()); for (const k of ['ESC', 'X', 'BACKSPACE']) kb.on(`keydown-${k}`, () => this.back());
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { const i = this.under(p); if (i >= 0 && i !== this.pick_) { this.pick_ = i; Sfx.play('ui-hover'); } }); this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (p.rightButtonDown()) { this.back(); return; } if (this.mode === 'talk') { this.press(); return; } const i = this.under(p); if (i >= 0) { this.pick_ = i; this.press(); } });
    this.events.once('shutdown', () => { this.cutter.close(); this.input.removeAllListeners(); });
  }
  ownsTab(): boolean { return true; }
  private set(m: Mode): void { this.mode = m; this.at = this.t; this.pick_ = 0; if (m === 'target') this.pick_ = max(0, this.b.foes.findIndex((f) => f.hp > 0)); if (m === 'swap') this.pick_ = max(0, run().team.findIndex((x, i) => x.hp > 0 && i !== run().lead)); }
  private get age(): number { return this.t - this.at; }
  private get splice(): boolean { return this.id === 'splice'; }

  // ── The arena underneath ─────────────────────────────────────────────

  /** Every turn has an arena of its own, so nothing one turn leaves lying about can touch the next. */
  private stand(o: Turn): void { const id = lead().id, foe = this.b.foes[o.foe].id, { h } = this.b.enc; this.b.ready = false; this.holding = false; this.scene.launch('ArenaScene', { elementId: id, enemyElementId: this.splice ? 'fire' : foe, difficulty: h < 0.2 ? 2 : h < 0.5 ? 3 : h < 0.85 ? 4 : 5, playerFocus: PlayerData.getEquippedFocus(id), secret: { id: 'mountain', area: '', pos: { x: 0, y: 0 } } }); }
  private get arena(): (Phaser.Scene & { pausedAt: number }) | null { return this.scene.get('ArenaScene') as (Phaser.Scene & { pausedAt: number }) | null; }
  private hold(): void { const a = this.arena; if (!a || this.holding || !a.scene.isActive()) return; a.pausedAt = Date.now(); a.scene.pause(); this.holding = true; }
  private free(): void { const a = this.arena; if (!a || !this.holding) return; a.input.keyboard?.resetKeys(); a.input.activePointer.reset(); a.scene.resume(); this.holding = false; }
  private leave(to: () => void): void { if (this.over) return; this.over = true; this.mode = 'bye'; this.at = this.t; this.then = () => { this.scene.stop('ArenaScene'); shutBattle(); to(); }; }

  // ── What is said and chosen ──────────────────────────────────────────

  private talk(lines: string[], then: () => void): void { this.lines = lines; this.typed = 0; this.then = then; this.set('talk'); }
  private begin(turn: Turn, say: string[]): void { this.turn = turn; this.stand(turn); this.talk(say, () => { this.wantTurn = true; this.set('out'); Sfx.play('whoosh'); }); }
  private foesTurn(): void {
    const on = this.b.foes.map((_, i) => i).filter((i) => this.b.foes[i].hp > 0), foe = on[this.b.round % on.length], say = this.splice ? [['Splice draws.', 'Splice steps in.', 'The blade comes round again.'][min(2, this.b.round)]] : [`${nameOf(this.b.foes[foe].id)} attacks!`]; if (!this.b.round && firstTime('dodge')) say.push('You cannot hit back in their turn. Keep out of the way.');
    this.begin({ kind: 'dodge', foe, short: this.next.slow, guard: this.next.guard }, say);
  }
  private menu(): void { this.set('menu'); }
  private attack(i: number): void { const n = this.next, say = [`${nameOf(lead().id)} goes for ${nameOf(this.b.foes[i].id)}!`]; if (firstTime('attack')) say.push('They are wide open for 10 seconds. Give them everything.'); this.begin({ kind: 'attack', foe: i, sec: ATTACK + n.extra, mult: n.mult }, say); }
  private drink(id: PotionId, who: number): void {
    const p = potionOf(id)!, m = run().team[who]; if (!takePotion(id)) { this.menu(); return; } this.used.potion = true; Sfx.play('potion-drink'); let line = '';
    if (p.on === 'turn') { if (id === 'whet') { this.next.mult = 1.5; line = 'The next attack will hit half again as hard.'; } if (id === 'plum') { this.next.extra = 6; line = 'The next attack will last 6 seconds longer.'; } if (id === 'bark') { this.next.guard = true; line = 'Hits will do half in the next enemy turn.'; } if (id === 'bell') { this.next.slow = true; line = 'The next enemy turn will end 4 seconds sooner.'; } }
    else { m.hp = id === 'tea' ? min(1, m.hp + 0.5) : id === 'dew' ? 0.5 : 1; line = id === 'dew' ? `${nameOf(m.id)} stands up again.` : `${nameOf(m.id)} feels better.`; Sfx.play('heal'); } persist(); this.talk([line], () => this.menu());
  }
  private send(i: number): void { const m = run().team[i], was = lead(); setLead(m.id); this.mine = m.hp; this.used.swap = !this.forced; const forced = this.forced; this.forced = false; Sfx.play('teleport'); this.talk([forced ? `Go, ${nameOf(m.id)}!` : `${nameOf(was.id)}, come back. Go, ${nameOf(m.id)}!`], () => this.menu()); }

  private options(): { label: string; off?: boolean; note?: string }[] {
    const r = run(); switch (this.mode) {
      case 'menu': return [{ label: 'FIGHT' }, { label: 'POTION', off: !r.bag.length || this.used.potion, note: this.used.potion ? 'One potion a turn.' : 'The bag is empty.' }, { label: 'SWAP', off: standing().length < 2 || this.used.swap, note: this.used.swap ? 'One swap a turn.' : 'Nobody else can stand.' }, { label: 'RUN' }];
      case 'target': return this.b.foes.map((f) => ({ label: nameOf(f.id), off: f.hp <= 0 }));
      case 'bag': return this.kinds().map(({ p, n }) => ({ label: `${p.name}${n > 1 ? ` x${n}` : ''}`, off: !this.useful(p), note: 'Nobody needs that now.' }));
      case 'who': { const p = potionOf(this.potion!)!; return r.team.map((m) => ({ label: nameOf(m.id), off: p.on === 'fallen' ? m.hp > 0 : m.hp <= 0 || m.hp >= 1 })); }
      case 'swap': return r.team.map((m, i) => ({ label: nameOf(m.id), off: m.hp <= 0 || i === r.lead })); default: return [];
    }
  }
  private kinds(): { p: MountainPotion; n: number }[] { const out: { p: MountainPotion; n: number }[] = []; for (const id of run().bag) { const had = out.find((o) => o.p.id === id); if (had) had.n++; else out.push({ p: potionOf(id)!, n: 1 }); } return out; }
  private useful(p: MountainPotion): boolean { return p.on === 'turn' || run().team.some((m) => (p.on === 'fallen' ? m.hp <= 0 : m.hp > 0 && m.hp < 1)); }
  private steer(dx: number, dy: number): void {
    const n = this.options().length; if (!n) return; const two = this.mode === 'menu' || this.mode === 'bag', d = this.mode === 'target' ? dx || dy : two ? dx + dy * 2 : dx + dy; let i = this.pick_; for (let k = 0; k < n; k++) { i = two ? i + d : (i + d + n) % n; if (i < 0 || i >= n) return; if (this.mode !== 'target' || !this.options()[i].off) break; } if (i !== this.pick_) { this.pick_ = i; Sfx.play('ui-hover'); }
  }
  private press(): void {
    if (this.mode === 'talk') { const full = this.lines[0]?.length ?? 0; if (this.typed < full) { this.typed = full; return; } this.lines.shift(); this.typed = 0; if (!this.lines.length) { const t = this.then; this.then = null; t?.(); } return; }
    const o = this.options()[this.pick_]; if (!o) return; if (o.off) { Sfx.play('ui-denied'); return; } Sfx.play('ui-click'); const i = this.pick_;
    switch (this.mode) {
      case 'menu': if (i === 0) { const on = this.b.foes.filter((f) => f.hp > 0); if (on.length === 1) this.attack(this.b.foes.indexOf(on[0])); else this.set('target'); } if (i === 1) this.set('bag'); if (i === 2) this.set('swap'); if (i === 3) this.talk(['You back away down the path.'], () => this.leave(() => this.scene.start('MountainScene', { at: 'left' }))); break;
      case 'target': this.attack(i); break; case 'bag': { const { p } = this.kinds()[i]; if (p.on === 'turn') this.drink(p.id, 0); else { this.potion = p.id; this.set('who'); this.pick_ = max(0, this.options().findIndex((q) => !q.off)); } break; } case 'who': this.drink(this.potion!, i); break; case 'swap': this.send(i); break;
    }
  }
  private back(): void { if (this.mode === 'target' || this.mode === 'bag' || (this.mode === 'swap' && !this.forced)) { Sfx.play('ui-back'); this.menu(); } else if (this.mode === 'who') { Sfx.play('ui-back'); this.set('bag'); } }

  // ── The run of it ────────────────────────────────────────────────────

  private after(): void {
    const was = this.turn!, { b } = this, r = run(); this.turn = null; if (was.kind === 'dodge') { this.next.guard = this.next.slow = false; this.hurt = this.t; } else { this.next.mult = 1; this.next.extra = 0; this.used = { potion: false, swap: false }; this.shakeUntil[was.foe] = this.t + 0.5; }
    if (b.over === 'fell') { b.over = null; this.myFaint = this.t; this.mine = 0; this.hold(); const who = nameOf(lead().id); Sfx.play('death-player'); if (!standing().length) { this.talk([`${who} has fallen.`, 'Nobody is left to send.'], () => { restTeam(); r.lead = 0; persist(); this.leave(() => this.scene.start('MountainScene', { at: 'shrine', note: 'Back at the last red gate, healed.' })); }); return; } this.talk([`${who} has fallen.`], () => { this.forced = true; this.set('swap'); }); return; }
    b.over = null; if (was.kind === 'dodge') { this.menu(); return; }
    const f = b.foes[was.foe]; if (f.hp > 0) { this.foesTurn(); return; } this.faint[was.foe] = this.t; Sfx.play('death-npc'); const all = b.foes.every((q) => q.hp <= 0);
    if (this.splice) { this.talk(['Splice is down on one knee.', '...', 'SPLICE used SPLICE!'], () => this.cutOpen()); return; }
    this.talk([`${nameOf(f.id)} is beaten!`, ...(all ? ['The path is clear.'] : [])], () => { if (!all) { this.foesTurn(); return; } markDone(this.id); Sfx.play('victory'); this.leave(() => this.scene.start('MountainScene', { at: 'left' })); });
  }
  /** He is beaten on the small screen, so he cuts it open. What was behind it all along is the grove. */
  private cutOpen(): void { run().cut = true; persist(); this.set('cut'); this.cutAt = this.t; Music.stop(0.4); this.scene.stop('ArenaScene'); shutBattle(); this.over = true; this.scene.launch('GroveScene', { mode: 'walk', under: true }); }
  private cutting(dt: number): void {
    const a = this.t - this.cutAt, AT = [0.9, 1.35, 1.7, 1.95, 2.12, 2.26], L = [{ x: 480, y: 330, a: -0.5 }, { x: 430, y: 250, a: 0.72 }, { x: 600, y: 320, a: 1.72 }, { x: 250, y: 320, a: 1.3 }, { x: 480, y: 470, a: 0.1 }, { x: 480, y: 160, a: -0.14 }]; AT.forEach((s, i) => { if (a >= s && a - dt < s) { Sfx.play('space-slash', { rate: 0.8 + i * 0.1 }); Sfx.play('crystal-shatter', { volume: 0.35, rate: 1.4 }); this.cameras.main.shake(130, 0.008); } });
    const open = max(0, a - 3.3), k = open / 1.5; if (open > 0 && open - dt <= 0) { Sfx.play('clang', { rate: 1.6 }); Sfx.play('wings'); Music.play('grove', { intensity: 0.4 }); } this.cuts = L.filter((_, i) => a >= AT[i]).map((c, i) => { const s = min(1, (a - AT[i]) / 0.18); return { ...c, slide: (i % 2 ? 1 : -1) * (13 * (1 - (1 - s) ** 3) + 90 * k * k), gap: 2.4 * s + 560 * k ** 2.4 }; });
    this.cutter.set(this.cuts, { ghost: a > 0.9 && a < 3.3 ? 5 : 0, edge: [1, 0.72, 0.86] }); if (!this.cutter.works) this.screen.image.setAlpha(1 - min(1, k)); if (k >= 1.15) this.scene.stop();
  }

  update(_t: number, delta: number): void {
    const dt = min(0.05, delta / 1000); this.t += dt; const { b } = this;
    if (this.mode === 'cut') { this.paint(); this.cutting(dt); return; }
    if (this.mode === 'bye') { this.paint(); if (this.age > 0.55) { const t = this.then; this.then = null; t?.(); } return; }
    if (b.ready && !this.holding && this.mode !== 'play' && !(this.mode === 'out' && this.age > 0.3)) this.hold();
    if (this.lines[0] && this.mode === 'talk') { const n = this.lines[0].length, was = floor(this.typed); this.typed = min(n, this.typed + dt * 48); if (floor(this.typed) !== was && floor(this.typed) % 3 === 0) Sfx.play('ui-type', { volume: 0.4 }); }
    if (this.mode === 'open' && this.age > 1.1) { const who = b.foes.map((f) => nameOf(f.id)); this.talk(this.splice ? ['Splice stands across the path.'] : [`${who.length > 2 ? `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]}` : who.join(' and ')} ${who.length > 1 ? 'want' : 'wants'} a fight!`], () => this.foesTurn()); }
    if (this.mode === 'out') { if (this.wantTurn && this.age > 0.3 && b.ready) { this.wantTurn = false; this.free(); b.order = this.turn; } if (this.age > 0.75 && !this.wantTurn) this.set('play'); }
    if (this.mode === 'play') { if (!this.scene.isActive('ArenaScene') && !this.scene.isPaused('ArenaScene') && !b.over) return; if (b.over) { Sfx.play('whoosh', { rate: 0.8 }); this.set('in'); } }
    if (this.mode === 'in' && this.age > 0.5) this.after();
    b.foes.forEach((f, i) => { this.shown[i] += (f.hp / f.max - this.shown[i]) * min(1, dt * 5); }); this.mine += (lead().hp - this.mine) * min(1, dt * 5); this.paint();
  }

  // ── The picture ──────────────────────────────────────────────────────

  private skin(): Skin { return this.splice ? NIGHT : this.b.enc.h > 0.62 ? PINK_PAPER : PAPER; }
  private back_(): HTMLCanvasElement {
    const { h } = this.b.enc; return once(`battle:${this.id}`, PW, PH, (c) => {
      const [s0, s1] = skyAt(h), g = grass(round((1 - h) * (ROWS - 1))), far = blend('#4c8cb8', '#c878a8', h), mid = blend('#3c9468', '#d890b0', h), R = (x: number, y: number, w: number, k: number, col: string): void => { c.fillStyle = col; c.fillRect(round(x), round(y), round(w), round(k)); };
      for (let i = 0; i < 7; i++) R(0, i * 12, PW, 12, blend(s0, s1, i / 6, 6)); R(188, 10, 18, 18, '#fff8d8'); R(186, 13, 22, 12, '#fff8d8'); for (let i = 0; i < 5; i++) { const x = hash(i * 3) * 230 - 10, y = 8 + hash(i * 7) * 40, w = 26 + hash(i) * 30; R(x, y + 4, w, 5, '#ffffff'); R(x + 5, y, w - 14, 8, '#ffffff'); R(x + 2, y + 8, w - 4, 2, s1); }
      const ridge = (base: number, amp: number, seed: number, col: string, snow?: string): void => { for (let x = 0; x < PW; x++) { const u = (x / 48 + seed) % 1000, i = floor(u), k = u - i, y = base - amp * (hash(i + seed) * (1 - k) + hash(i + 1 + seed) * k); R(x, y, 1, 90 - y, col); if (snow && y < base - amp * 0.62) R(x, y, 1, 4 + (x % 3), snow); } }; ridge(72, 46, 3, far, '#f4fbff'); ridge(78, 22, 9, mid); for (let i = 0; i < 16; i++) { const t = h > 0.62 && i % 3 ? cherryTile() : pineTile(); c.drawImage(t, round(i * 15.5 - 6 + hash(i) * 6), 54 + round(hash(i * 5) * 6)); }
      R(0, 80, PW, 40, g.base); R(0, 80, PW, 2, g.lit); for (let i = 0; i < 5; i++) R(0, 84 + i * i * 1.7, PW, 1 + i * 0.6, i % 2 ? g.lit : g.dark); for (let i = 0; i < 60; i++) { const x = hash(i * 3.1) * PW, y = 84 + hash(i * 7.3) * 30; R(x, y, 1, 3, g.dark); R(x + 1, y - 1, 1, 3, g.lit); } R(0, 112, PW, 48, g.dark);
    });
  }
  private spot(i: number): { x: number; y: number } { const n = this.b.foes.length; return n === 1 ? (this.splice ? { x: 128, y: 82 } : { x: 150, y: 84 }) : n === 2 ? { x: [112, 196][i], y: [80, 90][i] } : { x: [72, 136, 202][i], y: [84, 76, 88][i] }; }
  private plate(c: Pen, x: number, y: number, w: number): void { const g = grass(round((1 - this.b.enc.h) * (ROWS - 1))); for (const [dy, k, col] of [[3, 1, g.dark], [1, 1, g.dark], [0, 0.96, g.lit], [1, 0.9, g.base]] as const) for (let j = -4; j <= 4; j++) { const r = round(w * k * Math.sqrt(1 - (j / 4.6) ** 2) / 2); c.fillStyle = col; c.fillRect(round(x) - r, round(y) + j + dy, r * 2, 1); } }
  private foeArt(id: string, i: number): HTMLCanvasElement { if (id !== 'splice') return sprite(this, id, 46, 'left'); const down = this.b.foes[i].hp <= 0; return spriteOf(this, `splice-${down ? 'kneel' : 'stand'}`, 78, 230, (g) => drawSplice(g, { x: 108, y: 124, a: PI * 0.82, t: 1, hold: down ? 'kneel' : 'guard', k: 0.5, air: true })); }

  private paint(): void {
    const c = this.screen.pen, { t, b } = this, m = this.mode, shut = m === 'out' ? min(1, this.age / 0.6) : m === 'in' ? 1 - min(1, this.age / 0.5) : m === 'play' ? 1 : 0; this.screen.image.setVisible(m !== 'play'); if (m === 'play') return; c.clearRect(0, 0, PW, PH); c.drawImage(this.back_(), 0, 0);
    const s = this.skin(), intro = m === 'open' ? 1 - min(1, this.age / 0.9) : 0, hot = m === 'target' ? this.pick_ : -1;
    b.foes.forEach((f, i) => {
      const p = this.spot(i), x = p.x + round(intro * 160), big = f.id === 'splice', art = this.foeArt(f.id, i), gone = t - this.faint[i], w = art.width; this.plate(c, x, p.y + 1, big ? 78 : 54); if (f.hp <= 0 && !big && gone > 0.7) return; const wob = this.shakeUntil[i] > t ? round(sin(t * 70) * 2) : 0, up = floor(t * 2 + i * 0.7) % 2, top = p.y - w * (big ? 0.72 : 0.84) - (f.hp > 0 ? up : 0);
      if (f.hp <= 0 && !big) { const k = gone / 0.7, h = round(w * (1 - k)); c.drawImage(floor(t * 20) % 2 ? flat(art, '#ffffff') : art, 0, 0, w, max(1, h), round(x - w / 2), round(top + w - h), w, max(1, h)); return; }
      c.drawImage(wob && floor(t * 20) % 2 ? flat(art, '#ffffff') : art, round(x - w / 2) + wob, round(top)); if (hot === i) { const y = round(top) - 19 + floor(t * 4) % 2; c.fillStyle = '#14101c'; c.fillRect(x - 5, y, 11, 4); c.fillRect(x - 3, y + 4, 7, 2); c.fillRect(x - 1, y + 6, 3, 2); c.fillStyle = '#ffd84a'; c.fillRect(x - 4, y + 1, 9, 2); c.fillRect(x - 2, y + 3, 5, 2); c.fillRect(x, y + 5, 1, 2); }
      if (!intro && f.hp > 0 && !big) { text(c, nameOf(f.id), x, top - 9, '#ffffff', { align: 'center', shadow: '#14101c' }); bar(c, x - 21, round(top) - 1 + 1, 42, f.hp / f.max, this.shown[i]); }
    });
    if (this.splice && !intro && m !== 'cut') { box(c, 6, 6, 94, 24, s); text(c, 'SPLICE', 12, 11, s.ink); bar(c, 13, 22, 80, b.foes[0].hp / b.foes[0].max, this.shown[0]); }
    // Ours, near and large.
    const me = lead(), mx = 34 - round(intro * 90), low = t - this.myFaint, big = sprite(this, me.id, 58, 'right'); this.plate(c, mx, 111, 74); if (low > 0.6 || this.myFaint < 0) { if (me.hp > 0) c.drawImage(t - this.hurt < 0.25 && this.mine - me.hp > 0.02 ? flat(big, '#ffffff') : big, mx - 30, 61 - floor(t * 2 + 0.5) % 2); } else c.drawImage(big, 0, 0, 60, max(1, 60 * (1 - low / 0.6)), mx - 30, 61 + round(60 * (low / 0.6)), 60, max(1, 60 * (1 - low / 0.6)));
    if (m !== 'cut' || this.t - this.cutAt < 99) this.panel(c, s); if (this.b.enc.h > 0.5) for (let i = 0; i < 22; i++) { const x = ((hash(i) * 300 - t * (12 + hash(i * 3) * 14)) % 250 + 250) % 250 - 6, y = ((hash(i * 7) * 130 + t * (9 + hash(i * 5) * 9)) % 118); c.fillStyle = i % 3 ? '#ffc8dc' : '#ffffff'; c.fillRect(round(x), round(y), floor(t * 3 + i) % 2 ? 2 : 1, floor(t * 3 + i) % 2 ? 1 : 2); }
    if (m === 'open') blocks(c, 1 - min(1, this.age / 0.6), '#14101c'); if (m === 'bye') blocks(c, min(1, this.age / 0.5), '#14101c'); if (shut) blocks(c, shut, '#000', true); this.screen.show();
  }
  private panel(c: Pen, s: Skin): void {
    const r = run(), me = lead(), m = this.mode; box(c, 148, 92, 90, 23, s); text(c, nameOf(me.id), 153, 97, s.ink); r.team.forEach((q, i) => { c.fillStyle = q.hp <= 0 ? '#5a5664' : i === r.lead ? '#ffb020' : '#e84858'; c.fillRect(213 + i * 4, 98, 3, 4); }); bar(c, 155, 108, 76, me.hp, this.mine);
    box(c, 2, 116, PW - 4, 42, s); const o = this.options(), line = (n: number, x: number, y: number): void => { const q = o[n]; if (!q) return; text(c, q.label, x + 9, y, q.off ? s.dim : s.ink); if (n === this.pick_) cursor(c, x, y, this.t, s === NIGHT ? NIGHT.line : '#e84858'); }, note = (str: string): void => { wrap(str, 104).slice(0, 3).forEach((l, i) => text(c, l, 126, 123 + i * 11, s.ink)); };
    if (m === 'talk' && this.lines[0]) { let n = floor(this.typed); wrap(this.lines[0], PW - 26).forEach((l, i) => { text(c, l.slice(0, max(0, n)), 11, 124 + i * 12, s.ink); n -= l.length + 1; }); if (this.typed >= this.lines[0].length && floor(this.t * 3) % 2) { c.fillStyle = s.ink; for (let i = 0; i < 3; i++) c.fillRect(PW - 17 + i, 149 + i, 5 - i * 2, 1); } }
    const on = o[this.pick_]; if (m === 'menu') { for (let i = 0; i < 4; i++) line(i, 9 + (i % 2) * 54, 124 + floor(i / 2) * 15); note(on?.off ? on.note! : ['Pick a foe and attack for 10 seconds.', `${r.bag.length} in the bag. One a turn.`, 'Send in another of the five.', 'Back down to the path.'][this.pick_]); }
    if (m === 'target') { text(c, `Attack ${o[this.pick_]?.label}?`, 11, 126, s.ink); text(c, 'Everyone else waits.', 11, 140, s.dim); }
    if (m === 'bag') { const from = max(0, floor(this.pick_ / 2) - 2) * 2; for (let i = 0; i < 6; i++) line(from + i, 9 + (i % 2) * 76, 122 + floor(i / 2) * 11); const k = this.kinds()[this.pick_]?.p; if (k) { box(c, 2, 88, 144, 27, s); wrap(on?.off ? 'Nobody needs that now.' : k.text, 130).slice(0, 2).forEach((l, i) => text(c, l, 9, 93 + i * 10, s.ink)); this.bottle(c, 216, 124, k.color); } }
    if (m === 'who' || m === 'swap') { box(c, 92, 30, 146, 84, s); text(c, m === 'swap' ? 'WHO GOES IN?' : 'WHO DRINKS IT?', 99, 36, s.dim); r.team.forEach((q, i) => { const y = 48 + i * 13; c.globalAlpha = o[i].off ? 0.45 : 1; c.drawImage(sprite(this, q.id, 12), 108, y - 4); text(c, nameOf(q.id), 124, y, s.ink); bar(c, 200, y + 2, 30, q.hp); c.globalAlpha = 1; if (i === this.pick_) cursor(c, 99, y, this.t, s === NIGHT ? NIGHT.line : '#e84858'); }); text(c, m === 'swap' ? (this.forced ? 'Choose who goes on.' : 'One swap a turn.') : potionOf(this.potion!)!.text, 11, 126, s.ink); }
  }
  private bottle(c: Pen, x: number, y: number, col: string): void { const R = (a: number, b: number, w: number, h: number, k: string): void => { c.fillStyle = k; c.fillRect(x + a, y + b, w, h); }; R(5, 0, 6, 4, '#6a4428'); R(4, 4, 8, 4, '#27313b'); R(5, 4, 6, 4, '#e8f4ff'); R(0, 8, 16, 16, '#27313b'); R(1, 9, 14, 14, '#e8f4ff'); R(2, 13, 12, 9, col); R(3, 10, 2, 9, '#ffffff'); }
  /** Which choice lies under the pointer. */
  private under(p: Phaser.Input.Pointer): number {
    const x = p.worldX / 4, y = p.worldY / 4; switch (this.mode) { case 'menu': { if (y < 119 || y > 156 || x > 122) return -1; return (x > 62 ? 1 : 0) + (y > 137 ? 2 : 0); } case 'target': { let hit = -1; this.b.foes.forEach((f, i) => { const s = this.spot(i); if (f.hp > 0 && Math.abs(x - s.x) < 28 && y > s.y - 52 && y < s.y + 8) hit = i; }); return hit; } case 'bag': { if (y < 119 || x > 160) return -1; const from = max(0, floor(this.pick_ / 2) - 2) * 2, i = from + floor((y - 120) / 11) * 2 + (x > 84 ? 1 : 0); return i < this.kinds().length ? i : -1; } case 'who': case 'swap': { const i = floor((y - 45) / 13); return x > 92 && i >= 0 && i < 5 ? i : -1; } default: return -1; }
  }
}
