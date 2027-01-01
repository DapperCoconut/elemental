import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import { TroopBody } from '../../entities/TroopBody';
import { drawSorrow } from './EmotionUpgradeVisuals';

/**
 * Emotion's R+, Total Despair: whoever is Depressed turns on their own side.
 *
 * - A body with others beside it (husks, a 2V2 pair, a duellist with soldiers) throws sorrow at the
 *   nearest of them.
 * - A summon with no body of its own (most kits' creatures and turrets) is found through Splice's
 *   Graft, read only, and struck down through Ruin's purge: each kit already knows what counts.
 * - Emotion's own soldiers do it with the weapons they carry; EmotionKit runs those.
 *
 * Alone on the field, they have nobody to turn on, and nothing extra happens.
 *
 * Online, each machine runs it for its own side: the victim's sim owns the victim's summons. In an
 * Invasion it is whoever cast it, since husk hits already travel.
 */

type Owner = 'player' | 'npc';
interface Pt { x: number; y: number }

export const SORROW_DMG = 10;
export const SORROW_EVERY_MS = 1200;
/** A bodiless summon has no health the kit can see: one goes at a time, more slowly. */
export const RAZE_EVERY_MS = 2000;
export const SORROW_REACH = 420;
const SORROW_SPEED = 520;

export interface DespairHost {
  scene: Phaser.Scene;
  now(): number;
  /** Everybody on the same side as this body, itself left out. */
  teammates(f: Fighter): Fighter[];
  /** Summons without a body that `victimOwner` has out, within reach of a point. */
  looseSummons(victimOwner: Owner, x: number, y: number, r: number): Pt[];
  raze(victimOwner: Owner, x: number, y: number): void;
  /** One hit of it, credited to whoever caused the despair. */
  harm(by: Owner, victim: Fighter, dmg: number): void;
  /** Draw it on the other machine too. */
  tell(from: Pt, to: Pt): void;
  land(x: number, y: number): void;
  sound(x: number): void;
}

interface Sorrow { x: number; y: number; ang: number; at: Pt; foe: Fighter | null; raze: Owner | null; by: Owner; real: boolean }

export class EmotionDespair {
  private nextAt = new Map<Fighter, number>();
  private boltsFx: Sorrow[] = [];
  /** Stands where a bodiless summon is, so a bot has something to turn round and aim at. */
  private mark: TroopBody | null = null;
  private lookAt = 0;
  private seen: Pt | null = null;

  constructor(private host: DespairHost) {}

  get busy(): boolean { return this.boltsFx.length > 0; }

  reset(): void {
    this.nextAt.clear();
    this.boltsFx = [];
    this.mark = null;
    this.seen = null;
    this.lookAt = 0;
  }

  nearest(f: Fighter, reach = SORROW_REACH): Fighter | null {
    let best: Fighter | null = null, bd = reach;
    for (const o of this.host.teammates(f)) {
      const d = Math.hypot(o.x - f.x, o.y - f.y);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  private nearestLoose(owner: Owner, f: Fighter): Pt | null {
    let best: Pt | null = null, bd = SORROW_REACH;
    for (const p of this.host.looseSummons(owner, f.x, f.y, SORROW_REACH)) {
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  /** One frame of a despairing body. `owner` is its side, `loose` whether bodiless summons are its to strike. */
  torment(f: Fighter, owner: Owner, by: Owner, loose: boolean): void {
    const now = this.host.now();
    if (now < (this.nextAt.get(f) ?? 0)) return;
    const foe = this.nearest(f);
    const p = foe ?? (loose ? this.nearestLoose(owner, f) : null);
    // Nobody yet: look again shortly, not every frame.
    if (!p) { this.nextAt.set(f, now + 300); return; }
    this.nextAt.set(f, now + (foe ? SORROW_EVERY_MS : RAZE_EVERY_MS));
    this.boltsFx.push({ x: f.x, y: f.y, ang: Math.atan2(p.y - f.y, p.x - f.x), at: { x: p.x, y: p.y }, foe, raze: foe ? null : owner, by, real: true });
    this.host.tell(f, p);
    this.host.sound(f.x);
  }

  /** The other machine threw one: draw it. */
  show(from: Pt, to: Pt): void {
    this.boltsFx.push({ ...from, ang: Math.atan2(to.y - from.y, to.x - from.x), at: to, foe: null, raze: null, by: 'npc', real: false });
  }

  /** Whether this body has anyone, or anything, of its own to turn on. */
  hasPrey(f: Fighter, owner: Owner): boolean { return !!this.nearest(f) || !!this.look(f, owner); }

  private look(f: Fighter, owner: Owner): Pt | null {
    const now = this.host.now();
    if (now >= this.lookAt) { this.lookAt = now + 250; this.seen = this.nearestLoose(owner, f); }
    return this.seen;
  }

  /** Who a despairing bot fights: its own soldier, or a stand-in where its bodiless summon is. */
  botTarget(npc: Fighter): Fighter | null {
    const mate = this.nearest(npc);
    if (mate) return mate;
    const p = this.look(npc, 'npc');
    if (!p) return null;
    if (!this.mark?.active) this.mark = new TroopBody(this.host.scene, p.x, p.y, 'mark', 0, 9999, 10);
    this.mark.place(p.x, p.y);
    return this.mark;
  }

  update(dt: number): void {
    for (const f of this.nextAt.keys()) if (!f.active || f.hp <= 0) this.nextAt.delete(f);
    this.boltsFx = this.boltsFx.filter((b) => {
      if (b.foe) {
        if (!b.foe.active || b.foe.hp <= 0) return false;
        b.at = { x: b.foe.x, y: b.foe.y };
      }
      b.ang = Math.atan2(b.at.y - b.y, b.at.x - b.x);
      const step = SORROW_SPEED * dt;
      if (Math.hypot(b.at.x - b.x, b.at.y - b.y) > step + 6) {
        b.x += Math.cos(b.ang) * step;
        b.y += Math.sin(b.ang) * step;
        return true;
      }
      this.host.land(b.at.x, b.at.y);
      if (b.real && b.foe) this.host.harm(b.by, b.foe, SORROW_DMG);
      else if (b.real && b.raze) this.host.raze(b.raze, b.at.x, b.at.y);
      return false;
    });
  }

  paint(g: Phaser.GameObjects.Graphics, t: number): void {
    for (const b of this.boltsFx) drawSorrow(g, b.x, b.y, b.ang, t);
  }
}
