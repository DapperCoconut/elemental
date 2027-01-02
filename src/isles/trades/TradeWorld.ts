import type Phaser from 'phaser';
import { isleOf } from '../IslesRegistry';
import type { AreaDef, FishDef, IslesFightPayload, Poi, Pt } from '../IslesTypes';
import type { LedgerPanel } from '../world/Counters';
import { GardenWorld, type Spot } from '../../skills/gardening/GardenWorld';
import { SPOTS, type SpotKind } from './Spots';
import { fishBossId } from './FishBoss';

/**
 * What a court's skills put in the open world: its garden (`skills/gardening/GardenWorld.ts`) and every other place from `Spots.ts`, which are found among
 * the area's POIs by the first half of their id. `IsleWorldScene` owns one and gives it the frame.
 */

export interface TradeHost {
  scene: Phaser.Scene;
  def: AreaDef;
  at(): Pt;
  ledger: LedgerPanel;
  say(msg: string[]): void;
  /** In a party, or in somebody else's world: no fights of your own and no mine. */
  party(): boolean;
  /** Somebody is talking, or something else has the keys. */
  occupied?(): boolean;
  fight(p: Pick<IslesFightPayload, 'id' | 'court' | 'trade'>, element: string, difficulty: number, boss?: string): void;
  leave(key: string, data: object): void;
}
type Place = Extract<Poi, { kind: 'trade' }> & { type: string; court: string; g: Phaser.GameObjects.Graphics };

export class TradeWorld {
  private places: Place[] = [];
  readonly garden: GardenWorld;

  constructor(private h: TradeHost) {
    const { scene, def } = h;
    for (const p of def.pois) {
      if (p.kind !== 'trade') continue;
      const [type, court] = p.id.split(':');
      if (SPOTS[type]) this.places.push({ ...p, type, court, g: scene.add.graphics().setDepth(p.at.y) });
    }
    this.garden = new GardenWorld(h, def.pois);
  }

  get busy(): boolean { return this.garden.busy; }

  spots(): Spot[] {
    return [...this.garden.spots(), ...this.places.map((p): Spot => { const k: SpotKind = SPOTS[p.type]; return { x: p.at.x, y: p.at.y, prio: 2, r: k.reach ?? 62, label: () => k.label(this.h, p.court), use: () => k.use(this.h, p.court) }; })];
  }

  /** What the world hands to `Fishing`, or undefined where nothing may jump out. */
  fishFight(): ((f: FishDef, size: number, water: string) => void) | undefined {
    if (this.h.party()) return undefined;
    return (f, size, water) => {
      const id = fishBossId(f.id, water);
      this.h.fight({ id, trade: { what: 'fish', fish: f.id, size, isle: isleOf(this.h.def.id) ?? 'fire', water } }, water.includes('lava') ? 'magma' : 'water', 1 + Math.min(2, Math.floor(f.fight / 2)), id);
    };
  }

  splashed(key: string, x: number, y: number, reach: number): string[] { return this.garden.splashed(key, x, y, reach); }
  splash(key: string, beds: string[]): void { this.garden.splash(key, beds); }

  /** `act`: a press this frame (key or click); `hold`: the key or the button is down. Only while `busy`. */
  play(dtMs: number, act: boolean, hold: boolean, cancel: boolean, _click: boolean): void { this.garden.play(dtMs, act, hold, cancel); }

  /** Every frame, whatever the player is doing. */
  draw(dtMs: number, view: { x: number; y: number; w: number; h: number }): void {
    const t = this.h.scene.time.now / 1000, me = this.h.at();
    for (const p of this.places) {
      p.g.clear();
      const { x, y } = p.at;
      if (x < view.x - 110 || x > view.x + view.w + 110 || y < view.y - 40 || y > view.y + view.h + 140) continue;
      SPOTS[p.type].draw(p.g, x, y, t, Math.hypot(x - me.x, y - me.y) < 52 && !this.busy, this.h, p.court);
    }
    this.garden.draw(dtMs, view);
  }
}
