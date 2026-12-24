import Phaser from 'phaser';
import { findElementDef } from '../data/ElementRoster';
import { Calls } from '../hub/HubCalls';
import { SHRINE, VOID_PADS } from '../hub/HubMap';
import { Hub, HubListener } from '../hub/HubNet';
import type { HubDirect } from '../hub/HubTypes';
import { mix } from '../ui';
import { cleanText } from '../hub/ChatFilter';
import { taper } from './VoidArt';
import { isVoidEl, VOID_COLOR, VOID_ELS, VoidEl, VoidSlot } from './VoidTypes';

/**
 * The four platforms round the Hub's shrine. Somebody playing each platform's own element has to stand on it; with all four
 * lit for three seconds the party goes. Bots answer a callout and take whichever are empty.
 */

const HOLD_MS = 3000, PAD_R = 38;
type G = Phaser.GameObjects.Graphics;
interface At { x: number; y: number }

export function startVoid(scene: Phaser.Scene, id: string, slots: VoidSlot[]): void {
  const me = slots.find((s) => !s.bot && s.who === Hub.uid);
  if (!me) return;
  scene.scene.start('ArenaScene', { elementId: me.el, enemyElementId: 'fire', difficulty: 1, playerFocus: null, hub: { mode: 'void', id, slots } });
}

const onPad = (p: At, el: VoidEl): boolean => { const q = VOID_PADS[VOID_ELS.indexOf(el)]; return Math.hypot(p.x - q.x, (p.y - q.y) * 1.5) < PAD_R + 6; };

export class VoidLobby {
  /** Who is on each platform, by the order of `VOID_ELS`. */
  on: (VoidSlot | null)[] = [null, null, null, null];
  private held = 0;
  private me: At = { x: 0, y: 0 };
  private myEl = '';

  constructor(private go: (id: string, slots: VoidSlot[]) => void) { Hub.listeners.add(this.listener); }
  close(): void { Hub.listeners.delete(this.listener); }

  /** The platform under you, whoever's it is. */
  under(p: At): VoidEl | null { return VOID_ELS.find((el) => onPad(p, el)) ?? null; }
  label(p: At): string | null {
    const el = this.under(p);
    if (!el) return null;
    if (el !== this.myEl) return `Only ${findElementDef(el)?.name} can stand here`;
    const left = VOID_ELS.filter((_, i) => !this.on[i]).map((e) => findElementDef(e)?.name);
    return left.length ? `Waiting for ${left.join(', ')}` : 'Stand still…';
  }

  private listener: HubListener = {
    onDirect: (from, m: HubDirect) => {
      if (m.k !== 'vd-go' || typeof m.id !== 'string' || !m.id.startsWith(`${from}-`) || !Array.isArray(m.slots) || m.slots.length !== 4) return;
      // Only for somebody who is standing there waiting for it.
      if (!isVoidEl(this.myEl) || !onPad(this.me, this.myEl)) return;
      const slots = m.slots.map((s, i): VoidSlot => ({ el: VOID_ELS[i], who: String(s?.who ?? '').slice(0, 16), bot: !!s?.bot, name: cleanText(String(s?.name ?? '').slice(0, 14)) || 'Somebody', skin: typeof s?.skin === 'string' ? s.skin.slice(0, 40) : null, mastered: false }));
      if (slots.some((s) => s.who === from && !s.bot) && slots[VOID_ELS.indexOf(this.myEl)].who === Hub.uid) this.go(m.id.slice(0, 40), slots);
    },
  };

  /** `bots`: where the regulars are. */
  update(delta: number, me: At, bots: readonly { bot: { id: string; name: string }; x: number; y: number; m: boolean }[]): void {
    const mine = Hub.cardOf(Hub.uid);
    this.me = me; this.myEl = mine?.element ?? '';
    const people = [{ uid: Hub.uid, card: mine, pos: { z: 'hub', x: me.x, y: me.y } }, ...Hub.others.values()].filter((p) => p.pos.z === 'hub').sort((a, b) => (a.uid < b.uid ? -1 : 1));
    this.on = VOID_ELS.map((el) => {
      const p = people.find((q) => q.card?.element === el && onPad(q.pos, el)), v = Calls.visits.find((q) => q.call === 'void' && q.el === el);
      if (p) { if (v) Calls.leave(v, 'All yours.'); return { el, who: p.uid, bot: false, name: p.card!.name, skin: p.card!.skin, mastered: false }; }
      const b = v && bots.find((q) => q.bot.id === v.bot.id);
      return b && onPad(b, el) ? { el, who: b.bot.id, bot: true, name: b.bot.name, skin: null, mastered: false } : null;
    });
    const all = this.on.every((s) => s), waiting = this.on.filter((s) => s && !s.bot).map((s) => s!.who).sort(), rank = waiting.indexOf(Hub.uid);
    this.held = all && rank >= 0 ? this.held + delta : Math.max(0, this.held - delta * 2);
    // Lowest name goes first; the others give them time to, in case they see an empty platform.
    if (this.held < HOLD_MS + rank * 1800) return;
    this.held = 0;
    const id = `${Hub.uid}-${Date.now().toString(36)}`, slots = this.on as VoidSlot[];
    for (const s of slots) if (!s.bot && s.who !== Hub.uid) Hub.sendTo(s.who, { k: 'vd-go', id, slots });
    this.go(id, slots);
  }

  draw(g: G, air: G, time: number): void {
    const k = Math.min(1, this.held / HOLD_MS), s = time / 1000;
    VOID_ELS.forEach((el, i) => drawPad(g, VOID_PADS[i].x, VOID_PADS[i].y, el, !!this.on[i], s));
    if (k <= 0) return;
    // Lines of void run from the platforms into the shrine.
    VOID_PADS.forEach((p, i) => { const tx = SHRINE.x, ty = SHRINE.y - 60, x = p.x + (tx - p.x) * k, y = p.y + (ty - p.y) * k; for (const [w, c, a] of [[13, 0x5a10a0, 0.35], [6, 0xa94dff, 0.8], [2, 0xffffff, 1]] as const) { air.lineStyle(w, c, a); air.lineBetween(p.x, p.y, x + Math.sin(s * 30 + i) * 3, y); } });
    for (let i = 4; i > 0; i--) { air.fillStyle(0x3a0a78, 0.16 * k); air.fillCircle(SHRINE.x, SHRINE.y - 70, (24 + i * 17) * k); }
    air.fillStyle(0x05020c, k); air.fillCircle(SHRINE.x, SHRINE.y - 70, 26 * k); air.lineStyle(3, 0xc77dff, k); air.strokeCircle(SHRINE.x, SHRINE.y - 70, 26 * k + Math.sin(s * 9) * 2);
  }
}

function drawPad(g: G, x: number, y: number, el: VoidEl, lit: boolean, s: number): void {
  const c = VOID_COLOR[el], stone = 0x6a6480, V = (px: number, py: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + px, y + py), ink = lit ? mix(c, 0xffffff, 0.35) : mix(c, 0x2a2438, 0.45), p = 0.5 + 0.5 * Math.sin(s * 3);
  if (lit) for (let i = 4; i > 0; i--) { g.fillStyle(c, 0.07 + p * 0.02); g.fillEllipse(x, y, 92 + i * 20, 60 + i * 14); }
  g.fillStyle(0, 0.28); g.fillEllipse(x, y + 10, 100, 58); g.fillStyle(mix(stone, 0, 0.5), 1); g.fillEllipse(x, y + 7, 94, 58); g.fillStyle(mix(stone, 0, 0.2), 1); g.fillEllipse(x, y + 2, 94, 58); g.fillStyle(stone, 1); g.fillEllipse(x, y, 90, 54);
  g.fillStyle(0x2b2540, 1); g.fillEllipse(x, y, 76, 45); g.lineStyle(2.4, ink, 0.95); g.strokeEllipse(x, y, 76, 45);
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; g.fillStyle(lit ? c : mix(stone, 0, 0.35), 1); g.fillEllipse(x + Math.cos(a) * 41.5, y + Math.sin(a) * 24.8, 5, 3.4); }
  switch (el) {
    case 'subterfuge': // A dollar sign, struck like a coin.
      g.lineStyle(4.5, ink, 1); g.beginPath(); g.moveTo(x + 10, y - 9); g.lineTo(x + 5, y - 13); g.lineTo(x - 6, y - 13); g.lineTo(x - 11, y - 8); g.lineTo(x - 7, y - 2); g.lineTo(x + 7, y + 2); g.lineTo(x + 11, y + 8); g.lineTo(x + 6, y + 13); g.lineTo(x - 5, y + 13); g.lineTo(x - 10, y + 9); g.strokePath(); g.lineStyle(3, ink, 1); g.lineBetween(x, y - 18, x, y + 18); return;
    case 'gluttony': // A tree.
      taper(g, x, y + 17, x + 1, y + 6, x, y - 3, 9, 5, ink, 0, 0); for (const d of [-1, 1]) taper(g, x, y + 4, x + d * 7, y + 2, x + d * 11, y - 5, 4, 2, ink, 0, 0);
      g.fillStyle(ink, 1); for (const [dx, dy, r] of [[0, -11, 9], [-11, -6, 7], [11, -6, 7], [-6, -13, 6], [7, -13, 6]]) g.fillEllipse(x + dx, y + dy, r * 2, r * 1.6); g.fillStyle(0x2b2540, 0.55); for (const [dx, dy] of [[-4, -10], [6, -8], [-11, -5]]) g.fillCircle(x + dx, y + dy, 1.8); return;
    case 'earth': // A mountain, snow on it.
      g.fillStyle(ink, 1); g.fillPoints([V(-29, 13), V(-14, -5), V(-9, 0), V(3, -18), V(15, -2), V(19, -5), V(30, 13)], true); g.fillStyle(0x2b2540, 0.6); g.fillPoints([V(3, -18), V(15, -2), V(22, 13), V(7, 13), V(9, 1), V(2, -5)], true); g.fillStyle(0xf4efff, 1); g.fillPoints([V(3, -18), V(-3, -9), V(0, -7), V(3, -10), V(6, -6), V(10, -9)], true); return;
    default: // A bolt.
      g.fillStyle(ink, 1); g.fillPoints([V(7, -20), V(-13, 3), V(-2, 3), V(-8, 20), V(14, -5), V(3, -5)], true); g.fillStyle(0xffffff, lit ? 0.8 : 0.25); g.fillPoints([V(4, -14), V(-7, 1), V(-3, 1), V(4, -8)], true);
  }
}
