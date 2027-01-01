import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { Owner } from './KitModule';

/** What a contract counts. The kit reports each through `note`. */
export type Deed = 'silence' | 'knife' | 'hollow' | 'far' | 'det3' | 'wound' | 'restock' | 'panic' | 'damage';
/** How somebody died to a Silence user. More than one can be true. */
export type KillWay = 'knife' | 'bullet' | 'detonation' | 'silenced' | 'wounded';

interface Goal { deed: Deed; n: number; text: string; /** Only with this upgrade. */ needs?: 'e' | 'r' | 'f' }
interface Reward {
  text: string;
  dmg?: number; speed?: number; ms?: number;
  heal?: number; ult?: number; aura?: number; ready?: boolean;
}
interface Hunt { way: KillWay; text: string; needs?: 'e' }

const GOALS: Goal[] = [
  { deed: 'silence', n: 3, text: 'Silence enemies 3 times' },
  { deed: 'knife', n: 5, text: 'Land 5 knife hits' },
  { deed: 'hollow', n: 4, text: 'Land 4 hollow points' },
  { deed: 'far', n: 6, text: 'Land 6 long range shots' },
  { deed: 'det3', n: 1, text: 'Detonate 3 effects at once' },
  { deed: 'damage', n: 80, text: 'Deal 80 damage' },
  { deed: 'wound', n: 3, text: 'Wound enemies 3 times', needs: 'e' },
  { deed: 'restock', n: 1, text: 'Slash with Restock', needs: 'r' },
  { deed: 'panic', n: 2, text: 'Panic enemies 2 times', needs: 'f' },
];
const REWARDS: Reward[] = [
  { text: '+15% damage for 12s', dmg: 0.15, ms: 12000 },
  { text: '+20% speed for 12s', speed: 0.2, ms: 12000 },
  { text: 'Heal 20', heal: 20 },
  { text: '+50 ultimate charge', ult: 50 },
  { text: 'E and F ready', ready: true },
  { text: '+8 Deadly Focus stacks', aura: 8 },
];
/** Only with more than one enemy about: one of them, in one way. */
const HUNTS: Hunt[] = [
  { way: 'knife', text: 'Kill them with your knife' },
  { way: 'bullet', text: 'Kill them with a bullet' },
  { way: 'detonation', text: 'Kill them with Focus (F)' },
  { way: 'silenced', text: 'Kill them while silenced' },
  { way: 'wounded', text: 'Kill them while wounded', needs: 'e' },
];
const PRIZES: Reward[] = [
  { text: '+50% damage for 20s', dmg: 0.5, ms: 20000 },
  { text: '+30% damage, speed 20s', dmg: 0.3, speed: 0.3, ms: 20000 },
  { text: 'Heal 80', heal: 80 },
  { text: 'Muffle fully charged', ult: 1000 },
];
const SLOTS = 2;
const DONE_MS = 1300;
/** An empty slot waits this long before the next contract is pinned up. */
const NEXT_MS = 3000;
const HUNT_NEXT_MS = 8000;
/** No headway on an ordinary one for this long and it is swapped for another: not every fight suits every contract. */
const STALE_MS = 45000;

export interface Contract {
  extreme: boolean;
  goal: Goal | Hunt;
  reward: Reward;
  have: number;
  need: number;
  target: Fighter | null;
  born: number;
  /** Last time it moved along. */
  movedAt: number;
  /** When it was finished (or lost), and which. */
  endedAt: number;
  won: boolean;
}
interface Buff { dmg: number; speed: number; until: number; text: string }
interface Side { slots: (Contract | null)[]; nextAt: number[]; hunt: Contract | null; huntAt: number; buffs: Buff[] }

export interface ContractsHost {
  now(): number;
  scene(): Phaser.Scene;
  size(): { w: number; h: number };
  has(owner: Owner, slot: string): boolean;
  /** Everybody this side could be sent after. */
  marks(owner: Owner): Fighter[];
  alive(f: Fighter): boolean;
  heal(owner: Owner, n: number): void;
  ult(owner: Owner, n: number): void;
  aura(owner: Owner, n: number): void;
  ready(owner: Owner): void;
  paid(owner: Owner, c: Contract): void;
}

const makeSide = (): Side => ({ slots: new Array(SLOTS).fill(null), nextAt: new Array(SLOTS).fill(0), hunt: null, huntAt: 0, buffs: [] });

/** Bounty Hunter (Q upgrade): the contracts, what they pay, and the papers in the corner. */
export class SilenceContracts {
  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private gfx: Phaser.GameObjects.Graphics | null = null;
  private texts: Phaser.GameObjects.Text[] = [];

  constructor(private host: ContractsHost) {}

  side(owner: Owner): Side { return this.sides[owner]; }
  get layers(): Phaser.GameObjects.GameObject[] { return [...(this.gfx ? [this.gfx] : []), ...this.texts]; }

  reset(): void {
    this.sides = { player: makeSide(), npc: makeSide() };
    this.hide();
  }
  private hide(): void {
    this.gfx?.destroy(); this.gfx = null;
    for (const t of this.texts) t.destroy();
    this.texts = [];
  }
  drop(owner: Owner): void { this.sides[owner] = makeSide(); }

  damageMult(owner: Owner): number { return 1 + this.live(owner).reduce((n, b) => n + b.dmg, 0); }
  speedMult(owner: Owner): number { return 1 + this.live(owner).reduce((n, b) => n + b.speed, 0); }
  /** The buffs running now, newest last, for the status tray. */
  live(owner: Owner): Buff[] { const now = this.host.now(); return this.sides[owner].buffs.filter((b) => b.until > now); }
  huntTarget(owner: Owner): Fighter | null { const c = this.sides[owner].hunt; return c && !c.endedAt ? c.target : null; }

  note(owner: Owner, deed: Deed, n = 1): void {
    for (const c of this.sides[owner].slots) {
      if (!c || c.endedAt || (c.goal as Goal).deed !== deed) continue;
      c.have = Math.min(c.need, c.have + n);
      c.movedAt = this.host.now();
      if (c.have >= c.need) this.finish(owner, c);
    }
  }

  /** A Silence user's own blow killed `f`. */
  noteKill(owner: Owner, f: Fighter, ways: KillWay[]): void {
    const c = this.sides[owner].hunt;
    if (!c || c.endedAt || c.target !== f) return;
    if (ways.includes((c.goal as Hunt).way)) { c.have = 1; this.finish(owner, c); } else c.endedAt = this.host.now();
  }

  private finish(owner: Owner, c: Contract): void {
    const { host } = this, r = c.reward;
    c.endedAt = host.now();
    c.won = true;
    if (r.ms) this.sides[owner].buffs.push({ dmg: r.dmg ?? 0, speed: r.speed ?? 0, until: host.now() + r.ms, text: r.text });
    if (r.heal) host.heal(owner, r.heal);
    if (r.ult) host.ult(owner, r.ult);
    if (r.aura) host.aura(owner, r.aura);
    if (r.ready) host.ready(owner);
    host.paid(owner, c);
  }

  private draw1<T>(list: T[], not: (x: T) => boolean): T {
    const open = list.filter((x) => !not(x));
    return Phaser.Utils.Array.GetRandom(open.length ? open : list);
  }

  tick(owner: Owner): void {
    const s = this.sides[owner], now = this.host.now(), up = (n?: string): boolean => !n || this.host.has(owner, n);
    s.buffs = s.buffs.filter((b) => b.until > now);
    const blank = (over: Partial<Contract>): Contract => ({ extreme: false, goal: GOALS[0], reward: REWARDS[0], have: 0, need: 1, target: null, born: now, movedAt: now, endedAt: 0, won: false, ...over });
    s.slots.forEach((c, i) => {
      if (c && !c.endedAt && now - c.movedAt > STALE_MS) c.endedAt = now;
      if (c && c.endedAt && now - c.endedAt > DONE_MS) { s.slots[i] = null; s.nextAt[i] = now + NEXT_MS; }
      if (s.slots[i] || now < s.nextAt[i]) return;
      const other = s.slots[1 - i];
      const goal = this.draw1(GOALS.filter((g) => up(g.needs)), (g) => g === other?.goal || g === c?.goal);
      s.slots[i] = blank({ goal, need: goal.n, reward: this.draw1(REWARDS, (r) => r === other?.reward) });
    });
    const h = s.hunt;
    // Somebody else got to them first.
    if (h && !h.endedAt && (!h.target || !this.host.alive(h.target))) h.endedAt = now;
    if (h && h.endedAt && now - h.endedAt > DONE_MS) { s.hunt = null; s.huntAt = now + HUNT_NEXT_MS; }
    if (!s.hunt && now >= s.huntAt) {
      const marks = this.host.marks(owner);
      if (marks.length > 1) {
        s.hunt = blank({ extreme: true, goal: this.draw1(HUNTS.filter((g) => up(g.needs)), () => false), reward: this.draw1(PRIZES, () => false), target: Phaser.Utils.Array.GetRandom(marks) });
      }
    }
  }

  /** The papers pinned in the bottom right corner, and the sights on whoever the extreme one names. */
  draw(shown: boolean, world: Phaser.GameObjects.Graphics, t: number, over: { x: number; y: number }): void {
    if (!shown) { if (this.gfx) this.hide(); return; }
    const scene = this.host.scene(), now = this.host.now(), s = this.sides.player, { w, h } = this.host.size();
    if (!this.gfx) this.gfx = scene.add.graphics().setDepth(20.6).setScrollFactor(0);
    const g = this.gfx;
    g.clear();
    const mark = this.huntTarget('player');
    if (mark && mark.visible) {
      const r = 30 + Math.sin(t * 5) * 2;
      world.lineStyle(3.4, 0x111114, 0.9);
      world.strokeCircle(mark.x, mark.y, r);
      world.lineStyle(1.8, 0xf4cc58, 1);
      world.strokeCircle(mark.x, mark.y, r);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + t * 0.6;
        world.lineBetween(mark.x + Math.cos(a) * (r - 6), mark.y + Math.sin(a) * (r - 6), mark.x + Math.cos(a) * (r + 7), mark.y + Math.sin(a) * (r + 7));
      }
    }
    const list = [...(s.hunt ? [s.hunt] : []), ...s.slots.filter((c): c is Contract => !!c)];
    const W = 192, H = 42, GAP = 5, x0 = w - W - 8;
    const top = h - 62 - list.length * (H + GAP);
    // It gets out of the way of anybody fighting under it.
    const a = over.x > x0 - 20 && over.y > top - 20 ? 0.35 : 0.95;
    let n = 0;
    const text = (str: string, x: number, y: number, size: number, color: string, alpha: number, bold = false): void => {
      let q = this.texts[n++];
      if (!q) this.texts.push(q = scene.add.text(0, 0, '', { fontFamily: 'Arial', fontSize: `${size}px` }).setDepth(20.7).setScrollFactor(0));
      if (q.text !== str) q.setText(str);
      const st = bold ? 'bold' : 'normal';
      if (q.style.color !== color || q.style.fontStyle !== st || q.style.fontSize !== `${size}px`) q.setStyle({ color, fontStyle: st, fontSize: `${size}px` });
      q.setPosition(x, y).setAlpha(alpha).setVisible(true);
    };
    list.forEach((c, i) => {
      const inK = Phaser.Math.Easing.Cubic.Out(Math.min(1, (now - c.born) / 320));
      const outK = c.endedAt ? Phaser.Math.Clamp((now - c.endedAt - DONE_MS + 260) / 260, 0, 1) : 0;
      const x = x0 + (1 - inK + outK) * (W + 20), y = top + i * (H + GAP), lost = !!c.endedAt && !c.won;
      const paper = c.extreme ? 0x1a1216 : 0xe8e4d8, ink = c.extreme ? '#f6ead0' : '#1a1a1e', edge = c.extreme ? 0xf4cc58 : 0x111114;
      g.fillStyle(0x000000, 0.35 * a);
      g.fillRect(x + 3, y + 3, W, H);
      g.fillStyle(paper, a);
      g.fillRect(x, y, W, H);
      g.lineStyle(c.extreme ? 2 : 1.4, edge, a);
      g.strokeRect(x, y, W, H);
      // A torn corner, a red pin, and how far along it is.
      g.fillStyle(edge, a);
      g.fillTriangle(x + W, y + H - 9, x + W, y + H, x + W - 9, y + H);
      g.fillStyle(0xe0141e, a);
      g.fillCircle(x + 9, y + 9, 3.4);
      g.fillStyle(0xffffff, 0.7 * a);
      g.fillCircle(x + 8, y + 8, 1.1);
      g.fillStyle(0x000000, 0.25 * a);
      g.fillRect(x, y + H - 4, W, 4);
      g.fillStyle(c.extreme ? 0xf4cc58 : 0xe0141e, a);
      g.fillRect(x, y + H - 4, W * (c.have / c.need), 4);
      text(c.goal.text, x + 18, y + 4, 11, ink, a, true);
      const count = c.need > 1 ? `  ${Math.floor(c.have)}/${c.need}` : '';
      text(`${c.reward.text}${count}`, x + 18, y + 20, 11, c.extreme ? '#f4cc58' : '#a01018', a);
      if (!c.endedAt) return;
      // Stamped.
      g.fillStyle(lost ? 0x3a3a40 : 0xe0141e, 0.9 * a);
      g.fillRect(x + W - 70, y + 12, 62, 18);
      text(lost ? 'VOID' : 'PAID', x + W - 53, y + 14, 12, '#ffffff', a, true);
    });
    for (let i = n; i < this.texts.length; i++) this.texts[i].setVisible(false);
  }
}
