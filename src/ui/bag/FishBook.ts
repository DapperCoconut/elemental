import { wildness } from '../../isles/trades/Catch';
import Phaser from 'phaser';
import { Sfx } from '../../audio';
import { drawFish } from '../../isles/art/FishArt';
import { FISH, FISHERIES, fishIn } from '../../isles/content/stores';
import * as Save from '../../isles/IslesSave';
import type { FishDef } from '../../isles/IslesTypes';
import { bottleKey, bottleName, ISLE_NAMES } from '../../potions/PotionDefs';
import { countOf } from '../../potions/PotionSave';
import { drawBottle } from '../../potions/PotionArt';
import { mix, T } from '../Theme';
import { type BagHost, bagHit, bagText } from './Bag';

/**
 * Depths' Fishing Book: every fish there is on one spread. What you have caught is drawn and measured; what you have not
 * is a pencil outline, with the waters it lives in. It reads the campaign last played.
 */

let picked = FISH[0].id;
export function fishBookWheel(dir: number): void { const i = FISH.findIndex((f) => f.id === picked); picked = FISH[Phaser.Math.Clamp(i + dir, 0, FISH.length - 1)].id; }

const HOME: Record<FishDef['home'], string> = { any: 'COMMON', ocean: 'SEA', isle: 'ISLE', rare: 'RARE', court: 'COURT' };

/** Where to go for one, a line for each way. */
function waters(f: FishDef): string[] {
  if (f.home === 'any') return ['Every water there is but lava, and the Hub\'s pool.'];
  if (f.home === 'court') return [`${FISHERIES.find((w) => w.id === f.water)?.name}, and nowhere else.`, ...(wildness(f) >= 1 ? ['It will not be landed without a fight.'] : [])];
  if (f.home === 'ocean') return [`Off any port: ${FISHERIES.filter((w) => w.ocean).slice(0, 3).map((w) => w.name).join(', ')} and seven more.`, 'In the Hub\'s pool while any isle\'s Sea Potion is in it.'];
  return [`${ISLE_NAMES[f.isle!]}: ${FISHERIES.filter((w) => w.isle === f.isle).map((w) => w.name).join(', ')}.`, `In the Hub's pool with a ${bottleName(bottleKey(['sea'], 'b', f.isle))} in it.`];
}
/** Out of a hundred bites in its best water, with a plain rod and nothing drunk. */
function odds(f: FishDef): number { const pool = fishIn(f.isle ?? 'fire', f.home === 'ocean', f.water); return (f.weight / pool.reduce((n, x) => n + x.weight, 0)) * 100; }

export function renderFishBook(h: BagHost): void {
  const { x, y, w, h: ht } = h.box, log = Save.hasActive() ? Save.S().fishLog : {}, got = FISH.filter((f) => log[f.id]).length;
  const g = h.g, paper = 0xe8dcc0, ink = '#3a2c1c', faint = '#8a7858', L = x + 10, top = y + 8, pw = w - 20, ph = ht - 16, spine = L + Math.round(pw * 0.6);
  // Two salt-stained leaves.
  g.fillStyle(mix(paper, 0x4a3018, 0.35), 1); g.fillRoundedRect(L - 3, top + 3, pw + 6, ph + 2, 8);
  g.fillStyle(paper, 1); g.fillRoundedRect(L, top, pw, ph, 6);
  for (const [sx, sy, r] of [[L + 70, top + ph - 50, 46], [L + pw - 60, top + 50, 38], [spine - 90, top + 60, 30]]) { g.lineStyle(4, 0xb89a68, 0.16); g.strokeCircle(sx, sy, r); g.fillStyle(0xb89a68, 0.07); g.fillCircle(sx, sy, r); }
  for (let i = 0; i < 12; i++) { g.fillStyle(0x5a3a1c, 0.035); g.fillRect(spine - 14 + i, top, 28 - i * 2, ph); }
  bagText(h, L + 16, top + 10, 'THE FISHING BOOK', 17, ink, { display: true });
  bagText(h, spine - 16, top + 12, `${got} of ${FISH.length} caught`, 13, faint, { display: true, ox: 1 });

  const cols = 6, cw = (spine - L - 24) / cols, rh = (ph - 48) / Math.ceil(FISH.length / cols);
  FISH.forEach((f, i) => {
    const e = log[f.id], cx = L + 12 + (i % cols) * cw, cy = top + 40 + Math.floor(i / cols) * rh, mine = f.id === picked;
    if (mine) { g.fillStyle(0x4a9ad8, 0.2); g.fillRoundedRect(cx + 1, cy + 1, cw - 3, rh - 3, 6); g.lineStyle(2, 0x2a6a9a, 0.9); g.strokeRoundedRect(cx + 1, cy + 1, cw - 3, rh - 3, 6); }
    else { g.lineStyle(1, 0xb8a480, 0.55); g.strokeRoundedRect(cx + 1, cy + 1, cw - 3, rh - 3, 6); }
    drawFish(g, e ? f : { ...f, color: 0xc8b898, fin: 0xb8a480 }, cx + cw / 2, cy + rh * 0.4, Math.min(25, rh * 0.34));
    bagText(h, cx + cw / 2, cy + rh - 13, e ? f.name : f.home === 'any' || f.home === 'ocean' ? HOME[f.home].toLowerCase() : `${ISLE_NAMES[f.isle!]}`, e ? 10 : 9, e ? ink : faint, { ox: 0.5, oy: 0.5 });
    if (f.home === 'rare' || f.wild === 1) { g.fillStyle(0xd8a030, 1); g.fillCircle(cx + 10, cy + 10, 3.4); }
    bagHit(h, cx, cy, cw - 2, rh - 2, () => { picked = f.id; Sfx.play('ui-click'); h.render(); });
  });

  // The right-hand page: the one picked.
  const f = FISH.find((o) => o.id === picked)!, e = log[f.id], px = spine + 22, tw = L + pw - px - 18, mid = px + tw / 2;
  g.fillStyle(mix(0x9ad0e8, paper, 0.35), 1); g.fillRoundedRect(px, top + 16, tw, 118, 8);
  for (let i = 0; i < 5; i++) { g.lineStyle(1.4, 0xffffff, 0.45); g.lineBetween(px + 16 + i * 14, top + 34 + i * 20, px + tw - 60 + i * 9, top + 34 + i * 20); }
  g.lineStyle(1.5, 0x5a4a30, 0.7); g.strokeRoundedRect(px, top + 16, tw, 118, 8);
  drawFish(g, e ? f : { ...f, color: 0x8aa4b0, fin: 0x7a94a0 }, mid, top + 75, 54);
  let ty = top + 146;
  const say = (s: string, size: number, color: string, o: { display?: boolean } = {}): void => { ty += bagText(h, px, ty, s, size, color, { wrap: tw, ...o }).height + 5; };
  say(e ? f.name : 'Not caught yet', 20, ink, { display: true });
  say(e ? `“${f.flavor}”` : `A ${HOME[f.home].toLowerCase()} fish, ${f.size[0]}–${f.size[1]} cm.`, 12, faint);
  if (e) say(`Caught ${e.count}. Best ${e.best} cm, of ${f.size[0]}–${f.size[1]}.`, 13, ink);
  ty += 6;
  say(e ? 'WHERE IT LIVES' : 'WHERE TO LOOK', 11, '#2a6a9a', { display: true });
  for (const s of waters(f)) say(s, 12, ink);
  ty += 4;
  const n = odds(f);
  say(`About ${n < 1.5 ? n.toFixed(1) : Math.round(n)} bites in 100.${f.home === 'rare' ? ' Angler Potions and a Sea Potion help a great deal.' : ''}`, 12, ink);
  say(`Fight  ${'●'.repeat(f.fight)}${'○'.repeat(5 - f.fight)}`, 12, ink);
  // The bottles that would bring it to the Hub, if any are in the bag.
  const key = f.isle ? bottleKey(['sea'], 'b', f.isle) : '';
  if (key && countOf(key)) { drawBottle(g, key, px + 14, top + ph - 26, 15); bagText(h, px + 36, top + ph - 34, `You have ${countOf(key)}. Pour it at the pool.`, 12, '#2a6a9a', { display: true }); }
  if (!Save.hasActive()) bagText(h, mid, top + ph - 26, 'Fish are kept in a Ten Isles campaign. Start one to fill this in.', 11, T.bad, { ox: 0.5, oy: 0.5, wrap: tw });
}
