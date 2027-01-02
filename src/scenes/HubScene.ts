import Phaser from 'phaser';
import { Music, Sfx } from '../audio';
import { TownWalker } from '../campaign/town/TownWalker';
import { allSelectableElements, findElementDef } from '../data/ElementRoster';
import * as PlayerData from '../data/PlayerData';
import { setProgressLocked } from '../data/ProgressLock';
import { animate, bakeGround, buildProps, drawPoolWater, drawStall } from '../hub/HubArt';
import { drawBees, drawPlant, drawWeeds } from '../hub/GardenArt';
import { botCard, botLine, botPos, BOTS, getBot } from '../hub/HubBots';
import { AUCTIONEER, AUCTIONEER_AT, AuctionStage } from '../hub/AuctionStage';
import { Auction } from '../hub/HubAuction';
import { CallId, callIn, CALLS, Calls } from '../hub/HubCalls';
import { Duels, enterMine, fightBot, HubReturn } from '../hub/HubDuel';
import { bedAt, bedsOpen, harvest, hasten, pollinate, ripeCount, timeText } from '../hub/HubGarden';
import { crowdOf } from '../hub/HubLots';
import { goodsName, shardId } from '../hub/HubGoods';
import { ANGLER, BED_AT, bedNear, BLOCK, byBlock, byNexus, byPool, byWorkbench, NEXUS, WORKBENCH, CAVE, EXIT, FIELD, GARDENER, isBotPlot, nearestWalkable, onField, PIT, NORTH, PLOT_AT, POOL, Pt, SHRINE, SPAWN, STALL_W, walkable, WORLD } from '../hub/HubMap';
import { myCard, myPlot, setMyPlot } from '../hub/HubMe';
import { Hub, HubListener } from '../hub/HubNet';
import { Nexus } from '../hub/Nexus';
import { drawBench } from '../isles/trades/SpotArt';
import { openSkills } from '../ui/bag/SkillsTab';
import { installHubPay } from '../hub/HubPay';
import { hubElement, hubName, setHubElement } from '../hub/HubSave';
import type { HubCard, Stall } from '../hub/HubTypes';
import { Strollers } from '../hub/HubStroll';
import { animateShrine, RITUAL_MS } from '../hub/ShrineArt';
import { FISHERIES } from '../isles/content/stores';
import type { FisheryDef } from '../isles/IslesTypes';
import { WATER_TINT } from '../isles/art/FishArt';
import { Fishing } from '../isles/world/Fishing';
import { drawRing, RING as MARK } from '../isles/world/Rings';
import { CRATES } from '../potions/Crates';
import { bottleName, GROW_HOURS, typeOf, X_GROW_HOURS } from '../potions/PotionDefs';
import { SplashHand, splashReach } from '../potions/SplashHand';
import { poolIsle } from '../potions/PotionSave';
import { Net } from '../network/NetworkManager';
import { C, FONT_DISPLAY, FONT_UI, hex, mix } from '../ui';
import { Football, startBall } from '../football/BallLobby';
import { PitchView } from '../football/HubPitch';
import { kicker, kickerPos, sideline } from '../football/Kickabout';
import { startVoid, VoidLobby } from '../voidboss/VoidLobby';
import type { HubHost, HubUiScene } from './HubUiScene';

/**
 * The Hub: a market with stalls anyone can set up, a mine under it, and a football pitch beside it, shared live
 * with whoever else is playing. This scene is the ground and the people on it; `HubUiScene` runs over it with the
 * menus, and `src/hub/` holds the rest (see docs/claude/hub.md).
 */

const SPEED = 235;
const PLATE = 9000;

interface Actor { walker: TownWalker; plate: Phaser.GameObjects.Text; look: string; x: number; y: number; f: number; m: boolean; seen: boolean }
interface Bubble { box: Phaser.GameObjects.Container; w: number; h: number; /** Its middle, from the one speaking. */ dx: number; until: number }
interface StallArt { g: Phaser.GameObjects.Graphics; name: Phaser.GameObjects.Text; sig: string; uid: string }
/** Without a `run` it is only something to read. */
type Use = { label: string; run?: () => void };
interface BedArt { g: Phaser.GameObjects.Graphics; sig: string }

/** Where you were standing, for coming back from the mine or a duel. */
let last: Pt | null = null;

export class HubScene extends Phaser.Scene {
  private ui!: HubUiScene;
  private keys!: Record<'W' | 'A' | 'S' | 'D' | 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'E' | 'C', Phaser.Input.Keyboard.Key>;
  private me: Pt = { ...SPAWN };
  private face = Math.PI / 2;
  private moving = false;
  private actors = new Map<string, Actor>();
  private bubbles = new Map<string, Bubble>();
  private stalls = new Map<number, StallArt>();
  private built = new Set<number>();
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
  private gardener!: TownWalker;
  private beds: BedArt[] = [];
  private bench!: Phaser.GameObjects.Graphics;
  private strollers!: Strollers;
  private stage!: AuctionStage;
  private clicked = false;
  /** A splash potion held out over the garden. */
  splashHand: SplashHand | null = null;
  private lobby!: VoidLobby;
  private pitch!: PitchView;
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
    this.actors = new Map(); this.bubbles = new Map(); this.stalls = new Map(); this.built = new Set();
    this.use = null; this.cardSig = ''; this.cardAt = 0; this.lineKey = -1; this.going = false; this.rite = null;
    this.me = back?.from === 'mine' ? { x: CAVE.x, y: PIT.y - PIT.ry - 26 } : back?.from === 'duel' ? { ...(last ?? SPAWN) } : back?.from === 'ball' ? { x: FIELD.x, y: FIELD.y + FIELD.h / 2 + 34 } : back?.from === 'void' ? { x: SHRINE.x, y: SHRINE.y + 60 } : { ...SPAWN };
    this.face = Math.PI / 2;

    bakeGround(this);
    this.caveSign = buildProps(this).caveSign;
    this.angler = new TownWalker(this, 'depths', ANGLER.x, ANGLER.y, { bare: true });
    this.add.text(ANGLER.x, ANGLER.y - 50, 'THE ANGLER', { fontFamily: FONT_DISPLAY, fontSize: '11px', color: '#bfe2ff', stroke: '#0c0a18', strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(PLATE);
    this.gardener = new TownWalker(this, 'nature', GARDENER.x, GARDENER.y, { bare: true });
    this.add.text(GARDENER.x, GARDENER.y - 50, 'THE GARDENER', { fontFamily: FONT_DISPLAY, fontSize: '11px', color: '#c8f2b8', stroke: '#0c0a18', strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(PLATE);
    this.bench = this.add.graphics().setDepth(WORKBENCH.y);
    this.beds = BED_AT.map((p) => ({ g: this.add.graphics({ x: p.x, y: p.y + 2 }).setDepth(p.y + 2), sig: '' }));
    this.fishing = new Fishing(this);
    Calls.reset();
    Calls.speak = (bot, s) => this.bubble(bot, s);
    this.strollers = new Strollers(Hub.now, Hub.lot);
    this.stage = new AuctionStage(this, (who, s) => this.bubble(who, s));
    this.clicked = false;
    this.groundFx = this.add.graphics().setDepth(-9000);
    this.airFx = this.add.graphics().setDepth(8000);
    this.bars = this.add.graphics().setDepth(PLATE - 1);
    const cam = this.cameras.main;
    // Kept inside the world by hand: a camera's own bounds are wrong under the 2x supersampling.
    cam.setScroll(...this.look());
    cam.fadeIn(260, 8, 6, 16);

    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = this.input.keyboard!.addKeys({ W: K.W, A: K.A, S: K.S, D: K.D, UP: K.UP, DOWN: K.DOWN, LEFT: K.LEFT, RIGHT: K.RIGHT, E: K.E, C: K.C }, false) as HubScene['keys'];
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.click(p));
    this.splashHand = this.gardenHand();

    const host: HubHost = {
      changed: () => this.pushCard(),
      packUp: () => { setMyPlot(null); this.pushCard(); },
      leave: () => this.leave(),
      mine: () => this.go(() => enterMine(this)),
      ritual: (el) => this.ritual(el),
      fightBot: (id) => this.go(() => fightBot(this, id)),
      stopFishing: () => { if (this.splashHand?.held) { this.splashHand.putAway(); return true; } const was = this.fishing.busy; if (was) this.fishing.update(0, false, false, true); return was; },
      call: (id) => this.callOut(id),
    };
    this.scene.launch('HubUiScene', { host });
    this.scene.bringToTop('HubUiScene');
    this.ui = this.scene.get('HubUiScene') as HubUiScene;
    this.ui.events.on('said', this.said);

    Hub.listeners.add(this.listener);
    Hub.enter(myCard(), this.pos());
    Nexus.open();
    Duels.scene = this;
    this.lobby = new VoidLobby((id, slots) => this.go(() => startVoid(this, id, slots)));
    this.pitch = new PitchView(this);
    Football.open((id, slots) => this.kickOff(id, slots), () => !this.going && onField(this.me.x, this.me.y));
    this.events.once('shutdown', () => {
      Football.close();
      Nexus.close();
      last = { ...this.me };
      Hub.listeners.delete(this.listener);
      this.ui.events.off('said', this.said);
      Duels.scene = null;
      this.lobby.close();
      Calls.speak = null;
      this.scene.stop('HubPickScene');
      this.scene.stop('HubUiScene');
    });
    this.time.delayedCall(60, () => {
      const ripe = ripeCount();
      if (!hubName()) this.ui.openName(true);
      else if (back?.from === 'duel' && back.won !== undefined) this.ui.toast(back.won ? `You beat ${back.name}!${back.crate ? `   ${CRATES[back.crate].name} won` : ''}` : `${back.name} wins this one.`, back.won ? C.gold : C.frost);
      else if (back?.from === 'void' && (back.unlocked || back.crate || back.note)) this.ui.toast([back.note, back.unlocked ? `${findElementDef(back.unlocked)?.name} is yours!` : back.crate ? `${CRATES[back.crate].name} won` : ''].filter(Boolean).join('   ·   '), back.unlocked || back.crate ? C.gold : C.blood);
      else if (back?.from === 'mine') {
        const found = [back.shard ? `the ${goodsName(shardId(back.shard))}` : '', back.fuel ? `${back.fuel} nightmare fuel` : '', back.corrupt ? `${back.corrupt} corrupt shards` : '', back.shards ? `${back.shards} shards` : '', back.potion ? `a ${bottleName(back.potion)}` : ''].filter(Boolean);
        if (found.length) this.ui.toast(`You came up with ${found.join(', ')}`, back.corrupt || back.fuel ? C.corrupt : C.gold);
      } else if (ripe) this.ui.toast(ripe === 1 ? 'A plant is ripe in your garden.' : `${ripe} plants are ripe in your garden.`, C.verdant);
    });
  }

  /** TAB waits until the line is in. */
  crateWait(): boolean { return this.fishing.busy || this.fishing.hauling; }
  ownsTab(): boolean { return this.fishing.busy; }

  private pos(): { z: 'hub'; x: number; y: number; f: number; m: boolean } { return { z: 'hub', x: Math.round(this.me.x), y: Math.round(this.me.y), f: +this.face.toFixed(2), m: this.moving }; }

  /** Leave the ground for a fight. The Hub stays joined. */
  private go(start: () => void): void {
    if (this.going) return;
    this.going = true;
    Sfx.play('ui-click');
    start();
  }

  /** The match starts whatever you have open over the Hub. */
  private kickOff(id: string, slots: Parameters<typeof startBall>[2]): void {
    for (const s of this.game.scene.getScenes(true)) if (s.scene.key !== 'HubScene' && s.scene.key !== 'HubUiScene') this.scene.stop(s.scene.key);
    this.go(() => startBall(this, id, slots));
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
    onSay: (uid, s) => { this.speak(uid, s, true); const id = callIn(s); if (id) Calls.heard(uid, id); },
    onGone: (uid) => { this.bubbles.get(uid)?.box.destroy(); this.bubbles.delete(uid); },
  };
  /** Typed or picked from the menu, a callout is a callout. */
  private said = (s: string): void => {
    this.speak(Hub.uid, s, true);
    const id = callIn(s), why = id && Calls.blocker(id);
    if (why) this.ui.toast(`${why}.`, C.frost); else if (id && !Calls.call(id)) this.ui.toast('Nobody is free just now.', C.frost);
  };

  private callOut(id: CallId): void {
    const s = Hub.say(CALLS.find((c) => c.id === id)!.say);
    if (s) this.said(s);
  }

  private speak(uid: string, s: string, log: boolean): void {
    const card = Hub.cardOf(uid);
    if (!card) return;
    if (log) this.ui.chat(card.name, s, findElementDef(card.element)?.color ?? 0xffffff);
    this.bubble(uid, s);
  }

  /** Words over somebody's head, or the auctioneer's. */
  private bubble(uid: string, s: string): void {
    if (!this.where(uid)) return;
    this.bubbles.get(uid)?.box.destroy();
    const t = this.add.text(0, 0, s, { fontFamily: FONT_UI, fontSize: '13px', color: '#1c1828', align: 'center', wordWrap: { width: 190 } }).setOrigin(0.5, 1), w = t.width + 20, h = t.height + 12, g = this.add.graphics(), dx = uid === AUCTIONEER ? 24 - w / 2 : 0;
    g.fillStyle(0x140f22, 0.9); g.fillRoundedRect(dx - w / 2 - 2, -h - 10, w + 4, h + 4, 10); g.fillTriangle(-8, -9, 8, -9, 0, 3);
    g.fillStyle(0xfdf6e6, 1); g.fillRoundedRect(dx - w / 2, -h - 8, w, h, 9); g.fillTriangle(-6, -9, 6, -9, 0, 0);
    t.setPosition(dx, -14);
    this.bubbles.set(uid, { box: this.add.container(0, -900, [g, t]).setDepth(PLATE + 5), w, h, dx, until: this.time.now + 3200 + s.length * 45 });
  }

  private where(uid: string): Pt | undefined { return uid === AUCTIONEER ? AUCTIONEER_AT : this.actors.get(uid); }

  // ── Every frame ──────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    if (this.going) return;
    if (!this.fishing.busy) this.walk(delta); else this.moving = false;
    Hub.setPos(this.pos());
    if (time > this.cardAt) this.pushCard();
    this.layStalls();

    for (const a of this.actors.values()) a.seen = false;
    this.bars.clear();
    const now = Hub.now;
    this.stand(Hub.uid, Hub.cardOf(Hub.uid)!, this.me.x, this.me.y, this.face, this.moving, delta, true);
    for (const b of BOTS) if (b.job === 'trader') { const p = botPos(b, now, Hub.gems); this.stand(b.id, botCard(b, now), p.x, p.y, p.f, p.m, delta).plate.setVisible(false); }
    this.regulars(now, delta);
    for (const o of Hub.others.values()) if (o.pos.z === 'hub' && o.pos.x > 0) this.stand(o.uid, o.card, o.pos.x, o.pos.y, o.pos.f, o.pos.m, delta);
    for (const b of BOTS) if (b.job === 'player') {
      // Off the grass while there is a match on it.
      const live = this.pitch.match, p = live ? { ...sideline(b.id), f: Math.PI / 2 } : kickerPos(b.id, now);
      this.stand(b.id, botCard(b, now), p.x, p.y, p.f, !live, delta);
    }
    for (const [id, a] of this.actors) if (!a.seen) { a.walker.destroy(); a.plate.destroy(); this.actors.delete(id); }

    const line = botLine(now), placed: { x: number; y: number; w: number; h: number }[] = [];
    if (line && !this.occupied(line.id) && line.key !== this.lineKey) { this.lineKey = line.key; if (this.actors.has(line.id)) this.speak(line.id, line.text, false); }
    for (const [uid, b] of this.bubbles) {
      const a = this.where(uid);
      if (time > b.until || !a) { b.box.destroy(); this.bubbles.delete(uid); } else {
        // A crowd talking at once: each new bubble goes above any it would cover.
        const x = a.x + b.dx;
        let y = a.y - 74;
        for (let moved = true, n = 0; moved && n < 8; n++) { moved = false; for (const o of placed) if (Math.abs(o.x - x) < (o.w + b.w) / 2 + 4 && y > o.y - o.h - 12 && y - b.h - 12 < o.y) { y = o.y - o.h - 13; moved = true; } }
        placed.push({ x, y, w: b.w, h: b.h });
        b.box.setPosition(a.x, y);
      }
    }

    const cam = this.cameras.main, k = 1 - Math.pow(0.0012, delta / 1000);
    const [lx, ly] = this.look();
    cam.scrollX += (lx - cam.scrollX) * k;
    cam.scrollY += (ly - cam.scrollY) * k;
    animate(this.groundFx, this.airFx, time, new Phaser.Geom.Rectangle(cam.scrollX, cam.scrollY, 960, 640));
    this.angler.update(delta, ANGLER.x, ANGLER.y, false, Math.PI / 2);
    this.gardener.update(delta, GARDENER.x, GARDENER.y, false, Math.PI / 2);
    this.garden(time);
    this.splashHand?.update(delta);
    this.stage.update(time, delta);
    const water = this.water(), t = time / 1000;
    drawPoolWater(this.groundFx, WATER_TINT[water.kind], time);
    drawRing(this.groundFx, ANGLER.x, ANGLER.y + 8, 34, MARK.angler, t);
    drawRing(this.groundFx, GARDENER.x, GARDENER.y + 8, 34, MARK.angler, t);
    drawRing(this.groundFx, BLOCK.x, BLOCK.y + 42, 40, 0xe0566a, t);
    drawRing(this.groundFx, NEXUS.x, NEXUS.y + 34, 40, 0xffd34a, t);
    drawRing(this.groundFx, EXIT.x, EXIT.y, 62, MARK.ship, t);
    this.pitch.update(time, delta, Math.abs(cam.scrollX + 480 - FIELD.x) < 860 && Math.abs(cam.scrollY + 320 - FIELD.y) < 640);
    this.shrine(time, delta);
    this.lobby.update(delta, this.me, this.strollers.all);
    if (this.going) return;
    this.lobby.draw(this.groundFx, this.airFx, time);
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
    this.ui.setPrompt(this.use && (this.use.run ? `E    ${this.use.label}` : this.use.label));
    const e = Phaser.Input.Keyboard.JustDown(this.keys.E), c = Phaser.Input.Keyboard.JustDown(this.keys.C);
    if (this.ui.blocking || this.rite) return;
    if (e && this.use?.run) this.use.run(); else if (e || c) this.ui.openCalls();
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
  private stand(uid: string, card: HubCard, x: number, y: number, f: number, m: boolean, delta: number, exact = false, near = true): Actor {
    const look = `${card.element}|${card.skin}|${card.mastered}|${card.cape ?? ''}`;
    let a = this.actors.get(uid);
    if (a && a.look !== look) { a.walker.destroy(); a.plate.destroy(); this.actors.delete(uid); a = undefined; }
    if (!a) {
      const mine = uid === Hub.uid;
      a = {
        walker: new TownWalker(this, card.element, x, y, mine ? {} : { bare: true, skin: card.skin, mastered: card.mastered, cape: card.cape }),
        plate: this.add.text(x, y, '', { fontFamily: FONT_DISPLAY, fontSize: '11px', color: hex(mix(findElementDef(card.element)?.color ?? 0xffffff, 0xffffff, 0.65)), stroke: '#0c0a18', strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(PLATE),
        look, x, y, f, m, seen: true,
      };
      this.actors.set(uid, a);
    }
    a.seen = true;
    if (exact || Math.hypot(x - a.x, y - a.y) > 320) { a.x = x; a.y = y; } else { const k = Math.min(1, delta / 85); a.x += (x - a.x) * k; a.y += (y - a.y) * k; }
    a.f = f; a.m = m;
    // Off the screen, a stroller is only a position.
    a.walker.container.setVisible(near);
    a.plate.setVisible(near);
    if (!near) return a;
    a.walker.update(delta, a.x, a.y, m, f);
    a.walker.container.setAlpha(1);
    if (a.plate.text !== card.name) a.plate.setText(card.name);
    a.plate.setPosition(a.x, a.y - 50);
    return a;
  }

  /** Bidding, or here because somebody called: no small talk. */
  private occupied(id: string): boolean { return !!Calls.visitOf(id) || (!!Hub.lot && (Hub.lot.by === id || crowdOf(Hub.lot).some((b) => b.id === id))); }

  // ── The regulars ─────────────────────────────────────────────────────

  private regulars(now: number, delta: number): void {
    const find = (uid: string): Pt | null => { if (uid === Hub.uid) return this.me; const p = Hub.others.get(uid)?.pos; return p?.z === 'hub' && p.x > 0 ? p : null; };
    Calls.tick(now, (uid) => !!find(uid), this.ui.talking);
    this.strollers.update(delta, now, Hub.lot, this.built, find);
    const cam = this.cameras.main, t = this.time.now / 300;
    for (const w of this.strollers.all) {
      const near = w.x > cam.scrollX - 80 && w.x < cam.scrollX + 1040 && w.y > cam.scrollY - 40 && w.y < cam.scrollY + 740;
      const el = Calls.visitOf(w.bot.id)?.el, card = botCard(w.bot, now), a = this.stand(w.bot.id, el ? { ...card, element: el, skin: null, mastered: false } : card, w.x, w.y, w.f, w.m, near ? delta : 0, true, near);
      if (!near || !Calls.waiting(w.bot.id)) continue;
      // Here to see you.
      const g = this.bars, y = a.y - 78 + Math.sin(t) * 3;
      g.fillStyle(0x3a2608, 1); g.fillTriangle(a.x - 9, y - 1, a.x + 9, y - 1, a.x, y + 11); g.fillStyle(0xffd23a, 1); g.fillTriangle(a.x - 6, y, a.x + 6, y, a.x, y + 8);
    }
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
    this.fishing.start(this.water(), { ...this.me }, { x: POOL.x - Math.cos(a) * POOL.rx * 0.5, y: POOL.y - Math.sin(a) * POOL.ry * 0.5 }, (msg) => { if (msg.length) this.ui.toast(msg.join('   ·   '), C.frost); }, false,
      { shape: { x: POOL.x - POOL.rx, y: POOL.y - POOL.ry, w: POOL.rx * 2, h: POOL.ry * 2 }, round: true, say: (m) => { if (m.length) this.ui.toast(m.join('   ·   '), C.frost); }, walk: (ms) => { this.walk(ms); return { ...this.me }; } });
  }

  // ── The garden ───────────────────────────────────────────────────────

  /** Your own beds: everybody sees their own plants in the same place. */
  private garden(time: number): void {
    this.bench.clear(); drawBench(this.bench, WORKBENCH.x, WORKBENCH.y, 0xffc95c, false, time / 1000, byWorkbench(this.me.x, this.me.y));
    const s = time / 1000, open = bedsOpen();
    this.beds.forEach((art, i) => {
      const bed = i < open ? bedAt(i) : null, p = BED_AT[i];
      const sig = i >= open ? 'weeds' : bed ? `${bed.seed.id}|${bed.got}|${bed.left ? Math.floor(bed.k * 60) : 'ripe'}` : '';
      if (sig !== art.sig) { art.sig = sig; art.g.setRotation(0); if (bed) drawPlant(art.g, bed); else if (sig) drawWeeds(art.g, i); else art.g.clear(); }
      if (!bed) return;
      if (bed.bees && bed.k > 0.5) drawBees(this.airFx, p.x, p.y - 34, s + i * 3);
      art.g.setRotation(bed.seed.id === 'crate' || bed.seed.id === 'dark' ? 0 : Math.sin(s * 1.3 + i * 1.9) * 0.035);
      if (bed.left) return;
      this.groundFx.fillStyle(bed.seed.color, 0.13 + Math.sin(s * 3 + i) * 0.04); this.groundFx.fillEllipse(p.x, p.y, 104, 50);
      for (let j = 0; j < 5; j++) { const k = (s * 0.45 + j / 5 + i * 0.13) % 1, x = p.x + Math.sin(j * 2.4 + i) * 26, y = p.y - 8 - k * 58, r = 3.4 * Math.sin(k * Math.PI); this.airFx.fillStyle(mix(bed.seed.color, 0xffffff, 0.6), 0.9); this.airFx.fillTriangle(x - r, y, x + r, y, x, y - r * 1.7); this.airFx.fillTriangle(x - r, y, x + r, y, x, y + r * 1.7); }
    });
  }

  /** Beds a bottle breaking here would do something for. Pollen only ever lands on the nearest plant. */
  private splashed(key: string, x: number, y: number): number[] {
    const bees = typeOf(key) === 'pollen', far = (i: number): number => Math.hypot(BED_AT[i].x - x, BED_AT[i].y - 12 - y);
    const near = BED_AT.map((_, i) => i).filter((i) => { const b = i < bedsOpen() ? bedAt(i) : null; return !!b?.left && far(i) < splashReach(key) + 18; });
    return bees ? near.sort((a, b) => far(a) - far(b)).slice(0, 1) : near;
  }

  private gardenHand(): SplashHand {
    return new SplashHand({
      scene: this, depth: PLATE + 10,
      from: () => this.me,
      why: (key) => (typeOf(key) === 'blast' ? 'It is for the rocks down the mine.' : typeOf(key) === 'weaken' ? 'It is for a campaign foe, before the fight.' : this.going || this.rite || this.fishing.busy || this.ui.isOpen ? 'Not right now.' : null),
      waste: (key, x, y) => { const on = this.splashed(key, x, y); return !on.length ? 'Nothing growing there' : typeOf(key) === 'pollen' && bedAt(on[0])!.bees ? 'Already pollinated' : null; },
      land: (key, x, y) => {
        const on = this.splashed(key, x, y);
        if (typeOf(key) === 'pollen') { if (on.length && pollinate(on[0])) this.ui.toast(`Bees have found the ${bedAt(on[0])!.seed.name.replace(/ Seed$/, '')} plant: it will bear double.`, 0xffcf3a); return; }
        const n = hasten(on, key.endsWith(':x')), ripe = on.filter((i) => bedAt(i)?.left === 0).length;
        if (n) { Sfx.play('ui-equip'); this.ui.toast(`${n} ${n === 1 ? 'plant' : 'plants'} grew ${key.endsWith(':x') ? X_GROW_HOURS : GROW_HOURS} hours at once${ripe ? `. ${ripe === n ? (n === 1 ? 'It is' : 'All are') : `${ripe} of them ${ripe === 1 ? 'is' : 'are'}`} ripe` : ''}.`, C.verdant); }
      },
    });
  }

  private useBed(i: number): Use {
    if (i >= bedsOpen()) return { label: 'Overgrown. The gardener can clear another bed.' };
    const bed = bedAt(i);
    if (!bed) return { label: 'Plant a seed', run: () => this.ui.openGarden(i) };
    if (bed.left) return { label: `${bed.seed.name}: ripe in ${timeText(bed.left)}${bed.bees && bed.k > 0.5 ? '. Pollinated: it will bear double' : ''}` };
    return { label: 'Pick it', run: () => {
      const got = harvest(i);
      if (!got) return;
      Sfx.play('unlock');
      const { id, color } = bed.seed, news: [string, number][] = [[`You picked ${got.got}.`.replace(/(.{60,80}?(?:,| and)) /g, '$1\n'), color]];
      if (got.element) news.unshift([`${findElementDef(got.element)?.name ?? 'An element'} is yours!`, C.gold]);
      if (got.golden) news.push([id === 'golden' ? 'You have your Golden Seed back.' : 'There was a Golden Seed in it!', 0xffe14a]);
      if (got.wax) news.push(['The bees left a Wax Shard. Take it to the shrine.', 0xf2c85b]);
      news.forEach(([s, c], k) => { this.time.delayedCall(k * 2800, () => this.ui.toast(s, c)); });
      this.pushCard();
    } };
  }

  // ── Using things ─────────────────────────────────────────────────────

  private nearby(): Use | null {
    const { x, y } = this.me;
    if (Math.abs(x - CAVE.x) < 50 && y > PIT.y - PIT.ry - 16 && y < PIT.y) return { label: 'Go down into the mine', run: () => this.ui.openCave() };
    if (Math.hypot(x - EXIT.x, (y - EXIT.y) * 1.5) < 66) return { label: 'Leave the Hub', run: () => this.ui.openLeave() };
    const pad = this.lobby.label(this.me);
    if (pad) return { label: pad };
    if (Math.abs(x - SHRINE.x) < 130 && y > SHRINE.y - 34 && y < SHRINE.y + 62) return { label: 'Use the shrine', run: () => this.ui.openShrine() };
    if (Math.hypot(x - ANGLER.x, (y - ANGLER.y) * 1.4) < 72) return { label: 'Talk to the angler', run: () => this.ui.openAngler() };
    if (Math.hypot(x - GARDENER.x, (y - GARDENER.y) * 1.4) < 60) return { label: 'Talk to the gardener', run: () => this.ui.openGarden() };
    if (onField(x, y)) return this.useField();
    const caller = this.strollers.all.filter((w) => Calls.waiting(w.bot.id) && Math.hypot(w.x - x, w.y - y) < 110).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (caller) return { label: `Talk to ${caller.bot.name}`, run: () => this.ui.openVisit(caller.bot.id) };
    if (byBlock(x, y)) return { label: !Hub.lot ? 'Auction something off' : Auction.isMine ? 'See your lot' : `Bid on the ${goodsName(Hub.lot.it.id)}`, run: () => this.ui.openAuction() };
    if (byWorkbench(x, y)) return { label: 'Workbench', run: () => { Sfx.play('ui-open'); openSkills(this.game, 'bench', { bench: true }); } };
    if (byNexus(x, y)) return { label: 'Use the Nexus', run: () => this.ui.openNexus() };
    const bed = bedNear(x, y);
    if (bed >= 0) return this.useBed(bed);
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
    return { label: `Meet ${name}`, run: () => this.ui.openProfile(uid) };
  }

  private useField(): Use {
    const s = Football.state, left = s ? Math.ceil(s.left / 1000) : 0;
    if (Football.seat >= 0) return { label: `See both sides   ·   starts in ${left}s`, run: () => this.ui.openFootball() };
    if (s && Football.full) return { label: 'Both sides are full' };
    return { label: s ? `Join the match   ·   ${Football.people} of 6, starts in ${left}s` : 'Play football', run: () => { Football.join(); this.ui.openFootball(); } };
  }

  private click(p: Phaser.Input.Pointer): void {
    if (this.ui.blocking || this.going || this.splashHand?.captures() || p.rightButtonDown()) return;
    if (this.fishing.busy) { this.clicked = true; return; }
    if (Math.hypot(ANGLER.x - p.worldX, ANGLER.y - 16 - p.worldY) < 34) { this.ui.openAngler(); return; }
    if (Math.hypot(GARDENER.x - p.worldX, GARDENER.y - 16 - p.worldY) < 34) { this.ui.openGarden(); return; }
    let best: string | null = null, bd = 34;
    for (const [uid, a] of this.actors) { const d = Math.hypot(a.x - p.worldX, a.y - 16 - p.worldY); if (d < bd) { bd = d; best = uid; } }
    if (best) { if (Calls.waiting(best)) this.ui.openVisit(best); else this.ui.openProfile(best); return; }
    if (Math.abs(p.worldX - BLOCK.x) < BLOCK.w / 2 && p.worldY > BLOCK.y - 200 && p.worldY < BLOCK.y + 24) { this.ui.openAuction(); return; }
    if (Math.abs(p.worldX - NEXUS.x) < NEXUS.w / 2 && p.worldY > NEXUS.y - 170 && p.worldY < NEXUS.y + 14) { this.ui.openNexus(); return; }
    for (const [i, art] of this.stalls) { const q = PLOT_AT[i]; if (Math.abs(p.worldX - q.x) < STALL_W / 2 + 10 && p.worldY > q.y - 124 && p.worldY < q.y + 6) { this.ui.openStall(art.uid); return; } }
  }
}
