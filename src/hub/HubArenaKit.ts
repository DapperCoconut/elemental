import Phaser from 'phaser';
import { crateForWin } from '../potions/Crates';
import { corruptWin } from '../potions/VoidCrate';
import { giveCrate } from '../potions/PotionSave';
import { SHARD_REWARDS } from '../data/Upgrades';
import type { Element } from '../elements/Element';
import type { Fighter } from '../entities/Fighter';
import { Net } from '../network/NetworkManager';
import type { HubArena, HubReturn } from './HubDuel';
import { Hub } from './HubNet';
import { MineKit } from './MineKit';
import type { KitModule } from '../elements/kits/KitModule';
import type { SubterfugeKit } from '../elements/kits/SubterfugeKit';
import { VoidKit } from '../voidboss/VoidKit';
import { BallKit } from '../football/BallKit';
import { DigKit } from '../skills/mine/DigKit';

/**
 * The Hub's half of ArenaScene: the mine (`MineKit`), Perfect Void (`voidboss/VoidKit`), football (`football/BallKit`), and noticing when the other
 * player in a duel has gone.
 */

export interface HubArenaApi {
  readonly scene: Phaser.Scene;
  readonly player: Fighter;
  readonly npc: Fighter;
  readonly element: Element;
  gameEnded(): boolean;
  /** The rival has vanished: the duel is over. */
  rivalGone(): void;
  /** Climb out of the mine. */
  leave(back: HubReturn): void;
  addEnemy(f: Fighter): void;
  removeEnemy(f: Fighter): void;
  /** Perfect Void leans on the four kits that fight it. */
  kit(id: string): KitModule | undefined;
  readonly sub: SubterfugeKit;
  /** What the player's kit has done to the npc's legs this frame, and whether it is held on the spot. */
  npcSpeed(): number;
  npcHeld(): boolean;
  readonly keys: { space: Phaser.Input.Keyboard.Key; e: Phaser.Input.Keyboard.Key; q: Phaser.Input.Keyboard.Key };
}

const GONE_MS = 10_000;

export class HubArenaKit {
  private hub: HubArena | null = null;
  mine: MineKit | null = null;
  boss: VoidKit | null = null;
  ball: BallKit | null = null;
  /** A court's mine in the isles. */
  dig: DigKit | null = null;
  /** Last sign of life from the other duellist, over either connection. */
  private heardAt = 0;
  private hear = (): void => { this.heardAt = Date.now(); };

  constructor(private api: HubArenaApi) {}

  get mining(): boolean { return this.hub?.mode === 'mine'; }
  /** A gem other than the one in the npc seat: hits on it are its own. */
  owns(f: Fighter): boolean { return !!this.mine?.owns(f) || !!this.boss?.owns(f) || !!this.dig?.owns(f); }
  holdsPlayer(): boolean { return !!this.boss?.holdsPlayer() || !!this.ball?.holdsPlayer(); }
  noPause(): boolean { return !!this.boss?.noPause() || !!this.ball?.noPause(); }

  reset(hub: HubArena | null): void {
    // Last match's objects went with the scene.
    this.mine?.close();
    this.mine = null;
    this.boss?.close();
    this.boss = null;
    this.ball?.close();
    this.ball = null;
    this.dig?.close();
    this.dig = null;
    this.hub = hub;
    Net.offMessage(this.hear);
    if (!hub) return;
    if (hub.mode === 'duel' && hub.who) { this.hear(); Net.onMessage(this.hear); }
    this.api.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.mine?.close(); this.mine = null; this.boss?.close(); this.boss = null; this.ball?.close(); this.ball = null; this.dig?.close(); this.dig = null; Net.offMessage(this.hear); this.hub = null; });
    if (hub.mode === 'mine') this.mine = new MineKit(this.api);
    if (hub.mode === 'void') this.boss = new VoidKit(this.api, hub);
    if (hub.mode === 'ball') this.ball = new BallKit(this.api, hub);
    if (hub.mode === 'dig') this.dig = new DigKit(this.api, hub);
  }

  update(time: number, delta: number): void {
    const { hub, api } = this;
    if (!hub) return;
    if (hub.mode === 'duel') {
      // A closed tab can leave the duel's own line looking open for minutes. The Hub hears even a tab in the background,
      // so somebody silent on both really has gone.
      if (hub.who && Hub.others.has(hub.who)) this.heardAt = Date.now();
      if (hub.who && !api.gameEnded() && Date.now() - this.heardAt > GONE_MS) api.rivalGone();
      Hub.setPos({ z: 'away', x: 0, y: 0, f: 0, m: false });
      return;
    }

    this.mine?.update(time, delta);
    this.boss?.update(time, delta);
    this.ball?.update(time, delta);
    this.dig?.update(time, delta);
  }

  /** The fight is over: settle up, and say what the Hub should be told. */
  finish(won: boolean): HubReturn {
    const hub = this.hub;
    if (hub?.mode === 'void') return this.boss?.finish() ?? { from: 'void' };
    if (hub?.mode === 'dig') return this.dig?.finishRun(won) ?? { from: 'dig' };
    if (hub?.mode === 'ball') return this.ball?.finish() ?? { from: 'ball' };
    if (!hub || hub.mode === 'mine') return this.mine?.finish() ?? { from: 'mine' };
    // Another player's shards are not at stake, and beating a friend on purpose should not mint any.
    const shards = won && hub.bot && hub.build ? SHARD_REWARDS[hub.build.difficulty - 1] : 0;
    const crate = shards ? crateForWin(shards) : undefined;
    if (crate) giveCrate(crate);
    corruptWin(this.api.element.id, crate);
    return { from: 'duel', won, name: hub.name, crate };
  }
}
