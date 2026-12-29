import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import type { Ability } from '../Ability';
import { HealthBar } from '../../combat/HealthBar';
import { abilityTags } from '../../data/AbilityTags';
import { getElementCodex } from '../../data/AbilityCodex';
import { ELEMENT_MAP } from '../ElementRegistry';
import type { BaseAvatar } from './ElementVisuals';
import { elementBodyTexture, makeElementAvatar } from './ElementAvatars';
import { ECHO, EchoColorFn, EchoFx, echoChirpLayered } from './EchoVisuals';

/**
 * The Echo summon: a pale double of whoever it was torn off, fighting with that body's own element.
 *
 * It wears the element's real rig, washed out, and casts the element's real abilities through the
 * owner's context with the owner stood where the double is (`castFrom`, the way Mirror re-casts).
 * What it throws hits for `DOUBLE_DAMAGE` of the original. An ability is left out when repeating it
 * would do something to the owner instead of to the enemy: anything that moves, heals or shields its
 * caster, anything held or pressed twice, and ultimates. A click that comes to nothing (out of reach,
 * or one that only works from the real kit's own input) becomes a plain bolt in the element's colour,
 * so a double always has an attack.
 */

type Owner = 'player' | 'npc';

export const DOUBLE_HP = 25;
export const DOUBLE_MS = 10000;
export const DOUBLE_DAMAGE = 0.6;
const DOUBLE_SPEED = 120;
/** Its presses are this much further apart than the original's. */
const CD_MULT = 1.5;
const CLICK_MIN_MS = 1100, CLICK_MAX_MS = 2600;
const SPECIAL_FIRST_MS = 1600, SPECIAL_GAP_MS = 1500;
const CAST_REACH = 420;
/** How long a click has to show something for itself before the bolt goes instead. */
const DUD_MS = 260;
const BOLT_SPEED = 380, BOLT_DAMAGE = 7, BOLT_LIFE_MS = 1600;
const SHOT_BITE = 8, SHOT_REACH = 20;

export interface EchoDoubleApi {
  readonly scene: Phaser.Scene;
  readonly projectiles: Phaser.Physics.Arcade.Group;
  readonly width: number;
  readonly height: number;
  fighter(owner: Owner): Fighter;
  foes(owner: Owner): Fighter[];
  fx(owner: Owner): EchoFx;
  col(owner: Owner): EchoColorFn;
  hitFlash(x: number, y: number, color: number): void;
  /** Cast `ability` for `owner` from (fx, fy) at (tx, ty), leaving the owner's own body as it was. */
  castFrom(owner: Owner, ability: Ability, fx: number, fy: number, tx: number, ty: number): void;
}

interface Double {
  owner: Owner;
  el: string;
  x: number;
  y: number;
  hp: number;
  lit: boolean;
  bornAt: number;
  expiresAt: number;
  bar: HealthBar;
  rig: BaseAvatar | null;
  body: Phaser.GameObjects.Image | null;
  click: Ability | null;
  clickAt: number;
  specials: { ability: Ability; at: number }[];
  specialAt: number;
  /** Set after a click with nothing to show yet: the bolt goes at `at` unless the target is hurt first. */
  dud: { at: number; target: Fighter; taken: number } | null;
  /** Its click needs to be close: it walks right up instead of keeping its distance. */
  close: boolean;
  strafe: number;
  strafeAt: number;
}

interface Bolt { owner: Owner; x: number; y: number; vx: number; vy: number; bornAt: number; color: number }

/**
 * Abilities whose codex tags don't show that they are about the caster: Atom's moves dash or shrink the
 * body they belong to depending on its size, and Signal's change the show on a screen both fighters share.
 */
const OWNER_ONLY = new Set(['atom-click', 'atom-cut', 'atom-r', 'atom-f', 'sig-channel', 'sig-rig']);

/** Can a double press this without it landing on the owner instead? */
function repeatable(el: string, a: Ability): boolean {
  if (a.isUltimate || a.displayKey === 'Q' || OWNER_ONLY.has(a.id)) return false;
  const tags = abilityTags(a.id);
  if (tags.includes('hold') || tags.includes('recast')) return false;
  const fx = getElementCodex(el)?.abilities?.[a.id]?.effects ?? [];
  return fx.some((e) => e.tag === 'damage' || e.tag === 'dot')
    && !fx.some((e) => e.tag === 'movement' || e.tag === 'heal' || e.tag === 'shield' || e.tag === 'summon');
}

function clickRepeatable(el: string, a: Ability): boolean {
  if (OWNER_ONLY.has(a.id)) return false;
  const fx = getElementCodex(el)?.abilities?.[a.id]?.effects ?? [];
  return !fx.some((e) => e.tag === 'movement');
}

export class EchoDoubles {
  readonly list: Double[] = [];
  private bolts: Bolt[] = [];

  constructor(private api: EchoDoubleApi) {}

  reset(): void {
    for (const d of this.list) this.drop(d);
    this.list.length = 0;
    this.bolts = [];
  }

  private drop(d: Double): void {
    d.bar.destroy();
    d.rig?.destroy();
    d.body?.destroy();
  }

  get busy(): boolean { return this.list.length > 0 || this.bolts.length > 0; }

  /** `look` is the texture of the body it came off, for a husk or anything else without an element's own. */
  spawn(owner: Owner, el: string, x: number, y: number, lit: boolean, look?: string): void {
    const { scene } = this.api;
    const now = scene.time.now;
    const element = ELEMENT_MAP[el];
    const wash = (c: number): number => mix(this.api.col(owner)(c), ECHO.pale, 0.45);
    const bar = new HealthBar(scene, DOUBLE_HP);
    bar['graphics'].setDepth(17);
    const tex = elementBodyTexture(scene, el) ?? look;
    // An Echo's own shout goes through the kit, not a cast context, so an echo of an Echo throws bolts.
    const kit = el === 'echo' || !element ? [] : element.abilities;
    const click = kit.find((a) => a.displayKey === 'Click') ?? null;
    this.list.push({
      owner, el, x, y, hp: DOUBLE_HP, lit, bornAt: now, expiresAt: now + DOUBLE_MS, bar,
      rig: makeElementAvatar(el, scene, wash),
      body: tex ? scene.add.image(x, y, tex).setDepth(5).setTint(0xb8c0ff).setAlpha(0.6) : null,
      click: click && clickRepeatable(el, click) ? click : null,
      clickAt: now + 500,
      specials: kit.filter((a) => a.displayKey !== 'Click' && repeatable(el, a)).map((ability) => ({ ability, at: 0 })),
      specialAt: now + SPECIAL_FIRST_MS,
      dud: null, close: false, strafe: Math.random() < 0.5 ? 1 : -1, strafeAt: 0,
    });
  }

  update(time: number, delta: number): void {
    const { api } = this;
    const dt = delta / 1000;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i];
      if (d.hp <= 0 || time > d.expiresAt) {
        // It comes apart the way it was made: one last pulse and a scatter of motes.
        api.fx(d.owner).ring(d.x, d.y, 6, 40, ECHO.slate, 380, 18, 6);
        api.fx(d.owner).motes(d.x, d.y, 9, { speed: 90, size: 2, life: 620, color: ECHO.pale });
        this.drop(d);
        this.list.splice(i, 1);
        continue;
      }
      const target = nearest(api.foes(d.owner), d.x, d.y);
      if (target) {
        this.walk(d, target, time, dt);
        this.act(d, target, time);
      }
      this.takeShots(d);
      const look = target ? Math.atan2(target.y - d.y, target.x - d.x) : 0;
      // It flickers: never quite all there, and less so as its time runs out.
      const left = Phaser.Math.Clamp((d.expiresAt - time) / 1500, 0, 1);
      const a = (0.62 + 0.12 * Math.sin(time / 70) * Math.sin(time / 190)) * (0.35 + 0.65 * left);
      d.body?.setPosition(d.x, d.y).setAlpha(a);
      d.rig?.setFacing(look);
      d.rig?.update(delta, d.x, d.y, a);
      d.bar.update(d.x, d.y, d.hp);
    }
    this.updateBolts(time, dt);
  }

  private walk(d: Double, target: Fighter, time: number, dt: number): void {
    const dist = Math.hypot(target.x - d.x, target.y - d.y);
    const a = Math.atan2(target.y - d.y, target.x - d.x);
    const want = d.close ? 48 : 170;
    if (time > d.strafeAt) { d.strafe *= -1; d.strafeAt = time + Phaser.Math.Between(800, 1700); }
    let go = a, k = 1;
    if (dist > want + 24) go = a;
    else if (dist < want * 0.6) { go = a + Math.PI; k = 0.7; }
    else { go = a + (Math.PI / 2) * d.strafe; k = 0.45; }
    d.x = Phaser.Math.Clamp(d.x + Math.cos(go) * DOUBLE_SPEED * k * dt, 36, this.api.width - 36);
    d.y = Phaser.Math.Clamp(d.y + Math.sin(go) * DOUBLE_SPEED * k * dt, 36, this.api.height - 36);
  }

  private act(d: Double, target: Fighter, time: number): void {
    if (d.dud) {
      if (target !== d.dud.target || d.dud.target.rawDamageTaken > d.dud.taken) d.dud = null;
      else if (time >= d.dud.at) {
        d.dud = null;
        // Nothing reached them. A swing that fell short is worth closing in for next time.
        d.close = true;
        this.bolt(d, target);
      }
    }
    if (Math.hypot(target.x - d.x, target.y - d.y) > CAST_REACH) return;

    if (time >= d.specialAt) {
      const ready = d.specials.filter((s) => time >= s.at);
      const s = ready[Math.floor(Math.random() * ready.length)];
      if (s) {
        d.specialAt = time + SPECIAL_GAP_MS;
        s.at = time + Math.max(3000, s.ability.cooldown * CD_MULT);
        this.press(d, s.ability, target);
        return;
      }
    }
    if (time < d.clickAt) return;
    d.clickAt = time + Phaser.Math.Clamp((d.click?.cooldown ?? 1200) * CD_MULT, CLICK_MIN_MS, CLICK_MAX_MS);
    if (!d.click) { this.bolt(d, target); return; }
    const taken = target.rawDamageTaken;
    if (this.press(d, d.click, target) === 0) d.dud = { at: time + DUD_MS, target, taken };
  }

  /** Cast one of the original's abilities from here. Returns how many shots it put in the air. */
  private press(d: Double, ability: Ability, target: Fighter): number {
    const a = Math.atan2(target.y - d.y, target.x - d.x);
    d.rig?.play('punch', a);
    this.api.fx(d.owner).chirp(d.x, d.y, a, { reach: 26, color: ECHO.slate, waves: 2, duration: 260 });
    const before = new Set(this.api.projectiles.getChildren());
    this.api.castFrom(d.owner, ability, d.x, d.y, target.x, target.y);
    let shots = 0;
    for (const go of this.api.projectiles.getChildren() as Projectile[]) {
      if (before.has(go) || !go.active || go.isFromPlayer !== (d.owner === 'player')) continue;
      go.damage = Math.max(1, Math.round(go.damage * DOUBLE_DAMAGE));
      shots++;
    }
    return shots;
  }

  private bolt(d: Double, target: Fighter): void {
    const a = Math.atan2(target.y - d.y, target.x - d.x);
    d.rig?.play('punch', a);
    this.bolts.push({
      owner: d.owner, x: d.x, y: d.y, vx: Math.cos(a) * BOLT_SPEED, vy: Math.sin(a) * BOLT_SPEED,
      bornAt: this.api.scene.time.now, color: ELEMENT_MAP[d.el]?.color ?? ECHO.pale,
    });
  }

  /** The other side's shots break it, and it eats the shot. */
  private takeShots(d: Double): void {
    for (const go of this.api.projectiles.getChildren() as Projectile[]) {
      if (!go.active || go.isFromPlayer === (d.owner === 'player')) continue;
      if (Math.hypot(go.x - d.x, go.y - d.y) > SHOT_REACH) continue;
      d.hp -= SHOT_BITE;
      this.api.hitFlash(d.x, d.y, ECHO.lilac);
      this.api.fx(d.owner).motes(d.x, d.y, 5, {
        speed: 110, angle: Math.atan2(d.y - go.y, d.x - go.x), spread: 1, size: 2, life: 420,
      });
      go.setActive(false).setVisible(false);
    }
  }

  private updateBolts(time: number, dt: number): void {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const hit = this.api.foes(b.owner).find((f) => Math.hypot(f.x - b.x, f.y - b.y) <= 24 * Math.max(1, f.sizeMult));
      if (hit) {
        hit.takeDamage(BOLT_DAMAGE, { source: this.api.fighter(b.owner), sourceX: b.x, sourceY: b.y });
        this.api.hitFlash(hit.x, hit.y, b.color);
        this.api.fx(b.owner).ring(b.x, b.y, 4, 30, b.color, 300, 18, 5);
      }
      if (hit || time - b.bornAt > BOLT_LIFE_MS) this.bolts.splice(i, 1);
    }
  }

  /** Over the fog: the sound it is made of, and its bolts. */
  paint(g: Phaser.GameObjects.Graphics, t: number): void {
    for (const d of this.list) {
      const col = this.api.col(d.owner);
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.9 + i / 3) % 1;
        echoChirpLayered(g, col, d.x, d.y, t * 0.8 + i * 2.1, 17 + p * 13, 0.6, 5 * (1 - p),
          ECHO.pale, 0.55 * (1 - p), 3, i, false);
      }
    }
    for (const b of this.bolts) {
      const a = Math.atan2(b.vy, b.vx);
      const col = this.api.col(b.owner);
      echoChirpLayered(g, col, b.x - Math.cos(a) * 8, b.y - Math.sin(a) * 8, a, 7, 0.8, 7, b.color, 0.35, 3, 1, false);
      echoChirpLayered(g, col, b.x, b.y, a, 9, 0.8, 9, b.color, 0.95, 3, 0);
    }
  }
}

export function nearest(list: Fighter[], x: number, y: number): Fighter | null {
  let best: Fighter | null = null, bd = Infinity;
  for (const f of list) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bd) { bd = d; best = f; }
  }
  return best;
}

function mix(a: number, b: number, k: number): number {
  const ch = (s: number): number => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s;
  return ch(16) | ch(8) | ch(0);
}
