import type Phaser from 'phaser';
import { Sfx } from '../../audio';
import { getAchievementDef } from '../../data/Achievements';
import * as PlayerData from '../../data/PlayerData';
import { getSkinDef } from '../../data/Skins';
import { findElementDef } from '../../data/ElementRoster';
import { SHARD_ELEMENTS, drawElementShard } from '../../hub/HubGoods';
import { isVisiting } from '../../isles/IslesSave';
import type { DialogueChoice } from '../../isles/world/WorldDialogue';
import type { SecretSpot, SecretWorld } from '../../isles/world/SecretSpots';
import type { NightData } from '../../night/NightScene';
import { showToast } from '../../ui';
import { hash } from '../venom/VenomShapes';
import { FLAG, has, mark } from './VirusSave';

/** The old computer in the Hush Court, its cracked disc, and everything that can be put in the drive. */

type G = Phaser.GameObjects.Graphics;
const ACCENT = 0x62e08a, PAGE = 5;
type Look = 'cracked' | 'mended' | 'viral' | 'golden';

/** A disc lying flat (`flat` below 1) or seen from the front. */
export function drawDisc(g: G, x: number, y: number, r: number, look: Look, t: number, flat = 1): void {
  const base = { cracked: 0xa8b4c4, mended: 0xc4d2e4, viral: 0x1d2a22, golden: 0xf2c14a }[look];
  g.fillStyle(0x0a0c12, 0.5); g.fillEllipse(x + r * 0.08, y + r * 0.12, r * 2.06, r * 2.06 * flat); g.fillStyle(base, 1); g.fillEllipse(x, y, r * 2, r * 2 * flat);
  // The rainbow a disc has, turning as you pass it.
  const hues = look === 'viral' ? [0x62ff9a, 0xff3a6a, 0x3affe0] : look === 'golden' ? [0xfff2b0, 0xffffff, 0xffb84a] : [0xff8ab0, 0xffe48a, 0x8affc0, 0x8ac8ff, 0xc89aff];
  hues.forEach((c, i) => { const a = t * 0.5 + i * 0.34; for (const s of [0, Math.PI]) { g.fillStyle(c, 0.42); const p = [0, 0.17, 0.34].map((d) => ({ x: x + Math.cos(a + s + d) * r * 0.95, y: y + Math.sin(a + s + d) * r * 0.95 * flat })); g.fillTriangle(x, y, p[0].x, p[0].y, p[1].x, p[1].y); g.fillTriangle(x, y, p[1].x, p[1].y, p[2].x, p[2].y); } });
  g.lineStyle(Math.max(1, r * 0.05), 0xffffff, 0.5); g.strokeEllipse(x, y, r * 1.96, r * 1.96 * flat); g.fillStyle(0xe8eef6, 0.85); g.fillEllipse(x, y, r * 0.62, r * 0.62 * flat); g.fillStyle(0x12141c, 1); g.fillEllipse(x, y, r * 0.3, r * 0.3 * flat);
  if (look === 'cracked' || look === 'mended') {
    const c = look === 'cracked' ? 0x10121a : 0x7affd0, w = Math.max(1.2, r * 0.07); g.lineStyle(w, c, look === 'cracked' ? 0.95 : 0.7);
    for (const pts of [[[0.16, 0.05], [0.42, 0.3], [0.55, 0.2], [0.93, 0.38]], [[-0.14, 0.1], [-0.35, 0.36], [-0.3, 0.6], [-0.52, 0.82]], [[-0.05, -0.18], [0.1, -0.5], [-0.04, -0.66], [0.06, -0.96]]]) for (let i = 1; i < pts.length; i++) g.lineBetween(x + pts[i - 1][0] * r, y + pts[i - 1][1] * r * flat, x + pts[i][0] * r, y + pts[i][1] * r * flat);
    if (look === 'cracked') { g.fillStyle(0x10121a, 1); g.fillTriangle(x + r * 0.62, y - r * 0.9 * flat, x + r * 1.04, y - r * 0.5 * flat, x + r * 0.5, y - r * 0.52 * flat); }
  }
  if (look === 'viral') for (let i = 0; i < 5; i++) { const k = Math.floor(t * 9) + i * 7; if (hash(k) > 0.6) { g.fillStyle([0x62ff9a, 0xff3a6a, 0x3affe0][i % 3], 0.8); g.fillRect(x - r + hash(k + 1) * r * 1.4, y - r * flat + hash(k + 2) * r * 2 * flat, r * 0.7, Math.max(1.5, r * 0.08)); } }
}

/** The computer: a yellowed box with a dead corner of screen, on half a desk, in the snow. `s` 1 is its size on the isle. */
export function drawComputer(g: G, x: number, y: number, s: number, t: number, o: { desk?: boolean; disc?: Look | null; on?: boolean } = {}): void {
  const R = (c: number, a: number, X: number, Y: number, w: number, h: number): void => { g.fillStyle(c, a); g.fillRect(x + X * s, y + Y * s, w * s, h * s); };
  if (o.desk !== false) {
    g.fillStyle(0x3a4458, 0.35); g.fillEllipse(x, y + 1 * s, 104 * s, 20 * s);
    for (const [lx, h] of [[-42, 30], [36, 26]]) { R(0x3a2a20, 1, lx, -h, 6, h); R(0x5a4232, 1, lx, -h, 2, h); }
    R(0x4a3628, 1, -48, -36, 96, 8); R(0x7a5c42, 1, -48, -38, 96, 4); g.lineStyle(1, 0x2a1c14, 0.7); g.lineBetween(x - 12 * s, y - 38 * s, x - 6 * s, y - 28 * s);
    R(0x5a4232, 1, 6, -28, 34, 16); R(0x2a1c14, 1, 8, -26, 30, 12); R(0x8a8a90, 1, 20, -21, 6, 2);
    g.fillStyle(0xf4f8ff, 1); g.fillEllipse(x - 40 * s, y - 39 * s, 22 * s, 7 * s); g.fillEllipse(x + 42 * s, y - 39 * s, 16 * s, 6 * s);
  }
  // The case under it, with the drive.
  R(0x6f6a5a, 1, -30, -54, 62, 16); R(0xb4ac94, 1, -30, -54, 60, 13); R(0xd0c8b0, 1, -30, -54, 60, 2); R(0x3a382e, 1, -4, -49, 30, 4); R(0x8a8474, 1, -4, -45, 30, 1.5);
  g.fillStyle(o.on === false ? 0x3a2a20 : Math.sin(t * 5) > 0 ? 0x62ff9a : 0x1d5a34, 1); g.fillCircle(x - 22 * s, y - 47 * s, 1.8 * s);
  if (o.disc) drawDisc(g, x + 11 * s, y - 46 * s, 9 * s, o.disc, t, 0.3);
  // The set, leaning a little on the case.
  g.fillStyle(0x7a7462, 1); g.fillPoints([{ x: x + 22 * s, y: y - 104 * s }, { x: x + 36 * s, y: y - 98 * s }, { x: x + 36 * s, y: y - 62 * s }, { x: x + 22 * s, y: y - 55 * s }], true);
  R(0xc0b89e, 1, -32, -108, 56, 53); R(0xdad2ba, 1, -32, -108, 56, 3); R(0x9a937e, 1, -32, -58, 56, 3); R(0x35332a, 1, -27, -103, 46, 38);
  R(0x07140d, 1, -25, -101, 42, 34); for (let i = 0; i < 4; i++) { g.fillStyle(0x8a8474, 1); g.fillRect(x + (26 + i * 2.4) * s, y - 92 * s, 1 * s, 22 * s); }
  if (o.on !== false) {
    const blink = hash(Math.floor(t * 11)) > 0.1 ? 1 : 0.35; R(0x0e3a22, 0.9 * blink, -25, -101, 42, 34);
    // A cursor, and lines of something it has been trying to say for years.
    for (let i = 0; i < 6; i++) { const w = 6 + hash(i + Math.floor(t * 0.7 + i * 0.3)) * 26; R(0x62ff9a, (0.35 + 0.5 * hash(i * 3.3 + Math.floor(t * 4))) * blink, -22, -98 + i * 4.6, w, 1.8); }
    if (t % 1 < 0.5) R(0xbaffd0, blink, -22, -71, 4, 2.6);
    if (o.disc === 'viral' || hash(Math.floor(t * 3)) > 0.93) { R(0xff3a6a, 0.6, -25, -101 + hash(Math.floor(t * 13)) * 28, 42, 3); R(0x3affe0, 0.5, -25, -101 + hash(Math.floor(t * 9) + 5) * 28, 42, 2); }
    g.fillStyle(0x62ff9a, 0.05); g.fillCircle(x - 4 * s, y - 84 * s, 46 * s); g.fillCircle(x - 4 * s, y - 84 * s, 32 * s);
  }
  // One corner of the glass is gone.
  g.fillStyle(0x020403, 1); g.fillPoints([[17, -101], [17, -84], [12, -90], [8, -87], [6, -94], [1, -101]].map(([a, b]) => ({ x: x + a * s, y: y + b * s })), true);
  g.lineStyle(1 * s, 0xcfe8d8, 0.55); for (const [a, b, c, d] of [[8, -87, 2, -78], [12, -90, 13, -76], [6, -94, -8, -92]]) g.lineBetween(x + a * s, y + b * s, x + c * s, y + d * s);
  g.fillStyle(0xffffff, 0.16); g.fillTriangle(x - 23 * s, y - 99 * s, x - 9 * s, y - 99 * s, x - 23 * s, y - 80 * s);
  R(0x8a5a3a, 0.35, -32, -70, 9, 12); g.fillStyle(0xf4f8ff, 1); g.fillEllipse(x - 8 * s, y - 109 * s, 42 * s, 7 * s); g.fillEllipse(x + 14 * s, y - 107 * s, 20 * s, 6 * s);
}

const portrait = (disc: Look | null) => (g: G, x: number, y: number, t: number): void => drawComputer(g, x + 2, y + 36, 1.2, t, { desk: false, disc });

/** Six on the golden night: the achievement, with its toast. */
function goldenDawn(scene: Phaser.Scene): void {
  mark('dawn'); if (!PlayerData.unlockAchievement('fifth-night')) return;
  const a = getAchievementDef('fifth-night')!, skin = a.skinReward ? getSkinDef(a.skinReward) : undefined;
  scene.time.delayedCall(1500, () => { Sfx.play('achievement'); showToast(scene, `${a.name}\n${skin ? `The ${skin.name} skin is yours.` : a.description}`, { accent: 0xffd46a, y: 130, holdMs: 6000 }); });
}
const night = (w: SecretWorld, hard: boolean) => (): void => w.go('NightScene', {
  hard, won: (scene, h) => { if (h) { goldenDawn(scene); return; } const first = !has('viral'); mark('viral'); return first ? { note: 'The computer pushed out a disc you did not put in: a viral disc.' } : undefined; },
} satisfies NightData);

function mend(w: SecretWorld, from = 0): void {
  const own = SHARD_ELEMENTS.filter((e) => PlayerData.getElementShards(e) > 0);
  if (!own.length) { w.say({ name: 'Old Computer', title: 'The disc is cracked', accent: ACCENT, portrait: portrait(null), lines: ['The disc is too cracked to be read. An elemental shard of any kind would mend it, and you have none.', 'Shards come from the Hub: its mine, its garden and its games.'] }); return; }
  const some = own.slice(from, from + PAGE), choices: DialogueChoice[] = some.map((e) => ({ label: `Mend it with a ${findElementDef(e)?.name} Shard (you have ${PlayerData.getElementShards(e)})`, pick: () => { if (!PlayerData.takeElementShard(e)) return; mark('mended'); Sfx.play('unlock'); w.toast('The disc is mended.'); use(w); } }));
  if (own.length > from + PAGE) choices.push({ label: 'Other shards', pick: () => mend(w, from + PAGE) }); choices.push({ label: 'Leave', pick: () => {} });
  w.say({ name: 'Old Computer', title: 'The disc is cracked', accent: ACCENT, lines: ['The disc is too cracked to be read. One elemental shard of any kind will mend it. The shard is used up.'], choices, portrait: (g, x, y, t) => { drawDisc(g, x, y - 62, 44, 'cracked', t); some.forEach((e, i) => drawElementShard(g, x - 44 + i * 22, y - 4, 11, findElementDef(e)?.color ?? 0xffffff)); } });
}
function use(w: SecretWorld): void {
  if (!has('disc')) { w.say({ name: 'Old Computer', title: 'It still hums', accent: ACCENT, portrait: portrait(null), lines: ['An old computer, and still on. It is asking for a disc. The drive is empty.'] }); return; }
  if (!has('mended')) { mend(w); return; }
  const choices: DialogueChoice[] = [];
  if (has('golden')) choices.push({ label: 'Put in the golden disc (a much harder night)', pick: night(w, true) });
  if (has('viral')) choices.push({ label: 'Put in the viral disc (a boss)', pick: () => w.fight('virus') });
  choices.push({ label: 'Put in the mended disc (survive until 6 AM)', pick: night(w, false) }, { label: 'Leave', pick: () => {} });
  const top: Look = has('golden') ? 'golden' : has('viral') ? 'viral' : 'mended';
  w.say({ name: 'Old Computer', title: 'Which disc goes in?', accent: ACCENT, choices, portrait: portrait(top), lines: [has('golden') ? (has('dawn') ? 'Every disc has been beaten. They still run.' : 'Survive the golden disc\'s night to win a skin.') : has('viral') ? 'The viral disc holds a boss. Beat it to win the Code Shard.' : 'The disc is a game: one night in an office, with five things that want to get in.'] });
}

export const VIRUS_SPOTS: Record<string, SecretSpot> = {
  'virus-computer': {
    label: () => (isVisiting() ? null : 'Use the old computer'), use, reach: 58,
    draw: (g, x, y, t) => drawComputer(g, x, y, 1, t, { disc: !has('viral') ? null : has('golden') ? 'golden' : 'viral' }),
  },
  'virus-disc': {
    label: () => (isVisiting() || has('disc') ? null : 'Pick up the disc'),
    use(w) { mark('disc'); Sfx.play('shard-gain'); w.say({ name: 'Cracked Disc', title: 'Picked up', accent: ACCENT, lines: ['A computer disc, badly cracked. An elemental shard of any kind would mend it.'], portrait: (g, x, y, t) => drawDisc(g, x, y - 62, 46, 'cracked', t) }); },
    draw(g, x, y, t) {
      // A dent in the snow, and what glints in it.
      g.fillStyle(0x8a98b4, 0.5); g.fillEllipse(x, y, 40, 17); g.fillStyle(0xc4d0e2, 0.8); g.fillEllipse(x, y + 2, 34, 13); if (has('disc')) return;
      drawDisc(g, x, y - 2, 13, 'cracked', t, 0.55); g.fillStyle(0xf4f8ff, 0.95); g.fillEllipse(x - 9, y + 4, 18, 6);
      const k = Math.max(0, Math.sin(t * 1.7)) ** 12; if (k > 0.02) { g.lineStyle(1.6, 0xffffff, k); g.lineBetween(x + 5 - 12 * k, y - 7, x + 5 + 12 * k, y - 7); g.lineBetween(x + 5, y - 7 - 12 * k, x + 5, y - 7 + 12 * k); }
    },
  },
};
export { FLAG };
