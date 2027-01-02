import Phaser from 'phaser';
import type { Vector3 } from 'three';
import { Sfx } from '../audio';
import { screenTextures } from '../night/NightArt';
import { paintLabChampion } from './LabLook';
import { build, cleanChampion, copyChampion, freshChampion, type Gear, gearName, MAX_PRICE, NAME_MAX, randomName, weaponSkill } from './Champion';
import { ARMOR, ARMOR_MAP, type ArmorSlot, ARMOR_SLOTS, DYES, type DyePart, LOOK_BOTTLE, LOOKS, type LookSort, MAX_BASE_POURS, MAX_GEAR_POURS, moldName, ORE_MAP, ORES, oreNeeded, POTION_MAP, RARITY_COLOR, rollRarity, SIZES, type SizeId, TRAITS, TRAIT_MAP, TRAIT_ODDS, WEAPON_MAP, WEAPONS, WOOD_MAP, WOODS } from './Parts';
import { LAB_TASKS, LabSave, type Loose, MAX_LOOSE, MAX_PICKED, type Placed, SAVE_SLOTS, type TaskCount } from './LabSave';
import type { Hit, LabRoom, V3 } from './LabRoom';
import { DIM, GOLD, GREEN, LIT, PALE, Plate, RED, rarityCss, rarityName, writeAbilities, writeChampion } from './LabUi';
import { buildSkill, MOD_DRAWERS, MODS, modFits, SKILL_SLOTS, type SkillSlot, TECH_DRAWERS, TECH_MAP, TECHS } from './Techniques';

/**
 * The High Lab: where Immortality's own champions are made. The room and everything in it is three.js (`LabRoom`, its own
 * download); this scene is the hand in it and the rules of its machines, with the flat panels laid over the top.
 *
 * It opens over whatever screen sent the player (`over`), which waits underneath, unseen; `closed` is called on the way out.
 * Nothing is lost by leaving: whatever lies about goes into `LabSave` with where it lay.
 */
export interface HighLabData { over?: string; closed?: () => void }
type Spot = 'podium' | 'altar' | 'pad' | 'rune';
const SPOTS: readonly Spot[] = ['podium', 'altar', 'pad', 'rune'];
type Hand = { k: 'item'; n: number } | { k: 'pot' | 'dye' | 'look' | 'book' | 'mold'; id: string };
/** What letting go of the hand here would do. `go` may be missing: then `text` says why not. */
interface Offer { text: string; go?: () => void }
type PanelId = 'train' | 'molds' | 'slots' | 'tasks' | 'podium' | 'scrap';

const W = 960, H = 640, POUR_MS = 620;
const pick = <T,>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)];

export class HighLabScene extends Phaser.Scene {
  room: LabRoom | null = null;
  private spots!: typeof import('./LabRoom')['SPOT'];
  private back: HighLabData = {};
  private frame: Phaser.GameObjects.Image | null = null;
  private grain!: Phaser.GameObjects.TileSprite;
  private tip!: Phaser.GameObjects.Container; private tipG!: Phaser.GameObjects.Graphics; private tipT!: Phaser.GameObjects.Text; private tipB!: Phaser.GameObjects.Text;
  private say!: Phaser.GameObjects.Text;
  private items = new Map<number, Loose>();
  private at: Record<Spot, number | null> = { podium: null, altar: null, pad: null, rune: null };
  private next = 1;
  private book: 'book:dup' | 'book:gun' | null = null;
  private moldIn: string | null = null; private oresIn: string[] = [];
  hand: Hand | null = null;
  private stuck = false; private downAt = 0; private downX = 0; private downY = 0;
  private turning = false; private lastX = 0; private lastY = 0;
  private yawTo: number | null = null; private pitchTo: number | null = null;
  private pour: { t: number; go: () => void; color: number; to: Vector3; done: boolean } | null = null;
  private panel: { id: PanelId; p: Plate; more: Plate[] } | null = null;
  private podiumFor = -1; private podiumOff = false;
  private slot: SkillSlot = 'e'; private drawer = 'tech:0';
  private saving = false; private chosen = -1; private sure = '';
  private naming: { text: Phaser.GameObjects.Text; value: string } | null = null;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private gone = false;

  constructor() { super({ key: 'HighLabScene' }); }
  init(d: HighLabData): void { this.back = d ?? {}; }

  create(): void {
    this.gone = false; this.room = null; this.frame = null; this.items = new Map(); this.at = { podium: null, altar: null, pad: null, rune: null }; this.next = 1; this.book = null; this.moldIn = null; this.oresIn = []; this.hand = null; this.stuck = this.turning = false; this.pour = null; this.panel = null; this.podiumFor = -1; this.podiumOff = false; this.naming = null; this.yawTo = this.pitchTo = null; this.saving = false; this.chosen = -1; this.sure = '';
    this.cameras.main.setBackgroundColor('#0a0602'); this.input.mouse?.disableContextMenu(); this.scene.bringToTop();
    const host = this.back.over ? this.scene.get(this.back.over) : null;
    if (host) { host.input.enabled = false; if (host.input.keyboard) host.input.keyboard.enabled = false; host.scene.setVisible(false); host.events.once(Phaser.Scenes.Events.SHUTDOWN, this.leave, this); }
    screenTextures(this);
    const wait = this.add.text(W / 2, H / 2, 'OPENING THE HIGH LAB', { fontFamily: '"Trebuchet MS", sans-serif', fontSize: '18px', color: GOLD }).setOrigin(0.5).setDepth(40);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.shut()); this.backButton();
    // Left and come back to while it was still loading: only the latest visit opens the room.
    const visit = ++this.visit;
    void import('./LabRoom').then((m) => { if (this.gone || visit !== this.visit) return; wait.destroy(); this.open(m); }).catch((e: unknown) => { console.error('[high lab]', e); if (this.gone || visit !== this.visit) return; wait.setText('The High Lab needs WebGL and could not open here.'); });
  }

  private open(m: typeof import('./LabRoom')): void {
    this.spots = m.SPOT; const room = this.room = new m.LabRoom(1440, 960);
    if (this.textures.exists('highlab')) this.textures.remove('highlab'); this.textures.create('highlab', room.canvas as unknown as HTMLImageElement, 1440, 960)!.add('__BASE', 0, 0, 0, 1440, 960);
    this.frame = this.add.image(W / 2, H / 2, 'highlab').setDisplaySize(W, H).setDepth(0);
    this.add.image(W / 2, H / 2, 'night-edges').setDisplaySize(W, H).setDepth(5).setAlpha(0.62); this.grain = this.add.tileSprite(W / 2, H / 2, W, H, 'night-grain').setDepth(6).setAlpha(0.07); this.add.tileSprite(W / 2, H / 2, W, H, 'night-lines').setDepth(6).setAlpha(0.1);
    this.tipG = this.add.graphics(); this.tipT = this.add.text(10, 6, '', { fontFamily: '"Arial Black", Impact, sans-serif', fontSize: '13px', color: LIT }); this.tipB = this.add.text(10, 24, '', { fontFamily: '"Trebuchet MS", sans-serif', fontSize: '11px', color: PALE, wordWrap: { width: 250 }, lineSpacing: 1 }); this.tip = this.add.container(0, 0, [this.tipG, this.tipT, this.tipB]).setDepth(80).setVisible(false);
    this.say = this.add.text(W / 2, H - 26, '', { fontFamily: '"Trebuchet MS", sans-serif', fontSize: '14px', color: LIT, stroke: '#0a0602', strokeThickness: 4 }).setOrigin(0.5).setDepth(70);
    this.keys = this.input.keyboard!.addKeys('A,D,LEFT,RIGHT', false) as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.on('pointerdown', this.down, this); this.input.on('pointerup', this.up, this); this.input.on('pointerupoutside', this.up, this); this.input.on('wheel', this.wheel, this); this.input.keyboard!.on('keydown', this.key, this);
    for (const l of LabSave.loose()) this.put(l, l.at, l.turn);
    // Things left on a machine are still on it.
    for (const [n] of this.items) { const p = room.itemAt(n); for (const s of SPOTS) if (this.at[s] === null && Math.hypot(p[0] - this.spots[s][0], p[2] - this.spots[s][2]) < 0.06) { this.at[s] = n; room.settle(n, [...this.spots[s]]); break; } }
    this.arrive(); this.paintScreens(); Sfx.play('hum', { volume: 0.3 });
    this.tell(LabSave.count('altar') ? 'Hold the right mouse button to look around.' : 'Hold the right mouse button to look around. Start at the altar, to your right: press its yellow button.', 9000);
  }
  private exit: Plate | null = null; private visit = 0;
  private backButton(): void { const p = this.exit = new Plate(this, 12, 12, 92, 34, '', 60); p.button(46, 17, 84, 26, 'LEAVE', () => this.leave(), { size: 13 }); }

  leave(): void { if (this.gone) return; Sfx.play('ui-close'); this.scene.stop(); }
  private shut(): void {
    if (this.gone) return; this.keep(); this.gone = true;
    this.input.off('pointerdown', this.down, this); this.input.off('pointerup', this.up, this); this.input.off('pointerupoutside', this.up, this); this.input.off('wheel', this.wheel, this); this.input.keyboard?.off('keydown', this.key, this);
    this.frame?.destroy(); this.frame = null; if (this.textures.exists('highlab')) this.textures.remove('highlab'); this.room?.destroy(); this.room = null;
    const host = this.back.over ? this.scene.get(this.back.over) : null;
    if (host) { host.events.off(Phaser.Scenes.Events.SHUTDOWN, this.leave, this); if (host.scene.isActive() || host.scene.isPaused()) { host.input.enabled = true; if (host.input.keyboard) host.input.keyboard.enabled = true; host.scene.setVisible(true); this.back.closed?.(); } }
  }

  // ── Things ───────────────────────────────────────────────────────────────

  private put(it: Loose, at: V3, turn = Math.random() * 6): number {
    const n = this.next++; const c: Loose = it.k === 'base' ? { k: 'base', c: it.c } : it.k === 'gear' || it.k === 'head' ? { k: it.k, g: it.g } : { k: it.k, id: it.id }; this.items.set(n, c); this.room!.addItem(n, c, at, turn); return n;
  }
  private full(): boolean { if (this.items.size + this.oresIn.length < MAX_LOOSE) return false; this.no('Too many things are lying about. Drop some down the scrap chute.'); return true; }
  private away(n: number): void { for (const s of SPOTS) if (this.at[s] === n) this.at[s] = null; this.items.delete(n); this.room!.removeItem(n); if (this.hand?.k === 'item' && this.hand.n === n) this.hand = null; }
  /** Put a thing on a machine; whatever stood there steps aside. */
  private place(n: number, s: Spot): void {
    const old = this.at[s]; if (old !== null && old !== n) { this.at[s] = null; this.aside(old, s); }
    for (const q of SPOTS) if (this.at[q] === n) this.at[q] = null; this.at[s] = n; const p = this.spots[s], base = this.items.get(n)!.k === 'base';
    this.room!.settle(n, [p[0], p[1] + (s === 'rune' && this.book ? 0.05 : 0), p[2]], base ? Math.atan2(-p[0], -p[2]) : s === 'podium' ? 0.3 : undefined); Sfx.play('stamp', { volume: 0.35 });
    if (s === 'podium') { this.podiumOff = false; this.podiumFor = -1; } if (s === 'pad' && base) this.train();
  }
  private aside(n: number, s: Spot): void { const p = this.spots[s], side = Math.abs(p[0]) > 1 ? [0, 0.55] : [0.62, 0]; this.room!.settle(n, [p[0] + side[0], p[1] + 0.05, p[2] + side[1]]); this.time.delayedCall(320, () => { if (this.items.has(n) && !(this.hand?.k === 'item' && this.hand.n === n) && !SPOTS.some((q) => this.at[q] === n)) this.room?.release(n); }); }
  private change(n: number): void { const it = this.items.get(n); if (!it) return; this.room!.redo(n, it); for (const s of SPOTS) if (this.at[s] === n) { const p = this.spots[s]; this.room!.settle(n, [p[0], p[1] + (s === 'rune' && this.book ? 0.05 : 0), p[2]]); } this.podiumFor = -1; if (this.panel?.id === 'train') this.train(); this.keep(); }
  private keep(): void {
    if (!this.room) return; const l: Placed[] = []; for (const [n, it] of this.items) { const at = this.room.itemAt(n); l.push({ ...it, at, turn: this.room.itemTurn(n) } as Placed); }
    // What the forge was still holding is given back.
    this.oresIn.forEach((id, i) => l.push({ k: 'ore', id, at: [-2.05, 1, -0.1 - i * 0.12], turn: 0 })); LabSave.setLoose(l);
  }
  private arrive(): void { const c = LabSave.waiting().length ? LabSave.arrived() : null; if (!c) return; const n = this.put({ k: 'base', c }, [0, 1.6, -2.1], 0); if (this.at.podium === null) this.place(n, 'podium'); this.note('load'); this.keep(); }
  private note(c: TaskCount, n = 1): void { for (const t of LabSave.note(c, n)) { Sfx.play('achievement', { volume: 0.5 }); this.tell(`Lab task done: ${t.text}. You have ${LabSave.keys()} immortal key${LabSave.keys() === 1 ? '' : 's'}.`, 6000); } this.paintScreens(); }
  private tell(s: string, ms = 3600, color = LIT): void { this.say.setText(s).setColor(color).setAlpha(1).setScale(1); if (this.say.width > 900) this.say.setScale(900 / this.say.width); this.tweens.killTweensOf(this.say); this.tweens.add({ targets: this.say, alpha: 0, delay: ms, duration: 500 }); }
  private no(s: string): void { Sfx.play('ui-denied', { volume: 0.5 }); this.tell(s, 3600, RED); }

  private paintScreens(): void {
    this.room!.screen('tv', (c, w, h) => {
      c.fillStyle = '#061018'; c.fillRect(0, 0, w, h); c.fillStyle = '#a8e0ff'; c.font = 'bold 40px "Trebuchet MS", sans-serif'; c.fillText('LAB TASKS', 28, 56); c.textAlign = 'right'; c.fillStyle = '#ffd46a'; c.fillText(`${LabSave.keys()} KEYS`, w - 28, 56); c.textAlign = 'left'; c.font = '25px "Trebuchet MS", sans-serif';
      LAB_TASKS.filter((t) => !LabSave.isDone(t.id)).slice(0, 5).forEach((t, i) => { c.fillStyle = '#cfe8f4'; c.fillText(`${t.n > 1 ? `${Math.min(t.n, LabSave.count(t.count))}/${t.n}  ` : ''}${t.text}`, 28, 116 + i * 52, w - 56); }); if (LAB_TASKS.every((t) => LabSave.isDone(t.id))) { c.fillStyle = '#9be88a'; c.fillText('Every task is done.', 28, 116); }
      c.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 2);
    });
    this.room!.screen('slots', (c, w, h) => { const n = LabSave.slots().filter((x) => !!x).length; c.fillStyle = '#0c0a04'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffcf60'; c.textAlign = 'center'; c.font = 'bold 74px "Trebuchet MS", sans-serif'; c.fillText(`${n} / ${SAVE_SLOTS}`, w / 2, 92); c.font = '28px "Trebuchet MS", sans-serif'; c.fillStyle = '#e8d8a8'; c.fillText(`${LabSave.team().length} of ${MAX_PICKED} go to fights`, w / 2, 146); c.textAlign = 'left'; c.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 2); });
  }

  // ── Machines ─────────────────────────────────────────────────────────────

  private summon(): void {
    const r = this.room!; if (r.running('altar')) return; r.press('altar'); if (this.full()) return; Sfx.play('stamp', { volume: 0.5 }); r.run('altar', 1100); Sfx.play('holy-chord', { volume: 0.5 });
    this.time.delayedCall(1000, () => {
      if (this.gone) return; let roll = Math.random() * 100, size: SizeId = 'normal'; for (const z of Object.values(SIZES)) { if (roll < z.odds) { size = z.id; break; } roll -= z.odds; }
      let trait = ''; if (Math.random() < TRAIT_ODDS) { for (let i = 0; i < 9 && !trait; i++) { const want = rollRarity(), l = TRAITS.filter((t) => t.rarity === want); if (l.length) trait = pick(l).id; } }
      const c = freshChampion(size, [0, 1, 2].map(() => Math.round(Math.random() * 100)) as [number, number, number], trait, randomName()); c.look.hair = pick(LOOKS.hair.filter((h) => h.id !== 'crown')).id; c.look.face = pick(LOOKS.face).id;
      const n = this.put({ k: 'base', c }, [...this.spots.altar], 0); this.place(n, 'altar'); r.bright(0.7); r.burst([this.spots.altar[0], 1.4, this.spots.altar[2]], trait ? RARITY_COLOR[TRAIT_MAP.get(trait)!.rarity] : 0xffd860, 30, 1); Sfx.play(trait ? 'reward-big' : 'craft-complete', { volume: 0.5 });
      this.tell(trait ? `A ${SIZES[size].name.toLowerCase()} base with a trait: ${TRAIT_MAP.get(trait)!.name}.` : `A ${SIZES[size].name.toLowerCase()} base.`); this.note('altar'); if (trait) this.note('trait'); this.keep();
    });
  }
  private harvest(id: 'mine' | 'forest'): void {
    const r = this.room!; if (r.running(id)) return; r.press(id); if (this.full()) return; r.run(id, 1900); Sfx.play(id === 'mine' ? 'anvil' : 'gear-turn', { volume: 0.4, rate: 0.7 }); for (const d of [450, 900, 1350]) this.time.delayedCall(d, () => { if (!this.gone) Sfx.play(id === 'mine' ? 'rock-throw' : 'gear-turn', { volume: 0.35, rate: 0.8 + Math.random() * 0.4 }); });
    this.time.delayedCall(1900, () => {
      if (this.gone) return; const want = rollRarity(), l = id === 'mine' ? ORES.filter((o) => o.rarity === want) : WOODS.filter((o) => o.rarity === want), got = pick(l as readonly { id: string; name: string; rarity: 0 | 1 | 2 | 3 | 4 }[]), p = this.spots[id];
      const n = this.put(id === 'mine' ? { k: 'ore', id: got.id } : { k: 'wood', id: got.id }, [p[0] + 0.06, p[1] + 0.24, p[2] + (Math.random() - 0.5) * 0.3], id === 'mine' ? Math.random() * 6 : 1.57 + Math.random() * 0.6); this.room!.release(n); r.burst([p[0], p[1] + 0.2, p[2]], RARITY_COLOR[got.rarity], got.rarity >= 3 ? 40 : 14, 0.8); Sfx.play(got.rarity >= 3 ? 'reward-big' : 'ui-drop', { volume: 0.5 });
      this.tell(`${got.name}  ·  ${rarityName(got.rarity)}`, 2600, rarityCss(got.rarity)); this.note(id === 'mine' ? 'mine' : 'chop'); if (got.rarity >= 3) this.note('rare'); this.keep();
    });
  }
  private feed(n: number): void {
    const it = this.items.get(n)!; if (it.k !== 'ore' || !this.moldIn) return; this.away(n); this.oresIn.push(it.id); this.room!.ores(this.oresIn); Sfx.play('sizzle', { volume: 0.5 }); const need = oreNeeded(this.moldIn);
    if (this.oresIn.length < need) { this.tell(`${moldName(this.moldIn)}: ${this.oresIn.length} of ${need} ores.`); return; }
    const r = this.room!, t = this.moldIn, m = this.oresIn; r.run('melt', 1700); Sfx.play('hammer-forge', { volume: 0.6 });
    this.time.delayedCall(700, () => { if (!this.gone) { this.room!.ores([]); Sfx.play('hammer-forge', { volume: 0.6, rate: 1.1 }); } });
    this.time.delayedCall(1700, () => {
      if (this.gone) return; const def = WEAPON_MAP.get(t), g: Gear = { t, m }, p = this.spots.tray; this.moldIn = null; this.oresIn = []; this.room!.mold(null); this.put(def?.handle ? { k: 'head', g } : { k: 'gear', g }, [p[0], p[1] + 0.12, p[2]], 0); this.room!.burst([p[0], p[1] + 0.1, p[2]], 0xff9040, 30, 0.9); Sfx.play('clang', { volume: 0.6 });
      if (def?.handle) this.tell(`${gearName(g)}, still without a handle. Put a piece of wood on it.`, 5000); else { this.tell(gearName(g)); this.note(def ? 'forge' : 'armor'); } this.keep();
    });
  }
  private unmold(): void { if (!this.moldIn || this.room!.running('melt')) return; this.oresIn.forEach((id, i) => { const n = this.put({ k: 'ore', id }, [-2.04, 1.1, -0.24 + i * 0.13]); this.room!.release(n); }); this.oresIn = []; this.moldIn = null; this.room!.ores([]); this.room!.mold(null); Sfx.play('ui-drop'); }
  private handle(head: number, wood: number): void {
    const h = this.items.get(head)!, w = this.items.get(wood)!; if (h.k !== 'head' || w.k !== 'wood') return; const g: Gear = { ...h.g, h: w.id }, at = this.room!.itemAt(head); this.away(wood); this.items.set(head, { k: 'gear', g }); this.change(head); this.room!.burst([at[0], at[1] + 0.08, at[2]], 0xffd070, 20); Sfx.play('craft-complete', { volume: 0.6 }); this.tell(gearName(g)); this.note('forge');
  }
  private give(base: number, gear: number): void {
    const b = this.items.get(base)!, q = this.items.get(gear)!; if (b.k !== 'base' || q.k !== 'gear') return; const g = q.g, slot = g.t as ArmorSlot, weapon = WEAPON_MAP.has(g.t), old = weapon ? b.c.weapon : b.c.armor[slot]; this.away(gear); if (weapon) b.c.weapon = g; else b.c.armor[slot] = g;
    if (old) { const p = this.room!.itemAt(base); this.room!.release(this.put({ k: 'gear', g: old }, [p[0] * 0.92 + 0.15, p[1] + 0.3, p[2] * 0.92])); } this.change(base); Sfx.play(weapon ? 'metal-slash' : 'clang', { volume: 0.5 }); this.tell(`${b.c.n || 'The base'} takes the ${gearName(g)}.`);
  }
  private takeOff(base: number, slot: 'weapon' | ArmorSlot, hold = false): void {
    const b = this.items.get(base); if (b?.k !== 'base' || this.full()) return; const g = slot === 'weapon' ? b.c.weapon : b.c.armor[slot]; if (!g) return; if (slot === 'weapon') b.c.weapon = null; else delete b.c.armor[slot]; const p = this.room!.itemAt(base), n = this.put({ k: 'gear', g }, [p[0] * 0.88 + 0.12, p[1] + 0.35, p[2] * 0.88], 0);
    this.change(base); if (hold) { this.hand = { k: 'item', n }; } else this.room!.release(n); Sfx.play('ui-drag');
  }
  /** Something was laid on an open book. */
  private spell(n: number): void {
    const it = this.items.get(n)!, r = this.room!, book = this.book; if (!book || r.running('rune')) return;
    const weapon = it.k === 'gear' ? it.g : it.k === 'base' ? it.c.weapon : null, gun = book === 'book:gun';
    if (gun ? !weapon || !WEAPON_MAP.has(weapon.t) || !!weapon.gun : it.k !== 'base') { this.tell(gun ? (weapon?.gun ? 'That is a gun already.' : 'Transmogrify wants a weapon, or a base holding one.') : 'Duplicate wants a base.'); return; } if (!gun && this.full()) return;
    r.run('rune', 1500); Sfx.play('spellbook', { volume: 0.6 });
    this.time.delayedCall(1500, () => {
      if (this.gone || !this.items.has(n)) return; r.bright(0.8); const p = this.spots.rune; r.burst([p[0], p[1] + 0.3, p[2]], gun ? 0xff5070 : 0x70a0ff, 40, 1.1); Sfx.play('reward-big', { volume: 0.5 });
      if (gun) { weapon!.gun = 1; this.change(n); this.tell(`Now it is a ${WEAPON_MAP.get(weapon!.t)!.gun.name}.`); this.note('gun'); } else if (it.k === 'base') { const m = this.put({ k: 'base', c: copyChampion(it.c) }, [0.42, p[1] + 0.15, 2.06], Math.PI); r.release(m); this.tell(`Two of ${it.c.n || 'them'}.`); this.note('dup'); } this.keep();
    });
  }

  // ── What the hand would do here ──────────────────────────────────────────

  private target(hit: Hit): { n: number; it: Loose } | null {
    if (hit.id.startsWith('item:')) { const n = Number(hit.id.slice(5)), it = this.items.get(n); return it ? { n, it } : null; }
    // A machine with something on it counts as that thing, for gear and potions.
    const s = SPOTS.find((q) => q === hit.id), n = s ? this.at[s] : null; return n !== null && n !== undefined ? { n, it: this.items.get(n)! } : null;
  }
  offer(hit: Hit | null): Offer | null {
    const h = this.hand; if (!h || !hit) return null; const t = this.target(hit);
    if (h.k === 'mold') return hit.id === 'mold' ? (this.moldIn ? { text: 'There is a mold in there already.' } : { text: `Put the ${moldName(h.id)} mold in`, go: () => { this.moldIn = h.id; this.room!.mold(h.id); Sfx.play('stamp', { volume: 0.6 }); this.tell(`Now ${oreNeeded(h.id)} ore${oreNeeded(h.id) > 1 ? 's' : ''} into the forge.`, 5000); } }) : null;
    if (h.k === 'book') return hit.id === 'rune' || (t && this.at.rune === t.n) ? { text: 'Open it on the rune', go: () => { if (this.book && this.book !== h.id) this.room!.lay(this.book, false); this.book = h.id as 'book:dup'; this.room!.lay(h.id, true); Sfx.play('ui-page'); const n = this.at.rune; if (n !== null) { this.place(n, 'rune'); this.spell(n); } else this.tell(h.id === 'book:dup' ? 'Now stand a base on it.' : 'Now lay a weapon on it.', 5000); } } : null;
    if (h.k !== 'item') return t ? this.pourOffer(h, t, hit) : hit.id === 'bin' ? null : null;
    const it = this.items.get(h.n); if (!it || (t && t.n === h.n)) return null; const label = this.nameOf(it);
    if (hit.id === 'bin') return { text: `Scrap ${label}`, go: () => this.askScrap(h.n, label) };
    if (t) {
      if (it.k === 'gear' && t.it.k === 'base') return { text: `Give ${t.it.c.n || 'the base'} the ${gearName(it.g)}`, go: () => this.give(t.n, h.n) };
      if (it.k === 'wood' && t.it.k === 'head') return { text: 'Fit this as the handle', go: () => this.handle(t.n, h.n) }; if (it.k === 'head' && t.it.k === 'wood') return { text: 'Fit it as the handle', go: () => { const p = this.room!.itemAt(t.n); this.room!.settle(h.n, p); this.handle(h.n, t.n); this.time.delayedCall(250, () => { if (this.items.has(h.n)) this.room?.release(h.n); }); } };
      if (it.k === 'head' && t.it.k === 'base') return { text: 'It needs a wooden handle first.' };
    }
    const spot = SPOTS.find((s) => s === hit.id || (t && this.at[s] === t.n));
    if (hit.id === 'melt' || hit.id === 'mold') { if (it.k !== 'ore') return { text: it.k === 'wood' ? 'Only ore goes in here.' : 'Only ore melts.' }; if (!this.moldIn) return { text: 'It needs a mold first. They are in the drawer.' }; return this.room!.running('melt') ? { text: 'It is still pouring.' } : { text: `Melt it into the ${moldName(this.moldIn)}  (${this.oresIn.length + 1} of ${oreNeeded(this.moldIn)})`, go: () => this.feed(h.n) }; }
    if (!spot) return null;
    if (spot === 'podium') return { text: `Show ${label}`, go: () => this.place(h.n, 'podium') };
    if (spot === 'pad') return it.k === 'base' ? { text: `Train ${it.c.n || 'this base'}`, go: () => this.place(h.n, 'pad') } : { text: 'Only bases can be trained.' };
    if (spot === 'altar') return it.k === 'base' ? { text: 'Stand it here', go: () => this.place(h.n, 'altar') } : { text: 'Only bases stand here.' };
    return { text: this.book ? (this.book === 'book:dup' ? 'Duplicate' : 'Transmogrify') : 'Lay it on the rune', go: () => { this.place(h.n, 'rune'); if (this.book) this.spell(h.n); } };
  }
  private pourOffer(h: Hand & { id: string }, t: { n: number; it: Loose }, hit: Hit): Offer | null {
    const { it } = t, slot = (hit.part === 'weapon' || (ARMOR_SLOTS as readonly string[]).includes(hit.part)) ? hit.part as 'weapon' | ArmorSlot : null;
    const gear = it.k === 'gear' || it.k === 'head' ? it.g : it.k === 'base' && slot ? (slot === 'weapon' ? it.c.weapon : it.c.armor[slot]) ?? null : null; if (it.k === 'ore' || it.k === 'wood') return { text: 'Potions go on bases and gear.' };
    const pour = (color: number, what: TaskCount, apply: () => void): (() => void) => () => { this.pour = { t: 0, color, done: false, to: hit.point.clone(), go: () => { apply(); this.change(t.n); this.note(what); } }; Sfx.play('potion-drink', { volume: 0.4 }); };
    if (h.k === 'dye') {
      const d = DYES[Number(h.id)]; if (gear) return { text: `Dye the ${gearName(gear)} ${d.name.toLowerCase()}`, go: pour(d.color, 'dye', () => { gear.d = d.id; }) }; if (it.k !== 'base') return null;
      const part = (['skin', 'hair', 'shirt', 'pants', 'power'].includes(hit.part) ? hit.part : 'shirt') as DyePart, word = { skin: 'skin', hair: 'hair', shirt: 'shirt', pants: 'trousers', power: 'power (its techniques and aura)' }[part]; return { text: `Dye its ${word} ${d.name.toLowerCase()}`, go: pour(d.color, 'dye', () => { it.c.dye[part] = d.id; }) };
    }
    if (h.k === 'look') { if (it.k !== 'base') return { text: 'This one is for bases.' }; const s = h.id as LookSort, l = LOOKS[s], after = l[(l.findIndex((q) => q.id === it.c.look[s]) + 1) % l.length]; return { text: `${{ aura: 'Aura', trail: 'Trail', hair: 'Hair', face: 'Face' }[s]}: ${after.name}${s === 'hair' && it.c.armor.helm ? ' (under the helmet)' : ''}`, go: pour(LOOK_BOTTLE[s].color, 'dye', () => { it.c.look[s] = after.id; }) }; }
    const p = POTION_MAP.get(h.id)!; if (p.on === 'base') { if (it.k !== 'base') return { text: `${p.name} is for bases.` }; return it.c.p.length >= MAX_BASE_POURS ? { text: `A base holds only ${MAX_BASE_POURS} of these.` } : { text: `Pour ${p.name}  (${it.c.p.length + 1} of ${MAX_BASE_POURS})`, go: pour(p.color, 'pour', () => { it.c.p.push(p.id); }) }; }
    if (!gear) return { text: `${p.name} is for gear. Pour it on a weapon or a piece of armor.` }; const n = gear.p?.length ?? 0; return n >= MAX_GEAR_POURS ? { text: `One piece holds only ${MAX_GEAR_POURS} of these.` } : { text: `Pour ${p.name} on the ${gearName(gear)}  (${n + 1} of ${MAX_GEAR_POURS})`, go: pour(p.color, 'pour', () => { (gear.p ??= []).push(p.id); }) };
  }

  // ── The hand ─────────────────────────────────────────────────────────────

  private xy(p: Phaser.Input.Pointer): [number, number] { return [p.worldX / (W / 2) - 1, 1 - p.worldY / (H / 2)]; }
  private handId(): string | undefined { const h = this.hand; return !h ? undefined : h.k === 'item' ? `item:${h.n}` : h.k === 'mold' ? 'held' : h.k === 'book' ? h.id : h.k === 'pot' ? `pot:${h.id}` : `${h.k}:${h.id}`; }
  private down(p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    if (!this.room) return; if (p.rightButtonDown() || p.middleButtonDown()) { this.turning = true; this.yawTo = this.pitchTo = null; this.lastX = p.worldX; this.lastY = p.worldY; return; }
    if (over.length || this.pour) return; if (this.naming) this.unname(true); this.downAt = this.time.now; this.downX = p.worldX; this.downY = p.worldY;
    if (this.hand) { if (this.stuck) this.letGo(p); return; } this.grab(p);
  }
  private grab(p: Phaser.Input.Pointer): void {
    const hit = this.room!.pick(...this.xy(p)); if (!hit?.id) { if (this.panel && this.panel.id !== 'podium') this.close(); return; } const [a, b] = hit.id.split(':'), r = this.room!, take = (h: Hand): void => { this.hand = h; this.stuck = false; Sfx.play('ui-drag', { volume: 0.5 }); };
    switch (a) {
      case 'item': { const n = Number(b), it = this.items.get(n); if (!it) return; if (this.panel?.id === 'slots') this.close(); if (it.k === 'base' && hit.part === 'weapon') { this.takeOff(n, 'weapon', true); this.stuck = false; return; } if (r.running('rune') && this.at.rune === n) return; for (const s of SPOTS) if (this.at[s] === n) { this.at[s] = null; if (s === 'pad' && this.panel?.id === 'train') this.close(); } take({ k: 'item', n }); break; }
      case 'pot': case 'dye': case 'look': take({ k: a, id: b }); Sfx.play('bubble', { volume: 0.3 }); break;
      case 'book': if (r.running('rune')) return; if (this.book === hit.id) { this.book = null; const n = this.at.rune; if (n !== null) this.place(n, 'rune'); } take({ k: 'book', id: hit.id }); Sfx.play('ui-page', { volume: 0.4 }); break;
      case 'altar': this.summon(); break; case 'mine': case 'forest': this.harvest(a); break; case 'drawer': if (this.panel?.id === 'molds') this.close(); else this.molds(); break; case 'mold': if (this.moldIn) this.unmold(); else this.tell('Take a mold out of the drawer and put it here.'); break;
      case 'melt': this.tell(this.moldIn ? `Drop ${oreNeeded(this.moldIn) - this.oresIn.length} more ore in.` : 'It needs a mold in its slot first. They are in the drawer below.'); break; case 'tech': case 'mod': this.drawer = hit.id; Sfx.play('ui-open', { volume: 0.4 }); this.train(); break; case 'pad': this.train(); break;
      case 'podium': this.podiumOff = false; this.podiumFor = -1; if (this.at.podium === null) this.tell('Put anything here to see what it is worth.'); break; case 'slots': this.saving = false; this.chosen = -1; this.slots(); break; case 'tv': this.tasks(); break; case 'door': r.rattle(hit.id); Sfx.play('clang', { volume: 0.25, rate: 0.7 }); this.tell(`Locked. It wants an immortal key, but nothing is in these cabinets yet. You have ${LabSave.keys()}.`); break; case 'bin': this.tell('Drop what you do not want in here.'); break;
      case 'rune': this.tell(this.book ? (this.book === 'book:dup' ? 'Stand a base on the book to duplicate it.' : 'Lay a weapon on the book to make it a gun.') : 'Open a book here, then put something on it.'); break;
    }
  }
  private up(p: Phaser.Input.Pointer): void {
    if (this.turning && !p.rightButtonDown() && !p.middleButtonDown()) this.turning = false; if (!this.room || !this.hand || this.stuck || p.leftButtonDown() || this.pour) return;
    // A quick click picks a thing up and keeps it; a drag lets go where the button is let go.
    if (this.time.now - this.downAt < 260 && Math.hypot(p.worldX - this.downX, p.worldY - this.downY) < 9) { this.stuck = true; return; } this.letGo(p);
  }
  private letGo(p: Phaser.Input.Pointer): void {
    const h = this.hand!, o = this.offer(this.room!.pick(...this.xy(p), this.handId())); if (o && !o.go) this.no(o.text);
    if (o?.go) o.go(); this.stuck = false;
    if (this.pour) return; this.hand = null;
    if (h.k === 'mold') this.room!.holdMold(null); else if (h.k === 'book') { if (this.book !== h.id) this.room!.lay(h.id, false); } else if (h.k !== 'item') this.room!.carry(`${h.k}:${h.id}`, null);
    else if (this.items.has(h.n) && !SPOTS.some((s) => this.at[s] === h.n)) { this.room!.release(h.n); Sfx.play('ui-drop', { volume: 0.4 }); this.time.delayedCall(700, () => this.keep()); } else this.keep();
  }

  // ── Panels ───────────────────────────────────────────────────────────────

  private close(): void { if (!this.panel) return; if (this.panel.id === 'molds') this.room?.drawer(false); if (this.naming) this.unname(false); this.panel.p.destroy(); for (const q of this.panel.more) q.destroy(); this.panel = null; this.sure = ''; this.exit?.box.setVisible(true); }
  private show(id: PanelId, x: number, y: number, w: number, h: number, title: string): Plate { this.close(); const p = new Plate(this, x, y, w, h, title, 50, () => { if (id === 'podium') this.podiumOff = true; this.close(); }); this.panel = { id, p, more: [] }; this.exit?.box.setVisible(x > 104 || y > 46); return p; }
  private face(yaw: number, pitch: number): void { const r = this.room!; this.yawTo = r.yaw + Math.atan2(Math.sin(yaw - r.yaw), Math.cos(yaw - r.yaw)); this.pitchTo = pitch; }

  /** The chute asks first: what was dropped lies in front of it until the answer. */
  private askScrap(n: number, label: string): void {
    const p = this.show('scrap', 330, 250, 300, 128, 'ARE YOU SURE?'); p.text(150, 58, `Scrap ${label}? It is gone for good.`, { size: 12, ox: 0.5, oy: 0.5, max: 264 });
    p.button(82, 96, 120, 32, 'SCRAP IT', () => { this.close(); if (this.items.has(n)) this.scrap(n); }, { color: 0x8a2a18 }); p.button(218, 96, 120, 32, 'KEEP IT', () => this.close());
  }
  private scrap(n: number): void { this.away(n); Sfx.play('metal-chakram', { volume: 0.4, rate: 0.7 }); this.room!.burst([1.5, 1.2, -2.0], 0xff6030, 16); this.keep(); }

  private train(): void {
    const n = this.at.pad, b = n !== null ? this.items.get(n) : null; if (this.panel?.id !== 'train') this.face(1.5, -0.2);
    const p = this.show('train', 452, 14, 496, 588, b?.k === 'base' ? `TRAINING ${(b.c.n || 'A BASE').toUpperCase()}` : 'TRAINING'), c = b?.k === 'base' ? b.c : null, mod = this.drawer.startsWith('mod'), di = Number(this.drawer.split(':')[1]);
    const redo = (): void => this.change(n!);
    if (!c) p.text(18, 44, 'Stand a base on the grounds to teach it. This is what they can teach.', { size: 12, color: GOLD }); else SKILL_SLOTS.forEach((s, i) => { const k = c.skills[s]; p.button(68 + i * 120, 58, 114, 34, `${s.toUpperCase()}  ${k ? TECH_MAP.get(k.t)!.name : '...'}`, () => { this.slot = s; this.train(); }, { on: this.slot === s, size: 11 }); });
    const have = c?.skills[this.slot], tech = have ? TECH_MAP.get(have.t) : null; let y = 82;
    if (c) {
      p.g.fillStyle(0x000000, 0.35); p.g.fillRect(12, 80, 472, 92); if (tech && have) {
        p.text(20, 86, tech.name, { size: 14, color: LIT, bold: true }); p.text(20, 104, tech.text, { size: 11, color: PALE, wrap: 380 }); p.button(446, 96, 64, 22, 'FORGET', () => { delete c.skills[this.slot]; Sfx.play('ui-drop'); redo(); }, { size: 10, color: 0x6a3018 });
        [0, 1].forEach((i) => { const m = have.m[i] ? MODS.find((q) => q.id === have.m[i]) : null; if (m) p.button(130 + i * 234, 153, 228, 26, `${m.name}  ✕`, () => { have.m.splice(i, 1); redo(); }, { size: 11, color: 0xa86018 }); else p.text(130 + i * 234, 153, 'a mod can go here', { size: 11, color: '#7a6a4c', ox: 0.5, oy: 0.5 }); });
      } else p.text(248, 126, this.slot === 'q' ? 'Untrained: it will be Martyrdom. Any technique fits here, bigger than on the other keys, and only this key takes Finishers.' : 'Pick a technique below, then up to two mods.', { size: 12, color: DIM, ox: 0.5, oy: 0.5, wrap: 420 }).setAlign('center'); y = 180;
    } else y = 70;
    TECH_DRAWERS.forEach((d, i) => p.button(42 + (i % 9) * 51.5, y + 14, 50, 24, d, () => { this.drawer = `tech:${i}`; this.train(); }, { on: !mod && di === i, size: 9, color: 0x1f6a86 })); MOD_DRAWERS.forEach((d, i) => p.button(53 + i * 78, y + 42, 76, 24, d, () => { this.drawer = `mod:${i}`; this.train(); }, { on: mod && di === i, size: 10, color: 0xa86018 }));
    const list = mod ? MODS.filter((m) => m.drawer === MOD_DRAWERS[di]) : TECHS.filter((t) => t.drawer === TECH_DRAWERS[di]), top = y + 62, cols = 2, rows = Math.ceil(list.length / cols), rh = Math.min(62, (578 - top) / rows);
    list.forEach((e, i) => {
      const x = 12 + (i % cols) * 238, ry = top + Math.floor(i / cols) * rh, cw = 234, chh = rh - 4, on = mod ? !!have?.m.includes(e.id) : have?.t === e.id, off = !c || (mod ? !tech || !modFits(MODS.find((m) => m.id === e.id)!, tech) : !!(e as { ult?: boolean }).ult && this.slot !== 'q');
      p.button(x + cw / 2, ry + chh / 2, cw, chh, '', () => {
        if (!c) return; if (mod) { if (!have) return; if (on) have.m = have.m.filter((q) => q !== e.id); else { if (have.m.length >= 2) have.m.shift(); have.m.push(e.id); } } else { if (on) return; const t = TECH_MAP.get(e.id)!, was = have?.m.filter((q) => modFits(MODS.find((m) => m.id === q)!, t)) ?? []; c.skills[this.slot] = { t: e.id, m: was }; this.note('train'); }
        this.room!.run('pad', 700); this.room!.perform(n!, c.dye.power !== undefined ? DYES[c.dye.power].color : 0xffd34a); Sfx.play('digital-beep', { volume: 0.4 }); redo();
      }, { off, on, color: mod ? 0xa86018 : 0x1f6a86 });
      p.text(x + 9, ry + 4, e.name, { size: 12, color: off ? '#8a7a5a' : LIT, bold: true, max: cw - 16 }); const small = p.text(x + 9, ry + 20, e.text, { size: 10, color: off ? '#75684c' : PALE, wrap: cw - 16 }); if (small.height > chh - 21) small.setFontSize(9);
    });
    if (c && tech && have && this.slot) { const s = buildSkill(tech, have.m.map((q) => MODS.find((m) => m.id === q)), this.slot), rate = build(c).rate; p.text(440, 126, this.slot === 'q' ? 'Ultimate' : `${(s.cd * rate / 1000).toFixed(1)}s`, { size: 12, color: GOLD, ox: 0.5, bold: true }); }
  }

  private molds(): void {
    this.face(1.24, -0.42); const p = this.show('molds', 470, 50, 478, 500, 'MOLDS'); this.room!.drawer(true); Sfx.play('ui-open', { volume: 0.5 }); p.text(18, 37, 'Click one to take it, then put it in the slot beside the forge.', { size: 12, color: DIM });
    const line = p.text(18, 470, '', { size: 12, color: PALE, wrap: 440, oy: 0.5 }), all = [...WEAPONS.map((w) => ({ id: w.id, text: `${w.text}${w.handle ? '' : ' Needs no handle.'}` })), ...ARMOR.map((a) => ({ id: a.id as string, text: `Armor. ${a.ore} ore${a.ore > 1 ? 's' : ''}, no handle.` }))];
    all.forEach((m, i) => { const armor = ARMOR_MAP.has(m.id), n = oreNeeded(m.id); p.button(69 + (i % 4) * 113, 86 + Math.floor(i / 4) * 60, 107, 52, '', () => { this.close(); this.hand = { k: 'mold', id: m.id }; this.stuck = true; this.room!.holdMold(m.id); }, { color: armor ? 0x4a6a86 : 0x8a6420, hover: (on) => line.setText(on ? m.text : '') }); p.text(69 + (i % 4) * 113, 78 + Math.floor(i / 4) * 60, moldName(m.id), { size: 12, color: LIT, ox: 0.5, oy: 0.5, bold: true, max: 98 }); p.text(69 + (i % 4) * 113, 96 + Math.floor(i / 4) * 60, `${n} ore${n > 1 ? 's' : ''}`, { size: 11, color: DIM, ox: 0.5, oy: 0.5 }); });
  }

  private tasks(): void {
    const p = this.show('tasks', 190, 40, 580, 560, 'LAB TASKS'); p.text(520, 22, `${LabSave.keys()} immortal keys`, { size: 13, color: GOLD, ox: 1, oy: 0.5, bold: true }); p.text(18, 42, 'Each task pays one immortal key. The keys will open the cabinets once there is something in them.', { size: 12, color: DIM, max: 544 });
    LAB_TASKS.forEach((t, i) => { const done = LabSave.isDone(t.id), y = 70 + i * 24; p.g.fillStyle(done ? 0x2a4a20 : 0x000000, 0.35); p.g.fillRect(14, y - 3, 552, 21); p.text(24, y, t.text, { size: 12, color: done ? GREEN : PALE }); p.text(556, y, done ? 'DONE' : `${Math.min(t.n, LabSave.count(t.count))} / ${t.n}`, { size: 12, color: done ? GREEN : GOLD, ox: 1 }); });
  }

  /** What is on the podium, and the way into the save slots. */
  private podium(): void {
    const n = this.at.podium!, it = this.items.get(n)!; this.podiumFor = n; const right = this.show('podium', 676, 50, 272, it.k === 'base' ? 548 : 260, ''); 
    if (it.k !== 'base') { this.writeThing(right, it); return; }
    const c = it.c, name = right.text(18, 22, c.n || 'Nameless', { size: 17, color: LIT, bold: true, oy: 0.5, max: 200 }); right.button(56, 50, 80, 22, 'RENAME', () => { if (this.naming) this.unname(true); else { this.naming = { text: name, value: c.n }; this.tell('Type a name, then ENTER.', 8000); } }, { size: 10 }); right.button(146, 50, 88, 22, 'ANY NAME', () => { c.n = randomName(); this.change(n); }, { size: 10 });
    if (c.by) right.text(200, 50, `by ${c.by}`, { size: 11, color: DIM, oy: 0.5, max: 60 }); const y = writeChampion(right, c, 18, 72, 236) + 6;
    let gy = y; for (const s of ['weapon', ...ARMOR_SLOTS] as const) { const g = s === 'weapon' ? c.weapon : c.armor[s]; if (!g) continue; right.button(136, gy + 11, 236, 21, `Take off the ${s === 'weapon' ? (g.gun ? WEAPON_MAP.get(g.t)!.gun.name : WEAPON_MAP.get(g.t)!.name) : ARMOR_MAP.get(s)!.name}`, () => this.takeOff(n, s), { size: 10, color: 0x6a4a28 }); gy += 24; }
    right.button(136, 518, 236, 42, 'SAVE CHAMPION', () => { this.saving = true; this.chosen = -1; this.slots(); }, { size: 16, color: 0x3a7a30 });
    const left = new Plate(this, 12, 56, 272, 542, 'ABILITIES', 50); this.panel!.more.push(left); writeAbilities(left, c, 18, 46, 238);
  }
  private writeThing(p: Plate, it: Loose): void {
    if (it.k === 'base') return; const w = 236; let y = 48; const row = (a: string, b: string): void => { p.text(18, y, a, { size: 12, color: DIM }); p.text(18 + w, y, b, { size: 12, color: PALE, ox: 1 }); y += 18; }, pc = (n: number): string => `${n >= 1 ? '+' : ''}${Math.round((n - 1) * 100)}%`;
    p.text(18, 22, this.nameOf(it), { size: 16, color: LIT, bold: true, oy: 0.5, max: 200 });
    if (it.k === 'ore') { const o = ORE_MAP.get(it.id)!; p.text(18, y, `${rarityName(o.rarity)} ore`, { size: 12, color: rarityCss(o.rarity), bold: true }); y += 22; y += p.text(18, y, o.text, { size: 12, wrap: w }).height + 8; row('Weapon damage', pc(o.dmg)); row('Weapon speed', pc(1 / o.rate)); row('Armor health, each', `+${o.hp}`); row('Armor stops, each', `${(o.resist * 100).toFixed(1)}%`); row('Armor slows, each', `${(o.weight * 100).toFixed(1)}%`); }
    else if (it.k === 'wood') { const o = WOOD_MAP.get(it.id)!; p.text(18, y, `${rarityName(o.rarity)} wood`, { size: 12, color: rarityCss(o.rarity), bold: true }); y += 22; y += p.text(18, y, o.text, { size: 12, wrap: w }).height + 8; row('Damage', pc(o.dmg)); row('Speed', pc(1 / o.rate)); row('Reach', pc(o.reach)); }
    else {
      const g = it.g, def = WEAPON_MAP.get(g.t); y += p.text(18, y, `${g.m.map((id) => ORE_MAP.get(id)!.name).join(', ')}${g.h ? `, ${WOOD_MAP.get(g.h)!.name} handle` : ''}`, { size: 11, color: DIM, wrap: w }).height + 5;
      if (it.k === 'head') p.text(18, y, 'It still needs a wooden handle.', { size: 12, color: RED, wrap: w }); else if (def) { const s = weaponSkill(g); y += p.text(18, y, g.gun ? def.gun.text : def.text, { size: 12, wrap: w }).height + 6; row('Damage', `${s.dmg.toFixed(1)}${s.n * s.times > 1 ? `  × ${s.n * s.times}` : ''}`); row('Every', `${(s.cd / 1000).toFixed(2)}s`); row('Reach', String(Math.round(s.form === 'arc' || s.form === 'ring' ? s.r : s.range))); } else { const b = freshChampion('normal', [50, 50, 50]), was = build(b); b.armor[g.t as ArmorSlot] = g; const now = build(b); row('Health', `+${now.hp - was.hp}`); row('Damage taken', pc(now.resist / was.resist)); row('Speed', pc(now.speed / was.speed)); }
      const extra = [...new Set([...g.m, ...(g.h ? [g.h] : [])])].map((id) => ORE_MAP.get(id) ?? WOOD_MAP.get(id)!).filter((o) => !!o.boon).map((o) => `${o.name}: ${o.text}`); if (extra.length && it.k !== 'head') y += p.text(18, y + 3, extra.join('\n'), { size: 11, color: GOLD, wrap: w }).height + 6; if (g.p?.length) p.text(18, y, `Oils: ${g.p.map((id) => POTION_MAP.get(id)!.name).join(', ')}`, { size: 11, color: DIM, wrap: w });
    }
  }

  private slots(): void {
    const n = this.at.podium, on = n !== null ? this.items.get(n) : null, save = this.saving && on?.k === 'base', all = LabSave.slots(), p = this.show('slots', 24, 14, 912, 576, save ? 'WHICH SLOT?' : 'SAVED CHAMPIONS'); if (this.podiumFor >= 0) this.podiumFor = -1;
    p.text(870, 22, `${LabSave.team().length} of ${MAX_PICKED} go to fights`, { size: 13, color: GOLD, ox: 1, oy: 0.5, bold: true });
    all.forEach((c, i) => {
      const x = 14 + (i % 8) * 78, y = 44 + Math.floor(i / 8) * 172, sel = this.chosen === i, picked = LabSave.picked().includes(i); p.button(x + 37, y + 82, 74, 164, '', () => {
        if (save && !c) { this.store(i, n!); return; } this.sure = ''; this.chosen = i; this.slots();
      }, { on: sel, color: picked ? 0x4a7a30 : 0x5a4420, off: !c && !save });
      if (!c) { p.text(x + 37, y + 86, save ? 'SAVE\nHERE' : 'empty', { size: 11, color: save ? GREEN : '#7a6a4c', ox: 0.5, oy: 0.5 }).setAlign('center'); return; } const b = build(c); p.text(x + 37, y + 124, c.n || 'Nameless', { size: 11, color: LIT, ox: 0.5, oy: 0.5, bold: true, max: 68 }); p.text(x + 37, y + 140, `${b.price} power`, { size: 10, color: b.price > MAX_PRICE ? RED : GOLD, ox: 0.5, oy: 0.5 }); if (picked) p.text(x + 37, y + 155, 'IN FIGHTS', { size: 9, color: GREEN, ox: 0.5, oy: 0.5, bold: true });
    });
    const art = this.add.graphics(); p.add(art); all.forEach((c, i) => { if (c) paintLabChampion(art, 14 + (i % 8) * 78 + 37, 44 + Math.floor(i / 8) * 172 + 74, 0.92, c, build(c).size, 1.2); });
    const c = this.chosen >= 0 ? all[this.chosen] : null; if (!c) { p.text(774, 300, save ? 'Pick an empty slot, or one to save over.' : 'Pick a champion.', { size: 13, color: DIM, ox: 0.5, oy: 0.5, wrap: 220 }).setAlign('center'); return; }
    p.text(652, 48, c.n || 'Nameless', { size: 17, color: LIT, bold: true, max: 240 }); let y = 72; if (c.by) { p.text(652, y, `Made by ${c.by}`, { size: 11, color: DIM }); y += 16; } p.fit(652, y, 500, () => writeAbilities(p, c, 652, writeChampion(p, c, 652, y, 244) + 2, 244));
    const by = 510, at = this.chosen, ask = (id: string, label: string, go: () => void, py: number, color: number, bx = 774, bw = 244): void => { p.button(bx, py, bw, 28, this.sure === id ? 'SURE?' : label, () => { if (this.sure !== id) { this.sure = id; this.slots(); return; } this.sure = ''; go(); }, { size: 12, color }); };
    const fade = this.add.rectangle(774, 538, 256, 70, 0x140c05, 0.96); p.add(fade);
    if (save) { ask('over', 'SAVE OVER THIS ONE', () => this.store(at, n!), by + 24, 0x3a7a30); return; }
    const picked = LabSave.picked().includes(at); p.button(774, by + 8, 244, 28, picked ? 'KEEP OUT OF FIGHTS' : 'TAKE TO FIGHTS', () => { if (!LabSave.toggle(at)) this.no(`Only ${MAX_PICKED} can go to fights.`); this.paintScreens(); this.slots(); }, { size: 12, color: 0x3a7a30 });
    p.button(730, by + 40, 156, 28, 'COPY TO THE PODIUM', () => { if (this.full()) return; const m = this.put({ k: 'base', c: copyChampion(c) }, [0, 1.7, -2.1], 0); this.close(); this.place(m, 'podium'); this.face(0, -0.16); this.keep(); }, { size: 12 }); ask('del', 'DELETE', () => { LabSave.put(at, null); this.chosen = -1; this.paintScreens(); this.slots(); }, by + 40, 0x7a2a18, 855, 82);
  }
  private store(i: number, n: number): void {
    const it = this.items.get(n); if (it?.k !== 'base') return; const c = cleanChampion(it.c)!, b = build(c); if (!c.n) c.n = randomName(); LabSave.put(i, c); this.away(n); this.close(); const p = this.spots.podium; this.room!.bright(1); this.room!.burst([p[0], p[1] + 0.35, p[2]], 0xffe080, 60, 1.2); Sfx.play('level-up', { volume: 0.6 });
    this.tell(`${c.n} is saved${LabSave.picked().includes(i) ? ' and will come to your fights' : '. Open the saved champions to take it to fights'}.`, 6000); this.note('save'); if (SKILL_SLOTS.every((s) => c.skills[s])) this.note('full'); if (ARMOR_SLOTS.every((s) => c.armor[s])) this.note('plated'); if (c.weapon && b.price <= 60) this.note('cheap'); if (b.price >= 300 && b.price <= MAX_PRICE) this.note('dear'); this.saving = false; this.keep();
  }

  private unname(keep: boolean): void { const q = this.naming; this.naming = null; const n = this.at.podium, it = n !== null ? this.items.get(n) : null; if (q && keep && it?.k === 'base') { it.c.n = q.value.trim(); this.keep(); } this.podiumFor = -1; }
  private key(e: KeyboardEvent): void {
    if (this.naming) { const q = this.naming; if (e.key === 'Enter') { this.unname(true); return; } if (e.key === 'Escape') { this.unname(false); return; } if (e.key === 'Backspace') q.value = q.value.slice(0, -1); else if (e.key.length === 1 && q.value.length < NAME_MAX) q.value += e.key; q.text.setScale(1).setText(`${q.value}_`); if (q.text.width > 200) q.text.setScale(200 / q.text.width); return; }
    if (e.key === 'Escape') { if (this.hand && this.stuck) { this.stuck = false; const h = this.hand; this.hand = null; if (h.k === 'item') this.room!.release(h.n); else if (h.k === 'mold') this.room!.holdMold(null); else if (h.k === 'book') this.room!.lay(h.id, false); else this.room!.carry(`${h.k}:${h.id}`, null); } else if (this.panel && this.panel.id !== 'podium') this.close(); else this.leave(); }
  }
  /** Turns a held thing. */
  private wheel(_p: unknown, _o: unknown, _dx: number, dy: number): void { if (this.hand?.k === 'item') this.room!.itemTurn(this.hand.n, this.room!.itemTurn(this.hand.n) + dy * 0.004); }

  // ── Every frame ──────────────────────────────────────────────────────────

  private nameOf(it: Loose): string { return it.k === 'base' ? it.c.n || 'the base' : it.k === 'ore' ? ORE_MAP.get(it.id)!.name : it.k === 'wood' ? WOOD_MAP.get(it.id)!.name : gearName(it.g); }
  /** The label by the mouse for what is under it. */
  private describe(hit: Hit): [string, string, string?] | null {
    const [a, b] = hit.id.split(':');
    switch (a) {
      case 'item': { const it = this.items.get(Number(b)); if (!it) return null; if (it.k === 'ore' || it.k === 'wood') { const o = it.k === 'ore' ? ORE_MAP.get(it.id)! : WOOD_MAP.get(it.id)!; return [o.name, `${rarityName(o.rarity)}. ${o.text}`, rarityCss(o.rarity)]; } if (it.k === 'head') return [gearName(it.g), 'Needs a wooden handle.']; if (it.k === 'gear') { const d = WEAPON_MAP.get(it.g.t); return [gearName(it.g), d ? (it.g.gun ? d.gun.text : d.text) : 'Armor. Give it to a base.']; } if (hit.part === 'weapon' && it.c.weapon) return [gearName(it.c.weapon), `Click to take it off ${it.c.n || 'the base'}.`]; const t = TRAIT_MAP.get(it.c.trait); return [it.c.n || 'Nameless', `${SIZES[it.c.size].name} base, ${build(it.c).price} power.${t ? ` ${t.name}: ${t.text}` : ''}`, t ? rarityCss(t.rarity) : undefined]; }
      case 'pot': { const p = POTION_MAP.get(b)!; return [p.name, `${p.text} For ${p.on === 'base' ? 'bases' : 'weapons and armor'}.`]; } case 'dye': return [`${DYES[Number(b)].name} dye`, 'Pour it on the part you want colored: hair, skin, shirt, trousers, hands (its power), or gear.']; case 'look': return [LOOK_BOTTLE[b as LookSort].name, LOOK_BOTTLE[b as LookSort].text];
      case 'book': return b === 'dup' ? ['Duplicate', 'Open it on the rune, then stand a base on it: now there are two.'] : ['Transmogrify', 'Open it on the rune, then lay a weapon on it: it becomes a gun of the same metal.']; case 'altar': return ['Altar', 'Press for a random base.']; case 'mine': return ['Mine', 'Press for a random ore.']; case 'forest': return ['Forest', 'Press for a random wood.'];
      case 'drawer': return ['Molds', 'Open the drawer to pick what to forge.']; case 'mold': return ['Mold slot', this.moldIn ? `${moldName(this.moldIn)}: ${this.oresIn.length} of ${oreNeeded(this.moldIn)} ores in. Click to take it out.` : 'A mold goes here.']; case 'melt': return ['Forge', this.moldIn ? `Drop in ${oreNeeded(this.moldIn) - this.oresIn.length} more ore.` : 'Needs a mold, then ore.']; case 'tray': return ['Tray', 'What the forge makes comes out here.'];
      case 'pad': return ['Training grounds', 'Stand a base here to teach it abilities.']; case 'tech': return [TECH_DRAWERS[Number(b)], 'Techniques: what an ability is.']; case 'mod': return [MOD_DRAWERS[Number(b)], 'Mods: up to two on each ability.']; case 'podium': return ['Podium', 'Put anything here to see what it is worth. Champions are saved from here.']; case 'slots': return ['Saved champions', 'See them, and choose who goes to fights.'];
      case 'bin': return ['Scrap chute', 'Gets rid of what you drop in.']; case 'rune': return ['Rune', this.book ? 'The book is open. Put something on it.' : 'Open a book here.']; case 'tv': return ['Lab tasks', `You have ${LabSave.keys()} immortal keys.`]; case 'door': return ['Cabinet', 'Locked, for now.']; case 'shelf': return ['Old books', 'More of them will open some day.'];
    }
    return null;
  }
  private showTip(x: number, y: number, head: string, body: string, color = LIT): void {
    this.tipT.setText(head).setColor(color); this.tipB.setText(body).setVisible(!!body); const w = Math.max(this.tipT.width, body ? this.tipB.width : 0) + 20, h = body ? this.tipB.height + 32 : 28; this.tipG.clear(); this.tipG.fillStyle(0x0c0703, 0.9); this.tipG.fillRect(0, 0, w, h); this.tipG.lineStyle(1, 0xb8862a, 0.9); this.tipG.strokeRect(0.5, 0.5, w - 1, h - 1);
    this.tip.setPosition(Phaser.Math.Clamp(x + 16, 6, W - w - 6), Phaser.Math.Clamp(y + 14, 6, H - h - 6)).setVisible(true);
  }

  update(_t: number, dtMs: number): void {
    const r = this.room; if (!r || !this.frame) return; const dt = Math.min(0.05, dtMs / 1000), p = this.input.activePointer, over = this.input.hitTestPointer(p).length > 0, [nx, ny] = this.xy(p);
    // A drag pulls the room along with the pointer, so the eye turns the other way.
    if (this.turning) { r.look((this.lastX - p.worldX) * 0.0042, (this.lastY - p.worldY) * 0.0036); this.lastX = p.worldX; this.lastY = p.worldY; }
    if (!this.naming) { const s = (this.keys.D.isDown || this.keys.RIGHT.isDown ? 1 : 0) - (this.keys.A.isDown || this.keys.LEFT.isDown ? 1 : 0); if (s) { this.yawTo = this.pitchTo = null; r.look(s * dt * 2.1, 0); } }
    if (this.yawTo !== null) { r.yaw += (this.yawTo - r.yaw) * Math.min(1, dt * 7); r.pitch += ((this.pitchTo ?? r.pitch) - r.pitch) * Math.min(1, dt * 7); if (Math.abs(this.yawTo - r.yaw) < 0.004) this.yawTo = this.pitchTo = null; }
    this.grain.setTilePosition(Math.random() * 256, Math.random() * 256);

    // The panel about the podium follows the player's eyes.
    const front = Math.abs(Math.atan2(Math.sin(r.yaw), Math.cos(r.yaw))) < 0.62, on = this.at.podium;
    if (this.panel?.id === 'podium' && (!front || on === null || this.hand)) { this.close(); this.podiumFor = -1; } if (on !== null && front && !this.podiumOff && !this.hand && !this.pour && (!this.panel || this.panel.id === 'podium') && this.podiumFor !== on && !this.naming) this.podium();
    if (this.panel?.id === 'train' && this.yawTo === null && Math.cos(r.yaw - 1.5) < 0.55) this.close(); if (this.panel?.id === 'molds' && this.yawTo === null && Math.cos(r.yaw - 1.24) < 0.55) this.close();

    if (this.panel?.id === 'scrap' && this.hand) this.close();

    let warm = false, hover: string | null = null; this.tip.setVisible(false);
    const id = this.handId(), hit = over && !this.hand ? null : r.pick(nx, ny, id);
    if (this.pour) {
      const q = this.pour; q.t += dt * 1000; const from = q.to.clone(); from.y += 0.3; from.multiplyScalar(0.94); this.lift(from, Math.min(1, q.t / 220)); if (q.t > 220 && q.t < POUR_MS) { const m = from.clone(); m.y -= 0.04; r.drip(m, q.color); }
      if (!q.done && q.t > POUR_MS * 0.8) { q.done = true; r.burst([q.to.x, q.to.y, q.to.z], q.color, 14, 0.5); Sfx.play('splash', { volume: 0.4 }); q.go(); }
      if (q.t > POUR_MS) { this.pour = null; const h = this.hand; this.hand = null; if (h && h.k !== 'item') r.carry(`${h.k}:${h.id}`, null); }
    } else if (this.hand) {
      this.lift(r.reach(nx, ny, id)); const o = over ? null : this.offer(hit); if (o) { this.showTip(p.worldX, p.worldY, o.text, '', o.go ? GREEN : RED); warm = !!o.go; hover = o.go && hit ? hit.id : null; }
    } else if (hit?.id && !this.turning) { hover = hit.id === 'shelf' || hit.id === 'tray' ? null : hit.id; const d = this.describe(hit); if (d) this.showTip(p.worldX, p.worldY, ...d); }
    r.hover(hover, warm); this.input.setDefaultCursor(this.turning ? 'grabbing' : this.hand ? 'grabbing' : hover && !over ? 'grab' : 'default');
    r.update(dt); this.textures.get('highlab').source[0].update();
  }
  private lift(at: Vector3, tipK = 0): void { const h = this.hand; if (!h) return; const r = this.room!; if (h.k === 'item') r.hold(h.n, at); else if (h.k === 'mold') r.heldMold?.position.copy(at); else r.carry(h.k === 'book' ? h.id : `${h.k}:${h.id}`, at, tipK); }
}
