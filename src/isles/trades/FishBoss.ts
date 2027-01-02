import type Phaser from 'phaser';
import { drawFish, WATER_TINT } from '../art/FishArt';
import { dim, lit, mixC, mulberry } from '../art/IsleArt';
import { FISH, FISHERIES } from '../content/stores';
import { THIEVES } from '../../skills/fishing/Kinds';
import { SEA_WATERS } from '../../skills/fishing/Waters';
import type { BossBodyState, LibMoveId, MoveRef, SignatureMove, WorldBossDef, WorldBossPhase } from '../../boss/framework/BossDefs';
import type { BossToolkit } from '../../boss/framework/BossToolkit';
import type { Husk } from '../../invasion/Husk';
import type { FishDef } from '../IslesTypes';

/**
 * A fish that would not be landed: any fish there is, grown to the size of its temper and fought in the shallows of the
 * water it came out of. Boss id `fish:<fish>@<water>`. How it fights follows its shape; legends (`wild` 1) turn on you twice.
 */

type G = Phaser.GameObjects.Graphics;
export const fishBossId = (fish: string, water: string): string => `fish:${fish}@${water}`;
export function parseFishBoss(id: string): { fish: FishDef; water: string } | null {
  const m = /^fish:([^@]+)@(.*)$/.exec(id), fish = m && (FISH.find((f) => f.id === m[1]) ?? THIEVES.find((f) => f.id === m[1]));
  return fish ? { fish, water: m![2] } : null;
}

/** What each shape is good at. */
const HABITS: Record<FishDef['shape'], LibMoveId[]> = {
  slim: ['volley', 'charge'], plain: ['radial', 'volley'], round: ['slamchain', 'radial'], long: ['charge', 'volley'], eel: ['spiral', 'stream'], ray: ['lanes', 'volley'],
  crab: ['minefield', 'slamchain'], sword: ['charge', 'lanes'], lure: ['homing', 'barrage'], axolotl: ['hazard', 'radial'], comet: ['barrage', 'spiral'],
};

export function fishBoss(id: string): WorldBossDef | undefined {
  const at = parseFishBoss(id);
  if (!at) return undefined;
  const f = at.fish, kind = (FISHERIES.find((w) => w.id === at.water) ?? SEA_WATERS.find((w) => w.id === at.water))?.kind ?? 'sea', tint = WATER_TINT[kind];
  const legend = (f.wild ?? 0) >= 1, power = 9 + f.fight * 2, R = 26 + f.fight * 4 + (legend ? 10 : 0);
  /** One of a kind, or a thief that has emptied a lake: the last thing a water has to show, so it takes some beating. */
  const stout = f.id === 'fish-old-gorger' ? 2.4 : f.legend ? 1.9 : f.id === 'fish-gorger' ? 1.3 : 1;
  /** 0 on the surface, 1 right under. Shared by the moves and the drawing. */
  let under = 0;

  // It goes down, its shadow comes looking for you, and it comes up where you were.
  const dive = (tk: BossToolkit): SignatureMove => {
    let from = 0, x = 0, y = 0, locked = false, done = true;
    const HUNT = 1500, LOCK = 620;
    const surface = (): void => {
      done = true; under = 0;
      tk.host.setBossPos(x, y);
      tk.explode(x, y, 92, power + 6, tint);
      tk.sfx('splash');
      const n = legend ? 12 : 8, off = Math.random();
      for (let i = 0; i < n; i++) tk.spawnBullet({ x, y, angle: (i + off) / n * Math.PI * 2, speed: 190, damage: power * 0.6, r: 6, lifeMs: 2600, color: tint });
      if (kind === 'lava' || kind === 'venom') tk.spawnPool({ x, y, radius: 60, lifeMs: 4200, damage: 5 });
    };
    return {
      durationMs: HUNT + LOCK + 300, windupMs: 350, locksBody: true,
      cast(time) { from = time; x = tk.bossX; y = tk.bossY; locked = false; done = false; tk.sfx('splash'); },
      update(time, dt) {
        if (done) return;
        const k = time - from;
        under = Math.min(1, k / 300);
        if (k < HUNT) {
          const p = tk.player, d = Math.hypot(p.x - x, p.y - y) || 1, v = Math.min(d, (250 + f.fight * 16) * dt / 1000);
          x = tk.clampX(x + (p.x - x) / d * v, 70); y = tk.clampY(y + (p.y - y) / d * v, 70);
        } else if (!locked) { locked = true; tk.sfx('whoosh'); } else if (k > HUNT + LOCK) surface();
      },
      drawGround(g, time) {
        if (done) return;
        const k = time - from;
        g.fillStyle(dim(tint, 0.75), 0.4 * under); g.fillEllipse(x, y, R * 3, R * 1.7);
        for (let i = 0; i < 3; i++) { const q = ((time / 700) + i / 3) % 1; g.lineStyle(2, lit(tint, 0.5), (1 - q) * 0.7 * under); g.strokeEllipse(x, y, R * (1.4 + q * 2.4), R * (0.8 + q * 1.3)); }
        if (locked) { const q = Math.min(1, (k - HUNT) / LOCK); g.lineStyle(3, 0xffffff, 0.9); g.strokeCircle(x, y, 92); g.fillStyle(lit(tint, 0.3), 0.15 + q * 0.35); g.fillCircle(x, y, 92 * q); }
      },
      onPhaseEnd() { done = true; under = 0; },
      takenMult: () => (under > 0.6 ? 0 : 1),
    };
  };

  // A swing of the tail across everything in front of it.
  const tail = (tk: BossToolkit): SignatureMove => ({
    durationMs: 1250, windupMs: 250, locksBody: true,
    cast() {
      const a = tk.angleToPlayer(), s = Math.random() < 0.5 ? 1 : -1;
      tk.spawnSweep({ ox: tk.bossX, oy: tk.bossY, a0: a - s * 1.15, a1: a + s * 1.15, warnMs: 620, travelMs: 430, halfW: 17, damage: power + 3, length: 175 + R * 2 });
      tk.schedule(620, () => tk.sfx('whip'));
    },
  });

  // Mouthfuls of its own water, lobbed where you are and where you are going.
  const spit = (tk: BossToolkit): SignatureMove => ({
    durationMs: 1500, windupMs: 300,
    cast() {
      for (let i = 0; i < 3 + Math.ceil(f.fight / 2); i++) {
        tk.schedule(i * 210, () => {
          const p = tk.player, a = Math.random() * 6.28, d = i ? 40 + Math.random() * 90 : 0;
          tk.spawnZone({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, radius: 46, warnMs: 780, damage: power, fall: true, ...(kind === 'lava' || kind === 'venom' ? { poolMs: 3200, poolDamage: 4 } : { slowMult: 0.7, slowMs: 900 }) });
          tk.sfx('splash');
        });
      }
    },
  });

  // Its young, who bite.
  const fry = (tk: BossToolkit): SignatureMove => {
    let brood: Husk[] = [];
    return {
      durationMs: 900, windupMs: 300,
      cast() {
        for (let i = 0; i < (legend ? 3 : 2); i++) {
          const a = Math.random() * 6.28, h = tk.spawnAdd({ x: tk.bossX + Math.cos(a) * 70, y: tk.bossY + Math.sin(a) * 60, hp: 16, speed: 120, damage: 6, behavior: 'melee', size: 0.6, hidden: true, maxAlive: 4 });
          if (h) brood.push(h);
        }
        tk.sfx('splash');
      },
      drawAir(g, time) {
        brood = brood.filter((h) => h.active);
        for (const h of brood) {
          g.fillStyle(0x000000, 0.25); g.fillEllipse(h.x, h.y + 12, 26, 8);
          flip(g, h.x, h.y - Math.abs(Math.sin(time / 130 + h.x)) * 5, tk.player.x > h.x, () => drawFish(g, f, 0, 0, 15, time / 500));
          if (h.hp < h.maxHp) { g.fillStyle(0x000000, 0.6); g.fillRect(h.x - 13, h.y - 24, 26, 4); g.fillStyle(0xff6a5a, 1); g.fillRect(h.x - 12, h.y - 23, 24 * h.hp / h.maxHp, 2); }
        }
      },
    };
  };

  // A legend's own: it swims a ring and drags the whole pool round with it.
  const maelstrom = (tk: BossToolkit): SignatureMove => {
    let from = -9999, cx = 0, cy = 0;
    return {
      durationMs: 3600, windupMs: 500, locksBody: true,
      cast(time) {
        from = time; cx = tk.W / 2; cy = tk.H * 0.54;
        tk.pull(cx, cy, 95, 3200);
        tk.sfx('gust');
        const gap = Math.random() * 6.28;
        for (let i = 0; i < 3; i++) tk.spawnRing({ cx, cy, delayMs: 700 + i * 950, speed: 210, gapCentre: gap + i * 0.45, gapHalf: 0.62, band: 22, damage: power });
      },
      update(time) { if (time - from < 3300) { const a = (time - from) / 420; tk.host.setBossPos(cx + Math.cos(a) * 120, cy + Math.sin(a) * 85); } },
      drawGround(g, time) {
        const k = time - from;
        if (k > 3400) return;
        for (let i = 0; i < 5; i++) { const a = time / 300 + i * 1.257, r = 40 + i * 34; g.lineStyle(7 - i, lit(tint, 0.35), 0.4); g.beginPath(); g.arc(cx, cy, r, a, a + 2.2); g.strokePath(); }
      },
    };
  };

  const habits = HABITS[f.shape], sig = (n: string): MoveRef => `sig:${n}` as MoveRef;
  const phase = (name: string, hp: number, cycle: MoveRef[], rest: number, line?: string): WorldBossPhase => ({ name, hp: Math.round(hp * stout), cycle, harass: ['h-snipe'], restMs: rest, harassMs: 5200, ...(line ? { line } : {}) });
  const hp = 130 + f.fight * 42;
  return {
    worldId: id, name: f.name, title: legend ? 'a legend of these waters' : 'who will not be landed',
    color: f.color, colorLit: lit(f.color, 0.4), colorDark: dim(f.color, 0.55), accent: f.fin, bodyR: R, damageMult: 1,
    intro: [`The line goes tight, then it goes up. The ${f.name} is coming out after you.`], banter: [], defeatLine: 'LANDED',
    phases: legend
      ? [phase('Hooked', hp + 30, [sig('dive'), habits[0], sig('tail'), sig('spit'), habits[1], sig('fry')], 950),
        phase('Off the Hook', hp, [sig('maelstrom'), sig('dive'), sig('tail'), habits[1], sig('dive'), sig('spit'), habits[0]], 700, 'It has spat out the hook. It is not leaving.')]
      : [phase('Hooked', hp, f.fight >= 3 ? [sig('dive'), habits[0], sig('tail'), sig('spit'), habits[1], ...(f.fight >= 4 ? [sig('fry')] : [])] : [sig('dive'), sig('tail'), habits[0], sig('spit')], 1300 - f.fight * 80)],
    signatures: { dive, tail, spit, fry, maelstrom },
    look: { crest: 'none', pattern: 'plates', torsoR: R },
    phaseStyles: [{ movement: 'hover', hideRig: true }, { movement: 'stalk', hideRig: true }],
    drawDecor(g, s) { drawBody(g, s, f, R, under, tint); },
    drawArena(g, W, H) { shallows(g, W, H, tint, kind === 'lava'); },
  };
}

/** `drawFish` always faces left. */
function flip(g: G, x: number, y: number, right: boolean, draw: () => void): void {
  g.save(); g.translateCanvas(x, y); if (right) g.scaleCanvas(-1, 1);
  draw();
  g.restore();
}

function drawBody(g: G, s: BossBodyState, f: FishDef, R: number, under: number, tint: number): void {
  if (under >= 1) return;
  const t = s.t / 1000, up = 10 + Math.sin(t * 2.6) * 5, right = Math.cos(s.facing) > 0, sink = under * R, y = s.y - up + sink;
  g.fillStyle(0x000000, 0.3 * (1 - under)); g.fillEllipse(s.x, s.y + R * 0.95, R * 2.4, R * 0.7);
  // Standing in its own splash.
  for (let i = 0; i < 9; i++) { const a = i * 0.698 + t * 0.6; g.fillStyle(lit(tint, 0.35), 0.6); g.fillEllipse(s.x + Math.cos(a) * R * 1.25, s.y + R * 0.9 + Math.sin(a) * R * 0.32, 12, 7); }
  for (let i = 0; i < 6; i++) { const q = (t * 0.9 + i / 6) % 1, a = i * 2.4; g.fillStyle(lit(tint, 0.6), 0.8 * (1 - q)); g.fillCircle(s.x + Math.cos(a) * R * (0.6 + q * 0.8), s.y + R * 0.6 - Math.sin(q * Math.PI) * R * 1.1, 3.5 * (1 - q) + 1); }
  if (s.castGlow > 0.05) { g.fillStyle(f.fin, 0.22 * s.castGlow); g.fillCircle(s.x, y, R * 1.6); }
  const shown = s.hurt ? { ...f, color: mixC(f.color, 0xffffff, 0.6) } : s.phaseIdx ? { ...f, color: mixC(f.color, 0xff2a1a, 0.25) } : f;
  flip(g, s.x, y, right, () => {
    drawFish(g, shown, 0, 0, R * 1.35, t * (s.phaseIdx ? 2 : 1.3));
    // A brow over the eye, because it means it. The line is still in its mouth until it spits it out.
    const bx = -R * 0.9, by = -R * 0.34;
    g.lineStyle(R * 0.1, dim(f.color, 0.65), 1); g.lineBetween(bx - R * 0.2, by + R * 0.02, bx + R * 0.26, by - R * 0.13);
    if (!s.phaseIdx) { g.lineStyle(2.5, 0xd0d8e0, 1); g.beginPath(); g.arc(-R * 1.2, R * 0.16, R * 0.14, -0.4, 2.6); g.strokePath(); g.lineStyle(1.2, 0xf2f2f2, 0.8); g.lineBetween(-R * 1.1, R * 0.12, -R * 1.9, -R * 0.9 + Math.sin(t * 5) * 6); }
  });
}

/** The shelf the water comes up over: wet stone in the middle, deep water all round. */
function shallows(g: G, W: number, H: number, tint: number, hot: boolean): void {
  const rng = mulberry(tint), deep = dim(tint, hot ? 0.45 : 0.68), bank = hot ? 0x2c2024 : 0x5a5a56;
  g.fillStyle(deep, 1); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { g.lineStyle(2, lit(deep, 0.25 + rng() * 0.2), 0.35); const x = rng() * W, y = rng() * H, w = 14 + rng() * 40; g.beginPath(); g.arc(x, y, w, 3.5, 5.9); g.strokePath(); }
  const lump = (grow: number, c: number, a: number): void => { g.fillStyle(c, a); for (let i = 0; i < 26; i++) { const q = i / 26 * Math.PI * 2; g.fillEllipse(W / 2 + Math.cos(q) * W * 0.36, H * 0.55 + Math.sin(q) * H * 0.31, W * 0.24 + grow, H * 0.26 + grow); } g.fillEllipse(W / 2, H * 0.55, W * 0.8, H * 0.66); };
  lump(34, lit(tint, 0.35), 0.35); lump(18, tint, 0.7); lump(0, dim(bank, 0.25), 1); lump(-16, bank, 1);
  for (let i = 0; i < 130; i++) {
    const a = rng() * 6.28, d = Math.sqrt(rng()), x = W / 2 + Math.cos(a) * d * W * 0.43, y = H * 0.55 + Math.sin(a) * d * H * 0.36, r = 5 + rng() * 15;
    g.fillStyle(dim(bank, 0.3), 0.6); g.fillEllipse(x, y + 2, r * 2, r * 1.2); g.fillStyle(lit(bank, rng() * 0.16), 0.9); g.fillEllipse(x, y, r * 1.8, r);
  }
  // Pools left standing on it.
  for (let i = 0; i < 9; i++) { const a = rng() * 6.28, x = W / 2 + Math.cos(a) * W * 0.3 * rng(), y = H * 0.55 + Math.sin(a) * H * 0.26 * rng(), r = 18 + rng() * 26; g.fillStyle(dim(tint, 0.35), 0.8); g.fillEllipse(x, y, r * 2, r); g.fillStyle(lit(tint, 0.3), 0.6); g.fillEllipse(x - r * 0.3, y - r * 0.12, r * 0.8, r * 0.22); }
}
