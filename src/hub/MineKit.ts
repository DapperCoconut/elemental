import Phaser from 'phaser';
import { Sfx } from '../audio';
import { TownWalker } from '../campaign/town/TownWalker';
import { findElementDef } from '../data/ElementRoster';
import * as PlayerData from '../data/PlayerData';
import type { Fighter } from '../entities/Fighter';
import { DIFFICULTY_PRESETS, NpcOpponent } from '../entities/NpcOpponent';
import { FONT_DISPLAY, FONT_UI, mix } from '../ui';
import type { HubArenaApi } from './HubArenaKit';
import { botCard, botPos, BOTS } from './HubBots';
import { Calls } from './HubCalls';
import type { HubReturn } from './HubDuel';
import { drawElementShard, goodsName, MINE_SHARDS, shardId } from './HubGoods';
import { DUNGEON_FLOOR, floorGems, FLOORS, gemMax, GEMS, MAX_BLOW, reward, trapdoorChance } from './HubMine';
import { Hub, HubListener } from './HubNet';
import { lastFind } from './HubPay';
import { BLAST, bottleName, X_BLAST } from '../potions/PotionDefs';
import { SplashHand, splashReach } from '../potions/SplashHand';
import { rockMult } from '../potions/PotionSave';
import { PICK } from '../skills/mine/DigKit';
import { tool } from '../skills/Skills';
import { braceMult, note as noteQuest } from '../quests/Quests';
import type { HubCard, HubPos } from './HubTypes';
import { drawGem, drawPad, drawRock, drawStump, PadKind, paintMine } from './MineArt';
import { Foe, FoeKind, FoeWorld, makeFoe, MineFoes, slowOf } from './MineFoes';

/**
 * The mine, run inside ArenaScene. Everything that can be hit down here is an ordinary fighter's body with its health
 * worked out elsewhere: a floor's crystals by the Hub (everyone shares them), a dungeon's creatures by this kit
 * (a dungeon is yours alone, but for the regulars who follow you in). Floors change under the same match, so your
 * health, cooldowns and anything your kit has built carry on.
 */

/** A body has an ordinary fighter's health, so percentage damage means what it always does. */
const BODY_HP = 400;
const BLANK = 'hub-blank';
const USE_MS = 1000;
const TRAP_MS = 45_000;
/** A big blast is told to the keeper a piece at a time: it only believes so much at once. */
const BLAST_PIECE = 1300;
/** What a regular takes off a dungeon creature each second. */
const HELP_DPS = 6;
/** What each of those you called along takes off your gem a second. */
const PARTY_DPS = 8;

type Spec = [kind: FoeKind, x: number, y: number, r: number, hp: number, bite?: number];
/** The five floors of a dungeon: seconds, and what has to be gone by then. The first of each sits in the npc seat. */
export const ROOMS: readonly { secs: number; foes: Spec[] }[] = [
  { secs: 50, foes: [['gem', 480, 200, 36, 280], ['gem', 250, 250, 30, 280], ['crawler', 700, 200, 20, 110], ['crawler', 380, 140, 20, 110], ['crawler', 600, 330, 20, 110], ['crawler', 160, 150, 20, 110]] },
  { secs: 55, foes: [['mimic', 480, 190, 36, 420], ['spitter', 220, 180, 27, 240], ['crawler', 720, 160, 20, 120], ['crawler', 780, 300, 20, 120], ['crawler', 330, 280, 20, 120], ['gem', 640, 220, 28, 230]] },
  { secs: 60, foes: [['spitter', 480, 150, 28, 260], ['spitter', 180, 260, 28, 260], ['spitter', 780, 260, 28, 260], ['crawler', 320, 160, 21, 130], ['crawler', 640, 160, 21, 130], ['crawler', 400, 300, 21, 130], ['crawler', 560, 300, 21, 130], ['gem', 480, 270, 26, 200]] },
  { secs: 65, foes: [['mimic', 480, 170, 38, 430, 1.15], ['mimic', 230, 200, 34, 430, 1.15], ['mimic', 730, 200, 34, 430, 1.15], ['spitter', 130, 380, 28, 260], ['spitter', 830, 380, 28, 260]] },
  { secs: 80, foes: [['mimic', 480, 190, 56, 1500, 1.5], ['spitter', 170, 170, 28, 240, 1.2], ['spitter', 790, 170, 28, 240, 1.2], ['crawler', 300, 280, 22, 150, 1.2], ['crawler', 660, 280, 22, 150, 1.2], ['crawler', 480, 330, 22, 150, 1.2]] },
];
const ROOM_COLORS: Record<FoeKind, number> = { gem: 0xffb04a, rock: 0x7d7690, mimic: 0xb45cff, elder: 0x9a3cf0, crawler: 0xff7a5c, spitter: 0x5cd6ff };

interface Pad { kind: PadKind; x: number; y: number; label: Phaser.GameObjects.Text; fill: number; /** False until you have stepped off it. */ armed: boolean; until: number; use: () => void }
interface Ghost { walker: TownWalker; plate: Phaser.GameObjects.Text; x: number; y: number; element: string }
interface Chip { x: number; y: number; vx: number; vy: number; life: number; c: number; s: number }
interface Dungeon { room: number; left: number; from: number; phase: 'fight' | 'clear' | 'chest'; wait: number; prize: string | null; opened: number; help: { id: string; x: number; y: number }[] }

export class MineKit {
  floor = 1;
  foes: Foe[] = [];
  dungeon: Dungeon | null = null;
  pads: Pad[] = [];
  private bodies: Fighter[] = [];
  private present = new Set<Fighter>();
  private ghosts = new Map<string, Ghost>();
  private chips: Chip[] = [];
  private under!: Phaser.GameObjects.Graphics;
  private g!: Phaser.GameObjects.Graphics;
  private over!: Phaser.GameObjects.Graphics;
  private hud!: Phaser.GameObjects.Graphics;
  private tally!: Phaser.GameObjects.Text;
  private note!: Phaser.GameObjects.Text;
  private ground: Phaser.GameObjects.RenderTexture | null = null;
  private got: { shards: number; corrupt: number; fuel: number; potion?: string } = { shards: 0, corrupt: 0, fuel: 0 };
  private prize: string | null = null;
  private working: Foe | null = null;
  /** Between floors, in the dark. */
  private busy = false;
  private gone = false;
  /** Stone's pick-brace, if you have one. */
  private brace = 1;
  private fights: MineFoes;
  /** The splash potion being held out, if there is one. */
  splash: SplashHand;
  private blasts: { o: Foe; left: number }[] = [];

  constructor(private api: HubArenaApi) {
    this.brace = braceMult();
    const kit = this;
    const world: FoeWorld = {
      get player() { return kit.api.player; },
      shake: (ms, k) => { this.api.scene.cameras.main.shake(ms, k); },
      chip: (x, y, c, n) => this.burst(x, y, c, n, 160),
    };
    this.fights = new MineFoes(world);
    const { scene } = api, W = scene.scale.width;
    if (!scene.textures.exists(BLANK)) scene.textures.createCanvas(BLANK, 64, 64);
    this.under = scene.add.graphics().setDepth(1);
    this.g = scene.add.graphics().setDepth(6);
    this.over = scene.add.graphics().setDepth(15);
    this.hud = scene.add.graphics().setDepth(21);
    const text = (y: number, size: number): Phaser.GameObjects.Text => scene.add.text(W / 2, y, '', { fontFamily: FONT_DISPLAY, fontSize: `${size}px`, color: '#ffe2a0', stroke: '#120c20', strokeThickness: 4, align: 'center' }).setOrigin(0.5).setDepth(22);
    this.tally = text(54, 14);
    this.note = text(118, 24).setAlpha(0);
    this.splash = new SplashHand({
      scene, depth: 16,
      from: () => api.player,
      why: (key) => (/^(grow|pollen)/.test(key) ? 'It is for the plants in the Hub\'s garden.' : !key.startsWith('blast') ? 'It is for a campaign foe, before the fight.' : this.dungeon ? 'Not in a dungeon: that is a fight.'
        : this.foes.some((o) => o.up && o.awake) ? 'Not with something awake down here.' : this.busy || this.gone || api.gameEnded() || api.player.hp <= 0 ? 'Not right now.' : null),
      waste: (key, x, y) => (this.inBlast(key, x, y).length ? null : 'No rocks there'),
      land: (key, x, y) => this.blast(key, x, y),
    });
    this.present.add(api.npc);
    this.wire(api.npc);
    Hub.listeners.add(this.listener);
    this.openFloor(1);
  }

  close(): void { Hub.listeners.delete(this.listener); }
  owns(f: Fighter): boolean { return this.foes.some((o) => o.f === f); }

  finish(): HubReturn { return { from: 'mine', ...this.got, ...(this.prize ? { shard: this.prize } : {}) }; }

  // ── Bodies ───────────────────────────────────────────────────────────

  private wire(f: Fighter): void {
    f.setTexture(BLANK);
    f.setMaxHp(BODY_HP);
    f.minHpFloor = 1;
    f.knockbackImmune = true;
    f.hideHealthBar();
    f.on('damaged', (n: number) => this.struck(f, n));
  }

  private body(i: number): Fighter {
    if (i === 0) return this.api.npc;
    const f = this.bodies[i - 1] ?? new NpcOpponent(this.api.scene, -200, -200, this.api.element, BLANK, DIFFICULTY_PRESETS[0]);
    if (!this.bodies[i - 1]) { this.bodies[i - 1] = f; this.wire(f); }
    return f;
  }

  /** Stand a body up as this creature, or take it off the floor. Bodies are kept and used again, never destroyed: kits may still be holding one. */
  private stand(o: Foe, up: boolean): void {
    const { f } = o, body = f.body as Phaser.Physics.Arcade.Body;
    o.up = up;
    if (up) {
      f.setActive(true).setVisible(true).setPosition(o.x, o.y);
      if (!this.present.has(f)) { this.present.add(f); this.api.addEnemy(f); }
      body.enable = true;
      body.setCircle(o.r, 32 - o.r, 32 - o.r);
      body.reset(o.x, o.y);
      body.moves = false;
      f.hp = f.maxHp = BODY_HP; f.scorchedHp = 0;
      f.hideHealthBar();
      return;
    }
    // Whatever was burning or bleeding it goes out with it.
    f.burningUntil = 0; f.toxicUntil = 0; f.bleeding = false; f.frozenUntil = 0; f.earthStunnedUntil = 0; f.stunnedUntil = 0;
    f.burnAura?.destroy(); f.burnAura = null;
    f.toxicAura?.destroy(); f.toxicAura = null;
    f.bleedVisual?.destroy(); f.bleedVisual = null;
    if (this.present.delete(f)) this.api.removeEnemy(f);
    body.enable = false;
    f.setActive(false).setVisible(false);
  }

  private struck(f: Fighter, n: number): void {
    const o = this.foes.find((x) => x.f === f);
    if (!(n > 0) || !o?.up || this.busy) return;
    // A Mining Potion and a pick-brace work on anything down here that is stone.
    const a = Math.min(MAX_BLOW, n) * (o.gem >= 0 || o.kind === 'gem' || o.kind === 'rock' ? rockMult() * this.brace * PICK[tool('pickaxe')] : 1), now = this.api.scene.time.now;
    if (o.gem >= 0) Hub.dig(o.gem, a); else o.hp -= a;
    this.working = o;
    o.shake = Math.min(1, o.shake + 0.25 + n / 80);
    if (now - o.hitAt < 60) return;
    o.hitAt = now;
    this.burst(o.x, o.y - o.r * 0.4, o.color, 3, 110);
  }

  /** What a Splash Blast breaking here would hit. The X kind hits the whole floor. */
  private inBlast(key: string, x: number, y: number): Foe[] {
    return this.foes.filter((o) => o.up && o.gem >= 0 && (key.endsWith(':x') || Math.hypot(o.x - x, o.y - y) < splashReach(key) + o.r * 0.7));
  }

  private blast(key: string, x: number, y: number): void {
    const strong = key.endsWith(':x'), left = (strong ? X_BLAST : BLAST) * rockMult() * this.brace;
    for (const o of this.inBlast(key, x, y)) {
      this.blasts.push({ o, left });
      o.shake = 1;
      this.burst(o.x, o.y, o.color, 16, 230);
    }
    Sfx.play(strong ? 'explosion-large' : 'explosion-small');
    this.api.scene.cameras.main.shake(strong ? 500 : 200, strong ? 0.012 : 0.006);
  }

  private runBlasts(): void {
    for (const b of this.blasts) {
      if (Hub.undelivered(b.o.gem) > 0) continue;
      const a = Math.min(BLAST_PIECE, b.left);
      b.left -= a;
      for (let n = a; n > 0; n -= MAX_BLOW) Hub.dig(b.o.gem, Math.min(MAX_BLOW, n));
      b.o.shake = 1;
    }
    this.blasts = this.blasts.filter((b) => b.left > 0 && b.o.up);
  }

  private burst(x: number, y: number, c: number, n: number, v: number): void {
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, q = v * (0.3 + Math.random()); this.chips.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 80, life: 0.4 + Math.random() * 0.5, c: mix(c, 0xffffff, Math.random() * 0.6), s: 2 + Math.random() * (n > 10 ? 6 : 3) }); }
  }

  private wake(o: Foe): void {
    o.awake = true;
    o.woke = 0;
    o.cool = 500;
    this.burst(o.x, o.y, o.color, o.kind === 'elder' ? 40 : 18, 220);
    Sfx.playAt(o.kind === 'elder' ? 'boss-intro' : 'fear-jumpscare', o.x);
    this.api.scene.cameras.main.shake(o.kind === 'elder' ? 700 : 180, o.kind === 'elder' ? 0.012 : 0.006);
    if (o.kind === 'elder') this.say('THE ELDER MIMIC WAKES', '#e0a8ff');
  }

  // ── Floors ───────────────────────────────────────────────────────────

  private lay(floor: number, foes: Foe[], at: { x: number; y: number }): void {
    const { scene, player } = this.api;
    for (const o of this.foes) this.stand(o, false);
    this.foes = foes;
    this.blasts = [];
    this.fights.clear();
    this.working = null;
    for (const p of this.pads) p.label.destroy();
    this.pads = [];
    this.ground?.destroy();
    this.ground = paintMine(scene, scene.scale.width, scene.scale.height, floor);
    for (const o of foes) this.stand(o, o.up);
    // The arena wants somebody in the npc seat; an empty one waits out of the way.
    if (!foes.length) { const { npc } = this.api; this.stand(makeFoe(npc, 'gem', -1, -400, -400, 20, 0, 1, 1), false); npc.setPosition(-400, -400); }
    (player.body as Phaser.Physics.Arcade.Body).reset(at.x, at.y);
  }

  private openFloor(floor: number, from: 'up' | 'down' | 'dungeon' = 'up'): void {
    this.floor = floor;
    this.dungeon = null;
    this.lay(floor, floorGems(floor).map((i, k) => {
      const d = GEMS[i], s = Hub.gems[i], o = makeFoe(this.body(k), d.kind === 'gem' && s.m ? 'mimic' : d.kind, i, d.x, d.y, d.r, d.color, 1, 1 + (floor - 2) * 0.18);
      o.up = !s.back;
      o.left = o.shown = s.hp / gemMax(i, s);
      return o;
    }), from === 'down' ? { x: 790, y: 320 } : { x: 172, y: 320 });
    this.pad('up', 90, 320, floor === 1 ? 'UP TO THE HUB' : `FLOOR ${floor - 1}`, () => (floor === 1 ? this.leave() : this.dark(() => this.openFloor(floor - 1, 'down'))));
    if (floor < FLOORS) this.pad('down', 870, 320, `FLOOR ${floor + 1}`, () => this.dark(() => this.openFloor(floor + 1)));
    if (from !== 'dungeon' && (floor > 1 || this.got.shards)) this.say(floor === FLOORS ? 'THE DEEPEST FLOOR' : `FLOOR ${floor}`);
  }

  private leave(): void {
    if (this.gone) return;
    this.gone = true;
    this.api.leave(this.finish());
  }

  private dark(then: () => void): void {
    if (this.busy) return;
    this.busy = true;
    const { scene } = this.api, cam = scene.cameras.main;
    Sfx.play('footstep');
    cam.fadeOut(180, 6, 4, 14);
    scene.time.delayedCall(210, () => { this.busy = false; if (this.api.gameEnded()) return; then(); cam.fadeIn(240, 6, 4, 14); });
  }

  private pad(kind: PadKind, x: number, y: number, label: string, use: () => void, ms = 0): Pad {
    const { scene } = this.api;
    const p: Pad = {
      kind, x, y, use, fill: 0, armed: false, until: ms ? scene.time.now + ms : 0,
      label: scene.add.text(x, y + (kind === 'chest' ? 106 : 54), label, { fontFamily: FONT_UI, fontSize: '11px', color: '#ffe9c4', stroke: '#0c0a18', strokeThickness: 4, align: 'center' }).setOrigin(0.5).setDepth(7),
    };
    this.pads.push(p);
    return p;
  }

  private say(s: string, color = '#ffe2a0', ms = 1700): void {
    const { scene } = this.api;
    scene.tweens.killTweensOf(this.note);
    this.note.setText(s).setColor(color).setAlpha(1).setScale(1.2);
    scene.tweens.add({ targets: this.note, scale: 1, duration: 220, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: this.note, alpha: 0, delay: ms, duration: 500 });
  }

  private listener: HubListener = {
    onBroke: (i, paid, _n, mimic) => {
      const d = GEMS[i], o = this.dungeon ? undefined : this.foes.find((x) => x.gem === i);
      if (!d || this.api.gameEnded()) return;
      if (o) {
        this.burst(o.x, o.y - 10, o.color, o.kind === 'elder' ? 90 : 34, o.kind === 'elder' ? 340 : 210);
        Sfx.playAt(d.kind === 'rock' ? 'explosion-small' : 'crystal-shatter', o.x);
        this.api.scene.cameras.main.shake(o.kind === 'elder' ? 600 : 140, o.kind === 'elder' ? 0.012 : 0.004);
      }
      if (!paid) return;
      // The Hub itself banks it (see HubPay), so it is safe even if you leave this instant.
      const r = reward(i, mimic);
      this.got.shards += r.shards; this.got.corrupt += r.corrupt; this.got.fuel += r.fuel;
      Sfx.play('ui-purchase');
      const find = lastFind ? `\n${bottleName(lastFind).toUpperCase()}` : '';
      if (lastFind) this.got.potion = lastFind;
      if (r.fuel) this.say(`THE ELDER IS DEAD\n+${r.fuel} NIGHTMARE FUEL   +${r.corrupt} CORRUPT SHARDS${find}`, '#e0a8ff', 3400);
      else if (r.corrupt) this.say(`+${r.corrupt} CORRUPT SHARDS${find}`, '#d58cff', find ? 2600 : 1100);
      else if (find) this.say(find.trim(), '#ffb08a', 2600);
      if (!o || mimic || this.busy || this.pads.some((p) => p.kind === 'trap') || Math.random() >= trapdoorChance(i)) return;
      this.say(`A TRAPDOOR!${find}`, '#ffc873', 2200);
      Sfx.play('fear-door');
      this.pad('trap', d.x, d.y, 'DUNGEON\n5 floors, against the clock', () => this.dark(() => this.enterDungeon()), TRAP_MS);
    },
  };

  // ── Dungeons ─────────────────────────────────────────────────────────

  enterDungeon(): void {
    this.dungeon = { room: 0, left: 0, from: this.floor, phase: 'fight', wait: 0, prize: null, opened: 0, help: BOTS.filter((b) => b.job === 'miner' || Calls.party.includes(b.id)).map((b, i) => ({ id: b.id, x: 420 + i * 120, y: 540 })) };
    this.openRoom(0);
  }

  private openRoom(n: number): void {
    const d = this.dungeon!, room = ROOMS[n];
    d.room = n; d.left = room.secs * 1000; d.phase = 'fight';
    d.help.forEach((h, i) => { h.x = 420 + i * 120; h.y = 540; });
    this.lay(DUNGEON_FLOOR, room.foes.map(([kind, x, y, r, hp, bite], i) => makeFoe(this.body(i), kind, -1, x, y, r, ROOM_COLORS[kind], hp, bite ?? 1)), { x: 480, y: 500 });
    this.say(`DUNGEON FLOOR ${n + 1} OF ${ROOMS.length}`);
  }

  private kickOut(): void {
    const from = this.dungeon!.from;
    Sfx.play('defeat');
    this.dark(() => { this.openFloor(from, 'dungeon'); this.say('OUT OF TIME', '#ff9a8a', 2200); });
  }

  private runDungeon(d: Dungeon, delta: number): void {
    if (d.phase === 'fight') {
      if (!this.foes.some((o) => o.up)) {
        d.phase = 'clear'; d.wait = 1300;
        this.fights.clear();
        const { player } = this.api;
        player.heal(Math.round(player.maxHp * 0.2));
        Sfx.play('level-up');
        if (d.room + 1 === ROOMS.length) noteQuest({ on: 'dungeon' });
        this.say(d.room + 1 < ROOMS.length ? 'CLEARED' : 'DUNGEON CLEARED', '#a8ffb8');
        return;
      }
      d.left -= delta;
      if (d.left <= 0) { d.left = 0; this.kickOut(); }
      return;
    }
    if (d.phase === 'clear') {
      d.wait -= delta;
      if (d.wait > 0) return;
      if (d.room + 1 < ROOMS.length) this.dark(() => this.openRoom(d.room + 1));
      else {
        d.phase = 'chest';
        this.burst(480, 270, 0xffd27a, 50, 280);
        this.api.scene.cameras.main.shake(300, 0.006);
        Sfx.play('stone-rise');
        this.pad('chest', 480, 270, 'STAND HERE TO OPEN IT', () => this.openChest(d));
      }
      return;
    }
    if (d.prize) d.opened = Math.min(1, d.opened + delta / 500);
  }

  private openChest(d: Dungeon): void {
    if (d.prize) return;
    const el = MINE_SHARDS[Math.floor(Math.random() * MINE_SHARDS.length)];
    PlayerData.addElementShard(el);
    d.prize = this.prize = el;
    this.pads.find((p) => p.kind === 'chest')?.label.setText('');
    this.burst(480, 250, findElementDef(el)?.color ?? 0xffd27a, 60, 300);
    Sfx.play('reward-big');
    this.say(`${goodsName(shardId(el)).toUpperCase()}!`, '#fff0c0', 3600);
    this.pad('up', 480, 500, 'BACK TO THE MINE', () => this.dark(() => this.openFloor(d.from, 'dungeon')));
  }

  // ── Every frame ──────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    if (this.gone) return;
    const { player, scene } = this.api, p = scene.input.activePointer, d = this.dungeon;
    if (this.working && (time - this.working.hitAt > 900 || !this.working.up)) this.working = null;
    Hub.setPos({
      z: 'mine', l: d ? DUNGEON_FLOOR : this.floor, x: Math.round(player.x), y: Math.round(player.y), f: +Math.atan2(p.worldY - player.y, p.worldX - player.x).toFixed(2),
      m: (player.body as Phaser.Physics.Arcade.Body).speed > 20, g: this.working?.gem ?? -1,
    });
    const live = !this.busy && !this.api.gameEnded();
    for (const o of this.foes) this.tend(o, time, delta, live);
    if (live) {
      this.fights.update(delta);
      this.spread();
      if (d) this.runDungeon(d, delta);
      this.stepPads(time, delta);
    }
    this.runBlasts();
    this.draw(time, delta);
    this.splash.update(delta);
  }

  private tend(o: Foe, time: number, delta: number, live: boolean): void {
    if (o.gem >= 0) {
      const s = Hub.gems[o.gem], d = GEMS[o.gem], up = !s.back;
      if (up !== o.up) {
        if (up) { o.kind = d.kind === 'gem' && s.m ? 'mimic' : d.kind; o.x = o.hx; o.y = o.hy; o.awake = false; o.shown = 1; }
        this.stand(o, up);
      }
      o.left = Math.max(0, s.hp - Hub.undelivered(o.gem)) / gemMax(o.gem, s);
      if (up && (o.kind === 'mimic' || o.kind === 'elder')) {
        if (o.left < 0.999) { o.calm = 0; if (!o.awake) this.wake(o); }
        // Whole again. A moment's grace, since a blow takes a moment to come back from the keeper.
        else if (o.awake && (o.calm += delta) > 1500) o.awake = false;
      }
    } else {
      o.left = Math.max(0, o.hp / o.max);
      if (o.up && o.hp <= 0) this.fell(o);
    }
    o.shown += (o.left - o.shown) * Math.min(1, delta / 90);
    o.shake = Math.max(0, o.shake - delta / 260);
    if (!o.up) return;
    const { f } = o;
    if (live) this.fights.think(o, delta, time, slowOf(f));
    o.x = Phaser.Math.Clamp(o.x, 40 + o.r, 920 - o.r); o.y = Phaser.Math.Clamp(o.y, 40 + o.r, 590 - o.r);
    f.maxHp = BODY_HP;
    f.hp = Math.max(1, o.left * BODY_HP);
    f.shieldHp = 0;
    (f.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    if (f.x !== o.x || f.y !== o.y) f.setPosition(o.x, o.y);
  }

  /** A dungeon creature is dead. If it had the npc seat, another takes it, so no kit is left aiming at nothing. */
  private fell(o: Foe): void {
    this.burst(o.x, o.y, o.color, 26, 220);
    Sfx.playAt('crystal-shatter', o.x);
    const next = o.f === this.api.npc ? this.foes.find((x) => x !== o && x.up && x.hp > 0) : undefined;
    this.stand(o, false);
    if (!next) return;
    const was = next.f;
    this.stand(next, false);
    next.f = o.f;
    o.f = was;
    this.stand(next, true);
  }

  /** Creatures do not stand in one another. */
  private spread(): void {
    const on = this.foes.filter((o) => o.up && o.awake && o.kind !== 'spitter' && o.act === 'idle');
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
      const a = on[i], b = on[j], dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 1, want = (a.r + b.r) * 0.9;
      if (dist >= want) continue;
      const k = (want - dist) * 0.08 / dist;
      a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k;
    }
  }

  private stepPads(time: number, delta: number): void {
    const { player } = this.api;
    for (const p of [...this.pads]) {
      if (p.until && time > p.until && p.fill === 0) { p.label.destroy(); this.pads = this.pads.filter((q) => q !== p); continue; }
      if (p.kind === 'chest' && this.dungeon?.prize) continue;
      const on = p.kind === 'chest' ? Math.hypot(player.x - p.x, player.y - p.y - 30) < 78 : Math.hypot(player.x - p.x, player.y - p.y) < 40;
      if (!on) { p.armed = true; p.fill = Math.max(0, p.fill - delta / 300); continue; }
      if (!p.armed || player.hp <= 0) continue;
      p.fill += delta / USE_MS;
      if (p.fill >= 1) { p.fill = 0; p.armed = false; p.use(); return; }
    }
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  private draw(time: number, delta: number): void {
    const { under, g, over } = this, dt = delta / 1000;
    under.clear(); g.clear(); over.clear();
    for (const p of this.pads) drawPad(under, p.kind, p.x, p.y, p.fill, time, p.kind === 'chest' ? this.dungeon?.opened ?? 0 : 0);
    this.fights.drawGround(under, this.foes);
    for (const o of [...this.foes].sort((a, b) => a.y - b.y)) {
      if (o.up) {
        const jx = Math.sin(time / 22) * o.shake * 3;
        if (o.kind === 'rock') drawRock(g, o.x + jx, o.y, o.r, o.shown, o.gem, o.color);
        else if (o.kind === 'gem') drawGem(g, o.x + jx, o.y, o.r, o.color, o.shown, Math.max(o.gem, 0) + o.hx, time);
        else this.fights.draw(g, o, time);
        if (o.kind === 'elder' && o.awake) continue;
        const w = o.r * 1.9, y = o.y + o.r + 12;
        g.fillStyle(0x0b0818, 0.85); g.fillRoundedRect(o.x - w / 2 - 2, y - 2, w + 4, 10, 4);
        g.fillStyle(mix(o.color, 0xffffff, 0.2), 1); g.fillRoundedRect(o.x - w / 2, y, Math.max(3, w * o.shown), 6, 3);
      } else if (o.gem >= 0) drawStump(g, o.hx, o.hy, o.r, o.color, 1 - Phaser.Math.Clamp((Hub.gems[o.gem].back - Hub.now) / (GEMS[o.gem].back * 1000), 0, 1));
    }
    this.drawMiners(g, time, delta);
    this.fights.drawAir(over);
    const d = this.dungeon;
    if (d?.prize) { const c = findElementDef(d.prize)?.color ?? 0xffffff, y = 250 - d.opened * 74 + Math.sin(time / 380) * 5; for (let k = 3; k > 0; k--) { over.fillStyle(c, 0.09 * d.opened); over.fillCircle(480, y, 24 + k * 15); } drawElementShard(over, 480, y, 30 * d.opened + 4, c, d.opened); }
    for (const c of this.chips) {
      c.life -= dt; c.vy += 420 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
      g.fillStyle(c.c, Math.max(0, Math.min(1, c.life * 3))); g.fillTriangle(c.x - c.s, c.y + c.s * 0.6, c.x + c.s, c.y + c.s * 0.4, c.x + c.s * 0.2, c.y - c.s);
    }
    this.chips = this.chips.filter((c) => c.life > 0);
    this.drawHud(time);
  }

  private drawHud(time: number): void {
    const { hud, dungeon: d, got } = this, elder = this.foes.find((o) => o.kind === 'elder' && o.up && o.awake);
    hud.clear();
    const bar = (k: number, c: number): void => { hud.fillStyle(0x0b0818, 0.88); hud.fillRoundedRect(298, 70, 364, 14, 6); if (k > 0) { hud.fillStyle(c, 1); hud.fillRoundedRect(300, 72, Math.max(6, 360 * k), 10, 4); hud.fillStyle(0xffffff, 0.25); hud.fillRoundedRect(302, 73, Math.max(2, 360 * k - 4), 3, 2); } };
    let s: string;
    if (d) {
      const left = Math.ceil(d.left / 1000), low = d.phase === 'fight' && d.left < 10_000, n = this.foes.filter((o) => o.up).length;
      s = d.phase === 'chest' ? (d.prize ? 'THE CHEST IS YOURS' : 'OPEN THE CHEST') : `DUNGEON FLOOR ${d.room + 1} OF ${ROOMS.length}   ·   ${left}s   ·   ${n} LEFT`;
      if (d.phase !== 'chest') bar(d.left / (ROOMS[d.room].secs * 1000), low ? mix(0xe8402c, 0xffffff, 0.3 + 0.3 * Math.sin(time / 90)) : 0xffb04a);
    } else {
      s = `MINE FLOOR ${this.floor} OF ${FLOORS}   ·   ${got.shards} SHARDS${got.corrupt ? `   ·   ${got.corrupt} CORRUPT` : ''}${got.fuel ? `   ·   ${got.fuel} NIGHTMARE FUEL` : ''}`;
      if (elder) { s = 'ELDER MIMIC'; bar(elder.shown, elder.left < 0.5 ? 0xe04ad0 : 0x9a3cf0); }
    }
    if (this.tally.text !== s) this.tally.setText(s);
  }

  private party = new Map<string, { x: number; y: number }>();
  /** Whoever answered "I'm mining!": they keep by you and hit what you hit, and it counts as your work. */
  private drawParty(show: (id: string, card: HubCard, pos: HubPos, at: Foe | undefined) => void, delta: number): void {
    const { player } = this.api, at = this.working?.up && !this.busy ? this.working : undefined;
    Calls.party.forEach((id, i) => {
      const b = BOTS.find((x) => x.id === id);
      if (!b) return;
      const p = this.party.get(id) ?? { x: player.x, y: player.y + 40 }, side = [2.5, 0.64, 1.57][i % 3];
      const to = at ? { x: at.x + Math.cos(side) * (at.r + 70), y: at.y + Math.sin(side) * (at.r + 50) } : { x: player.x + Math.cos(side) * 72, y: player.y + Math.sin(side) * 60 };
      const dx = to.x - p.x, dy = to.y - p.y, d = Math.hypot(dx, dy), step = Math.min(d, 0.2 * delta), far = d > 26;
      if (d > 8) { p.x += (dx / d) * step; p.y += (dy / d) * step; }
      this.party.set(id, p);
      if (at && !far && at.gem >= 0) Hub.dig(at.gem, (PARTY_DPS * delta) / 1000);
      const face = at ?? player;
      show(id, botCard(b, Hub.now), { z: 'mine', x: p.x, y: p.y, f: Math.atan2(face.y - p.y, face.x - p.x), m: far }, far ? undefined : at);
    });
  }

  /** The others down here, bots and people, and what they are hitting. */
  private drawMiners(g: Phaser.GameObjects.Graphics, time: number, delta: number): void {
    const { scene } = this.api, live = new Set<string>(), d = this.dungeon, now = Hub.now;
    const show = (id: string, card: HubCard, pos: HubPos, at: Foe | undefined): void => {
      live.add(id);
      let gh = this.ghosts.get(id);
      if (gh && gh.element !== card.element) { gh.walker.destroy(); gh.plate.destroy(); this.ghosts.delete(id); gh = undefined; }
      if (!gh) {
        const walker = new TownWalker(scene, card.element, pos.x, pos.y, { bare: true, skin: card.skin, mastered: card.mastered, cape: card.cape });
        const plate = scene.add.text(pos.x, pos.y - 56, card.name, { fontFamily: FONT_UI, fontSize: '11px', color: '#d8ecff', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(12);
        gh = { walker, plate, x: pos.x, y: pos.y, element: card.element };
        this.ghosts.set(id, gh);
      }
      gh.x += (pos.x - gh.x) * 0.2; gh.y += (pos.y - gh.y) * 0.2;
      gh.walker.update(delta, gh.x, gh.y, pos.m, pos.f);
      gh.walker.container.setDepth(5);
      gh.plate.setPosition(gh.x, gh.y - 54);
      if (!at?.up) return;
      // Their work: bolts of their own colour, landing one after another.
      const c = findElementDef(card.element)?.color ?? 0xffffff, k = ((time + id.length * 137) % 620) / 620, x0 = gh.x, y0 = gh.y - 16, x = x0 + (at.x - x0) * k, y = y0 + (at.y - y0) * k;
      g.fillStyle(c, 0.3); g.fillCircle(x, y, 9); g.fillStyle(mix(c, 0xffffff, 0.45), 1); g.fillCircle(x, y, 4.5);
      g.lineStyle(3, c, 0.35); g.lineBetween(x, y, x - (at.x - x0) * 0.09, y - (at.y - y0) * 0.09);
      if (k > 0.94) at.shake = Math.max(at.shake, 0.22);
    };
    if (d) {
      for (const h of d.help) {
        const b = BOTS.find((x) => x.id === h.id)!, at = this.foes.filter((o) => o.up).sort((p, q) => Math.hypot(p.x - h.x, p.y - h.y) - Math.hypot(q.x - h.x, q.y - h.y))[0];
        const dx = (at?.x ?? h.x) - h.x, dy = (at?.y ?? h.y) - h.y, dist = Math.hypot(dx, dy) || 1, far = !!at && dist > at.r + 120;
        if (far && !this.busy) { h.x += (dx / dist) * 0.15 * delta; h.y += (dy / dist) * 0.15 * delta; }
        else if (at && !this.busy && d.phase === 'fight') at.hp -= (HELP_DPS * delta) / 1000;
        show(h.id, botCard(b, now), { z: 'mine', x: h.x, y: h.y, f: Math.atan2(dy, dx), m: far }, far ? undefined : at);
      }
    } else {
      this.drawParty(show, delta);
      const at = (p: HubPos): Foe | undefined => this.foes.find((o) => o.gem === p.g);
      for (const b of BOTS) if (b.job === 'miner') { const p = botPos(b, now, Hub.gems); if (p.l === this.floor) show(b.id, botCard(b, now), p, at(p)); }
      for (const o of Hub.others.values()) if (o.pos.z === 'mine' && o.pos.l === this.floor) show(o.uid, o.card, o.pos, at(o.pos));
    }
    for (const [id, gh] of this.ghosts) if (!live.has(id)) { gh.walker.destroy(); gh.plate.destroy(); this.ghosts.delete(id); }
  }
}
