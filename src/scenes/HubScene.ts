import Phaser from 'phaser';
import { Music, Sfx } from '../audio';
import { TownWalker } from '../campaign/town/TownWalker';
import { allSelectableElements, findElementDef } from '../data/ElementRoster';
import * as PlayerData from '../data/PlayerData';
import { setProgressLocked } from '../data/ProgressLock';
import { animate, bakeGround, buildProps, drawPoolWater, drawStall } from '../hub/HubArt';
import { botCard, botLine, botPos, BOTS, getBot } from '../hub/HubBots';
import { Duels, enterMine, fightBot, HubReturn } from '../hub/HubDuel';
import { goodsName, shardId } from '../hub/HubGoods';
import { ANGLER, byPool, CAVE, EXIT, inRing, isBotPlot, nearestWalkable, PIT, NORTH, PLOT_AT, POOL, Pt, RING, ringPoint, SHRINE, SPAWN, STALL_W, walkable, WORLD } from '../hub/HubMap';
import { myCard, myPlot, setMyPlot } from '../hub/HubMe';
import { Hub, HubListener } from '../hub/HubNet';
import { installHubPay } from '../hub/HubPay';
import { hubElement, hubName, setHubElement } from '../hub/HubSave';
import type { DuelView, HubCard, Stall } from '../hub/HubTypes';
import { animateShrine, RITUAL_MS } from '../hub/ShrineArt';
import { FISHERIES } from '../isles/content/stores';
import type { FisheryDef } from '../isles/IslesTypes';
import { Fishing, WATER_TINT } from '../isles/world/Fishing';
import { drawRing, RING as MARK } from '../isles/world/Rings';
import { CRATES } from '../potions/Crates';
import { bottleName } from '../potions/PotionDefs';
import { poolIsle } from '../potions/PotionSave';
import { Net } from '../network/NetworkManager';
import { C, FONT_DISPLAY, FONT_UI, hex, mix } from '../ui';
import type { HubHost, HubUiScene } from './HubUiScene';

/**
 * The Hub: a market with stalls anyone can set up, a mine under it, and a coliseum beside it, shared live
 * with whoever else is playing. This scene is the ground and the people on it; `HubUiScene` runs over it with the
 * menus, and `src/hub/` holds the rest (see docs/claude/hub.md).
 */

const SPEED = 235;
const PLATE = 9000;

interface Actor { walker: TownWalker; plate: Phaser.GameObjects.Text; look: string; x: number; y: number; f: number; m: boolean; seen: boolean }
interface Bubble { box: Phaser.GameObjects.Container; h: number; until: number }
interface Shot { x: number; y: number; to: Pt; t: number; c: number }
interface StallArt { g: Phaser.GameObjects.Graphics; name: Phaser.GameObjects.Text; sig: string; uid: string }
type Use = { label: string; run: () => void };

/** Where you were standing, for coming back from the mine or a duel. */
let last: Pt | null = null;

export class HubScene extends Phaser.Scene {
  private ui!: HubUiScene;
  private keys!: Record<'W' | 'A' | 'S' | 'D' | 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'E', Phaser.Input.Keyboard.Key>;
  private me: Pt = { ...SPAWN };
  private face = Math.PI / 2;
  private moving = false;
  private actors = new Map<string, Actor>();
  private bubbles = new Map<string, Bubble>();
  private stalls = new Map<number, StallArt>();
  private built = new Set<number>();
  private shots: Shot[] = [];
  private casts = new Map<string, number>();
  /** Who is fighting on the sand this frame, for clicks and the challenge check. */
  private fighters = new Set<string>();
  private groundFx!: Phaser.GameObjects.Graphics;
  private airFx!: Phaser.GameObjects.Graphics;
  private bars!: Phaser.GameObjects.Graphics;
  private caveSign!: Phaser.GameObjects.Text;
  private use: Use | null = null;
  private cardSig = '';
  private cardAt = 0;
  private lineKey = -1;
  private going = false;
  private fishing!: Fishing;
  private angler!: TownWalker;
  private clicked = false;
  /** A ritual at the shrine: the element, and how long it has been going. */
  private rite: { element: string; t: number } | null = null;

  constructor() { super({ key: 'HubScene' }); }

  create(back: Partial<HubReturn>): void {
    setProgressLocked(false);
    installHubPay();
    Music.play('shop');
    // A duel's private line has done its job.
    if (Net.status !== 'idle') Net.disconnect();
    if (!allSelectableElements().some((e) => e.id === hubElement())) setHubElement('fire');
    this.actors = new Map(); this.bubbles = new Map(); this.stalls = new Map(); this.built = new Set(); this.shots = []; this.casts = new Map(); this.fighters = new Set();
    this.use = null; this.cardSig = ''; this.cardAt = 0; this.lineKey = -1; this.going = false; this.rite = null;
    this.me = back?.from === 'mine' ? { x: CAVE.x, y: PIT.y - PIT.ry - 26 } : back?.from === 'ring' ? { ...(last && inRing(last.x, last.y) ? last : { x: RING.x - 220, y: RING.y }) } : { ...SPAWN };
    this.face = Math.PI / 2;

    bakeGround(this);
    this.caveSign = buildProps(this).caveSign;
    this.angler = new TownWalker(this, 'depths', ANGLER.x, ANGLER.y, { bare: true });
    this.add.text(ANGLER.x, ANGLER.y - 50, 'THE ANGLER', { fontFamily: FONT_DISPLAY, fontSize: '11px', color: '#bfe2ff', stroke: '#0c0a18', strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(PLATE);
    this.fishing = new Fishing(this);
    this.clicked = false;
    this.groundFx = this.add.graphics().setDepth(-9000);
    this.airFx = this.add.graphics().setDepth(8000);
    this.bars = this.add.graphics().setDepth(PLATE - 1);
    const cam = this.cameras.main;
    // Kept inside the world by hand: a camera's own bounds are wrong under the 2x supersampling.
    cam.setScroll(...this.look());
    cam.fadeIn(260, 8, 6, 16);

    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = this.input.keyboard!.addKeys({ W: K.W, A: K.A, S: K.S, D: K.D, UP: K.UP, DOWN: K.DOWN, LEFT: K.LEFT, RIGHT: K.RIGHT, E: K.E }, false) as HubScene['keys'];
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.click(p));

    const host: HubHost = {
      changed: () => this.pushCard(),
      packUp: () => { setMyPlot(null); this.pushCard(); },
      leave: () => this.leave(),
      mine: () => this.go(() => enterMine(this)),
      ritual: (el) => this.ritual(el),
      fightBot: (id) => this.go(() => fightBot(this, id)),
      stopFishing: () => { const was = this.fishing.busy; if (was) this.fishing.update(0, false, false, true); return was; },
      inRing: (uid) => (uid === Hub.uid ? inRing(this.me.x, this.me.y) : this.onSand(uid)),
    };
    this.scene.launch('HubUiScene', { host });
    this.scene.bringToTop('HubUiScene');
    this.ui = this.scene.get('HubUiScene') as HubUiScene;
    this.ui.events.on('said', this.said);

    Hub.listeners.add(this.listener);
    Hub.enter(myCard(), this.pos());
    Duels.scene = this;
    this.events.once('shutdown', () => {
      last = { ...this.me };
      Hub.listeners.delete(this.listener);
      this.ui.events.off('said', this.said);
      Duels.scene = null;
      this.scene.stop('HubPickScene');
      this.scene.stop('HubUiScene');
    });
    this.time.delayedCall(60, () => {
      if (!hubName()) this.ui.openName(true);
      else if (back?.from === 'ring' && back.won !== undefined) this.ui.toast(back.won ? `You beat ${back.name}!${back.crate ? `   ${CRATES[back.crate].name} won` : ''}` : `${back.name} wins this one.`, back.won ? C.gold : C.frost);
      else if (back?.from === 'mine') {
        const found = [back.shard ? `the ${goodsName(shardId(back.shard))}` : '', back.fuel ? `${back.fuel} nightmare fuel` : '', back.corrupt ? `${back.corrupt} corrupt shards` : '', back.shards ? `${back.shards} shards` : '', back.potion ? `a ${bottleName(back.potion)}` : ''].filter(Boolean);
        if (found.length) this.ui.toast(`You came up with ${found.join(', ')}`, back.corrupt || back.fuel ? C.corrupt : C.gold);
      }
    });
  }

  /** TAB waits until the line is in. */
  ownsTab(): boolean { return this.fishing.busy; }

  private pos(): { z: 'hub'; x: number; y: number; f: number; m: boolean } { return { z: 'hub', x: Math.round(this.me.x), y: Math.round(this.me.y), f: +this.face.toFixed(2), m: this.moving }; }

  /** Leave the ground for a fight. The Hub stays joined. */
  private go(start: () => void): void {
    if (this.going) return;
    this.going = true;
    Sfx.play('ui-click');
    start();
  }

  private leave(): void {
    setMyPlot(null);
    last = null;
    Hub.leave();
    this.scene.start('TitleScene');
  }

  private pushCard(): void {
    const card = myCard(), sig = JSON.stringify(card);
    this.cardAt = this.time.now + 3000;
    if (sig === this.cardSig) return;
    this.cardSig = sig;
    Hub.setCard(card);
  }

  // ── Talking ──────────────────────────────────────────────────────────

  private listener: HubListener = {
    onSay: (uid, s) => this.speak(uid, s, true),
    onGone: (uid) => { this.bubbles.get(uid)?.box.destroy(); this.bubbles.delete(uid); },
  };
  private said = (s: string): void => this.speak(Hub.uid, s, true);

  private speak(uid: string, s: string, log: boolean): void {
    const card = Hub.cardOf(uid);
    if (!card) return;
    if (log) this.ui.chat(card.name, s, findElementDef(card.element)?.color ?? 0xffffff);
    this.bubbles.get(uid)?.box.destroy();
    const t = this.add.text(0, 0, s, { fontFamily: FONT_UI, fontSize: '13px', color: '#1c1828', align: 'center', wordWrap: { width: 190 } }).setOrigin(0.5, 1), w = t.width + 20, h = t.height + 12, g = this.add.graphics();
    g.fillStyle(0x140f22, 0.9); g.fillRoundedRect(-w / 2 - 2, -h - 10, w + 4, h + 4, 10); g.fillTriangle(-8, -9, 8, -9, 0, 3);
    g.fillStyle(0xfdf6e6, 1); g.fillRoundedRect(-w / 2, -h - 8, w, h, 9); g.fillTriangle(-6, -9, 6, -9, 0, 0);
    t.setY(-14);
    this.bubbles.set(uid, { box: this.add.container(0, -900, [g, t]).setDepth(PLATE + 5), h, until: this.time.now + 3200 + s.length * 45 });
  }

  // ── Every frame ──────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    if (this.going) return;
    if (!this.fishing.busy) this.walk(delta); else this.moving = false;
    Hub.setPos(this.pos());
    if (time > this.cardAt) this.pushCard();
    this.layStalls();

    for (const a of this.actors.values()) a.seen = false;
    this.fighters.clear();
    this.bars.clear();
    const now = Hub.now;
    this.stand(Hub.uid, Hub.cardOf(Hub.uid)!, this.me.x, this.me.y, this.face, this.moving, delta, true);
    for (const b of BOTS) if (b.job === 'trader') { const p = botPos(b, now, Hub.gems); this.stand(b.id, botCard(b, now), p.x, p.y, p.f, p.m, delta).plate.setVisible(false); }
    for (const o of Hub.others.values()) if (o.pos.z === 'hub' && o.pos.x > 0) this.stand(o.uid, o.card, o.pos.x, o.pos.y, o.pos.f, o.pos.m, delta);
    this.bouts(now, delta);
    for (const [id, a] of this.actors) if (!a.seen) { a.walker.destroy(); a.plate.destroy(); this.actors.delete(id); }

    const line = botLine(now);
    if (line && line.key !== this.lineKey) { this.lineKey = line.key; if (this.actors.has(line.id)) this.speak(line.id, line.text, false); }
    for (const [uid, b] of this.bubbles) {
      const a = this.actors.get(uid);
      if (time > b.until || !a) { b.box.destroy(); this.bubbles.delete(uid); } else b.box.setPosition(a.x, a.y - 74);
    }

    const cam = this.cameras.main, k = 1 - Math.pow(0.0012, delta / 1000);
    const [lx, ly] = this.look();
    cam.scrollX += (lx - cam.scrollX) * k;
    cam.scrollY += (ly - cam.scrollY) * k;
    animate(this.groundFx, this.airFx, time, new Phaser.Geom.Rectangle(cam.scrollX, cam.scrollY, 960, 640));
    this.angler.update(delta, ANGLER.x, ANGLER.y, false, Math.PI / 2);
    const water = this.water(), t = time / 1000;
    drawPoolWater(this.groundFx, WATER_TINT[water.kind], time);
    drawRing(this.groundFx, ANGLER.x, ANGLER.y + 8, 34, MARK.angler, t);
    drawRing(this.groundFx, RING.x - RING.rx - RING.wall - 58, RING.y, 40, MARK.fight, t);
    drawRing(this.groundFx, EXIT.x, EXIT.y, 62, MARK.ship, t);
    this.shrine(time, delta);
    const below = BOTS.filter((b) => b.job === 'miner').length + [...Hub.others.values()].filter((o) => o.pos.z === 'mine').length;
    this.caveSign.setText(`THE MINE\n${below} mining`);

    const click = this.clicked;
    this.clicked = false;
    if (this.fishing.busy) {
      this.use = null; this.ui.setPrompt(null);
      if (!this.ui.blocking) this.fishing.update(delta, Phaser.Input.Keyboard.JustDown(this.keys.E) || click, this.keys.E.isDown || this.input.activePointer.leftButtonDown(), false);
      return;
    }
    this.use = this.ui.blocking || this.rite ? null : this.nearby();
    this.ui.setPrompt(this.use ? `E    ${this.use.label}` : null);
    if (this.use && Phaser.Input.Keyboard.JustDown(this.keys.E)) this.use.run();
  }

  private look(): [number, number] { return [Phaser.Math.Clamp(this.me.x - 480, 0, WORLD.w - 960), Phaser.Math.Clamp(this.me.y - 330, -NORTH, WORLD.h - 640)]; }

  private walk(delta: number): void {
    const { keys: q, me } = this;
    let dx = 0, dy = 0;
    if (!this.ui.blocking && !this.rite) {
      dx = +(q.D.isDown || q.RIGHT.isDown) - +(q.A.isDown || q.LEFT.isDown);
      dy = +(q.S.isDown || q.DOWN.isDown) - +(q.W.isDown || q.UP.isDown);
    } else if (q.E.isDown) q.E.reset();
    this.moving = dx !== 0 || dy !== 0;
    if (!this.moving) return;
    this.face = Math.atan2(dy, dx);
    const step = (SPEED * Math.min(delta, 50)) / 1000 / Math.hypot(dx, dy), nx = me.x + dx * step, ny = me.y + dy * step;
    // Slide along whatever is in the way.
    if (walkable(nx, ny, this.built)) { me.x = nx; me.y = ny; }
    else if (dx && walkable(nx, me.y, this.built)) me.x = nx;
    else if (dy && walkable(me.x, ny, this.built)) me.y = ny;
    else if (!walkable(me.x, me.y, this.built)) Object.assign(me, nearestWalkable(me, this.built));
  }

  /** Put somebody where they are, sliding them there if they are new to this frame's spot. */
  private stand(uid: string, card: HubCard, x: number, y: number, f: number, m: boolean, delta: number, exact = false): Actor {
    const look = `${card.element}|${card.skin}|${card.mastered}`;
    let a = this.actors.get(uid);
    if (a && a.look !== look) { a.walker.destroy(); a.plate.destroy(); this.actors.delete(uid); a = undefined; }
    if (!a) {
      const mine = uid === Hub.uid;
      a = {
        walker: new TownWalker(this, card.element, x, y, mine ? {} : { bare: true, skin: card.skin, mastered: card.mastered }),
        plate: this.add.text(x, y, '', { fontFamily: FONT_DISPLAY, fontSize: '11px', color: hex(mix(findElementDef(card.element)?.color ?? 0xffffff, 0xffffff, 0.65)), stroke: '#0c0a18', strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(PLATE),
        look, x, y, f, m, seen: true,
      };
      this.actors.set(uid, a);
    }
    a.seen = true;
    if (exact || Math.hypot(x - a.x, y - a.y) > 320) { a.x = x; a.y = y; } else { const k = Math.min(1, delta / 85); a.x += (x - a.x) * k; a.y += (y - a.y) * k; }
    a.f = f; a.m = m;
    a.walker.update(delta, a.x, a.y, m, f);
    a.walker.container.setAlpha(1);
    if (a.plate.text !== card.name) a.plate.setText(card.name);
    a.plate.setPosition(a.x, a.y - 50);
    return a;
  }

  // ── The coliseum ─────────────────────────────────────────────────────

  private bouts(now: number, delta: number): void {
    type Side = { uid: string; card: HubCard; x: number; y: number; hp: number; c: number };
    const duels = new Map<string, Side[]>(), taken = new Set<string>();
    const add = (id: string, s: Side): void => { duels.set(id, [...(duels.get(id) ?? []), s]); };
    for (const o of Hub.others.values()) {
      const d: DuelView | undefined = o.pos.z === 'ring' ? o.pos.d : undefined;
      if (!d) continue;
      add(d.id, { uid: o.uid, card: o.card, x: d.s ? 960 - o.pos.x : o.pos.x, y: o.pos.y, hp: d.hp, c: d.c });
      const b = d.bot && getBot(d.bot.i);
      if (b && !taken.has(b.id)) { taken.add(b.id); add(d.id, { uid: b.id, card: botCard(b, now), x: d.bot!.x, y: d.bot!.y, hp: d.bot!.hp, c: Math.floor(now / 1100) }); }
    }
    const regulars = BOTS.filter((b) => b.job === 'fighter');
    const sparring = !regulars.some((b) => taken.has(b.id));
    if (sparring) for (const b of regulars) { const p = botPos(b, now, Hub.gems); add('bots', { uid: b.id, card: botCard(b, now), x: p.x, y: p.y, hp: p.d!.hp, c: p.d!.c }); }
    const order = [...duels.keys()].filter((k) => k !== 'bots').sort();
    for (const [id, sides] of duels) {
      const lane = id === 'bots' ? 0 : ((sparring ? 1 : 0) + (order.indexOf(id) % (sparring ? 2 : 3)));
      const at = sides.map((s) => ringPoint(lane, s.x, s.y));
      sides.forEach((s, i) => {
        const p = at[i], foe = at[1 - i] ?? { x: RING.x, y: p.y }, down = s.hp <= 0;
        const a = this.stand(s.uid, s.card, p.x, p.y, Math.atan2(foe.y - p.y, foe.x - p.x), !down, delta);
        this.fighters.add(s.uid);
        a.walker.container.setAlpha(down ? 0.45 : 1);
        const g = this.bars, col = findElementDef(s.card.element)?.color ?? 0xffffff;
        g.fillStyle(0x0c0a18, 0.85); g.fillRoundedRect(a.x - 25, a.y - 48, 50, 7, 3); g.fillStyle(s.hp > 0.35 ? 0x6ae08a : 0xe8603c, 1); if (s.hp > 0) g.fillRoundedRect(a.x - 24, a.y - 47, 48 * s.hp, 5, 2);
        a.plate.setY(a.y - 52);
        const seen = this.casts.get(s.uid);
        if (seen !== undefined && s.c > seen && !down && at[1 - i]) this.shots.push({ x: a.x, y: a.y - 18, to: { x: foe.x, y: foe.y - 18 }, t: 0, c: col });
        this.casts.set(s.uid, s.c);
      });
    }
    const g = this.bars;
    for (const s of this.shots) {
      s.t += delta / 330;
      const k = Math.min(1, s.t), x = s.x + (s.to.x - s.x) * k, y = s.y + (s.to.y - s.y) * k;
      if (s.t < 1) { g.lineStyle(4, s.c, 0.3); g.lineBetween(x, y, x - (s.to.x - s.x) * 0.13, y - (s.to.y - s.y) * 0.13); g.fillStyle(s.c, 0.4); g.fillCircle(x, y, 8); g.fillStyle(mix(s.c, 0xffffff, 0.5), 1); g.fillCircle(x, y, 4.5); }
      else { const q = (s.t - 1) * 2; g.lineStyle(3 * (1 - q) + 0.5, mix(s.c, 0xffffff, 0.4), 1 - q); g.strokeCircle(s.to.x, s.to.y, 6 + q * 18); }
    }
    this.shots = this.shots.filter((s) => s.t < 1.5);
  }

  private onSand(uid: string): boolean {
    if (this.fighters.has(uid)) return !!getBot(uid);
    const a = this.actors.get(uid);
    return !!a && inRing(a.x, a.y);
  }

  // ── The market ───────────────────────────────────────────────────────

  private layStalls(): void {
    const want = new Map<number, { uid: string; card: HubCard; stall: Stall }>();
    const claim = (uid: string, card: HubCard | null): void => {
      const s = card?.stall;
      if (!s || (isBotPlot(s.plot) && !getBot(uid))) return;
      const had = want.get(s.plot);
      // Two people set up on one plot in the same breath: every machine settles it the same way.
      if (!had || uid < had.uid) want.set(s.plot, { uid, card: card!, stall: s });
    };
    for (const b of BOTS) claim(b.id, botCard(b, Hub.now));
    for (const o of Hub.others.values()) claim(o.uid, o.card);
    const mine = myPlot();
    if (mine !== null) {
      claim(Hub.uid, Hub.cardOf(Hub.uid));
      const w = want.get(mine);
      if (w && w.uid !== Hub.uid) { setMyPlot(null); this.pushCard(); this.ui.toast(`${w.card.name} got to that plot first. Try another.`, C.frost); }
    }
    let changed = false;
    for (const [i, art] of this.stalls) if (!want.has(i)) { art.g.destroy(); art.name.destroy(); this.stalls.delete(i); changed = true; }
    for (const [i, w] of want) {
      const sig = JSON.stringify([w.uid, w.card.name, w.stall]);
      let art = this.stalls.get(i);
      if (art?.sig === sig) continue;
      const p = PLOT_AT[i];
      if (!art) {
        art = { g: this.add.graphics().setDepth(p.y), name: this.add.text(p.x, p.y - 108, '', { fontFamily: FONT_DISPLAY, fontSize: '12px', color: '#ffffff', stroke: '#1a1024', strokeThickness: 4 }).setOrigin(0.5).setDepth(p.y + 0.5), sig, uid: w.uid };
        this.stalls.set(i, art);
        changed = true;
      }
      art.sig = sig; art.uid = w.uid;
      drawStall(art.g, p.x, p.y, w.stall);
      art.name.setText(w.card.name.toUpperCase());
    }
    if (!changed) return;
    this.built = new Set(this.stalls.keys());
    if (!walkable(this.me.x, this.me.y, this.built)) Object.assign(this.me, nearestWalkable({ x: this.me.x, y: this.me.y + 20 }, this.built));
  }

  private setUp(plot: number): void {
    setMyPlot(plot);
    this.pushCard();
    this.layStalls();
    Sfx.play('ui-equip');
    this.ui.openMyStall();
  }

  // ── The shrine ───────────────────────────────────────────────────────

  /** The shard is spent and the element is yours before the show starts, so closing the game mid-ritual loses nothing. */
  private ritual(element: string): void {
    if (this.rite || !PlayerData.takeElementShard(element)) return;
    PlayerData.unlockElement(element);
    this.rite = { element, t: 0 };
    this.me.x = SHRINE.x; this.me.y = SHRINE.y + 34; this.face = -Math.PI / 2;
    Sfx.play('golem-ritual');
  }

  private shrine(time: number, delta: number): void {
    const r = this.rite, was = r?.t ?? 0, blow = RITUAL_MS - 900;
    if (r) r.t += Math.min(delta, 60);
    animateShrine(this.airFx, time, r?.element ?? null, r?.t ?? -1);
    if (!r) return;
    if (was < blow && r.t >= blow) {
      this.cameras.main.shake(320, 0.007);
      Sfx.play('unlock');
      this.ui.toast(`${findElementDef(r.element)?.name ?? 'An element'} is yours!`, C.gold);
    }
    if (r.t >= RITUAL_MS) this.rite = null;
  }

  // ── The fishing pool ─────────────────────────────────────────────────

  /** Plain water with the plain fish in it, or a port's sea while somebody's Sea Potion lasts. */
  private water(): FisheryDef {
    const isle = poolIsle(), sea = isle && FISHERIES.find((f) => f.isle === isle && f.ocean);
    return sea || { id: 'hub-pool', name: 'The Hub pool', isle: '', ocean: false, kind: 'pond' };
  }

  private cast(): void {
    const why = Fishing.blocker();
    if (why) { Sfx.play('ui-denied'); this.ui.toast(why, C.frost); return; }
    const a = Math.atan2((POOL.y - this.me.y) / POOL.ry, (POOL.x - this.me.x) / POOL.rx);
    this.face = Math.atan2(POOL.y - this.me.y, POOL.x - this.me.x);
    this.fishing.start(this.water(), { ...this.me }, { x: POOL.x - Math.cos(a) * POOL.rx * 0.5, y: POOL.y - Math.sin(a) * POOL.ry * 0.5 }, (msg) => { if (msg.length) this.ui.toast(msg.join('   ·   '), C.frost); }, false);
  }

  // ── Using things ─────────────────────────────────────────────────────

  private nearby(): Use | null {
    const { x, y } = this.me;
    if (Math.abs(x - CAVE.x) < 50 && y > PIT.y - PIT.ry - 16 && y < PIT.y) return { label: 'Go down into the mine', run: () => this.ui.openCave() };
    if (Math.hypot(x - EXIT.x, (y - EXIT.y) * 1.5) < 66) return { label: 'Leave the Hub', run: () => this.ui.openLeave() };
    if (Math.abs(x - SHRINE.x) < 130 && y > SHRINE.y - 34 && y < SHRINE.y + 62) return { label: 'Use the shrine', run: () => this.ui.openShrine() };
    if (Math.hypot(x - ANGLER.x, (y - ANGLER.y) * 1.4) < 72) return { label: 'Talk to the angler', run: () => this.ui.openAngler() };
    if (byPool(x, y)) return { label: 'Fish', run: () => this.cast() };
    for (let i = 0; i < PLOT_AT.length; i++) {
      const p = PLOT_AT[i];
      if (Math.abs(x - p.x) > STALL_W / 2 + 22 || y < p.y - 54 || y > p.y + 54) continue;
      const art = this.stalls.get(i);
      if (!art) { if (isBotPlot(i)) return null; return { label: myPlot() === null ? 'Set up your stall here' : 'Move your stall here', run: () => this.setUp(i) }; }
      return art.uid === Hub.uid ? { label: 'Run your stall', run: () => this.ui.openMyStall() } : { label: `See what ${Hub.cardOf(art.uid)?.name ?? 'they'} is selling`, run: () => this.ui.openStall(art.uid) };
    }
    let best: string | null = null, bd = 70;
    for (const [uid, a] of this.actors) { const d = Math.hypot(a.x - x, a.y - y); if (uid !== Hub.uid && d < bd) { bd = d; best = uid; } }
    if (!best) return null;
    const uid = best, name = Hub.cardOf(uid)?.name ?? 'them';
    return { label: inRing(x, y) && this.onSand(uid) ? `Challenge ${name}` : `Meet ${name}`, run: () => this.ui.openProfile(uid) };
  }

  private click(p: Phaser.Input.Pointer): void {
    if (this.ui.blocking || this.going || p.rightButtonDown()) return;
    if (this.fishing.busy) { this.clicked = true; return; }
    if (Math.hypot(ANGLER.x - p.worldX, ANGLER.y - 16 - p.worldY) < 34) { this.ui.openAngler(); return; }
    let best: string | null = null, bd = 34;
    for (const [uid, a] of this.actors) { const d = Math.hypot(a.x - p.worldX, a.y - 16 - p.worldY); if (d < bd) { bd = d; best = uid; } }
    if (best) { this.ui.openProfile(best); return; }
    for (const [i, art] of this.stalls) { const q = PLOT_AT[i]; if (Math.abs(p.worldX - q.x) < STALL_W / 2 + 10 && p.worldY > q.y - 124 && p.worldY < q.y + 6) { this.ui.openStall(art.uid); return; } }
  }
}
