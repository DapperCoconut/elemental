import Phaser from 'phaser';
import { registerBossResolver } from '../boss/bosses';
import type { BossBodyState, BossEntry, SignatureFactory, SignatureMove, WorldBossDef, WorldBossPhase } from '../boss/framework/BossDefs';
import { mixColor } from '../boss/framework/BossRig';
import type { BossToolkit } from '../boss/framework/BossToolkit';
import { paintSky, star } from './LegendsArt';
import { STAR_SIGNS, StarSign } from './StarSigns';

/**
 * The Zodiac: what waits at the top of the last map. It has no body, only stars, and it stands in whichever sign it
 * is fighting with. Each sign has one attack that is its own; each season brings three signs, and the last phase
 * brings all twelve.
 */
type G = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;
const PHASE_HP = 1150;

/** The figure in the sky, and how far it has got from the one before. */
interface Figure { sign: StarSign; from: [number, number][]; since: number; sides: { x: number; until: number; from: number } | null; closed: number }

const at = (s: StarSign, i: number): [number, number] => s.stars[Math.min(i, s.stars.length - 1)];
const POINTS = Math.max(...STAR_SIGNS.map((s) => s.stars.length));

function points(f: Figure, time: number): [number, number][] {
  const k = Phaser.Math.Easing.Cubic.InOut(Phaser.Math.Clamp((time - f.since) / 650, 0, 1));
  return Array.from({ length: POINTS }, (_, i) => {
    const [x, y] = at(f.sign, i), [ox, oy] = f.from[i];
    return [ox + (x - ox) * k, oy + (y - oy) * k];
  });
}

function become(f: Figure, sign: StarSign, time: number): void {
  if (f.sign === sign) return;
  f.from = points(f, time);
  f.sign = sign;
  f.since = time;
}

type Cast = (tk: BossToolkit, time: number, f: Figure) => void;
interface SignMove { ms: number; tell: string; locks?: boolean; cast: Cast; more?: (tk: BossToolkit, f: Figure) => Partial<SignatureMove> }

/** One attack for each sign. Every one of them can be walked out of. */
const MOVES: Record<string, SignMove> = {
  // The Ram: three charges, each aimed where you are now.
  aries: { ms: 4300, tell: 'THE RAM', locks: true, cast: (tk) => {
    for (let i = 0; i < 3; i++) tk.schedule(i * 1350, () => {
      const p = tk.player, a = tk.angleToPlayer();
      tk.spawnCharge({ toX: p.x + Math.cos(a) * 90, toY: p.y + Math.sin(a) * 90, warnMs: 520, travelMs: 330, halfW: 46, damage: 20 });
      tk.sfx('stone-slam');
    });
  } },
  // The Bull: it stamps, and the ground runs out in rings that share a gap.
  taurus: { ms: 3600, tell: 'THE BULL', cast: (tk) => {
    const gap = tk.angleToPlayer() + (Math.random() - 0.5) * 0.8;
    for (let i = 0; i < 4; i++) tk.spawnRing({ cx: tk.bossX, cy: tk.bossY, delayMs: 700 + i * 620, speed: 310, gapCentre: gap + (i % 2 ? 0.22 : -0.22), gapHalf: 0.46, band: 20, damage: 17 });
    tk.spawnZone({ x: tk.bossX, y: tk.bossY, radius: 120, warnMs: 700, damage: 20 });
    tk.sfx('stone-slam');
  } },
  // The Twins: the same fan from both sides of you at once.
  gemini: { ms: 3000, tell: 'THE TWINS', cast: (tk) => {
    for (let v = 0; v < 3; v++) tk.schedule(300 + v * 760, () => {
      const p = tk.player, bx = tk.bossX, by = tk.bossY;
      for (const [x, y] of [[bx, by], [Phaser.Math.Clamp(2 * p.x - bx, 60, tk.W - 60), Phaser.Math.Clamp(2 * p.y - by, 110, tk.H - 60)]]) {
        const a = Math.atan2(p.y - y, p.x - x);
        tk.boom(x, y, 34, 0xffe066);
        for (let i = -2; i <= 2; i++) tk.spawnBullet({ x, y, angle: a + i * 0.24 + (v % 2) * 0.12, speed: 235, damage: 10, r: 7, color: 0xffe066 });
      }
      tk.sfx('zap');
    });
  } },
  // The Crab: its shell shuts, and two claws close on the middle of the room.
  cancer: { ms: 3800, tell: 'THE CRAB', cast: (tk, time, f) => {
    f.closed = time + 3400;
    const p = tk.player, y = p.y;
    for (let i = 0; i < 5; i++) for (const side of [-1, 1]) {
      const x = p.x + side * (300 - i * 62);
      tk.schedule(i * 260, () => tk.spawnZone({ x, y: y - 70 + i * 14, radius: 52, warnMs: 720, damage: 16 }));
      tk.schedule(i * 260, () => tk.spawnZone({ x, y: y + 70 - i * 14, radius: 52, warnMs: 720, damage: 16 }));
    }
    tk.sfx('shield-up');
  } },
  // The Lion: a roar in a wide arc, then the pounce.
  leo: { ms: 3300, tell: 'THE LION', locks: true, cast: (tk) => {
    const a = tk.angleToPlayer();
    for (let v = 0; v < 3; v++) tk.schedule(350 + v * 260, () => {
      for (let i = -5; i <= 5; i++) if ((i + v) % 2) tk.spawnBullet({ x: tk.bossX, y: tk.bossY, angle: a + i * 0.15, speed: 270 + v * 25, damage: 11, r: 8, color: 0xffb02e });
    });
    tk.schedule(1500, () => tk.spawnCharge({ toX: tk.player.x, toY: tk.player.y, warnMs: 560, travelMs: 300, halfW: 50, damage: 22 }));
    tk.sfx('boss-intro');
  } },
  // The Maiden: the whole field burns but for one sheaf of light, and standing in it heals you.
  virgo: { ms: 3900, tell: 'THE MAIDEN', cast: (tk) => {
    tk.spawnSanctuary({ warnMs: 1900, damage: 34, safeR: 92, idealDist: 280 });
    for (let i = 0; i < 12; i++) tk.schedule(200 + i * 130, () => tk.spawnBullet({ x: tk.bossX, y: tk.bossY, angle: i * TAU / 12 * 5, speed: 150, damage: 8, r: 6, color: 0x9be8a0 }));
    tk.spawnHealOrb(tk.player.x + 90, tk.player.y - 60, 14, 5000);
    tk.sfx('heal');
  } },
  // The Scales: one half of the room is weighed, then the other.
  libra: { ms: 4300, tell: 'THE SCALES', cast: (tk, _time, f) => {
    const left = tk.player.x < tk.W / 2;
    for (let i = 0; i < 3; i++) {
      const isLeft = left === (i % 2 === 0), x = isLeft ? tk.W / 4 : tk.W * 3 / 4;
      tk.schedule(i * 1350, () => {
        f.sides = { x, from: tk.now, until: tk.now + tk.warn(900) };
        tk.schedule(tk.warn(900), () => {
          const p = tk.player;
          tk.scene.cameras.main.shake(160, 0.005);
          if ((p.x < tk.W / 2) === isLeft) tk.hitPlayer(26, p.x, p.y);
          for (let k = 0; k < 5; k++) tk.boom(x + (Math.random() - 0.5) * 360, 140 + Math.random() * (tk.H - 220), 60, 0xf5d9a0);
          if (f.sides?.x === x) f.sides = null;
        });
      });
    }
    tk.sfx('beam-charge');
  } },
  // The Scorpion: the tail comes down where you are about to be, and leaves venom.
  scorpio: { ms: 3500, tell: 'THE SCORPION', cast: (tk) => {
    let lx = tk.player.x, ly = tk.player.y;
    for (let i = 0; i < 6; i++) tk.schedule(i * 430, () => {
      const p = tk.player, lead = 1.6;
      const x = p.x + Phaser.Math.Clamp((p.x - lx) * lead, -110, 110), y = p.y + Phaser.Math.Clamp((p.y - ly) * lead, -110, 110);
      lx = p.x; ly = p.y;
      tk.spawnZone({ x, y, radius: 44, warnMs: 480, damage: 17, fall: true, poolMs: 4200, poolDamage: 6 });
    });
    tk.sfx('acid-spray');
  } },
  // The Archer: arrows from the edge of the sky, always across your path.
  sagittarius: { ms: 3400, tell: 'THE ARCHER', cast: (tk) => {
    const base = Math.random() * Math.PI;
    for (let i = 0; i < 6; i++) tk.schedule(i * 340, () => {
      tk.spawnLane({ x: tk.player.x, y: tk.player.y, angle: base + i * 0.9, halfW: 17, warnMs: 560, damage: 18 });
      tk.sfx('crossbow');
    });
  } },
  // The Sea-Goat: a field of ice underfoot, and a leap over it.
  capricorn: { ms: 3400, tell: 'THE SEA-GOAT', locks: true, cast: (tk) => {
    const p = tk.player, n = tk.maxMinesOnRing(190);
    for (let i = 0; i < n; i++) tk.spawnMine({ x: p.x + Math.cos(i * TAU / n) * 190, y: p.y + Math.sin(i * TAU / n) * 190, armMs: 900, lifeMs: 7500, damage: 18 });
    tk.schedule(1200, () => {
      const t = tk.player;
      tk.spawnCharge({ toX: t.x, toY: t.y, warnMs: 650, travelMs: 380, halfW: 40, damage: 18 });
      tk.schedule(tk.warn(650) + 380, () => { tk.explode(tk.bossX, tk.bossY, 105, 18, 0x9fb4c8); tk.slowPlayer(0.7, 900); });
    });
    tk.sfx('ice-shard');
  } },
  // The Water-Bearer: the jar tips and the pour goes all the way round.
  aquarius: { ms: 3900, tell: 'THE WATER-BEARER', cast: (tk) => {
    const a = tk.angleToPlayer(), way = Math.random() < 0.5 ? 1 : -1;
    tk.spawnSweep({ ox: tk.bossX, oy: tk.bossY, a0: a - way * 1.1, a1: a + way * 2.4, warnMs: 700, travelMs: 2100, halfW: 26, damage: 20 });
    for (let i = 0; i < 5; i++) tk.schedule(700 + i * 380, () => {
      const p = tk.player, r = 120 + Math.random() * 60, b = Math.random() * TAU;
      tk.spawnPool({ x: Phaser.Math.Clamp(p.x + Math.cos(b) * r, 70, tk.W - 70), y: Phaser.Math.Clamp(p.y + Math.sin(b) * r, 130, tk.H - 70), radius: 48, lifeMs: 4200, damage: 7 });
    });
    tk.sfx('geyser');
  } },
  // The Fishes: two shoals wheel in on you while the tide draws you under.
  pisces: { ms: 3600, tell: 'THE FISHES', cast: (tk) => {
    tk.pull(tk.bossX, tk.bossY, 85, 2800);
    for (let i = 0; i < 8; i++) tk.schedule(i * 240, () => {
      const side = i % 2 ? 1 : -1, a = tk.angleToPlayer() + side * 1.25;
      tk.spawnBullet({ x: tk.bossX + Math.cos(a) * 50, y: tk.bossY + Math.sin(a) * 50, angle: a, speed: 190, turn: 1.25, lifeMs: 4300, damage: 12, r: 9, color: 0x7fe0d0 });
    });
    tk.sfx('bubble');
  } },
};

const SEASONS: { name: string; line: string; tint: number }[] = [
  { name: 'Spring  ·  Ram, Bull, Twins', line: 'You climbed out of the world. This is what was above it.', tint: 0xff9a6a },
  { name: 'Summer  ·  Crab, Lion, Maiden', line: 'Every legend is up here somewhere. Look.', tint: 0xffc83d },
  { name: 'Autumn  ·  Scales, Scorpion, Archer', line: 'Most of them fell about here.', tint: 0xd65cff },
  { name: 'Winter  ·  Sea-Goat, Bearer, Fishes', line: 'There is one place left in the sky.', tint: 0x6fc8ff },
];

function entry(sign: StarSign, color: number, cues: BossEntry['cues'] = []): BossEntry {
  return {
    ms: 2400, bodyTo: { x: 480, y: 250 }, swapAt: 0.45,
    drawOver(g, k) {
      // The whole sky turns once around the figure as the season changes.
      const fade = Math.sin(k.p * Math.PI);
      for (let i = 0; i < 90; i++) {
        const r = 60 + (i * 53) % 560, a = i * 2.399 + k.p * (2.6 - r / 400);
        g.lineStyle(1.6, i % 4 ? 0xffffff : color, 0.55 * fade);
        g.beginPath(); g.arc(k.x, k.y, r, a, a + 0.22 * fade + 0.02); g.strokePath();
      }
      sign.stars.forEach(([x, y]) => star(g, k.x + x * (2.6 - k.p * 1.3), k.y + y * (2.6 - k.p * 1.3), 7 * fade, color, fade));
    },
    cues: [{ at: 0.1, sfx: 'beam-charge' }, { at: 0.5, sfx: 'boss-intro', shake: 0.007, flash: color }, ...cues],
  };
}

export function zodiacDef(tier: number): WorldBossDef {
  const f: Figure = { sign: STAR_SIGNS[0], from: Array.from({ length: POINTS }, (_, i) => at(STAR_SIGNS[0], i)), since: -9999, sides: null, closed: 0 };

  const signatures: Record<string, SignatureFactory> = {};
  for (const s of STAR_SIGNS) {
    const m = MOVES[s.id];
    signatures[s.id] = (tk) => ({
      durationMs: m.ms, windupMs: 620, tell: m.tell, gesture: 'raise', locksBody: m.locks,
      cast(time) { become(f, s, time); tk.boom(tk.bossX, tk.bossY, 90, s.color); m.cast(tk, time, f); },
      takenMult: s.id === 'cancer' ? () => (f.closed > tk.now ? 0.35 : 1) : undefined,
      drawGround: s.id !== 'libra' ? undefined : (g, time) => {
        const z = f.sides;
        if (!z) return;
        const k = Phaser.Math.Clamp((time - z.from) / (z.until - z.from), 0, 1), x0 = z.x - tk.W / 4;
        g.fillStyle(0xf5d9a0, 0.08 + k * 0.2); g.fillRect(x0, 90, tk.W / 2, tk.H - 90);
        g.fillStyle(0xffefc4, 0.16); g.fillRect(x0, 90 + (tk.H - 90) * (1 - k), tk.W / 2, (tk.H - 90) * k);
        g.lineStyle(3, 0xffefc4, 0.9); g.lineBetween(tk.W / 2, 90, tk.W / 2, tk.H);
      },
      onPhaseEnd() { f.sides = null; f.closed = 0; },
    });
  }

  const hp = Math.round(PHASE_HP * (1 + tier * 0.25));
  const cycle = (ids: string[], between: WorldBossPhase['cycle']): WorldBossPhase['cycle'] => ids.flatMap((id, i) => [`sig:${id}` as const, between[i % between.length]]);
  const between: WorldBossPhase['cycle'][] = [['radial', 'lanes', 'slamchain'], ['barrage', 'spiral', 'volley'], ['homing', 'quake', 'minefield'], ['spiral', 'sanctuary', 'barrage']];
  const phases: WorldBossPhase[] = SEASONS.map((s, i) => {
    const mine = STAR_SIGNS.filter((x) => x.season === i);
    return {
      name: s.name, line: s.line, hp, cycle: cycle(mine.map((x) => x.id), between[i]),
      harass: i < 2 ? ['h-flak', 'h-rune', 'h-snipe'] : ['h-orbs', 'h-lane', 'h-rune', 'h-flak'],
      restMs: 900 - i * 90, harassMs: 3000 - i * 250,
      style: { movement: (['stalk', 'hover', 'orbit', 'hover'] as const)[i], hideRig: true, gimmick: i === 2 ? 'wards' as const : i === 3 ? 'tremor' as const : 'none' as const },
      entry: i ? entry(mine[0], s.tint) : undefined,
    };
  });
  phases.push({
    name: 'The Whole Sky', line: 'All of it, then.', hp: Math.round(hp * 1.35),
    cycle: STAR_SIGNS.map((x) => `sig:${x.id}` as const), harass: ['h-orbs', 'h-lane', 'h-flak'], restMs: 380, harassMs: 2300,
    style: { movement: 'hover', hideRig: true }, entry: entry(STAR_SIGNS[4], 0xffffff, [{ at: 0.6, shake: 0.012, ms: 700 }]),
  });

  return {
    worldId: `legends:zodiac:${tier}`, name: 'The Zodiac', title: 'What the Legends Are Written On',
    color: 0x8fa8ff, colorLit: 0xf2f5ff, colorDark: 0x0b1030, accent: 0xffd970,
    bodyR: 50, damageMult: 1.45 + tier * 0.1,
    intro: ['You have come to be written down.'],
    banter: ['Hold still. You are nearly a shape.', 'The Ram asked your name. I said wait.', 'I have been every one of these. I was never beaten as any of them.', 'There is room between the Fishes and the Ram.'],
    defeatLine: 'THE SKY MAKES ROOM',
    phases, signatures,
    look: { crest: 'none', pattern: 'smooth', torsoR: 50, eyes: 2 },
    drawArena(g, W, H) { paintSky(g, W, H, 7, 1); },
    drawBackdrop(g, s, W, H) { wheel(g, s, f.sign, W, H); },
    drawDecor(g, s) { body(g, s, f); },
    outro: {
      ms: 3600, hideBody: true, bodyTo: { x: 480, y: 290 },
      drawOver(g, k) {
        // It comes apart star by star, and each goes back to its own place.
        const p = Phaser.Math.Easing.Cubic.In(k.p);
        STAR_SIGNS.forEach((sg, n) => {
          const a = n / 12 * TAU - Math.PI / 2, tx = k.W / 2 + Math.cos(a) * 330, ty = k.H / 2 + 20 + Math.sin(a) * 215;
          sg.stars.forEach(([x, y], i) => {
            const own = Phaser.Math.Clamp(p * 1.6 - i * 0.05, 0, 1);
            star(g, k.x + x + (tx + x * 0.7 - k.x - x) * own, k.y + y + (ty + y * 0.7 - k.y - y) * own, 2 + 3 * (1 - own * 0.4), sg.color, 0.35 + own * 0.65);
          });
          if (k.p > 0.75) {
            g.lineStyle(1.4, sg.color, (k.p - 0.75) * 3);
            for (const [i, j] of sg.lines) g.lineBetween(tx + sg.stars[i][0] * 0.7, ty + sg.stars[i][1] * 0.7, tx + sg.stars[j][0] * 0.7, ty + sg.stars[j][1] * 0.7);
          }
        });
      },
      cues: [{ at: 0.05, sfx: 'boss-intro', shake: 0.014, ms: 900, flash: 0xffffff }, { at: 0.7, sfx: 'victory' }],
    },
  };
}

/** A great wheel of the twelve turning behind the fight, with the sign that is standing lit up on it. */
function wheel(g: G, s: BossBodyState, on: StarSign, W: number, H: number): void {
  const cx = W / 2, cy = H / 2 + 30, spin = s.t * 0.00003;
  g.lineStyle(1.5, 0x8fa8ff, 0.28); g.strokeCircle(cx, cy, 268); g.strokeCircle(cx, cy, 196);
  STAR_SIGNS.forEach((sg, i) => {
    const a = i / 12 * TAU + spin, lit = sg === on, edge = a + TAU / 24;
    g.lineStyle(1, 0x8fa8ff, 0.2); g.lineBetween(cx + Math.cos(edge) * 196, cy + Math.sin(edge) * 196, cx + Math.cos(edge) * 268, cy + Math.sin(edge) * 268);
    const x = cx + Math.cos(a) * 232, y = cy + Math.sin(a) * 232, k = 0.5;
    if (lit) { g.fillStyle(sg.color, 0.1); g.fillCircle(x, y, 36); }
    g.lineStyle(lit ? 1.8 : 1, lit ? sg.color : 0x8fa8ff, lit ? 0.8 : 0.25);
    for (const [p, q] of sg.lines) g.lineBetween(x + sg.stars[p][0] * k, y + sg.stars[p][1] * k, x + sg.stars[q][0] * k, y + sg.stars[q][1] * k);
    g.fillStyle(lit ? 0xffffff : 0xb8c6ff, lit ? 0.95 : 0.4);
    for (const [px, py] of sg.stars) g.fillCircle(x + px * k, y + py * k, lit ? 1.8 : 1.2);
  });
}

function body(g: G, s: BossBodyState, f: Figure): void {
  const time = s.t, t = time / 1000, pts = points(f, time), k = 1.22 + s.castGlow * 0.12, flip = Math.cos(s.facing) < 0 ? -1 : 1;
  const born = Phaser.Math.Clamp((time - f.since) / 650, 0, 1), c = f.sign.color;
  const P = pts.map(([x, y], i) => [s.x + x * k * flip + Math.sin(t * 1.7 + i) * 1.6, s.y + y * k + Math.cos(t * 1.4 + i * 2) * 1.6]);
  // A dark piece of night for the stars to be seen against, and the light round it.
  for (let i = 4; i >= 1; i--) { g.fillStyle(c, 0.035 + s.castGlow * 0.02); g.fillCircle(s.x, s.y, 48 + i * 13); }
  g.fillStyle(0x060a22, 0.78); g.fillCircle(s.x, s.y, 58);
  g.lineStyle(2, mixColor(c, 0xffffff, 0.3), 0.55); g.strokeCircle(s.x, s.y, 58);
  // The lines of the figure: three strokes, the widest faintest.
  for (const [w, col, a] of [[12, c, 0.16], [6, c, 0.4], [2.4, 0xffffff, 0.9]] as const) {
    g.lineStyle(w, s.hurt ? 0xffffff : col, a * born);
    for (const [i, j] of f.sign.lines) g.lineBetween(P[i][0], P[i][1], P[j][0], P[j][1]);
  }
  P.forEach(([x, y], i) => star(g, x, y, (i === f.sign.head ? 0 : 6.5) + Math.sin(t * 4 + i * 1.7) * 1.1, mixColor(c, 0xffffff, 0.35), 1));
  // The head: a round star with two eyes that follow you, like everyone else's.
  const [hx, hy] = P[f.sign.head], ex = Math.cos(s.facing) * 3.2, ey = Math.sin(s.facing) * 3.2;
  star(g, hx, hy, 27, c, 0.55);
  g.fillStyle(0x0b1030, 1); g.fillCircle(hx, hy, 17.5);
  g.fillStyle(mixColor(c, 0xffffff, 0.55), 1); g.fillCircle(hx, hy, 15.5);
  g.fillStyle(0xffffff, 0.5); g.fillCircle(hx - 5, hy - 6, 4.5);
  for (const d of [-6, 6]) {
    g.fillStyle(0xffffff, 1); g.fillCircle(hx + d, hy, 5.2);
    g.fillStyle(0x0b1030, 1); g.fillCircle(hx + d + ex * 0.6, hy + ey * 0.6, 2.7);
    if (s.enraged) { g.lineStyle(2.4, 0x0b1030, 1); g.lineBetween(hx + d * 1.9, hy - 9, hx + d * 0.35, hy - 5); }
  }
  // Cancer's shell, while it is shut.
  if (f.closed > time) {
    g.lineStyle(5, 0xff8fa3, 0.85); g.strokeCircle(s.x, s.y, 68);
    g.lineStyle(2, 0xffffff, 0.7);
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + t * 0.6; g.lineBetween(s.x + Math.cos(a) * 58, s.y + Math.sin(a) * 58, s.x + Math.cos(a) * 76, s.y + Math.sin(a) * 76); }
  }
}

registerBossResolver((id) => {
  const m = /^legends:zodiac:(\d+)$/.exec(id);
  return m ? zodiacDef(Number(m[1])) : undefined;
});
