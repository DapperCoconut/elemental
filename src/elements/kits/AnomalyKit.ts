import Phaser from 'phaser';
import { Sfx } from '../../audio';
import { BossToolkit } from '../../boss/framework/BossToolkit';
import { ELEMENT_DATA_MAP } from '../../data/ElementRoster';
import { isCheatMode } from '../../data/Cheats';
import { BodySection } from '../../entities/BodySection';
import type { DamageOpts, Fighter } from '../../entities/Fighter';
import type { DifficultyConfig, NpcOpponent } from '../../entities/NpcOpponent';
import type { AnomalyKind } from '../../quests/QuestTypes';
import { anomalyChance } from '../../quests/Quests';
import { ANOMALY_NAMES } from '../../quests/QuestText';
import { strokeRune } from '../../ui/quests/StallArt';
import type { Element } from '../Element';
import type { DuoKit } from './DuoKit';
import { makeElementAvatar } from './ElementAvatars';
import { BaseAvatar, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, mixRgb, shadeDark, shadeLight } from './ElementVisuals';

/**
 * Anomalies: some duels have a small rune cut into the arena's border. Press E beside it and the foe changes:
 *
 * - split  (Twin Rune)     two smaller copies of it, both to be beaten
 * - shift  (Shifting Rune) a new element every fifteen seconds
 * - snake  (Serpent Rune)  a long body that bounces off the walls, with far more health
 * - arena  (Living Rune)   it becomes the room: hit the walls to hurt it, its eyes are on the floor
 *
 * In every one of them the foe is still the arena's own `npc`, still running its own AI and element, so abilities on both
 * sides keep working. The snake and the living arena only overrule *where* that body is, at the end of each frame, and
 * put `BodySection`s where the rest of it can be hit.
 */

type G = Phaser.GameObjects.Graphics;

export interface AnomalyArenaApi {
  readonly scene: Phaser.Scene;
  readonly player: Fighter;
  readonly npc: NpcOpponent;
  readonly width: number;
  readonly height: number;
  readonly duo: DuoKit;
  readonly npcElement: Element;
  readonly npcDifficulty: DifficultyConfig;
  readonly npcSpeedMult: number;
  gameEnded(): boolean;
  addEnemy(f: Fighter): void;
  removeEnemy(f: Fighter): void;
  spawnHitFlash(x: number, y: number, color: number): void;
  /** Change the foe's element and body, for the Shifting Rune. */
  becomeElement(id: string): void;
  /** Run a kit whose element nobody is wearing any more, so what it left behind finishes and its rig goes. */
  tickDormant(ids: string[], time: number, delta: number): void;
  win(): void;
}

const KINDS: AnomalyKind[] = ['split', 'shift', 'snake', 'arena'];
/** Rune shape for each, and what to tell the player as it takes hold. */
const RUNE: Record<AnomalyKind, { glyph: number; tell: string }> = {
  split: { glyph: 1, tell: 'Your foe splits in two. Beat both.' },
  shift: { glyph: 4, tell: 'Your foe changes element every 15 seconds.' },
  snake: { glyph: 0, tell: 'Your foe is a serpent. Any part of it can be hit.' },
  arena: { glyph: 3, tell: 'Your foe is the arena. Hit the walls.' },
};
/** Foes whose element already owns their body, their health or their identity: that anomaly would fight with it. */
const OWN_BODY = ['wax', 'quantum', 'mirror', 'immortality', 'alkaline', 'void', 'atom', 'stone', 'gravity', 'gluttony', 'myth'];
const OWN_SELF = ['wax', 'quantum', 'mirror', 'immortality', 'alkaline', 'void', 'myth', 'mercury'];
/** Elements a bot can take up and put down mid-fight. */
const SHIFT_POOL = ['fire', 'water', 'life', 'air', 'earth', 'ice', 'electricity', 'shadow', 'metal', 'plasma'];

const RUNE_COLOR = 0x5ae0c0;
const NEAR = 84;
const SHIFT_MS = 15000;
const HALF_HP = 0.6, HALF_SIZE = 0.82;
const SNAKE_HP = 2.5, SNAKE_PARTS = 15, SNAKE_GAP = 25;
const ARENA_HP = 3.5, WALL_GAP = 66, WALL_R = 36;
/** What one blow does to each further part of the body it reaches, after the first. */
const SPREAD = 0.2;

interface Ledger { at: number; amount: number; part: BodySection | null; body: boolean; busy: boolean }

/** A body section that shares one ledger with the rest: a blast over ten of them is one good hit, not ten. */
class SpreadSection extends BodySection {
  constructor(scene: Phaser.Scene, owner: Fighter, radius: number, private ledger: Ledger) { super(scene, owner, 1, radius); }

  takeDamage(amount: number, opts?: DamageOpts): void {
    const l = this.ledger, now = this.scene?.time.now ?? 0;
    if (l.at !== now) { l.at = now; l.amount = -1; l.part = null; l.body = false; }
    const again = l.body || (l.amount === amount && l.part !== this);
    if (!again) { l.amount = amount; l.part = this; }
    const n = again ? Math.round(amount * SPREAD) : amount;
    if (n <= 0) { this.lastIncomingDamage = 0; return; }
    l.busy = true;
    try { super.takeDamage(n, opts); } finally { l.busy = false; }
  }
}

let cheatTurn = 0;

export class AnomalyKit {
  /** The rune in this arena, spent or not. Null in most fights. */
  private rune: { kind: AnomalyKind; x: number; y: number; nx: number; ny: number } | null = null;
  /** What the foe has been changed into. */
  private live: AnomalyKind | null = null;
  private liveAt = 0;
  private homeId = '';
  private color = 0xffffff;
  private key: Phaser.Input.Keyboard.Key | null = null;
  private claimed = false;

  private ground: G | null = null;
  private mid: G | null = null;
  private top: G | null = null;
  private prompt: Phaser.GameObjects.Text | null = null;
  private tk: BossToolkit | null = null;
  private parts: SpreadSection[] = [];
  private ledger: Ledger = { at: -1, amount: -1, part: null, body: false, busy: false };
  private struckAt = 0;
  private struck: { x: number; y: number; at: number }[] = [];
  private nextMove = 0;
  private turn = 0;
  private diedAt = 0;

  // Twin
  private twin: NpcOpponent | null = null;
  private twinRig: BaseAvatar | null = null;
  // Shift
  private nextShift = 0;
  private worn: string[] = [];
  // Snake
  private hx = 0; private hy = 0; private dir = 0; private wig = 0; private bounces = 0;
  private bitAt = 0;

  private readonly scaler = (x: number, y: number): number => {
    const { npc } = this.api;
    const on = (f: Fighter | null): boolean => !!f?.active && Math.abs(x - f.x) < 3 && Math.abs(y - f.y) < 3;
    return on(npc) || on(this.twin) ? HALF_SIZE : 1;
  };

  constructor(private api: AnomalyArenaApi) {}

  /** The anomaly running now. Quests ask when the foe falls. */
  get active(): AnomalyKind | null { return this.live; }
  /** The element the player chose to fight, whatever it has since become. */
  get homeElement(): string | null { return this.live ? this.homeId : null; }

  /** Match start. `allowed` is false wherever the foe is not a plain bot. */
  reset(allowed: boolean): void {
    this.cleanUp();
    const { scene, npcElement, width: W, height: H } = this.api;
    this.rune = null; this.live = null; this.claimed = false; this.prompt = null;
    this.ground = this.mid = this.top = null;
    this.parts = []; this.struck = []; this.struckAt = 0; this.worn = []; this.turn = 0; this.diedAt = 0; this.bitAt = 0;
    this.twin = null;
    if (!allowed) return;
    const cheat = isCheatMode();
    if (!cheat && Math.random() >= anomalyChance()) return;
    const id = npcElement.id;
    const fits = KINDS.filter((k) => !(k === 'snake' || k === 'arena' ? OWN_BODY : OWN_SELF).includes(id));
    if (!fits.length) return;
    // Every fight has one in cheat mode, and they come round in order.
    const kind = cheat ? fits[cheatTurn++ % fits.length] : Phaser.Utils.Array.GetRandom(fits);
    // The side walls and the top one, clear of the health bars and the ability tray.
    const spots: [number, number, number, number][] = [];
    for (let y = 170; y <= H - 150; y += 45) spots.push([32, y, 1, 0], [W - 32, y, -1, 0]);
    const [x, y, nx, ny] = Phaser.Utils.Array.GetRandom(spots);
    this.rune = { kind, x, y, nx, ny };
    this.homeId = id;
    this.key = scene.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.E) ?? null;
    this.ground = scene.add.graphics().setDepth(0);
    this.mid = scene.add.graphics().setDepth(5);
    this.top = scene.add.graphics().setDepth(18);
    this.prompt = scene.add.text(x - nx * 14, y - 42, '', {
      fontSize: '13px', fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif', color: '#d8fff4', stroke: '#06201a', strokeThickness: 4,
    }).setOrigin(nx > 0 ? 0 : 1, 0.5).setDepth(22).setVisible(false);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanUp());
  }

  private cleanUp(): void {
    BaseAvatar.rigScalers.delete(this.scaler);
    this.twinRig?.destroy(); this.twinRig = null;
    this.tk?.destroy(); this.tk = null;
  }

  private nearRune(): boolean {
    const r = this.rune, p = this.api.player;
    return !!r && !this.live && p.active && p.hp > 0 && this.api.npc.hp > 0 && Phaser.Math.Distance.Between(p.x, p.y, r.x, r.y) < NEAR;
  }

  /** Before the element reads the keyboard. True when this frame's keys belong to the rune. */
  handleInput(): boolean {
    if (!this.key) return false;
    // The press that woke the rune is not also an ability: hold the keys until it is let go.
    if (this.claimed) { this.claimed = this.key.isDown; return this.claimed; }
    if (this.api.gameEnded() || !this.nearRune() || !Phaser.Input.Keyboard.JustDown(this.key)) return false;
    this.claimed = true;
    this.wake();
    return true;
  }

  private wake(): void {
    const { scene, npc } = this.api, r = this.rune!;
    this.live = r.kind;
    this.liveAt = scene.time.now;
    this.color = this.colorOf(this.homeId);
    this.nextMove = this.liveAt + 3200;
    Sfx.play('boss-intro');
    scene.cameras.main.shake(420, 0.006);
    this.burst(r.x, r.y, RUNE_COLOR, 26);
    this.burst(npc.x, npc.y, this.color, 30);
    this.banner(ANOMALY_NAMES[r.kind], RUNE[r.kind].tell);
    if (r.kind === 'split') this.beginSplit();
    else if (r.kind === 'shift') { this.nextShift = this.liveAt + SHIFT_MS; this.shift(); }
    else this.beginBody(r.kind);
  }

  /** A roster colour, lifted if it is too near black to read as one. */
  private colorOf(id: string): number {
    const c = ELEMENT_DATA_MAP[id]?.color ?? this.api.npcElement.color;
    const lum = ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;
    return lum < 60 ? shadeLight(c, 0.28) : c;
  }

  // ── Twin ─────────────────────────────────────────────────────────

  private beginSplit(): void {
    const { scene, npc, duo, npcDifficulty, npcElement } = this.api;
    const ratio = npc.hp / npc.maxHp, max = Math.max(1, Math.round(npc.maxHp * HALF_HP));
    const shrink = (f: NpcOpponent): void => {
      f.setMaxHp(max);
      f.hp = Math.max(1, Math.round(max * ratio));
      f.sizeMult *= HALF_SIZE;
      f.applySizeMult();
    };
    const side = npc.y > this.api.height / 2 ? -1 : 1;
    const twin = duo.spawn(npcElement, npc.texture.key, npcDifficulty, npc.x, Phaser.Math.Clamp(npc.y + side * 110, 80, this.api.height - 100));
    duo.namePartner = false;
    twin.outgoingDamageMult = npc.outgoingDamageMult;
    shrink(npc); shrink(twin);
    this.twin = twin;
    BaseAvatar.rigScalers.add(this.scaler);
    this.twinRig = makeElementAvatar(this.homeId, scene, (c) => c);
    twin.once('defeated', () => {
      if (npc.active && npc.hp > 0) this.dropTwin(twin.x, twin.y);
      else this.api.win();
    });
    // The arena is built round one `npc`. If that half falls first, the one still standing takes over its body.
    const before = npc.deathDefier;
    npc.deathDefier = () => {
      if (before?.()) return true;
      const t = this.twin;
      if (!t || !t.active || t.hp <= 0) return false;
      const { x, y } = npc;
      npc.hp = t.hp; npc.shieldHp = t.shieldHp;
      (npc.body as Phaser.Physics.Arcade.Body).reset(t.x, t.y);
      t.hp = 0;
      this.dropTwin(x, y);
      return true;
    };
  }

  /** One half is gone, seen to fall at (x, y). */
  private dropTwin(x: number, y: number): void {
    if (!this.twin) return;
    this.twin.setVisible(false);
    this.twin.hideHealthBar();
    this.twin = null;
    this.twinRig?.destroy(); this.twinRig = null;
    this.burst(x, y, this.color, 26);
    Sfx.playAt('shield-break', x);
    // Not now: a blast may be half way through the list this body is on.
    this.api.scene.time.delayedCall(1, () => { this.api.duo.destroyNameplate(); this.api.duo.despawn(); });
  }

  // ── Shift ────────────────────────────────────────────────────────

  private shift(): void {
    const { npc, npcElement } = this.api;
    const next = Phaser.Utils.Array.GetRandom(SHIFT_POOL.filter((id) => id !== npcElement.id && id !== this.worn[this.worn.length - 1]));
    if (!this.worn.includes(npcElement.id)) this.worn.push(npcElement.id);
    this.burst(npc.x, npc.y, this.color, 18);
    this.api.becomeElement(next);
    this.color = this.colorOf(next);
    this.burst(npc.x, npc.y, this.color, 26);
    Sfx.playAt('curse-cast', npc.x);
  }

  // ── Snake and arena ──────────────────────────────────────────────

  private beginBody(kind: 'snake' | 'arena'): void {
    const { api } = this, { scene, npc, player } = api;
    const ratio = npc.hp / npc.maxHp, max = Math.round(npc.maxHp * (kind === 'snake' ? SNAKE_HP : ARENA_HP));
    npc.setMaxHp(max);
    npc.hp = Math.max(1, Math.round(max * ratio));
    npc.forceInvisible = true;
    npc.hideHealthBar();
    this.ledger = { at: -1, amount: -1, part: null, body: false, busy: false };
    npc.on('damaged', () => {
      this.struckAt = scene.time.now;
      // A blow that reached the body itself has been paid for: the parts round it only add to it.
      if (!this.ledger.busy) { this.ledger.at = scene.time.now; this.ledger.body = true; }
    });
    const c = this.color;
    this.tk = new BossToolkit({
      scene, W: api.width, H: api.height,
      player: () => player,
      bossX: () => (kind === 'arena' ? api.width / 2 : this.hx), bossY: () => (kind === 'arena' ? api.height / 2 : this.hy),
      setBossPos: () => {}, stopped: () => api.gameEnded() || npc.hp <= 0,
      addEnemy: (f) => api.addEnemy(f), removeEnemy: (f) => api.removeEnemy(f),
      healBoss: (n) => npc.heal(n), spawnHitFlash: (x, y, k) => api.spawnHitFlash(x, y, k), showFloatingText: () => {},
    }, { main: c, lit: shadeLight(c, 0.45), dark: shadeDark(c, 0.7), accent: RUNE_COLOR }, false);
    this.tk.damageScale = 0.55 + 0.15 * api.npcDifficulty.level;

    const part = (radius: number, x: number, y: number): void => {
      const s = new SpreadSection(scene, npc, radius, this.ledger);
      s.onStruck = () => { this.struck.push({ x: s.x, y: s.y, at: scene.time.now }); };
      s.place(x, y);
      this.parts.push(s);
      api.addEnemy(s);
    };
    if (kind === 'snake') {
      this.hx = npc.x; this.hy = npc.y; this.bounces = 0;
      this.dir = Math.atan2(player.y - npc.y, player.x - npc.x) + (Math.random() < 0.5 ? 0.7 : -0.7);
      for (let i = 0; i < SNAKE_PARTS; i++) part(this.partR(i), npc.x, npc.y);
      return;
    }
    // Set back into the wall, so only its face can be reached.
    const b = scene.physics.world.bounds, back = 12;
    const nx = Math.round(b.width / WALL_GAP), ny = Math.round(b.height / WALL_GAP);
    for (let i = 0; i <= nx; i++) { const x = b.x + b.width * i / nx; part(WALL_R, x, b.y - back); part(WALL_R, x, b.bottom + back); }
    for (let i = 1; i < ny; i++) { const y = b.y + b.height * i / ny; part(WALL_R, b.x - back, y); part(WALL_R, b.right + back, y); }
    this.paintRoom();
  }

  private partR(i: number): number { return i < 2 ? 21 : Phaser.Math.Linear(23, 9, Math.max(0, i - 4) / (SNAKE_PARTS - 5)); }

  private moveSnake(time: number, dt: number): void {
    const { npc, player, scene } = this.api, tk = this.tk!, level = this.api.npcDifficulty.level;
    const held = npc.stunnedUntil > Date.now();
    const v = held ? 0 : (205 + 17 * level) * Phaser.Math.Clamp(this.api.npcSpeedMult, 0.35, 1.4) * Math.min(1, (time - this.liveAt) / 900);
    this.wig += dt * 5.2 * (held ? 0 : 1);
    const go = this.dir + Math.sin(this.wig) * 0.4;
    this.hx += Math.cos(go) * v * dt; this.hy += Math.sin(go) * v * dt;
    const b = scene.physics.world.bounds, m = 24;
    const left = this.hx < b.x + m, right = this.hx > b.right - m, up = this.hy < b.y + m, down = this.hy > b.bottom - 46;
    if (left || right || up || down) {
      let dx = Math.cos(this.dir), dy = Math.sin(this.dir);
      if (left) dx = Math.abs(dx); if (right) dx = -Math.abs(dx);
      if (up) dy = Math.abs(dy); if (down) dy = -Math.abs(dy);
      this.hx = Phaser.Math.Clamp(this.hx, b.x + m, b.right - m); this.hy = Phaser.Math.Clamp(this.hy, b.y + m, b.bottom - 46);
      // It comes off the wall leaning towards you, and never runs flat along one.
      const out = Math.atan2(dy, dx), want = Math.atan2(player.y - this.hy, player.x - this.hx);
      let a = out + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - out), -0.55, 0.55);
      const inX = left ? 1 : right ? -1 : 0, inY = up ? 1 : down ? -1 : 0;
      if (Math.cos(a) * inX + Math.sin(a) * inY < 0.3) a = Phaser.Math.Angle.RotateTo(a, Math.atan2(inY, inX), 0.5);
      this.dir = Phaser.Math.Angle.Wrap(a);
      this.wig = 0;
      this.bounces++;
      tk.boom(this.hx, this.hy, 34, this.color);
      Sfx.playAt('clang', this.hx, { rate: 0.6, volume: 0.4 });
      if (this.bounces % 3 === 0) for (const o of [-0.3, 0, 0.3]) tk.spawnBullet({ x: this.hx, y: this.hy, angle: want + o, speed: 230, damage: 14, r: 7 });
    }
    // Each part follows the one before it, like beads on a string.
    let px = this.hx, py = this.hy;
    this.parts.forEach((s, i) => {
      const d = Math.hypot(s.x - px, s.y - py), gap = i === 0 ? 27 : SNAKE_GAP * (0.6 + 0.4 * this.partR(i) / 23);
      const x = d > gap ? px + (s.x - px) * gap / d : s.x, y = d > gap ? py + (s.y - py) * gap / d : s.y;
      s.place(x, y);
      px = x; py = y;
    });
    if (time < this.bitAt || held) return;
    const touch = (x: number, y: number, r: number): boolean => Math.hypot(player.x - x, player.y - y) < r + 15;
    const bite = touch(this.hx, this.hy, 26);
    if (bite || this.parts.some((s, i) => touch(s.x, s.y, this.partR(i)))) { this.bitAt = time + 700; tk.hitPlayer(bite ? 30 : 16, player.x, player.y); }
  }

  /** The living arena's body is the stretch of wall you are aiming at, so whatever is thrown there finds it. */
  private wallAhead(): { x: number; y: number } {
    const { scene, player } = this.api, b = scene.physics.world.bounds, p = scene.input.activePointer;
    const a = Math.atan2(p.worldY - player.y, p.worldX - player.x), c = Math.cos(a), s = Math.sin(a);
    const tx = Math.abs(c) < 1e-4 ? Infinity : ((c > 0 ? b.right : b.x) - player.x) / c;
    const ty = Math.abs(s) < 1e-4 ? Infinity : ((s > 0 ? b.bottom : b.y) - player.y) / s;
    const t = Math.max(0, Math.min(tx, ty));
    return { x: Phaser.Math.Clamp(player.x + c * t, b.x, b.right), y: Phaser.Math.Clamp(player.y + s * t, b.y, b.bottom) };
  }

  private roomAttack(time: number): void {
    const tk = this.tk!, { scene, player, npcDifficulty } = this.api, b = scene.physics.world.bounds, n = npcDifficulty.level;
    const move = this.turn++ % 3;
    Sfx.playAt('curse-cast', player.x);
    if (move === 0) {
      // Every wall spits at once.
      for (let i = 0; i < 6 + n; i++) {
        const k = (i + Math.random() * 0.6) / (6 + n) * 2 * (b.width + b.height);
        const [x, y] = k < b.width ? [b.x + k, b.y] : k < b.width + b.height ? [b.right, b.y + k - b.width]
          : k < 2 * b.width + b.height ? [b.right - (k - b.width - b.height), b.bottom] : [b.x, b.bottom - (k - 2 * b.width - b.height)];
        tk.schedule(i * 130, () => tk.spawnBullet({ x, y, angle: Math.atan2(player.y - y, player.x - x), speed: 210, damage: 14, r: 7 }));
      }
    } else if (move === 1) {
      // Spikes from wall to wall, through where you stand.
      tk.spawnLane({ x: player.x, y: player.y, angle: 0, halfW: 24, warnMs: 1000, damage: 24 });
      tk.spawnLane({ x: player.x, y: player.y, angle: Math.PI / 2, halfW: 24, warnMs: 1350, damage: 24 });
    } else {
      // The floor heaves under you, three times.
      for (let i = 0; i < 3; i++) tk.schedule(i * 520, () => tk.spawnZone({ x: player.x, y: player.y, radius: 74, warnMs: 850, damage: 22 }));
    }
    this.nextMove = time + 6400 - 500 * n;
  }

  // ── Each frame ───────────────────────────────────────────────────

  /** Runs last, once everything else has had its say about where the foe is. */
  update(time: number, delta: number): void {
    if (!this.rune || !this.mid || !this.top || !this.ground) return;
    const { npc, player } = this.api, dt = Math.min(0.05, delta / 1000);
    this.mid.clear(); this.top.clear();
    this.struck = this.struck.filter((s) => time - s.at < 260);
    const alive = npc.active && npc.hp > 0;
    if (!alive && !this.diedAt) this.diedAt = time;
    this.drawRune(time);
    if (!this.live) return;

    if (this.live === 'split') {
      const t = this.twin;
      if (t && this.twinRig) {
        this.twinRig.setFacing(Math.atan2(player.y - t.y, player.x - t.x));
        this.twinRig.update(delta, t.x, t.y, t.alpha);
      }
      return;
    }
    if (this.live === 'shift') {
      this.api.tickDormant(this.worn.filter((id) => id !== this.api.npcElement.id), time, delta);
      if (alive && !this.api.gameEnded() && time >= this.nextShift) { this.nextShift = time + SHIFT_MS; this.shift(); }
      if (alive) this.drawShift(time);
      return;
    }

    const tk = this.tk!;
    npc.forceInvisible = true; npc.setAlpha(0);
    if (alive && !this.api.gameEnded()) {
      const body = npc.body as Phaser.Physics.Arcade.Body;
      if (this.live === 'snake') { this.moveSnake(time, dt); body.reset(this.hx, this.hy); }
      else {
        const w = this.wallAhead();
        body.reset(w.x, w.y);
        for (const s of this.parts) s.place(s.x, s.y);
        if (time >= this.nextMove && npc.stunnedUntil <= Date.now()) this.roomAttack(time);
      }
    } else for (const s of this.parts) s.place(s.x, s.y);
    tk.update(time, delta);
    if (this.live === 'snake') this.drawSnake(time); else this.drawRoom(time);
    tk.drawGround(this.mid, time);
    tk.drawAir(this.top, time);
    this.drawHealth(alive ? npc.hp / npc.maxHp : 0);
  }

  // ── Drawing ──────────────────────────────────────────────────────

  private drawRune(time: number): void {
    const r = this.rune!, g = this.top!, near = this.nearRune();
    const glyph = RUNE[r.kind].glyph, x = r.x + r.nx * 2, y = r.y;
    const k = this.live ? 0.25 : 0.55 + 0.45 * Math.sin(time / 420);
    // A chip of dark stone let into the wall, with the rune cut through it.
    const pts = [[-15, -13], [-6, -19], [9, -17], [16, -5], [14, 11], [3, 19], [-11, 16], [-17, 3]].map(([a, b]) => new Phaser.Math.Vector2(x + a, y + b));
    g.fillStyle(RUNE_COLOR, 0.1 + 0.1 * k); g.fillCircle(x, y, near ? 34 : 27);
    g.fillStyle(0x24343a, 1); g.fillPoints(pts, true);
    g.lineStyle(2, 0x5a7480, 1); g.strokePoints(pts, true);
    strokeRune(g, glyph, x, y, 1, 4.5, 0x0c1416);
    strokeRune(g, glyph, x, y, 1, 2.4, this.live ? 0x4a6a66 : RUNE_COLOR, 0.45 + 0.55 * k);
    if (!this.live) {
      strokeRune(g, glyph, x, y, 1, 1, 0xffffff, k);
      for (let i = 0; i < 4; i++) { const t = (time / 1700 + i / 4) % 1; g.fillStyle(RUNE_COLOR, 0.8 * (1 - t)); g.fillCircle(x + r.nx * t * 26 + Math.sin(i * 2.3 + time / 500) * 7, y - 6 - t * 24, 1.6); }
    }
    const p = this.prompt!;
    p.setVisible(near);
    if (near) p.setText(`[E]  ${ANOMALY_NAMES[r.kind]}`);
  }

  private drawShift(time: number): void {
    const { npc } = this.api, g = this.mid!, k = Phaser.Math.Clamp((this.nextShift - time) / SHIFT_MS, 0, 1), soon = k < 0.14;
    // How long it stays what it is.
    g.lineStyle(4, 0x0a1214, 0.5); g.strokeCircle(npc.x, npc.y, 40);
    g.lineStyle(3, soon && Math.floor(time / 110) % 2 ? 0xffffff : this.color, 0.95);
    g.beginPath(); g.arc(npc.x, npc.y, 40, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.strokePath();
  }

  private drawSnake(time: number): void {
    const g = this.mid!, c = this.color, { player } = this.api;
    const hit = time - this.struckAt < 90;
    // Beaten, it goes from the tail up.
    const gone = this.diedAt ? Math.floor((time - this.diedAt) / 38) : 0, left = this.parts.length - gone;
    const at = (i: number): { x: number; y: number } => (i < 0 ? { x: this.hx, y: this.hy } : this.parts[i]);
    g.fillStyle(0x000000, 0.26);
    for (let i = -1; i < left; i++) { const p = at(i), r = i < 0 ? 26 : this.partR(i); g.fillEllipse(p.x + 3, p.y + r * 0.75, r * 2.1, r * 0.9); }
    for (let i = left - 1; i >= 0; i--) {
      const p = this.parts[i], q = at(i - 1), r = this.partR(i), a = Math.atan2(q.y - p.y, q.x - p.x), px = -Math.sin(a), py = Math.cos(a);
      const lit = hit || this.struck.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 30);
      const base = lit ? shadeLight(c, 0.6) : i % 2 ? c : shadeDark(c, 0.2);
      // Fins either side of every other bead, a diamond down the back.
      if (i % 2 === 0) for (const s of [-1, 1]) {
        const bx = p.x + px * s * r * 0.8, by = p.y + py * s * r * 0.8;
        g.fillStyle(shadeDark(c, 0.5), 1);
        g.fillTriangle(bx + Math.cos(a) * r * 0.5, by + Math.sin(a) * r * 0.5, bx - Math.cos(a) * r * 0.4, by - Math.sin(a) * r * 0.4, bx + px * s * r * 0.75 - Math.cos(a) * r * 0.8, by + py * s * r * 0.75 - Math.sin(a) * r * 0.8);
      }
      drawCritterOrb(g, p.x, p.y, r, base, 1);
      const d = r * 0.42, cx = Math.cos(a), cy = Math.sin(a);
      g.fillStyle(shadeDark(c, 0.55), 0.9);
      g.fillPoints([[d * 1.4, 0], [0, d], [-d * 1.4, 0], [0, -d]].map(([u, v]) => new Phaser.Math.Vector2(p.x + cx * u - cy * v, p.y + cy * u + cx * v)), true);
      g.fillStyle(shadeLight(c, 0.5), 0.9); g.fillCircle(p.x, p.y, d * 0.4);
      drawCritterGlint(g, p.x, p.y, r, 0.8);
      if (i === this.parts.length - 1) drawCritterBall(g, p.x - Math.cos(a) * (r + 5), p.y - Math.sin(a) * (r + 5), 7, shadeLight(c, 0.25), 1);
    }
    if (left < 0) return;
    // The head: horns, tongue, and eyes on you.
    const a = this.dir + Math.sin(this.wig) * 0.4, ca = Math.cos(a), sa = Math.sin(a), r = 27, x = this.hx, y = this.hy;
    if (Math.sin(time / 190) > 0.1) {
      const tx = x + ca * (r + 17), ty = y + sa * (r + 17);
      g.lineStyle(3.5, 0xe0324a, 1); g.lineBetween(x + ca * r * 0.8, y + sa * r * 0.8, tx, ty);
      for (const s of [-1, 1]) g.lineBetween(tx, ty, tx + Math.cos(a + s * 0.6) * 9, ty + Math.sin(a + s * 0.6) * 9);
    }
    for (const s of [-1, 1]) {
      const b = a + s * 2.15, bx = x + Math.cos(b) * r * 0.75, by = y + Math.sin(b) * r * 0.75;
      g.fillStyle(0x2a2430, 1); g.fillTriangle(bx - sa * 7, by + ca * 7, bx + sa * 7, by - ca * 7, bx + Math.cos(b - s * -0.45) * 25, by + Math.sin(b - s * -0.45) * 25);
      g.fillStyle(0xf0e6d0, 1); g.fillTriangle(bx - sa * 4.5, by + ca * 4.5, bx + sa * 4.5, by - ca * 4.5, bx + Math.cos(b - s * -0.45) * 21, by + Math.sin(b - s * -0.45) * 21);
    }
    drawCritterOrb(g, x, y, r, hit ? shadeLight(c, 0.6) : c, 1);
    g.fillStyle(shadeDark(c, 0.6), 1);
    for (const s of [-1, 1]) g.fillCircle(x + ca * r * 0.78 - sa * s * 5, y + sa * r * 0.78 + ca * s * 5, 2.2);
    drawCritterEyes(g, x, y - 2, r, Math.atan2(player.y - y, player.x - x), 1, { brow: 1, squint: this.diedAt ? 1 : hit ? 0.8 : 0 });
    drawCritterGlint(g, x, y, r, 1);
  }

  /** The floor and the walls in the foe's colour. Drawn once, under everything. */
  private paintRoom(): void {
    const g = this.ground!, { width: W, height: H, scene } = this.api, b = scene.physics.world.bounds, c = this.color;
    const flesh = mixRgb(c, 0x0a0812, 0.68), wall = mixRgb(c, 0x0a0812, 0.25);
    g.fillStyle(wall, 1); g.fillRect(0, 0, W, H);
    g.fillStyle(flesh, 1); g.fillRect(b.x, b.y, b.width, b.height);
    const r = ((s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; })(77);
    for (let i = 0; i < 46; i++) { g.fillStyle(i % 2 ? shadeLight(flesh, 0.07) : shadeDark(flesh, 0.22), 0.55); g.fillEllipse(b.x + r() * b.width, b.y + r() * b.height, 50 + r() * 120, 26 + r() * 60); }
    // Veins, running in from the walls to the eyes.
    for (let i = 0; i < 22; i++) {
      const side = i % 4, k = r();
      let x = side === 0 ? b.x : side === 1 ? b.right : b.x + k * b.width, y = side === 2 ? b.y : side === 3 ? b.bottom : b.y + k * b.height;
      for (let j = 0; j < 8; j++) {
        const nx = x + (W / 2 - x) * 0.15 + (r() - 0.5) * 34, ny = y + (H / 2 - y) * 0.15 + (r() - 0.5) * 34;
        g.lineStyle(6 - j * 0.6, shadeDark(c, 0.62), 0.8); g.lineBetween(x, y, nx, ny);
        g.lineStyle(2.2 - j * 0.2, mixRgb(c, flesh, 0.35), 0.9); g.lineBetween(x, y, nx, ny);
        x = nx; y = ny;
      }
    }
    // The wall's lip: a row of rounded knuckles all the way round.
    const lump = (x: number, y: number, i: number): void => {
      g.fillStyle(shadeDark(c, 0.62), 1); g.fillCircle(x, y, 19);
      g.fillStyle(i % 2 ? shadeDark(c, 0.12) : shadeDark(c, 0.26), 1); g.fillCircle(x, y, 15.5);
      g.fillStyle(shadeLight(c, 0.3), 0.7); g.fillEllipse(x - 4, y - 5, 9, 5.5);
    };
    const nx = Math.round(b.width / 30), ny = Math.round(b.height / 30);
    for (let i = 0; i <= nx; i++) { lump(b.x + b.width * i / nx, b.y - 8, i); lump(b.x + b.width * i / nx, b.bottom + 8, i); }
    for (let i = 1; i < ny; i++) { lump(b.x - 8, b.y + b.height * i / ny, i); lump(b.right + 8, b.y + b.height * i / ny, i); }
    g.setAlpha(0);
    scene.tweens.add({ targets: g, alpha: 1, duration: 700 });
  }

  private drawRoom(time: number): void {
    const g = this.mid!, { width: W, height: H, player } = this.api, c = this.color;
    const open = Phaser.Math.Clamp((time - this.liveAt - 350) / 500, 0, 1) * (this.diedAt ? Math.max(0.06, 1 - (time - this.diedAt) / 320) : 1);
    const hurt = time - this.struckAt < 150, blink = time % 4300 < 130 ? 0.1 : 1;
    const lid = Math.max(0.06, open * blink * (hurt ? 0.45 : 1));
    // Where you hit it, the wall flares.
    for (const s of this.struck) {
      const k = 1 - (time - s.at) / 260;
      g.fillStyle(shadeLight(c, 0.4), 0.55 * k); g.fillCircle(s.x, s.y, 42);
      g.fillStyle(0xffffff, 0.8 * k); g.fillCircle(s.x, s.y, 22 * k + 6);
    }
    // Two great eyes set in the floor, following you.
    for (const side of [-1, 1]) {
      const x = W / 2 + side * 118, y = H / 2 - 14, rx = 74, ry = 56 * lid;
      const a = Math.atan2(player.y - y, player.x - x), far = Math.min(1, Math.hypot(player.x - x, player.y - y) / 170);
      g.fillStyle(shadeDark(c, 0.75), 0.9); g.fillEllipse(x, y, rx * 2 + 26, ry * 2 + 24);
      g.fillStyle(mixRgb(c, 0x0a0812, 0.35), 1); g.fillEllipse(x, y, rx * 2 + 13, ry * 2 + 13);
      g.fillStyle(hurt ? 0xffd8d0 : 0xf2ecdc, 1); g.fillEllipse(x, y, rx * 2, ry * 2);
      if (lid > 0.3) {
        const ix = x + Math.cos(a) * 30 * far, iy = y + Math.sin(a) * 18 * far * lid, ir = 31, squash = Math.min(1, lid * 1.25);
        g.fillStyle(shadeDark(c, 0.45), 1); g.fillEllipse(ix, iy, ir * 2, ir * 2 * squash);
        g.fillStyle(c, 1); g.fillEllipse(ix, iy, ir * 1.64, ir * 1.64 * squash);
        g.lineStyle(2, shadeLight(c, 0.4), 0.6);
        for (let i = 0; i < 12; i++) { const q = i * Math.PI / 6 + side * time / 5000; g.lineBetween(ix + Math.cos(q) * 13, iy + Math.sin(q) * 13 * squash, ix + Math.cos(q) * 23, iy + Math.sin(q) * 23 * squash); }
        g.fillStyle(0x0c0810, 1); g.fillEllipse(ix, iy, 26, 30 * squash);
        g.fillStyle(0xffffff, 0.92); g.fillEllipse(ix - 11, iy - 12 * squash, 13, 9 * squash);
      }
      // A heavy brow, angled in.
      g.lineStyle(13, shadeDark(c, 0.72), 1); g.lineBetween(x + side * 74, y - ry - 26, x - side * 58, y - ry - 6);
      g.lineStyle(5, mixRgb(c, 0x0a0812, 0.3), 1); g.lineBetween(x + side * 70, y - ry - 28, x - side * 54, y - ry - 9);
    }
  }

  /** The foe has no head to hang a health bar over. */
  private drawHealth(k: number): void {
    const g = this.top!, w = 360, x = (this.api.width - w) / 2, y = 74;
    g.fillStyle(0x06080c, 0.85); g.fillRoundedRect(x - 4, y - 4, w + 8, 16, 6);
    g.fillStyle(0x2a2030, 1); g.fillRect(x, y, w, 8);
    g.fillStyle(this.color, 1); g.fillRect(x, y, w * Phaser.Math.Clamp(k, 0, 1), 8);
    g.fillStyle(0xffffff, 0.35); g.fillRect(x, y, w * Phaser.Math.Clamp(k, 0, 1), 3);
    g.lineStyle(1.5, shadeLight(this.color, 0.4), 0.9); g.strokeRoundedRect(x - 4, y - 4, w + 8, 16, 6);
  }

  private burst(x: number, y: number, color: number, n: number): void {
    const { scene } = this.api;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 90, s = 2 + Math.random() * 4;
      const o = scene.add.circle(x, y, s, i % 3 ? color : 0xffffff, 0.95).setDepth(19);
      scene.tweens.add({ targets: o, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, scale: 0.3, duration: 420 + Math.random() * 380, ease: 'Cubic.easeOut', onComplete: () => o.destroy() });
    }
    const ring = scene.add.circle(x, y, 20).setStrokeStyle(4, color, 0.9).setDepth(19);
    scene.tweens.add({ targets: ring, scale: 5, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  }

  private banner(title: string, line: string): void {
    const { scene, width: W } = this.api, font = '"Arial Black", "Segoe UI Black", Impact, sans-serif';
    const a = scene.add.text(W / 2, 132, title.toUpperCase(), { fontSize: '30px', fontFamily: font, color: '#a8ffe8', stroke: '#06201a', strokeThickness: 7, letterSpacing: 3 });
    const b = scene.add.text(W / 2, 164, line, { fontSize: '15px', fontFamily: font, color: '#ffffff', stroke: '#06201a', strokeThickness: 5 });
    for (const t of [a, b]) { t.setOrigin(0.5).setDepth(40).setAlpha(0); scene.tweens.add({ targets: t, alpha: 1, duration: 220, hold: 2200, yoyo: true, onComplete: () => t.destroy() }); }
  }
}
