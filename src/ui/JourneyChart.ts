import Phaser from 'phaser';
import * as PlayerData from '../data/PlayerData';
import { INVASION_DIFFICULTIES, type InvasionDifficultyId } from '../invasion/InvasionKit';
import { JOURNEY_CHART, JOURNEYS, isJourneyOpen, journeyScreens } from '../invasion/journey/content';
import { LEAN, leanPoints, paintLean, posterText } from './Poster';
import { C, DEPTH, FONT_UI, T, mix } from './Theme';

/** On a journey the dead belong to the isle, whatever the difficulty. */
const BLURB: Record<string, string> = {
  normal: 'The dead of the isle, many of them carrying its elements.',
  brutal: '2× husk health.  Even more of them carry the isle\'s elements.  2× corrupt shards.',
  masochistic: '3× husk health.  2× husk damage.  Nearly all of them carry the isle\'s elements.  3× corrupt shards.',
};

type G = Phaser.GameObjects.Graphics;
type Paint = (s: 'idle' | 'hover' | 'active') => void;
const NO_ISLES = 0x3a3a55;

export interface JourneyChartOpts {
  cx: number; y: number;
  isle: string; difficulty: InvasionDifficultyId; party: number;
  onIsle(v: string): void; onDifficulty(v: InvasionDifficultyId): void; onParty(v: number): void;
}

/** The isle as a ship would see it: a black shape on the water, and the one thing you know it by. */
export function drawIsle(g: G, isle: string, x: number, y: number, col: number, lit: boolean): void {
  const land = lit ? mix(col, 0x0a0710, 0.72) : mix(col, 0x141a24, 0.84), near = lit ? mix(col, 0x0a0710, 0.56) : mix(col, 0x1c222e, 0.76), glow = lit ? col : mix(col, 0x2a3240, 0.6);
  const poly = (c: number, p: number[], a = 1): void => { g.fillStyle(c, a); g.beginPath(); g.moveTo(x + p[0], y + p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(x + p[i], y + p[i + 1]); g.closePath(); g.fillPath(); };
  const box = (c: number, bx: number, by: number, w: number, h: number, a = 1): void => { g.fillStyle(c, a); g.fillRect(x + bx, y + by, w, h); };
  const dot = (c: number, bx: number, by: number, r: number, a = 1): void => { g.fillStyle(c, a); g.fillCircle(x + bx, y + by, r); };
  if (lit) for (let i = 3; i > 0; i--) { g.fillStyle(col, 0.05); g.fillEllipse(x, y - 8, 70 + i * 22, 30 + i * 12); }
  switch (isle) {
    case 'fire':
      poly(land, [-52, 14, -34, 0, -12, -24, -6, -21, 5, -21, 12, -25, 30, 2, 52, 14]);
      poly(near, [-52, 14, -40, 6, -24, 8, -8, 2, 14, 9, 34, 4, 52, 14]);
      poly(glow, [-5, -21, 5, -21, 2, -10, 7, -2, 1, 7, -3, -3, 0, -11]);
      for (let i = 0; i < 4; i++) dot(mix(land, 0x000000, 0.2), 2 + i * 6, -29 - i * 4, 5 + i * 2, 0.75);
      dot(glow, -1, -23, 4, 0.7);
      break;
    case 'water':
      poly(land, [-46, 14, -30, 7, 10, 5, 46, 14]); box(near, -4, -24, 9, 30); box(glow, -5, -29, 11, 6); poly(near, [-7, -29, 0, -36, 8, -29]);
      poly(glow, [6, -27, 48, -35, 48, -19], 0.18); for (const q of [-30, -20, 22, 32]) poly(near, [q - 6, 9, q, 1, q + 6, 9]);
      break;
    case 'life':
      box(near, -5, -10, 10, 24); poly(near, [-20, 14, -5, 4, 5, 4, 22, 14]); for (const [a, b, r] of [[-20, -12, 12], [18, -13, 13], [0, -22, 16], [-8, -9, 11], [10, -6, 10]]) dot(land, a, b, r);
      for (const [a, b] of [[-18, -16], [4, -27], [16, -10], [-4, -10]]) dot(glow, a, b, 2.2);
      break;
    case 'air':
      for (const [a, b, w] of [[-34, -14, 18], [-10, -30, 20], [18, -20, 18], [36, -4, 14]]) { poly(land, [a - w / 2, b, a + w / 2, b, a + 3, b + 26, a - 2, b + 30]); box(near, a - w / 2, b - 2, w, 3); box(near, a - 2, b - 9, 4, 8); }
      g.lineStyle(1.2, glow, 0.8); g.lineBetween(x - 26, y - 14, x - 18, y - 28); g.lineBetween(x + 1, y - 29, x + 10, y - 19); break;
    case 'earth':
      poly(land, [-50, 14, -46, -8, -26, -12, -22, -20, 24, -20, 28, -10, 46, -7, 50, 14]); box(0x05060a, -9, -8, 18, 22); g.lineStyle(2, glow, 0.8); g.strokeRect(x - 9, y - 8, 18, 22);
      for (const q of [-34, -20, 16, 30]) box(near, q, -2, 8, 5); break;
    case 'electricity':
      poly(land, [-46, 14, -30, 4, 30, 4, 46, 14]); for (const q of [-24, 2, 26]) { box(near, q - 2, -22 + Math.abs(q) / 4, 4, 28); box(near, q - 8, -20 + Math.abs(q) / 4, 16, 3); dot(glow, q, -25 + Math.abs(q) / 4, 3); }
      g.lineStyle(1.4, glow, 0.9); g.beginPath(); g.moveTo(x - 24, y - 20); g.lineTo(x - 14, y - 12); g.lineTo(x - 10, y - 20); g.lineTo(x + 2, y - 25); g.strokePath(); break;
    case 'slime':
      poly(land, [-50, 14, -34, 5, 0, 9, 32, 4, 50, 14]); for (const [a, h, w] of [[-24, 16, 22], [2, 28, 30], [28, 12, 18]]) { box(near, a - 3, 8 - h, 6, h); g.fillStyle(land, 1); g.fillEllipse(x + a, y + 8 - h, w, w * 0.5); for (const k of [-0.25, 0.1, 0.3]) dot(glow, a + w * k, 6 - h, 1.7); } break;
    case 'fate':
      poly(land, [-46, 14, -30, 5, 30, 5, 46, 14]); g.lineStyle(3, near, 1); g.strokeCircle(x, y - 12, 19); g.lineStyle(1.4, near, 1); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + 0.2; g.lineBetween(x + Math.cos(a) * 19, y - 12 + Math.sin(a) * 19, x - Math.cos(a) * 19, y - 12 - Math.sin(a) * 19); }
      for (let i = 0; i < 8; i++) dot(glow, Math.cos(i * Math.PI / 4 + 0.2) * 19, -12 + Math.sin(i * Math.PI / 4 + 0.2) * 19, 2); poly(near, [-4, -12, 4, -12, 11, 8, -11, 8]); break;
    case 'sound':
      poly(land, [-48, 14, -28, 4, 28, 4, 48, 14]); box(near, -10, -20, 20, 28); poly(near, [-13, -20, 0, -37, 13, -20]); box(0x05060a, -6, -17, 12, 14); poly(glow, [-4, -5, -3, -13, 3, -13, 4, -5]);
      for (const k of [18, 26, 34]) { g.lineStyle(1.3, glow, 0.55 - k * 0.01); g.beginPath(); g.arc(x, y - 10, k, -0.6, 0.6); g.strokePath(); g.beginPath(); g.arc(x, y - 10, k, Math.PI - 0.6, Math.PI + 0.6); g.strokePath(); } break;
    default:
      dot(glow, 0, -10, 17, lit ? 0.9 : 0.4); poly(land, [-50, 14, -30, 2, -14, 6, 0, -2, 18, 6, 34, 1, 50, 14]); for (const q of [-24, 24]) { box(near, q - 2, -12, 4, 18); poly(near, [q - 5, -12, q, -19, q + 5, -12]); }
  }
  // The water, and the isle upside down in it.
  g.fillStyle(lit ? mix(col, 0x06101c, 0.86) : 0x10141a, 1); g.fillRect(x - 74, y + 14, 148, 9);
  for (let i = 0; i < 7; i++) { g.fillStyle(glow, lit ? 0.34 : 0.14); g.fillRect(x - 60 + ((i * 47) % 118), y + 16 + (i % 3) * 2.4, 9 + (i % 3) * 5, 1); }
}

/** Skulls out of five. */
function skulls(g: G, x: number, y: number, n: number, on: number): void {
  for (let i = 0; i < 5; i++) {
    const c = i < n ? on : 0x3a3444, px = x + i * 14;
    g.fillStyle(c, 1); g.fillCircle(px, y - 1, 4.6); g.fillRect(px - 2.8, y + 1, 5.6, 4.4);
    g.fillStyle(0x0a0810, 1); g.fillCircle(px - 1.8, y - 0.6, 1.3); g.fillCircle(px + 1.8, y - 0.6, 1.3);
  }
}

/** Invasion's front page: the chart of the ten isles, how hard, and who is coming. */
export function renderJourneyChart(scene: Phaser.Scene, o: JourneyChartOpts): Phaser.GameObjects.GameObject[] {
  const out: Phaser.GameObjects.GameObject[] = [], { cx } = o;
  let isle = isJourneyOpen(o.isle) ? o.isle : 'fire', diff = o.difficulty, party = o.party;
  const text = (x: number, y: number, s: string, size: number, color: string): Phaser.GameObjects.Text => {
    const t = scene.add.text(x, y, s, { fontSize: `${size}px`, fontFamily: FONT_UI, fontStyle: 'bold', color }).setOrigin(0.5).setDepth(DEPTH.content + 1);
    out.push(t); return t;
  };
  const loud = (x: number, y: number, s: string, size: number, max: number, color = '#ffffff'): void => { out.push(posterText(scene, x, y, s, { size, max, color, depth: DEPTH.content + 1 })); };
  const tile = (x: number, y: number, w: number, h: number, accent: number, paint: { fn: Paint; on: () => boolean }[], on: () => boolean, pick: () => void, muted = false): void => {
    const g = scene.add.graphics().setDepth(DEPTH.panel);
    const fn: Paint = (s) => { g.clear(); paintLean(g, { x, y, w, h }, s === 'active' ? accent : mix(accent, 0x0a0812, s === 'hover' ? 0.35 : 0.62), { hot: s === 'active', muted, dots: h > 40 }); };
    fn('idle');
    out.push(g);
    if (muted) return;
    paint.push({ fn, on });
    const hit = scene.add.rectangle(x, y, w, h, 0xffffff, 0).setDepth(DEPTH.content + 2).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => { if (!on()) fn('hover'); }).on('pointerout', () => { if (!on()) fn('idle'); }).on('pointerdown', () => { pick(); refresh(); });
    out.push(hit);
  };

  const paints: { fn: Paint; on: () => boolean }[] = [], W = 172, H = 122, GAP = 6, y0 = o.y + H / 2;
  // The isles are drawn bigger than their cards and cut to them.
  const cut = scene.make.graphics({}, false), mask = cut.createGeometryMask(), feet = scene.add.graphics().setDepth(DEPTH.content);
  cut.fillStyle(0xffffff, 1);
  out.push(feet);
  feet.once('destroy', () => cut.destroy());
  JOURNEY_CHART.forEach((j, i) => {
    const row = Math.floor(i / 5), x = cx + ((i % 5) - 2) * (W + GAP) + (0.5 - row) * (H + GAP) * LEAN, y = y0 + row * (H + GAP), open = isJourneyOpen(j.isle);
    tile(x, y, W, H, open ? j.color : NO_ISLES, paints, () => isle === j.isle, () => { isle = j.isle; o.onIsle(isle); }, !open);
    cut.fillPoints(leanPoints({ x, y, w: W, h: H }, -2), true, true);
    const art = scene.add.graphics({ x, y: y - 2 }).setScale(1.35).setDepth(DEPTH.panel + 1).setMask(mask);
    out.push(art);
    drawIsle(art, j.isle, 0, 0, j.color, open);
    const fy = H / 2 - 20;
    feet.fillStyle(0x05040a, 0.88); feet.fillPoints(leanPoints({ x: x - fy * LEAN, y: y + fy, w: W - 3, h: 37 }), true, true);
    loud(x - fy * LEAN, y + fy - (open ? 0 : 7), j.name.toUpperCase(), open ? 18 : 14, W - 18, open ? '#ffffff' : '#a0a0b8');
    if (!open) text(x - fy * LEAN - 2, y + fy + 9, 'Not yet charted', 11, '#a0a0b8');
  });

  const line = o.y + H * 2 + GAP + 26;
  const about = text(cx, line, '', 17, '#ffffff'), rate = scene.add.graphics().setDepth(DEPTH.content), best = text(cx, line + 23, '', 13, T.normal);
  out.push(rate);

  const dy = line + 62, bw = 190;
  INVASION_DIFFICULTIES.forEach((d, i) => {
    const x = cx + (i - 1) * (bw + 6);
    tile(x, dy, bw, 38, d.color, paints, () => diff === d.id, () => { diff = d.id; o.onDifficulty(diff); });
    loud(x, dy, d.label.toUpperCase(), 17, bw - 16);
  });
  const blurb = text(cx, dy + 32, '', 13, T.normal);

  const py = dy + 74;
  [1, 2, 3, 4].forEach((n, i) => {
    const x = cx + (i - 1.5) * 164;
    tile(x, py, 158, 38, n === 1 ? C.ember : C.arcane, paints, () => party === n, () => { party = n; o.onParty(n); });
    loud(x, py, n === 1 ? 'SOLO, NO BOTS' : `YOU + ${n - 1} BOT${n > 2 ? 'S' : ''}`, 15, 144);
  });

  const refresh = (): void => {
    for (const p of paints) p.fn(p.on() ? 'active' : 'idle');
    const j = JOURNEY_CHART.find((q) => q.isle === isle)!, n = journeyScreens(isle).length, got = PlayerData.getJourneyBest(isle, diff), secs = JOURNEYS[isle].sections;
    about.setText(`${j.name}  ·  ${j.hook}  ·  ${secs.length} sections`);
    rate.clear(); about.setX(cx - 44); skulls(rate, cx - 44 + about.width / 2 + 20, line, j.rating, j.color);
    best.setText(got >= n ? `You have escaped ${j.name} on ${diff}.` : got > 0 ? `Furthest so far on ${diff}: ${secs[journeyScreens(isle)[got].section].name}.` : `You have not got anywhere on ${diff} yet.`);
    blurb.setText(BLURB[diff] ?? INVASION_DIFFICULTIES.find((d) => d.id === diff)!.description);
  };
  refresh();
  return out;
}
