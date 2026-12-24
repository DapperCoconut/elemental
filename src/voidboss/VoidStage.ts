import Phaser from 'phaser';
import { findElementDef } from '../data/ElementRoster';
import { FONT_DISPLAY, FONT_UI, mix } from '../ui';
import {
  drawAct, drawBigRock, drawBoss, drawButton, drawCharge, drawDemon, drawDown, drawExit, drawForcefield, drawHand, drawMoveAir, drawMoveGround, drawOrb, drawPossessed, drawRune, drawVoidWisps, paintHall,
} from './VoidArt';
import { powerOf } from './VoidBots';
import type { Move } from './VoidMoves';
import type { Mate } from './VoidSim';
import { FACE, FLOOR, FOES, GUARD_R, PHASE_HP, VOID_COLOR, VoidEl, World } from './VoidTypes';

/** The fight as it is seen: every layer, the bars, and whatever flies about. */

export interface Ally { m: Mate; x: number; y: number; husk: boolean; lift: number; empowered: number }
interface Frame { time: number; delta: number; w: World; moves: Move[]; hands: { x: number; y: number; fist: number; up: number }[]; allies: Ally[]; me: Mate | undefined; hurt: number; runeFill: number; broken: number; open: boolean }
interface Chip { x: number; y: number; vx: number; vy: number; life: number; c: number; s: number }
interface Demon { x: number; y: number; left: number; tx: number; ty: number; pick: number }
interface Act { a: number; m: Mate; x: number; y: number; t: number; seed: number }

const ACT_MS = [230, 430, 170, 420, 420, 620, 420, 900];
const NEON = 0xc43cff;
const TIPS: Record<number, string> = {
  1: 'Only the electric balls and Earth\'s rocks can hurt him. SPACE jumps his shockwaves.',
  2: 'When he tires, the balls hit him twice as hard.',
  3: 'Kill the whole wave to bring his shield down.',
  4: 'He can be hurt by anything now. Earth can pick up the great rocks.',
  5: 'His heart has taken one of you. Beat them to break it.',
};
const JOBS: Record<VoidEl, string> = {
  electricity: 'Stand by the balls and soak up their shocks to grow stronger, then send them at him.',
  earth: 'Your shield covers everybody close to you. Launch your rocks at him.',
  subterfuge: 'Stand on the rune to feed it chaos shards: more balls, and bigger.',
  gluttony: 'Keep everybody up. Your thorns heal your friends.',
};

export class VoidStage {
  private under: Phaser.GameObjects.Graphics;
  private back: Phaser.GameObjects.Graphics;
  private g: Phaser.GameObjects.Graphics;
  private over: Phaser.GameObjects.Graphics;
  private hud: Phaser.GameObjects.Graphics;
  private title: Phaser.GameObjects.Text;
  private note: Phaser.GameObjects.Text;
  private tips: Phaser.GameObjects.Text;
  private ask: Phaser.GameObjects.Text;
  private names: Phaser.GameObjects.Text[] = [];
  private plates: Phaser.GameObjects.Text[] = [];
  private chips: Chip[] = [];
  private demons: Demon[] = [];
  private acts: Act[] = [];
  private arcs: { x0: number; y0: number; x1: number; y1: number; t: number }[] = [];
  private flinches = new Map<number, number>();
  private jaw = 0;
  private shield = 0;
  private warded = 0;
  private rise = 0;
  private dying = 0;
  private tipFor = 0;
  private holding = 0;
  private shown = 1;
  /** Everything above the platform's edge: what is left of him as he sinks behind it. */
  private edge: Phaser.Display.Masks.GeometryMask;

  constructor(private scene: Phaser.Scene) {
    const W = scene.scale.width, H = scene.scale.height, layer = (d: number): Phaser.GameObjects.Graphics => scene.add.graphics().setDepth(d);
    paintHall(scene, W, H);
    this.back = layer(0.6); this.under = layer(1); this.g = layer(4.6); this.over = layer(12); this.hud = layer(21);
    this.edge = scene.make.graphics({}, false).fillStyle(0xffffff, 1).fillRect(-50, -50, W + 100, 291).createGeometryMask();
    const text = (x: number, y: number, size: number, color: string, font = FONT_DISPLAY): Phaser.GameObjects.Text => scene.add.text(x, y, '', { fontFamily: font, fontSize: `${size}px`, color, stroke: '#0a0416', strokeThickness: 5, align: 'center' }).setOrigin(0.5).setDepth(23);
    this.title = text(W / 2, 48, 15, '#f0dcff');
    this.note = text(W / 2, 404, 46, '#ffffff').setAlpha(0);
    this.tips = text(W / 2, 594, 17, '#f2e6ff', FONT_UI).setAlpha(0);
    this.ask = text(W / 2, 640, 19, '#ffe2a0');
  }

  say(s: string, color: string, ms: number, wait = 0): void {
    const go = (): void => { this.scene.tweens.killTweensOf(this.note); this.note.setText(s).setColor(color).setAlpha(1).setScale(1.25); this.scene.tweens.add({ targets: this.note, scale: 1, duration: 240, ease: 'Back.easeOut' }); this.scene.tweens.add({ targets: this.note, alpha: 0, delay: ms, duration: 450 }); };
    if (wait) this.scene.time.delayedCall(wait, go); else go();
  }
  tip(s: string, ms: number): void { this.tips.setText(s).setAlpha(1); this.tipFor = ms; }
  phaseTip(phase: number, el: VoidEl | undefined): void { const t = TIPS[phase]; if (t) this.tip(phase === 1 && el ? `${t}\n${JOBS[el]}` : t, phase === 1 ? 13_000 : 7500); }
  prompt(s: string | null, k: number): void { this.ask.setText(s ?? ''); this.holding = k; }
  burst(x: number, y: number, c: number, n: number, v: number): void { for (let k = 0; k < n && this.chips.length < 260; k++) { const a = Math.random() * 6.283, q = v * (0.25 + Math.random()); this.chips.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 70, life: 0.35 + Math.random() * 0.5, c: mix(c, 0xffffff, Math.random() * 0.5), s: 2 + Math.random() * (n > 20 ? 6 : 3) }); } }
  act(m: Mate | undefined, a: number, x: number, y: number): void { if (m && this.acts.length < 40) this.acts.push({ a, m, x, y, t: 0, seed: Math.random() }); }
  arc(x0: number, y0: number, x1: number, y1: number): void { this.arcs.push({ x0, y0, x1, y1, t: 0 }); }
  flinch(id: number): void { this.flinches.set(id, 1); }
  ward(): void { this.warded = 1; }
  guard(x: number, y: number): void { this.burst(x, y, 0xc78bff, 8, 150); }
  horde(x: number, y: number): void { for (let i = 0; i < 4; i++) this.demons.push({ x: x + (i - 1.5) * 26, y: y + (i % 2) * 18, left: 8000, tx: 0, ty: 0, pick: 0 }); this.burst(x, y, NEON, 34, 260); }

  draw(q: Frame): void {
    const { time, delta, w } = q, dt = delta / 1000, { back, under, g, over } = this;
    for (const x of [back, under, g, over, this.hud]) x.clear();
    const ease = (v: number, to: number, ms: number): number => v + (to - v) * Math.min(1, delta / ms), boss = w.phase < 5;
    this.rise = ease(this.rise, 1, 700);
    this.dying = ease(this.dying, w.phase > 4 || (w.phase === 4 && w.stage === 'turn') ? 1 : 0, 900);
    this.jaw = ease(this.jaw, w.tired > 0 || w.stage === 'open' ? 1 : w.stage === 'intro' || w.stage === 'turn' ? 0.8 : 0.12, 220);
    this.warded = Math.max(0, this.warded - delta / 350);
    this.shield = ease(this.shield, !boss ? 0 : w.stage === 'shut' ? 0.9 : this.warded * 0.7, 110);
    if (this.dying > 0.03 !== !!back.mask) { if (back.mask) back.clearMask(); else back.setMask(this.edge); }
    const aim = q.me ?? q.allies[0]?.m, lx = Phaser.Math.Clamp(((aim?.x ?? 600) - FACE.x) / 420, -1, 1), ly = Phaser.Math.Clamp(((aim?.y ?? 500) - FACE.y) / 420, -1, 1);
    const look = { t: time, phase: w.phase, jaw: this.jaw, lookX: lx, lookY: ly, shield: this.shield, hurt: q.hurt, dying: this.dying, rise: this.rise, hands: q.hands };
    if (this.dying < 0.98) drawBoss(back, { ...look, hands: q.hands.map((h) => ({ ...h, y: h.y + this.dying * 380 })) });
    if (w.stage === 'bridge' || w.stage === 'over') { if (w.button >= 0) drawExit(under, w.bridge, q.broken, time); }

    if (w.phase < 5) drawRune(under, w.rune, w.paid, q.runeFill, time, q.me?.slot.el === 'subterfuge');
    if (w.phase === 5 && !w.husk) drawButton(under, w.button >= 0 && q.broken <= 0, time, w.stage === 'button');
    for (const m of q.moves) drawMoveGround(under, m, time);
    for (const a of q.allies) {
      if (a.m.out || a.husk) continue;
      if (a.lift > 0) { under.fillStyle(0, 0.32); under.fillEllipse(a.x, a.y + 22, 44 - a.lift * 0.3, 14); }
      if (a.m.slot.el === 'earth' && !a.m.down && a.m.sh > 0.02) drawForcefield(under, a.x, a.y, GUARD_R, a.m.sh, time);
    }
    for (const k of w.rocks) drawBigRock(under, k.x, k.y, time, q.me?.slot.el === 'earth');

    for (const [id, v] of this.flinches) { const n = v - delta / 180; if (n > 0) this.flinches.set(id, n); else this.flinches.delete(id); }
    for (const f of [...w.foes].sort((a, b) => a.y - b.y)) {
      const r = FOES[f.kind].r;
      drawDemon(g, f.kind, f.x, f.y, f.face, time, f.wind, this.flinches.get(f.id) ?? 0);
      if (f.hp < f.max) { const wd = r * 2.1; g.fillStyle(0x0a0416, 0.9); g.fillRect(f.x - wd / 2 - 1, f.y - r * 2.1 - 1, wd + 2, 6); g.fillStyle(0xc77dff, 1); g.fillRect(f.x - wd / 2, f.y - r * 2.1, wd * Math.max(0, f.hp / f.max), 4); }
    }
    this.runDemons(q, dt);
    // Hands go over whoever is under them.
    if (this.dying < 0.98) q.hands.forEach((h, i) => { if (h.up > 0 && this.dying < 0.03) { over.fillStyle(0, 0.25); over.fillEllipse(h.x, h.y + h.up + 20, 90 - h.up * 0.4, 34 - h.up * 0.15); } drawHand(this.dying <= 0.03 && (h.fist > 0.1 || h.y > FLOOR.t + 4) ? over : back, { ...h, y: h.y + this.dying * 380 }, i, time, w.phase, q.hurt); });
    for (const o of w.orbs) drawOrb(over, o, time);
    for (const m of q.moves) drawMoveAir(over, m, time);

    this.acts = this.acts.filter((a) => { a.t += delta; const k = a.t / (ACT_MS[a.a] ?? 300); if (k >= 1) return false; drawAct(over, a.a, a.m.x, a.m.y - 8, a.x, a.y, k, a.seed); return true; });
    this.arcs = this.arcs.filter((a) => { a.t += delta / 220; if (a.t >= 1) return false; drawAct(over, 4, a.x0, a.y0, a.x1, a.y1, a.t, a.x0); return true; });
    for (const a of q.allies) {
      if (a.m.out) continue;
      if (a.husk && w.husk) { drawPossessed(over, a.x, a.y, time, w.husk.stun); continue; }
      if (a.m.slot.el === 'electricity' && !a.m.down) drawCharge(over, a.x, a.y - a.lift, a.m.aura, time);
      if (a.empowered > 0) drawVoidWisps(over, a.x, a.y, 1, time);
      if (a.m.down) drawDown(over, a.x, a.y, a.m.rev, time);
    }
    for (const c of this.chips) { c.life -= dt; c.vy += 420 * dt; c.x += c.vx * dt; c.y += c.vy * dt; over.fillStyle(c.c, Math.max(0, Math.min(1, c.life * 3))); over.fillTriangle(c.x - c.s, c.y + c.s * 0.6, c.x + c.s, c.y + c.s * 0.4, c.x + c.s * 0.2, c.y - c.s); }
    this.chips = this.chips.filter((c) => c.life > 0);
    if (this.tipFor > 0 && (this.tipFor -= delta) <= 600) this.tips.setAlpha(Math.max(0, this.tipFor / 600));
    this.bars(q);
  }

  /** Subterfuge's own swarm: neon, and his kind's worst enemy. */
  private runDemons(q: Frame, dt: number): void {
    const { w } = q;
    this.demons = this.demons.filter((d, i) => {
      d.left -= dt * 1000; d.pick -= dt;
      if (d.left <= 0) { this.burst(d.x, d.y, NEON, 8, 150); return false; }
      if (d.pick <= 0) { d.pick = 0.7; const f = i % 4 < 2 && w.foes.length ? w.foes[i % w.foes.length] : null; d.tx = f ? f.x : FACE.x + ((i * 97) % 380) - 190; d.ty = f ? f.y : FLOOR.t + 6 + (i % 3) * 8; }
      const dx = d.tx - d.x, dy = d.ty - d.y, dist = Math.hypot(dx, dy) || 1, go = Math.min(dist, 250 * dt), at = dist < 40;
      if (!at) { d.x += (dx / dist) * go; d.y += (dy / dist) * go; }
      const swing = at ? Math.abs(Math.sin(q.time / 90 + i)) : 0;
      drawDemon(this.g, 'imp', d.x, d.y, at && !w.foes.length ? -Math.PI / 2 : Math.atan2(dy, dx), q.time + i * 90, swing, 0, NEON, 0.86);
      if (at && Math.random() < dt * 5) this.burst(d.x, d.y - 20, NEON, 3, 160);
      return true;
    });
  }

  private bars(q: Frame): void {
    const { hud } = this, { w } = q, W = this.scene.scale.width, bw = 760, x = (W - bw) / 2, y = 60, h = 20;
    const over = w.stage === 'button' || w.stage === 'bridge' || w.stage === 'over', want = w.husk ? w.husk.hp / w.husk.max : over || w.phase > 4 ? 0 : Math.max(0, w.hp / PHASE_HP[w.phase]);
    this.shown += (want - this.shown) * Math.min(1, q.delta / 200);
    this.title.setVisible(!over);
    if (!over) {
      hud.fillStyle(0x07030f, 0.95); hud.fillRoundedRect(x - 5, y - 5, bw + 10, h + 10, 6); hud.lineStyle(2, 0x8a3cf0, 1); hud.strokeRoundedRect(x - 5, y - 5, bw + 10, h + 10, 6);
      hud.fillStyle(0x2a1048, 1); hud.fillRect(x, y, bw, h);
      hud.fillStyle(0xe8d0ff, 0.9); hud.fillRect(x, y, bw * this.shown, h);
      const c = q.open || w.tired > 0 || w.husk ? 0xc43cff : 0x7a1ad0; hud.fillStyle(c, 1); hud.fillRect(x, y, bw * want, h); hud.fillStyle(0xffffff, 0.22); hud.fillRect(x, y + 2, bw * want, 5);
      for (let i = 1; i < 10; i++) { hud.fillStyle(0x07030f, 0.5); hud.fillRect(x + (bw * i) / 10, y, 1.5, h); }
      for (let i = 1; i <= 5; i++) { const px = W / 2 + (i - 3) * 24, py = y + h + 13; hud.fillStyle(0x07030f, 1); hud.fillCircle(px, py, 7.5); hud.fillStyle(i < w.phase ? 0x4a3570 : i === w.phase ? 0xffd27a : 0xa94dff, 1); hud.fillCircle(px, py, 5); }
      const s = w.husk ? 'THE HEART OF PERFECT VOID' : `PERFECT VOID${w.stage === 'shut' ? '   ·   SHIELDED' : w.stage === 'open' ? `   ·   SHIELD DOWN ${Math.max(0, Math.ceil((20_000 - w.at) / 1000))}s` : w.tired > 0 ? `   ·   TIRED ${Math.ceil(w.tired / 1000)}s` : ''}${w.heart > 0 ? `   ·   HEART SHOCK +${w.heart}%` : ''}`;
      if (this.title.text !== s) this.title.setText(s);
      this.title.setY(y + h / 2);
    }
    // The party, down the left.
    q.allies.forEach(({ m, husk }, i) => {
      const px = 16, py = 92 + i * 34, c = VOID_COLOR[m.slot.el], k = husk ? 0 : m.down ? 0 : Phaser.Math.Clamp(m.hp / m.max, 0, 1);
      hud.fillStyle(0x07030f, 0.82); hud.fillRoundedRect(px, py, 164, 29, 6); hud.fillStyle(c, 1); hud.fillRoundedRect(px, py, 6, 29, 3);
      hud.fillStyle(0x2a2238, 1); hud.fillRect(px + 13, py + 19, 142, 6); hud.fillStyle(k > 0.35 ? 0x5fe08a : 0xff6a4a, 1); hud.fillRect(px + 13, py + 19, 142 * k, 6);
      if (m.slot.el === 'earth' && m.sh > 0) { hud.fillStyle(0xb866ff, 1); hud.fillRect(px + 13, py + 26, 142 * m.sh, 2); }
      const t = (this.names[i] ??= this.scene.add.text(px + 13, py + 3, '', { fontFamily: FONT_UI, fontSize: '11px', color: '#ffffff', stroke: '#07030f', strokeThickness: 3 }).setDepth(22));
      const s = `${m.slot.name}   ${husk ? 'TAKEN' : m.out === 1 ? 'OUT' : m.out === 2 ? 'FELL' : m.down ? 'DOWN' : findElementDef(m.slot.el)?.name ?? ''}${m.slot.el === 'electricity' && m.aura ? `  +${Math.round((powerOf(m.aura) - 1) * 100)}%` : ''}`;
      if (t.text !== s) t.setText(s).setColor(husk || m.down || m.out === 2 ? '#ff9a8a' : '#ffffff');
      const p = (this.plates[i] ??= this.scene.add.text(0, 0, m.slot.name, { fontFamily: FONT_UI, fontSize: '12px', color: '#efe4ff', stroke: '#07030f', strokeThickness: 3 }).setOrigin(0.5).setDepth(12.5));
      const at = q.allies[i]; p.setVisible(!m.mine && !m.out).setPosition(at.x, at.y - 44 - at.lift - (husk ? 16 : 0));
    });
    if (this.holding > 0) { hud.fillStyle(0x07030f, 0.9); hud.fillRoundedRect(W / 2 - 122, 658, 244, 12, 5); hud.fillStyle(0xffd27a, 1); hud.fillRoundedRect(W / 2 - 120, 660, 240 * Math.min(1, this.holding), 8, 3); }
  }
}
