import type { KitModule } from '../elements/kits/KitModule';

/**
 * Three ultimates take their owner out of the game until an enemy ends it, or for half a minute. The ball never will, and the
 * match does not wait, so here they are over after ten seconds.
 */

const AWAY_MS = 10_000;
type Spore = { side(o: 'player'): { field: boolean }; endField(o: 'player'): void };
type Signal = { over: unknown; endOver(): void };
type Romance = { sides: { player: { date: unknown } } };

const WAYS: Record<string, { on(k: unknown): boolean; end(k: unknown): void }> = {
  spore: { on: (k) => (k as Spore).side('player').field, end: (k) => (k as Spore).endField('player') },
  signal: { on: (k) => !!(k as Signal).over, end: (k) => (k as Signal).endOver() },
  romance: { on: (k) => !!(k as Romance).sides.player.date, end: (k) => { (k as Romance).sides.player.date = null; } },
};

export class BallAway {
  private at = new Map<string, number>();
  constructor(private kit: (id: string) => KitModule | undefined) {}

  update(delta: number): void {
    for (const id in WAYS) {
      const k = this.kit(id), way = WAYS[id];
      if (!k || !way.on(k)) { this.at.delete(id); continue; }
      const t = (this.at.get(id) ?? 0) + delta;
      this.at.set(id, t);
      if (t > AWAY_MS) { way.end(k); this.at.delete(id); }
    }
  }
}
