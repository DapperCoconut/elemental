import { wildness } from '../../isles/trades/Catch';
import Phaser from 'phaser';
import { star } from '../../skills/fishing/WaterArt';
import { bestGrade, GRADES, topGrade, untilSure } from '../../skills/fishing/Grades';
import { LEGEND_SURE } from '../../skills/fishing/School';
import { rulesOf, RULES } from '../../skills/fishing/Waters';
import { getFishery } from '../../isles/IslesRegistry';
import { needText } from '../../skills/Ladders';
import { SK } from '../../skills/Skills';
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
 * Depths' Fishing Book: every fish there is, four pages of them. What you have caught is drawn, measured and graded; what you
 * have not is a pencil outline, with the waters it lives in. It reads the campaign last played.
 */

const PAGES: readonly { name: string; has(f: FishDef): boolean }[] = [
  { name: 'PLAIN AND SEA', has: (f) => f.home === 'any' || f.home === 'ocean' }, { name: 'ISLES', has: (f) => f.home === 'isle' || f.home === 'rare' },
  { name: 'COURTS', has: (f) => f.home === 'court' && !f.legend }, { name: 'LEGENDS', has: (f) => f.home === 'spirit' || !!f.legend },
];
const BOOK = PAGES.flatMap((p) => FISH.filter(p.has));
let picked = BOOK[0].id;
export function fishBookWheel(dir: number): void { const i = BOOK.findIndex((f) => f.id === picked); picked = BOOK[Phaser.Math.Clamp(i + dir, 0, BOOK.length - 1)].id; }

const HOME: Record<FishDef['home'], string> = { any: 'COMMON', ocean: 'SEA', isle: 'ISLE', rare: 'RARE', court: 'COURT', spirit: 'SPIRIT' };

/** Its outline only, without what a Legend wears or a spirit's glow. */
const pencil = (f: FishDef, color: number, fin: number): FishDef => ({ ...f, color, fin, home: 'any', legend: undefined });
/** Where to go for one, a line for each way. */
function waters(f: FishDef): string[] {
  if (f.home === 'spirit') return ['Any water, for Night bait or in a pale shoal.', `By itself: ${needText('spirit')}, and oftenest in Lantern Lake.`];
  if (f.legend) { const w = getFishery(f.water!); return [`${w?.name}, and nowhere else. There is one.`, `${needText('legend')}, and a fish landed in the Arcane font first.`, `It is certain to show itself by the ${LEGEND_SURE}th catch there: ${SK().dry[`legend:${f.water}`] ?? 0} so far.`]; }
  if (f.home === 'any') return ['Every water there is but lava, and the Hub\'s pool.'];
  if (f.home === 'court') return [`${getFishery(f.water!)?.name}, and nowhere else${f.water && rulesOf(f.water).length ? `. ${RULES[rulesOf(f.water)[0]].text}` : '.'}`, ...(wildness(f) >= 1 ? ['It will not be landed without a fight.'] : [])];
  if (f.home === 'ocean') return [`Off any port: ${FISHERIES.filter((w) => w.ocean).slice(0, 3).map((w) => w.name).join(', ')} and seven more.`, 'In the Hub\'s pool while any isle\'s Sea Potion is in it.'];
  return [`${ISLE_NAMES[f.isle!]}: ${FISHERIES.filter((w) => w.isle === f.isle).map((w) => w.name).join(', ')}.`, `In the Hub's pool with a ${bottleName(bottleKey(['sea'], 'b', f.isle))} in it.`];
}
/** Out of a hundred bites in its best water, with a plain rod and nothing drunk. */
function odds(f: FishDef): number { if (f.weight <= 0 || f.home === 'spirit') return 0; const pool = fishIn(f.isle ?? 'fire', f.home === 'ocean', f.water); return (f.weight / pool.reduce((n, x) => n + x.weight, 0)) * 100; }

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

  const page = PAGES.find((p) => p.has(FISH.find((f) => f.id === picked)!))!, list = FISH.filter(page.has), tabW = (spine - L - 24) / PAGES.length;
  PAGES.forEach((p, i) => {
    const tx = L + 12 + i * tabW, on = p === page, of = FISH.filter(p.has);
    g.fillStyle(on ? 0x2a6a9a : 0xb8a480, on ? 0.95 : 0.35); g.fillRoundedRect(tx, top + 36, tabW - 5, 23, 6);
    bagText(h, tx + (tabW - 5) / 2, top + 47, `${p.name}  ${of.filter((f) => log[f.id]).length}/${of.length}`, 10, on ? '#ffffff' : ink, { ox: 0.5, oy: 0.5, display: true });
    bagHit(h, tx, top + 36, tabW - 5, 23, () => { picked = of[0].id; Sfx.play('ui-click'); h.render(); });
  });
  const cols = list.length > 20 ? 5 : 4, cw = (spine - L - 24) / cols, rh = (ph - 74) / Math.ceil(list.length / cols);
  list.forEach((f, i) => {
    const e = log[f.id], cx = L + 12 + (i % cols) * cw, cy = top + 66 + Math.floor(i / cols) * rh, mine = f.id === picked;
    if (mine) { g.fillStyle(0x4a9ad8, 0.2); g.fillRoundedRect(cx + 1, cy + 1, cw - 3, rh - 3, 6); g.lineStyle(2, 0x2a6a9a, 0.9); g.strokeRoundedRect(cx + 1, cy + 1, cw - 3, rh - 3, 6); }
    else { g.lineStyle(1, 0xb8a480, 0.55); g.strokeRoundedRect(cx + 1, cy + 1, cw - 3, rh - 3, 6); }
    drawFish(g, e ? f : pencil(f, 0xc8b898, 0xb8a480), cx + cw / 2, cy + rh * 0.42, Math.min(f.legend ? 22 : 27, rh * 0.32));
    bagText(h, cx + cw / 2, cy + rh - 13, e ? f.name : f.home === 'any' || f.home === 'ocean' ? HOME[f.home].toLowerCase() : f.home === 'spirit' ? 'spirit' : f.home === 'court' ? getFishery(f.water!)?.name ?? '' : `${ISLE_NAMES[f.isle!]}`, e ? (f.name.length > 16 ? 8 : 10) : 9, e ? ink : faint, { ox: 0.5, oy: 0.5 });
    const best = e ? bestGrade(f.id) : 0; for (let k = 0; k < best; k++) star(g, cx + cw - 12 - k * 11, cy + 11, 5.4, GRADES[best].color === 0xd8e4f0 ? 0x8fa4b8 : mix(GRADES[best].color, 0x5a3a10, 0.15));
    if (f.home === 'rare' || (f.wild === 1 && !f.legend)) { g.fillStyle(0xd8a030, 1); g.fillCircle(cx + 10, cy + 10, 3.4); }
    bagHit(h, cx, cy, cw - 2, rh - 2, () => { picked = f.id; Sfx.play('ui-click'); h.render(); });
  });

  // The right-hand page: the one picked.
  const f = FISH.find((o) => o.id === picked)!, e = log[f.id], px = spine + 22, tw = L + pw - px - 18, mid = px + tw / 2;
  g.fillStyle(mix(0x9ad0e8, paper, 0.35), 1); g.fillRoundedRect(px, top + 16, tw, 118, 8);
  for (let i = 0; i < 5; i++) { g.lineStyle(1.4, 0xffffff, 0.45); g.lineBetween(px + 16 + i * 14, top + 34 + i * 20, px + tw - 60 + i * 9, top + 34 + i * 20); }
  g.lineStyle(1.5, 0x5a4a30, 0.7); g.strokeRoundedRect(px, top + 16, tw, 118, 8);
  drawFish(g, e ? f : pencil(f, 0x8aa4b0, 0x7a94a0), mid, top + (f.legend ? 86 : 75), f.legend ? 40 : 54);
  let ty = top + 146;
  const say = (s: string, size: number, color: string, o: { display?: boolean } = {}): void => { ty += bagText(h, px, ty, s, size, color, { wrap: tw, ...o }).height + 5; };
  say(e ? f.name : 'Not caught yet', 20, ink, { display: true });
  say(e ? `“${f.flavor}”` : `A ${HOME[f.home].toLowerCase()} fish, ${f.size[0]}–${f.size[1]} cm.`, 12, faint);
  if (e) say(`Caught ${e.count}. Best ${e.best} cm, of ${f.size[0]}–${f.size[1]}.${bestGrade(f.id) ? ` Finest: ${GRADES[bestGrade(f.id)].name}.` : ''}`, 13, ink);
  if (e && !f.legend && topGrade() >= 3) say(`Gold for certain within ${untilSure(f.id, 3)}${topGrade() >= 4 ? `, Diamond within ${untilSure(f.id, 4)}` : ''}.`, 12, '#8a5a10');
  if (SK().freed[f.id]) say(`One let go at ${SK().freed[f.id]} cm is growing.`, 12, '#2a6a9a');
  ty += 6;
  say(e ? 'WHERE IT LIVES' : 'WHERE TO LOOK', 11, '#2a6a9a', { display: true });
  for (const s of waters(f)) say(s, 12, ink);
  ty += 4;
  const n = odds(f);
  if (n) say(`About ${n < 1.5 ? n.toFixed(1) : Math.round(n)} bites in 100.${f.home === 'rare' ? ' Angler Potions and a Sea Potion help a great deal.' : ''}`, 12, ink);
  say(`Fight  ${'●'.repeat(f.fight)}${'○'.repeat(5 - f.fight)}`, 12, ink);
  // The bottles that would bring it to the Hub, if any are in the bag.
  const key = f.isle ? bottleKey(['sea'], 'b', f.isle) : '';
  if (key && countOf(key)) { drawBottle(g, key, px + 14, top + ph - 26, 15); bagText(h, px + 36, top + ph - 34, `You have ${countOf(key)}. Pour it at the pool.`, 12, '#2a6a9a', { display: true }); }
  if (!Save.hasActive()) bagText(h, mid, top + ph - 26, 'Fish are kept in a Ten Isles campaign. Start one to fill this in.', 11, T.bad, { ox: 0.5, oy: 0.5, wrap: tw });
}
