import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import { TroopBody } from '../../entities/TroopBody';
import type { Projectile } from '../../combat/Projectile';
import type { KitArenaApi, Owner } from './KitModule';

/**
 * Festivity's Wrap (F): the bundle rolling across the floor, and whoever it has shut in a present.
 *
 * The box is a body of its own (`TroopBody`) standing just in front of its victim on the side they aim at, registered
 * wherever that victim's enemies are looked for, so whatever they throw lands on it: their real kit breaks them out. An arena
 * shot is caught in `blocksShot`, since the arena would otherwise bill it to the duellist behind. What a kit does that
 * touches no body at all still loosens the paper a little (`CHIP`), and it comes off by itself in the end (`BOX_MS`).
 *
 * The victim's machine owns the box online; the other one only draws it, from `jvl-box`. A husk or a companion has no kit
 * to break out with, so its box wears down on a clock while it is stunned.
 */
export interface Roll { x: number; y: number; ang: number; born: number; travelled: number; turned: number; dead: boolean }
export interface Box {
  target: Fighter; body: TroopBody | null; hp: number; max: number; born: number;
  /** Where the victim is held. */
  x: number; y: number;
  hurtAt: number;
  /** A cast of theirs is on its way: if the box has not been touched by then, it takes a chip. */
  chipAt: number; chipFrom: number;
  held: boolean;
  fly: { ang: number; left: number } | null;
}

export const BOX_HP = 35;
const BOX_MS = 9000;
const CHIP = 5, CHIP_AFTER = 480;
const BOX_R = 19, BOX_AHEAD = 15;
/** A husk's box lasts this long. */
const HORDE_BOX_S = 4.5;
/** Nobody is wrapped twice in a row. */
const SAFE_MS = 1500;
const FLY_SPEED = 780;

export interface WrapHost {
  readonly api: KitArenaApi & { addEnemyBody(f: Fighter): void; removeEnemyBody(f: Fighter): void; addPlayerPart(f: Fighter): void; removePlayerPart(f: Fighter): void };
  readonly now: number;
  /** The box came off: by itself, or `thrown` against something. */
  onOpened(owner: Owner, box: Box, x: number, y: number): void;
  onLanded(owner: Owner, box: Box): void;
}

export class WrapDesk {
  boxes: Record<Owner, Box[]> = { player: [], npc: [] };
  private safe = new WeakMap<Fighter, number>();
  private ears = new Map<Fighter, () => void>();

  constructor(private h: WrapHost) {}

  private get online(): boolean { return this.h.api.isOnline && !this.h.api.isInvasion; }
  boxOf(f: Fighter | null | undefined): Box | null { return f ? this.boxes.player.find((b) => b.target === f) ?? this.boxes.npc.find((b) => b.target === f) ?? null : null; }
  canWrap(f: Fighter): boolean { return !f.unstoppable && !(f instanceof TroopBody) && !this.boxOf(f) && this.h.now >= (this.safe.get(f) ?? 0); }

  wrap(owner: Owner, target: Fighter, max: number): void {
    const { api, now } = this.h;
    const box: Box = { target, body: null, hp: max, max, born: now, x: target.x, y: target.y, hurtAt: -9999, chipAt: 0, chipFrom: 0, held: false, fly: null };
    // Only a duellist breaks out by fighting, and only on the machine that plays them.
    if (!target.netGhost && (target === api.player || target === api.npc)) {
      const body = box.body = new TroopBody(api.scene, target.x, target.y, 'Present', 0xd92b2b, max, BOX_R);
      body.onStruck = () => {
        box.hp = Math.max(0, body.hp); box.hurtAt = this.h.now;
        if (owner === 'npc' && this.online) api.broadcast(`jvl-box:${Math.round(box.hp)}`);
      };
      if (owner === 'npc') api.addEnemyBody(body); else { api.player.bodySections.push(body); api.addPlayerPart(body); }
      const ear = (): void => { if (box.chipAt <= this.h.now) { box.chipAt = this.h.now + CHIP_AFTER; box.chipFrom = this.h.now; } };
      target.on('cast', ear);
      this.ears.set(target, () => target.off('cast', ear));
    }
    this.boxes[owner].push(box);
  }

  /** Take the paper off. `quiet`: no burst (the match is over). */
  open(owner: Owner, box: Box, quiet = false): void {
    const { api, now } = this.h;
    if (!this.boxes[owner].includes(box)) return;
    this.boxes[owner] = this.boxes[owner].filter((b) => b !== box);
    this.ears.get(box.target)?.(); this.ears.delete(box.target);
    this.safe.set(box.target, now + SAFE_MS);
    const body = box.body;
    if (body) {
      if (!quiet) { if (owner === 'npc') api.removeEnemyBody(body); else api.removePlayerPart(body); }
      if (api.player) api.player.bodySections = api.player.bodySections.filter((k) => k !== body);
      if (body.active) body.destroy();
    }
    if (!quiet) this.h.onOpened(owner, box, box.x, box.y);
  }

  clear(quiet: boolean): void { for (const o of ['player', 'npc'] as Owner[]) for (const b of [...this.boxes[o]]) this.open(o, b, quiet); }

  /** `carrier` is where a held box rides; `aimOf` is which way its victim is looking. */
  tick(owner: Owner, dt: number, carrier: (b: Box) => { x: number; y: number }, aimOf: (f: Fighter) => number): void {
    const { api, now } = this.h, bounds = api.bounds;
    for (const b of [...this.boxes[owner]]) {
      const t = b.target, ghost = t.netGhost;
      if (!t.active || t.hp <= 0) { this.open(owner, b); continue; }
      if (b.held) { const p = carrier(b); b.x = p.x; b.y = p.y; }
      else if (b.fly) {
        const step = Math.min(FLY_SPEED * dt, b.fly.left);
        const nx = b.x + Math.cos(b.fly.ang) * step, ny = b.y + Math.sin(b.fly.ang) * step;
        b.x = Phaser.Math.Clamp(nx, bounds.left + 24, bounds.right - 24); b.y = Phaser.Math.Clamp(ny, bounds.top + 24, bounds.bottom - 24);
        b.fly.left -= step;
        const struck = api.enemies.find((e) => owner === 'player' && e !== t && !(e instanceof TroopBody) && e.active && e.hp > 0 && Math.hypot(e.x - b.x, e.y - b.y) < 44);
        if (b.fly.left <= 0 || nx !== b.x || ny !== b.y || struck) { b.fly = null; this.h.onLanded(owner, b); continue; }
      } else if (ghost) { b.x = t.x; b.y = t.y; }
      if (ghost && this.online) {
        // Theirs to end. If word never comes, it is not left standing.
        if (now - b.born > BOX_MS + 2500) this.open(owner, b);
        continue;
      }
      if (!ghost) {
        (t.body as Phaser.Physics.Arcade.Body | null)?.reset(b.x, b.y);
        t.mobilityBlockedUntil = Math.max(t.mobilityBlockedUntil, now + 80);
      }
      if (!b.body) {
        t.stunnedUntil = Math.max(t.stunnedUntil, Date.now() + 90); t.earthStunnedUntil = Math.max(t.earthStunnedUntil, now + 90);
        b.hp -= (b.max / HORDE_BOX_S) * dt;
        if (b.hp <= 0) this.open(owner, b);
        continue;
      }
      const a = aimOf(t);
      b.body.place(b.x + Math.cos(a) * BOX_AHEAD, b.y + Math.sin(a) * BOX_AHEAD);
      if (b.chipAt && now >= b.chipAt) { b.chipAt = 0; if (b.hurtAt < b.chipFrom) b.body.takeDamage(CHIP, { source: t, trueDamage: true }); }
      if (!b.body.active || b.body.hp <= 0 || now - b.born > BOX_MS) this.open(owner, b);
    }
  }

  /** An arena shot by the one inside, on its way out through the paper. */
  blocksShot(proj: Projectile): boolean {
    const box = this.boxes[proj.isFromPlayer ? 'npc' : 'player'].find((b) => b.body?.active && b.body.hp > 0);
    if (!box?.body || Math.hypot(proj.x - box.body.x, proj.y - box.body.y) > BOX_R + 26) return false;
    box.body.takeDamage(proj.damage, { source: box.target, sourceX: box.target.x, sourceY: box.target.y });
    spend(proj);
    return true;
  }
}

export function spend(proj: Projectile): void {
  proj.setActive(false).setVisible(false);
  (proj.body as Phaser.Physics.Arcade.Body | null)?.stop();
}
