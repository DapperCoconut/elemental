import * as PlayerData from '../../data/PlayerData';
import { note } from '../../quests/Quests';
import Phaser from 'phaser';
import { FONT_DISPLAY, FONT_UI } from '../../ui';
import { Music, Sfx } from '../../audio';
import * as Save from '../IslesSave';
import {
  getEncounter, getCourt, courtOfPrince, getIsle, ISLES, getIslesBoss, ALL_ISLE_IDS, PINNACLE, benchSeats, getArea, getCutscene,
  courtChampions,
} from '../IslesRegistry';
import { CINE_FALL_END } from '../content/meteor/spec';
import { crateForWin, CRATES } from '../../potions/Crates';
import { corruptWin } from '../../potions/VoidCrate';
import { CrateId, earned, giveCrate, givePotion } from '../../potions/PotionSave';
import * as Quests from '../systems/Quests';
import * as Unrest from '../systems/Unrest';
import { beatFish } from '../trades/Catch';
import { LAST_FLOOR } from '../trades/TradeFights';
import { deed, HOARD, settleHaul, T, pay, tokenName } from '../trades/Works';
import { getFish } from '../IslesRegistry';
import { rewardCrest } from '../../data/charms/CharmSave';
import { Coop } from '../net/IslesCoop';
import type { IslesFightPayload } from '../IslesTypes';

/**
 * After an Isles fight: pay out, push quest progress, then walk back into the world where you
 * stood. Rewards are settled in `create` (once) and only *shown* here, so a refresh or a fast key
 * press can never double-pay.
 */

interface Line { text: string; color: string; big?: boolean }

export class IslesResultScene extends Phaser.Scene {
  private payload!: IslesFightPayload;
  private won = false;
  /** Who fought: their crest is the one that learns. */
  private element = '';
  private lines: Line[] = [];
  private canLeave = 0;
  /** A cinematic this result owes the player on the way out (the Shroud breaking, the ending). */
  private cine: string | null = null;

  constructor() { super({ key: 'IslesResultScene' }); }

  init(data: { payload: IslesFightPayload; won: boolean; element?: string }): void {
    this.element = data.element ?? '';
    this.payload = data.payload;
    this.won = data.won;
    this.lines = [];
    this.cine = null;
  }

  create(): void {
    // A voyage settles itself on the water (SeaVoyageKit); anything that still lands here just walks back to the quay.
    if (this.payload.kind === 'voyage') { this.scene.start('IsleWorldScene', { area: this.payload.area, pos: this.payload.pos }); return; }
    const W = this.scale.width, H = this.scale.height;
    Music.play('campaign');
    this.settle();
    if (this.won) {
      this.settleKit();
      note({ on: 'adventure', big: ['prince', 'monarch', 'councilor'].includes(this.payload.kind) });
    }

    const g = this.add.graphics();
    g.fillStyle(0x07050a, 1); g.fillRect(0, 0, W, H);
    const accent = this.won ? 0xffb347 : 0x9a3b3b;
    for (let k = 10; k >= 1; k--) { g.fillStyle(accent, 0.018); g.fillCircle(W / 2, H * 0.32, 40 + k * 34); }
    // Drifting embers / ash behind the card.
    const motes = this.add.graphics();
    const tick = (_t: number, dt: number) => {
      motes.clear();
      const t = this.time.now / 1000;
      for (let i = 0; i < 60; i++) {
        const x = (i * 97.3 + Math.sin(t * 0.6 + i) * 30) % W;
        const y = H - ((t * (20 + (i % 7) * 9) + i * 53) % (H + 40));
        motes.fillStyle(this.won ? 0xffa040 : 0x7a7a88, 0.25 + (i % 5) * 0.08);
        motes.fillCircle(x, y, 1.2 + (i % 3));
      }
      void dt;
    };
    this.events.on('update', tick);
    this.events.once('shutdown', () => this.events.off('update', tick));

    const king = this.payload.kind === 'monarch' && this.payload.id === PINNACLE.monarch.id;
    const role = this.payload.kind === 'unrest' ? this.payload.id.split(':')[2] : '';
    const title = this.payload.trade ? this.tradeTitle() : role
      ? (role === 'revolt' ? (this.won ? 'REVOLT PUT DOWN' : 'THE COURT FALLS') : role === 'leader' ? (this.won ? 'COURT RECLAIMED' : 'DRIVEN BACK') : this.won ? 'INSURGENT DOWN' : 'DRIVEN BACK')
      : this.won ? (king ? (this.payload.hard ? 'THE CASE IS CLOSED' : 'THE THRONE IS EMPTY') : this.payload.kind === 'councilor' ? 'SEAT EMPTIED' : this.payload.kind === 'monarch' ? 'THE CROWN FALLS' : this.payload.kind === 'prince' ? 'PRINCE DEFEATED' : 'VICTORY') : 'DRIVEN BACK';
    this.add.text(W / 2, 92, title, {
      fontFamily: FONT_DISPLAY, fontSize: '46px', color: this.won ? '#ffd27a' : '#e07a7a',
      stroke: '#1a0a04', strokeThickness: 8,
    }).setOrigin(0.5);
    this.add.text(W / 2, 140, this.foeLabel(), {
      fontFamily: FONT_UI, fontSize: '18px', color: '#e8d8c0', stroke: '#000', strokeThickness: 3,
    }).setOrigin(0.5);

    // Card.
    const cy = 190;
    const step = Math.min(30, Math.floor((H - cy - 150) / Math.max(1, this.lines.length)));
    const cw = 520, ch = 70 + this.lines.length * step;
    const card = this.add.graphics();
    card.fillStyle(0x000000, 0.5); card.fillRoundedRect(W / 2 - cw / 2 + 6, cy + 8, cw, ch, 14);
    card.fillStyle(0x1c120c, 0.96); card.fillRoundedRect(W / 2 - cw / 2, cy, cw, ch, 14);
    card.lineStyle(2, accent, 0.9); card.strokeRoundedRect(W / 2 - cw / 2, cy, cw, ch, 14);
    this.lines.forEach((l, i) => {
      const t = this.add.text(W / 2, cy + 40 + i * step, l.text, {
        fontFamily: l.big ? FONT_DISPLAY : FONT_UI, fontSize: l.big ? '20px' : '17px', color: l.color,
        stroke: '#000', strokeThickness: 3,
      }).setOrigin(0.5).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, y: t.y - 4, delay: 300 + i * 160, duration: 260 });
      this.time.delayedCall(300 + i * 160, () => Sfx.play(i === 0 ? 'reward-big' : 'shard-gain'));
    });

    const hint = this.add.text(W / 2, H - 50, 'Press SPACE / E or click to return', {
      fontFamily: FONT_UI, fontSize: '15px', color: '#b8a890',
    }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: hint, alpha: 1, delay: 900 + this.lines.length * 160, duration: 400 });
    this.canLeave = this.time.now + 700 + this.lines.length * 120;

    const go = () => { if (this.time.now >= this.canLeave) this.leave(); };
    this.input.keyboard?.on('keydown-SPACE', go);
    this.input.keyboard?.on('keydown-E', go);
    this.input.keyboard?.on('keydown-ENTER', go);
    this.input.on('pointerdown', go);
  }

  private foeLabel(): string {
    const p = this.payload;
    if (p.kind === 'unrest') return this.foe;
    if (p.trade?.what === 'fish') return `${getFish(p.trade.fish)?.name}, ${p.trade.size} cm`;
    if (p.kind === 'encounter' || p.kind === 'warden' || p.kind === 'councilor' || p.kind === 'trade') {
      const e = getEncounter(p.id);
      return e ? (e.mastered ? `${e.foeName} — ${e.seat ?? e.name}` : `${e.name} — ${e.foeName}`) : p.id;
    }
    const def = getIslesBoss(`isle:${p.id}`);
    return def ? `${def.name}, ${def.title}` : p.id;
  }

  /** An unrest fight's foe, read before settling (a settled revolt no longer has one). */
  private foe = '';

  /** Apply everything this fight earned, exactly once. */
  private settle(): void {
    if (!Save.hasActive()) return;
    const p = this.payload;
    const s = Save.S();
    const push = (text: string, color = '#f2e6d0', big = false) => this.lines.push({ text, color, big });
    let first = true;
    /** Won as Void, the first crate of the fight is corrupted. */
    const crate = (id: CrateId) => { giveCrate(id); const dark = first && this.won && corruptWin(this.element, id); first = false; push(`${dark ? 'Corrupted ' : ''}${CRATES[id].name}`, `#${CRATES[id].color.toString(16).padStart(6, '0')}`, true); };
    const cup = (from: string) => { if (Save.giveCup(from)) push('A Chalice of Eternity. Fill it from the Campaign tab.', '#ffd86a', true); };
    /** One fight in twelve leaves a Splash Weakening Potion. */
    const bottle = () => { if (Math.random() < 1 / 12) { givePotion('weaken:b'); push('A Splash Weakening Potion', '#c0a8ff', true); } };
    if (p.coop?.guest) {
      // A guest in someone else's world: the world is theirs to change. You take home what you earned.
      const e = getEncounter(p.id);
      if (p.kind === 'unrest') this.foe = e ? `${e.foeName} — ${e.name}` : 'The unrest';
      if (this.won) s.stats.wins += 1; else s.stats.losses += 1;
      if (!this.won) { push('The party was driven back.', '#d8c8b0'); Save.persist(); return; }
      const king = p.kind === 'monarch' && p.id === PINNACLE.monarch.id;
      const coins = earned(king ? 1000 : p.kind === 'monarch' ? 400 : p.kind === 'prince' ? 120 : Math.round((e?.coins ?? 30) * 0.6), true);
      const orbs = earned(king ? 12 : p.kind === 'monarch' ? 6 : p.kind === 'prince' ? 2 : p.kind === 'councilor' || p.id.endsWith(':leader') ? 1 : 0, true);
      Save.addCoins(coins);
      push(`+${coins} 🪙 coins`, '#ffd27a', true);
      if (orbs) { Save.addOrbs(orbs); push(`+${orbs} 🔮 orbs`, '#d0a8ff'); }
      push(Coop.isGuest ? `Fought for ${Coop.nameOf(0)}'s world. What it changes is theirs.` : 'The party has gone. You are back in your own world.', '#9dd8ff');
      crate(crateForWin(orbs ? 40 : 14));
      if (king || p.kind === 'monarch' || p.kind === 'prince') crate(king || p.kind === 'monarch' ? 'item-epic' : 'item-rare');
      bottle();
      Save.persist();
      return;
    }
    if (p.trade) { this.settleTrade(p.trade, push); Save.persist(); return; }
    if (p.kind === 'unrest') {
      // The unrest keeps its own books: a lost revolt costs the court, a won one pays.
      const e = getEncounter(p.id);
      this.foe = e ? `${e.foeName} — ${e.name}` : 'The unrest';
      if (this.won) s.stats.wins += 1; else s.stats.losses += 1;
      if (!this.won) push('You limp back to where you stood.', '#d8c8b0');
      for (const n of Unrest.settle(p, this.won)) push(n.text, n.color, n.big);
      if (this.won) crate(crateForWin(p.id.endsWith(':leader') ? 70 : 26)), bottle();
      Save.persist();
      return;
    }
    if (!this.won) {
      s.stats.losses += 1;
      Save.persist();
      push('You limp back to where you stood.', '#d8c8b0');
      push('Nothing was lost but pride.', '#a89880');
      for (const n of Unrest.tick(p)) push(n.text, n.color, n.big);
      return;
    }
    s.stats.wins += 1;
    const hardMult = p.hard ? 1.5 : 1;
    const king = p.kind === 'monarch' && p.id === PINNACLE.monarch.id;

    if (p.kind === 'councilor') {
      const e = getEncounter(p.id);
      const first = !s.encounters.includes(p.id);
      const coins = earned(Math.round((e?.coins ?? 240) * hardMult * (first ? 1 : 0.3)), true);
      Save.markEncounter(p.id);
      Save.addCoins(coins);
      push(`+${coins} 🪙 coins${first ? '' : ' (rematch)'}`, '#ffd27a', true);
      crate(crateForWin(first ? 80 * hardMult : 20));
      if (first && e) {
        Save.addOrbs(3);
        push('+3 🔮 orbs', '#d0a8ff');
        const bench = getArea(e.court);
        const seats = benchSeats(e.court);
        const n = seats.filter((id) => Save.S().encounters.includes(id)).length;
        const total = Save.seatsWon();
        if (n >= seats.length && seats.length > 0) {
          Save.addKeys(1);
          Save.addOrbs(6);
          Save.setFlag(`broken-${e.court}`);
          push(`${bench?.name ?? 'The bench'} is broken. The stair above it opens.`, '#c9b0ff', true);
          push('+1 🗝️ key   +6 🔮 orbs', '#ffe9a8');
        } else {
          push(`${bench?.name ?? 'The bench'}: ${n}/${seats.length} seats emptied`, '#e8c8a0');
        }
        push(total >= 60 ? 'All sixty seats are empty. Only the throne is left.' : `The Council: ${total}/60`, total >= 60 ? '#ffe9b0' : '#a89ac8', total >= 60);
      }
    } else if (king) {
      const first = !s.monarchs.includes(p.id);
      const coins = earned(Math.round((first ? 3000 : 600) * hardMult), true);
      Save.markMonarch(p.id);
      Save.addCoins(coins);
      push(`+${coins} 🪙 coins`, '#ffd27a', true);
      if (!first) crate('item-epic');
      if (first) {
        Save.addKeys(5);
        Save.addOrbs(40);
        push('+5 🗝️ keys   +40 🔮 orbs', '#d0a8ff');
        crate('item-legend');
        crate('treasure-legend');
        cup(p.hard ? 'fallen-king' : p.id);
        if (!p.hard) {
          givePotion('cure:b'); push('The Cure', '#f4f4ff', true);
        }
        // Astra is his; Splice, the element that carries the others, takes beating him again inside the Fall.
        const [el, named] = p.hard ? ['quantum', 'SPLICE'] : ['astra', 'ASTRA'];
        if (!PlayerData.isElementUnlocked(el)) { PlayerData.unlockElement(el); push(`${named}, a new element`, '#7df9ff', true); }
        Save.setFlag('king-fallen');
        if (p.hard) {
          // The Fallen King, beaten inside the Fall: the retrial is lost for good.
          Save.setFlag(Save.FLAG_FALL_WON);
          push('The Fall is broken. There is nothing left to appeal to.', '#ffb49a', true);
          if (getCutscene(CINE_FALL_END)) this.cine = CINE_FALL_END;
        } else {
          Save.setFlag(Save.FLAG_STAR_FELL);
          push('The ten isles are free. All of them. For good.', '#9dffb0', true);
          if (getCutscene('cine-ending')) this.cine = 'cine-ending';
        }
      }
    } else if (p.kind === 'encounter' || p.kind === 'warden') {
      const e = getEncounter(p.id);
      const first = !s.encounters.includes(p.id);
      const coins = earned(Math.round((e?.coins ?? 30) * hardMult * (first ? 1 : 0.3)), true);
      Save.markEncounter(p.id);
      Save.addCoins(coins);
      push(`+${coins} 🪙 coins${first ? '' : ' (rematch)'}`, '#ffd27a', true);
      crate(first ? crateForWin((10 + 7 * (e?.difficulty ?? 1)) * hardMult) : 'treasure-common');
      if (first && e && !e.quest) {
        const court = getCourt(e.court);
        // One of the Fallen Five pays in orbs as well: the star's own light, shaken loose.
        if (e.fallen) { Save.addOrbs(2); push('+2 🔮 orbs', '#d0a8ff'); }
        if (court && Save.courtReady(court.id)) {
          push(`${court.name}: the prince's gate is open!`, '#ff9d5c', true);
        } else if (court) {
          const all = courtChampions(court);
          const n = all.filter((x) => Save.S().encounters.includes(x.id)).length;
          push(`${court.name}: ${n}/${all.length} champions beaten`, '#e8c8a0');
        }
      }
      for (const l of Quests.notify({ kind: 'defeat', encounter: p.id })) push(l, '#9dd8ff');
    } else if (p.kind === 'prince') {
      const court = courtOfPrince(p.id);
      const first = !s.princes.includes(p.id);
      const tier = court?.tier ?? 1;
      const coins = earned(Math.round((first ? 150 + 60 * tier : 60) * hardMult), true);
      Save.markPrince(p.id);
      Save.addCoins(coins);
      push(`+${coins} 🪙 coins`, '#ffd27a', true);
      crate(first ? (tier >= 3 ? 'item-epic' : 'item-rare') : 'item-common');
      crate(crateForWin(first ? (40 + 14 * tier) * hardMult : 14));
      if (first) {
        Save.addKeys(1);
        Save.addOrbs(4 + tier);
        push('+1 🗝️ key', '#ffe9a8');
        push(`+${4 + tier} 🔮 orbs`, '#d0a8ff');
        if (court) {
          Save.setFlag(`freed-${court.id}`);
          push(`${court.name} is free.`, '#9dffb0');
        }
      }
      for (const l of Quests.notify({ kind: 'prince', prince: p.id })) push(l, '#9dd8ff');
    } else if (p.kind === 'monarch') {
      const first = !s.monarchs.includes(p.id);
      const coins = earned(Math.round((first ? 900 : 200) * hardMult), true);
      Save.markMonarch(p.id);
      Save.addCoins(coins);
      push(`+${coins} 🪙 coins`, '#ffd27a', true);
      crate(first ? 'item-legend' : 'item-rare');
      crate(crateForWin(first ? 170 * hardMult : 40));
      if (first) {
        cup(p.id);
        Save.addKeys(3);
        Save.addOrbs(15);
        push('+3 🗝️ keys', '#ffe9a8');
        push('+15 🔮 orbs', '#d0a8ff');
        const isle = ISLES.find((i) => i.monarch.id === p.id);
        if (isle) {
          push(`${getIsle(isle.id)?.name ?? isle.name} is free. The sea is calling.`, '#9dffb0', true);
          const next = getIsle(ALL_ISLE_IDS[ALL_ISLE_IDS.indexOf(isle.id) + 1] ?? '');
          if (next) push(`The docks can chart a course for ${next.name} now.`, '#9dd8ff');
          Save.setFlag(`freed-isle-${isle.id}`);
          // The tenth crown: the storm round the Pinnacle has nothing left to hold it up.
          if (ISLES.every((i) => Save.S().monarchs.includes(i.monarch.id)) && !Save.hasFlag('shroud-broken')) {
            Save.setFlag('shroud-broken');
            push('The Shroud is breaking. The docks can chart the Obsidian Pinnacle.', '#c9b0ff', true);
            if (getCutscene('cine-shroud')) this.cine = 'cine-shroud';
          }
        }
      }
    }
    bottle();
    // A day has passed: revolts elsewhere burn down their fuses, and a new one may rise.
    for (const n of Unrest.tick(p)) push(n.text, n.color, n.big);
    Save.persist();
  }

  private tradeTitle(): string {
    const t = this.payload.trade!;
    return t.what === 'fish' ? (this.won ? 'LANDED' : 'IT GOT AWAY') : t.what === 'hive' ? (this.won ? 'THE QUEEN YIELDS' : 'STUNG') : this.won ? 'THE WAY IS CLEAR' : 'CARRIED OUT';
  }

  /** A fish, a mine's guardian or a hive's queen. They cost no days and stir up no revolts. */
  private settleTrade(t: NonNullable<IslesFightPayload['trade']>, push: (text: string, color?: string, big?: boolean) => void): void {
    const s = Save.S(), news = (m: string[]): void => { for (const l of m) { const i = l.length > 46 ? l.indexOf(': ') : -1; push(i < 0 ? l : l.slice(0, i), '#9dd8ff'); if (i > 0) push(l.slice(i + 2, i + 3).toUpperCase() + l.slice(i + 3), '#ffd27a'); } };
    if (this.won) s.stats.wins += 1; else s.stats.losses += 1;
    if (t.what === 'fish') {
      const f = getFish(t.fish);
      if (!f) return;
      if (this.won) news(beatFish(f, t.size, t.isle, t.water)); else push(`The ${f.name} slides back into the water.`, '#d8c8b0');
    } else if (t.what === 'hive') {
      const n = this.won ? t.combs * 2 : Math.floor(t.combs / 2);
      if (this.won) { push(tokenName('good:jelly:1'), '#fff0b0', true); pay(['good:jelly:1']); }
      if (n) { pay([`good:comb:${n}`]); push(tokenName(`good:comb:${n}`), '#ffc43a', true); }
      if (!this.won) push('She took the rest back.', '#d8c8b0');
      news([...deed('comb', n), ...(this.won ? deed('queen') : [])]);
    } else {
      const run = T().dig, last = t.floor >= LAST_FLOOR;
      if (this.won) news(deed(`guard:${t.site}:${t.floor}`));
      if (this.won && !last) { if (run) run.floor = t.floor + 1; push('The ladder goes on down.', '#ffd27a', true); return; }
      const got = settleHaul([...(run?.haul ?? []), ...(this.won ? HOARD : [])], this.won);
      T().dig = null;
      push(this.won ? 'That was the bottom. All of it is yours:' : 'You were carried out with half of it:', '#e8c8a0');
      for (const l of got.tokens.slice(0, 9)) push(tokenName(l), '#ffd27a');
    }
  }

  /** What a win costs and teaches, in your own world or a friend's: set charms learn. */
  private settleKit(): void {
    if (!Save.hasActive()) return;
    const p = this.payload;
    if (!this.element) return;
    const big = p.kind === 'councilor' || p.kind === 'prince' || (p.kind === 'unrest' && p.id.endsWith(':leader'));
    const points = p.kind === 'monarch' ? 3 : big ? 2 : 1;
    const learned = rewardCrest(this.element, points);
    if (!learned.length) return;
    this.lines.push({ text: `Charms in your crest: +${points} ${points === 1 ? 'point' : 'points'}`, color: '#9fe8ff' });
    for (const l of learned) {
      if (l.ready) this.lines.push({ text: `${l.charm.name} is ready to ascend`, color: '#ffe08a', big: true });
      else if (l.level) this.lines.push({ text: `${l.charm.name} reached level ${l.level}`, color: '#9fe8ff' });
    }
  }

  private leave(): void {
    this.input.removeAllListeners();
    // A mine goes on from where its guardian stood.
    if (this.won && this.payload.trade?.what === 'dig' && T().dig) { this.scene.start('DigScene', { site: this.payload.trade.site, floor: 0 }); return; }
    const next = { key: 'IsleWorldScene', data: { area: this.payload.area, pos: this.payload.pos, after: this.won ? this.payload : undefined } };
    if (this.cine) this.scene.start('IslesCutsceneScene', { id: this.cine, next });
    else this.scene.start(next.key, next.data);
  }
}
