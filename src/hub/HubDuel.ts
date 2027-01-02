import { cleanKeys, type CrateId } from '../potions/PotionSave';
import type Phaser from 'phaser';
import * as PlayerData from '../data/PlayerData';
import type { EncounterFoe } from '../data/Encounters';
import { Net, NetPartySel } from '../network/NetworkManager';
import { botFoe, getBot } from './HubBots';
import { mySelection } from './HubMe';
import { Hub } from './HubNet';
import { hubElement } from './HubSave';
import type { HubDirect } from './HubTypes';
import type { VoidHub } from '../voidboss/VoidKit';
import type { BallHub } from '../football/BallTypes';
import type { DigHub, DigOver } from '../skills/mine/DigKit';

/** What the Hub sends into ArenaScene, and gets back when it is over. */
export type HubArena =
  | { mode: 'mine' }
  | VoidHub
  | BallHub
  | DigHub
  | { mode: 'duel'; id: string; side: 0 | 1; name: string; /** The other player's Hub uid. */ who?: string; bot?: string; build?: EncounterFoe };

/** What HubScene is started with when you come back from one. */
export interface HubReturn { from: 'mine' | 'duel' | 'void' | 'ball' | 'dig'; /** A court's mine: where the way out leads. */ dig?: DigOver; /** Perfect Void: an element won, and how it ended if not well. */ unlocked?: string; note?: string; won?: boolean; name?: string; shards?: number; corrupt?: number; fuel?: number; /** An element whose shard you found. */ shard?: string; crate?: CrateId; potion?: string }

export function enterMine(scene: Phaser.Scene): void {
  const el = hubElement();
  scene.scene.start('ArenaScene', { elementId: el, enemyElementId: 'fire', difficulty: 1, playerFocus: PlayerData.getEquippedFocus(el), hub: { mode: 'mine' } satisfies HubArena });
}

export function fightBot(scene: Phaser.Scene, botId: string): void {
  const bot = getBot(botId);
  if (!bot) return;
  const foe = botFoe(bot, Hub.now), el = hubElement();
  scene.scene.start('ArenaScene', {
    elementId: el, enemyElementId: foe.elementId, difficulty: foe.difficulty, playerFocus: PlayerData.getEquippedFocus(el), npcFocus: foe.focus,
    npcLoadout: { upgrades: foe.upgrades, masteryOn: foe.masteryOn, masteryBinds: foe.binds },
    hub: { mode: 'duel', id: `${Hub.uid}-${Date.now().toString(36)}`, side: 0, name: bot.name, bot: bot.id, build: foe } satisfies HubArena,
  });
}

const ASK_MS = 25_000;
const LINK_MS = 25_000;

interface Challenge { id: string; who: string; at: number }

/**
 * A duel between two people in the Hub. The challenge and both loadouts go through the Hub; the fight itself runs
 * over its own private room on `Net`, exactly like one made in the online lobby.
 */
class HubDuels {
  /** Challenges to me, oldest first. */
  incoming: Challenge[] = [];
  outgoing: Challenge | null = null;
  /** Accepted, and waiting on the line between us. */
  private link: { id: string; who: string; side: 0 | 1; theirs: NetPartySel; at: number } | null = null;
  scene: Phaser.Scene | null = null;
  onChange: ((note?: string) => void) | null = null;

  constructor() {
    Hub.listeners.add({
      onDirect: (from, m) => this.hear(from, m),
      onGone: (uid) => {
        this.incoming = this.incoming.filter((c) => c.who !== uid);
        if (this.outgoing?.who === uid) { this.outgoing = null; this.onChange?.('They have left.'); }
      },
    });
    Net.onStatus((s) => {
      const l = this.link;
      if (!l) return;
      if (s === 'hosting' && Net.roomCode && l.side === 0) Hub.sendTo(l.who, { k: 'duel-go', id: l.id, code: Net.roomCode, sel: mySelection() });
      else if (s === 'connected') this.start();
      else if (s === 'error') this.fail();
    });
    setInterval(() => this.tick(), 500);
  }

  get linking(): boolean { return !!this.link; }

  challenge(uid: string): void {
    if (this.outgoing || this.link || !this.scene) return;
    this.outgoing = { id: `${Hub.uid}-${Date.now().toString(36)}`, who: uid, at: Date.now() };
    Hub.sendTo(uid, { k: 'duel', id: this.outgoing.id });
    this.onChange?.();
  }

  cancel(): void { this.outgoing = null; this.onChange?.(); }

  answer(c: Challenge, yes: boolean): void {
    this.incoming = this.incoming.filter((x) => x !== c);
    if (!yes || this.link || !this.scene) Hub.sendTo(c.who, { k: 'duel-no', id: c.id, why: 'Not right now.' });
    else {
      this.outgoing = null;
      // Their loadout comes with the room code.
      this.link = { id: c.id, who: c.who, side: 1, theirs: { elementId: 'fire', focusId: null }, at: Date.now() };
      Hub.sendTo(c.who, { k: 'duel-yes', id: c.id, sel: mySelection() });
    }
    this.onChange?.();
  }

  private hear(from: string, m: HubDirect): void {
    switch (m.k) {
      case 'duel':
        if (!this.scene || this.link || Hub.muted.has(from)) { Hub.sendTo(from, { k: 'duel-no', id: m.id, why: this.scene ? 'Not right now.' : 'They are busy.' }); return; }
        this.incoming = [...this.incoming.filter((c) => c.who !== from), { id: String(m.id).slice(0, 40), who: from, at: Date.now() }].slice(-3);
        this.onChange?.();
        return;
      case 'duel-no':
        // They had given up waiting by the time I said yes.
        if (this.link?.id === m.id && this.link.who === from) { this.fail(); return; }
        if (this.outgoing?.id !== m.id || this.outgoing.who !== from) return;
        this.outgoing = null;
        this.onChange?.(typeof m.why === 'string' ? m.why.slice(0, 40) : 'They said no.');
        return;
      case 'duel-yes':
        if (this.outgoing?.id !== m.id || this.outgoing.who !== from || !this.scene) { Hub.sendTo(from, { k: 'duel-no', id: m.id, why: 'Too late.' }); return; }
        this.outgoing = null;
        this.link = { id: m.id, who: from, side: 0, theirs: m.sel, at: Date.now() };
        this.onChange?.();
        Net.host();
        return;
      case 'duel-go':
        if (this.link?.id !== m.id || this.link.who !== from || this.link.side !== 1 || typeof m.code !== 'string') return;
        this.link.theirs = m.sel;
        Net.join(m.code.slice(0, 8));
        return;
      default: return;
    }
  }

  private fail(): void {
    this.link = null;
    Net.disconnect();
    this.onChange?.('Could not reach them.');
  }

  private tick(): void {
    const t = Date.now();
    if (this.outgoing && t - this.outgoing.at > ASK_MS) { this.outgoing = null; this.onChange?.('No answer.'); }
    const n = this.incoming.length;
    this.incoming = this.incoming.filter((c) => t - c.at < ASK_MS);
    if (n !== this.incoming.length) this.onChange?.();
    if (this.link && t - this.link.at > LINK_MS) this.fail();
  }

  private start(): void {
    const l = this.link, scene = this.scene;
    this.link = null;
    if (!l || !scene) { Net.disconnect(); return; }
    const mine = mySelection(), them = l.theirs;
    Net.locked = true;
    const theirBond = them.bond?.length ? them.bond : undefined;
    scene.scene.start('ArenaScene', {
      elementId: mine.bond?.length ? 'quantum' : mine.elementId, enemyElementId: theirBond ? 'quantum' : them.elementId, npcQuantumForms: theirBond,
      difficulty: 3, playerFocus: mine.focusId, npcFocus: them.focusId,
      online: {
        isHost: Net.isHost, npcUpgrades: them.upgrades ?? [], npcMasteryBinds: them.masteryBinds ?? {}, npcMasteryOn: them.masteryOn ?? false, npcSkin: them.skin ?? null, npcPotions: cleanKeys(them.potions),
        mySlot: Net.mySlot, npcSlot: Net.otherSlots[0] ?? (Net.isHost ? 1 : 0), extraAllies: [],
      },
      hub: { mode: 'duel', id: l.id.slice(0, 24), side: l.side, who: l.who, name: Hub.cardOf(l.who)?.name ?? 'Your rival' } satisfies HubArena,
    });
  }
}

export const Duels = new HubDuels();
