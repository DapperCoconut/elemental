import type Phaser from 'phaser';
import { bakeLater, bakeNight } from '../NightArt';
import { runFor } from '../Render';

/**
 * The office's pictures take a while to paint, and a fight cannot wait for them: a match against a Fear who can call the
 * night paints them ahead, a little every frame. There is one job for the whole game, and it carries on where it was.
 */
let job: Generator<void, void> | null = null, k = 0, done = false;
function* all(scene: Phaser.Scene): Generator<void, void> { yield* bakeNight(scene, (n) => { k = n; }); k = 1; yield* bakeLater(scene); }

/** 0 to 1; at 1 the night can start, though the lunges may still be on their way. */
export const artReady = (): number => k;
export function bakeAhead(scene: Phaser.Scene, ms: number): void { if (done) return; job ??= all(scene); if (runFor(job, ms)) { done = true; job = null; } }
