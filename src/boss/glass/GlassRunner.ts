import type Phaser from 'phaser';
import type { SecretApi } from '../secret/SecretBoss';
import { LEFT, RIGHT } from './GlassCourses';
import { FEET, newBody, stepBody, type Body, type Ground, type Keys } from './GlassMove';

/** Faster than anybody walks: a dash of the element's own. */
const DASH_V = 440;
/** How far dashes and teleports carry between two rests, and how much of that can be up. */
const STRAY = 240, STRAY_UP = 80, REST = 1.6;

/**
 * The player's body while the fight lasts. Everybody runs and jumps the same here, whatever their kit does to a body: the
 * place is worked out before the physics step of each frame and written over whatever the kits asked for. What they did ask for
 * is not wholly lost: a dash or a teleport still carries, up to a point, so a course cannot be flown over.
 *
 * SPACE is taken from the scene's own key, which is switched off: no kit, and no dodge, sees it.
 */
export class GlassRunner {
  readonly b: Body = newBody(100, 500);
  /** The last footing that will still be there. */
  safe = { x: 100, y: 500 };
  /** No standing or steering until told so. */
  held = false;
  min = LEFT + 14; max = RIGHT - 14;
  did: Body['did'] = '';
  private space = false; private dashing = false; private lastV = 0; private went = 0;
  private stray = STRAY; private strayUp = STRAY_UP; private rest = 0;
  private readonly off: (() => void)[] = [];

  constructor(private api: SecretApi) {
    const kb = api.scene.input.keyboard, key = api.keys.space;
    key.enabled = false; key.reset();
    const down = (): void => { if (!this.space) this.b.asked = 0; this.space = true; }, up = (): void => { this.space = false; };
    kb?.on('keydown-SPACE', down); kb?.on('keyup-SPACE', up); api.scene.game.events.on('blur', up);
    this.off.push(() => { kb?.off('keydown-SPACE', down); kb?.off('keyup-SPACE', up); api.scene.game.events.off('blur', up); key.enabled = true; });
  }

  close(): void { for (const f of this.off.splice(0)) f(); }

  put(x: number, y: number): void {
    Object.assign(this.b, newBody(x, y)); this.safe = { x, y };
    (this.api.player.body as Phaser.Physics.Arcade.Body | null)?.reset(x, y);
  }

  knock(vx: number, vy: number, dazed = 0.2): void { const b = this.b; b.vx = vx; b.vy = vy; b.on = null; b.air = 9; b.jumping = false; b.dazed = dazed; }

  private keys(): Keys {
    const k = this.api.keys, turned = this.api.player.invertedControlsUntil > this.api.scene.time.now;
    if (this.held) return { left: false, right: false, down: false, jump: false };
    return { left: turned ? k.d.isDown : k.a.isDown, right: turned ? k.a.isDown : k.d.isDown, down: k.s.isDown, jump: this.space };
  }

  /** Before the physics of a frame. `t` is the clock at the end of it. */
  step(dt: number, t: number, ground: Ground): void {
    const { player } = this.api, pb = player.body as Phaser.Physics.Arcade.Body | null, b = this.b;
    if (!pb) return;
    // Where the kits have put it since, and how fast they want it.
    let sx = player.x - b.x, sy = player.y - b.y;
    // Put back about where it was a moment ago: something holds it in (Justice's ring), and that stands. Sideways only.
    if (Math.abs(sx) > 0.5 && Math.sign(sx) === -Math.sign(this.went) && Math.abs(sx) <= Math.abs(this.went) + 2) { b.x += sx; sx = 0; }
    if (Math.hypot(sx, sy) < 8) { sx = sy = 0; }
    const v = Math.hypot(pb.velocity.x, pb.velocity.y);
    // A dash comes all at once. A kit that builds up speed is only steering a body of its own, and that is not heard.
    this.dashing = v > DASH_V && (this.dashing || this.lastV < DASH_V * 0.7); this.lastV = v;
    if (this.dashing) { sx += pb.velocity.x * dt; sy += Math.min(0, pb.velocity.y * dt); } // Falling is ours alone: some kits have a gravity of their own.
    const want = this.held ? 0 : Math.hypot(sx, sy);
    if (want > 0) {
      const k = Math.min(1, this.stray / want); this.stray -= want * k; this.rest = 0;
      let dy = sy * k; if (dy < 0) { dy = -Math.min(-dy, this.strayUp); this.strayUp += dy; }
      if (k > 0) { b.x += sx * k; b.y += dy; if (Math.abs(dy) > 1) { b.on = null; b.air = 9; } if (!b.on) b.vy = Math.min(b.vy, 0); }
    } else if (b.on && (this.rest += dt) > REST) { this.stray = STRAY; this.strayUp = STRAY_UP; }

    if (this.held) b.asked = 9;
    const x0 = b.x;
    this.did = stepBody(b, this.keys(), dt, ground, t);
    if (b.x < this.min) { b.x = this.min; b.vx = Math.max(0, b.vx); } else if (b.x > this.max) { b.x = this.max; b.vx = Math.min(0, b.vx); }
    if (b.y < 60) { b.y = 60; b.vy = Math.max(0, b.vy); }
    const on = b.on;
    if (on && !on.glide && on.kind !== 'crack') this.safe = { x: Math.max(on.x + 14, Math.min(on.x + on.w - 14, b.x)), y: on.y - FEET };
    this.went = b.x - x0; pb.reset(b.x, b.y);
    if (pb.acceleration.x || pb.acceleration.y) pb.setAcceleration(0, 0);
  }
}
