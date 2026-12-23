import { mixC, stroke, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, type Job, type Paint, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_DELIVERED, T_DONE, T_GROUND, T_LIVE, T_WAIT, type Pt, type Rect } from '../../JourneyTypes';
import { post, rope, spray } from '../kit';
import { WARN, gustAngle, gustK, inLee, puffs, untilGust } from './wind';

const KITE = isleHusk('air', 'kite'), BOOTS = isleHusk('air', 'boots'), WARDEN = isleHusk('air', 'warden');

// ── 7. The banned book ───────────────────────────────────────────────

const FIRE: Pt = { x: 600, y: 404 }, BOOK: Pt = { x: 600, y: 572 }, GRIP: Pt = { x: 540, y: 578 }, PAGES = 8;
/** The story, a page at a time. */
const TALE = [
  '"Once there was a boy who was told the sky was for other people."',
  '"So he borrowed a bean. He did ask. Nobody was in."',
  '"The bean went up. The boy went up after it, to see where it was going."',
  '"There was a giant at the top. Nobody had visited in nine hundred years. He had made soup."',
  '"There was a dragon too. The King had told it that it was wicked."',
  '"Has anybody ever ASKED you?" said the boy. And nobody ever had.',
  '"So the dragon came down for soup. It burned the bread. Everyone said they liked it that way."',
  '"And the sky was for everybody after that. THE END." …That is it? THAT is what they burned?',
];
const pageV = (i: number): number => 8 + i * 3;
/** v: [pages read, book held shut (s), this page read 0–1, the dragon: 0 none / 1 cross / 2 ours, its target: x, y, seconds (−1 none), last torn out, then every page: speed each way, seconds until it blows back in]. th: the pages. WAIT burnt, LIVE loose, DELIVERED in the book. */
export const story: Script = {
  name: 'put a burned story back in order and read it',
  crew: 2,
  begin: (h) => { h.v.push(h.party === 1 ? 2 : 0, 0, 0, 0, 0, 0, -1, 0); for (let i = 0; i < PAGES; i++) { const a = i * 2.4 + 0.6; h.v.push(Math.cos(a * 3) * 40, Math.sin(a * 3) * 34, 0); h.th.push(i < h.v[0] ? [BOOK.x, BOOK.y, T_DELIVERED, 0] : [600 + Math.cos(a) * (230 + (i % 3) * 110), 400 + Math.sin(a) * (170 + (i % 2) * 70), T_LIVE, 0]); } h.tally(h.v[0], PAGES); },
  tick: (h) => {
    const v = h.v, k = gustK(h), a = gustAngle(h);
    v[1] = Math.max(0, v[1] - h.dt);
    h.th.forEach((q, i) => {
      const s = pageV(i);
      if (q[2] === T_WAIT) { v[s + 2] -= h.dt; if (v[s + 2] <= 0) { h.th[i] = [h.rnd() < 0.5 ? 90 : 1110, 170 + h.rnd() * 420, T_LIVE, 0]; v[s] = (600 - h.th[i][0]) * 0.14; v[s + 1] = 0; } return; }
      if (q[2] === T_GROUND) { q[2] = T_LIVE; return; }
      if (q[2] !== T_LIVE) return;
      // A page goes where it likes, and then where the wind likes.
      v[s] += (Math.sin(h.age * 0.9 + i * 2.1) * 52 - v[s]) * h.dt * 0.8 + Math.cos(a) * k * 330 * h.dt; v[s + 1] += (Math.cos(h.age * 0.7 + i * 1.7) * 40 - v[s + 1]) * h.dt * 0.8 + Math.sin(a) * k * 330 * h.dt;
      q[0] += v[s] * h.dt; q[1] += v[s + 1] * h.dt;
      if (q[0] < 80 || q[0] > 1120) { v[s] *= -0.6; q[0] = Math.max(80, Math.min(1120, q[0])); } if (q[1] < 130 || q[1] > 650) { v[s + 1] *= -0.6; q[1] = Math.max(130, Math.min(650, q[1])); }
      if (!h.nav.reachable(q[0], q[1])) { const n = h.nav.nearest(q[0], q[1]); q[0] += (n.x - q[0]) * Math.min(1, h.dt * 5); q[1] += (n.y - q[1]) * Math.min(1, h.dt * 5); }
      const d = Math.hypot(q[0] - FIRE.x, q[1] - FIRE.y); if (d < 100 && d > 60) { v[s] += ((q[0] - FIRE.x) / d) * 70 * h.dt; v[s + 1] += ((q[1] - FIRE.y) / d) * 70 * h.dt; }
      if (d < 56) { h.fx('burn', q[0], q[1]); h.sfx('flame-burst', 0.4); q[2] = T_WAIT; v[s + 2] = 3; if (i === v[0]) h.say('Page in the fire! There will be another copy. There is always another copy.'); }
    });
    // An open book in a gale.
    if (k > 0.5 && v[1] <= 0 && v[0] > (h.party === 1 ? 2 : 0) && !v[7]) { const i = v[0] - 1, s = pageV(i); v[0]--; v[2] = 0; v[7] = 1; h.th[i] = [BOOK.x, BOOK.y - 30, T_LIVE, 0]; v[s] = Math.cos(a) * 190; v[s + 1] = Math.sin(a) * 150 - 40; h.tally(v[0], PAGES); h.sfx('slash', 0.6); h.fx('tear', BOOK.x, BOOK.y - 20); h.say('Nobody was holding the book! The last page has torn out!'); }
    if (k <= 0) v[7] = 0;
    // Every hand full of later pages and the next one loose: the last of them has to go, or nobody can ever catch it.
    const got = h.people.map((p) => h.carrying(p.id));
    if (v[0] < PAGES && got.length && got.every((c) => c > v[0])) { const i = Math.max(...got); h.drop(i); v[pageV(i)] = 60; v[pageV(i) + 1] = -90; h.sfx('ui-page', 0.7); h.say(`Page ${v[0] + 1} goes first, and somebody needs a free hand to catch it!`); }
    // The dragon does not know whose side it is on until page six.
    if (v[3]) {
      v[6] -= h.dt;
      if (v[6] <= 0 && v[6] + h.dt > 0) { h.blast(v[4], v[5], v[3] === 2 ? 108 : 82, 0xff9a4a, v[3] === 2 ? 0 : 26, v[3] === 2 ? 420 : 160); h.sfx('flame-burst', 0.9); }
      if (v[6] < (v[3] === 2 ? -1.1 : -2.6)) { const near = v[3] === 2 ? h.husks[Math.floor(h.rnd() * h.husks.length)] : h.people[Math.floor(h.rnd() * h.people.length)]; if (near) { v[4] = near.x; v[5] = near.y; v[6] = 1.6; h.sfx('fire-blast', 0.3); } }
    }
    h.progress((v[0] + v[2]) / PAGES);
  },
  focus: (v, who, see) => {
    const c = v.carrying(who), next = v.v[0];
    if (c === next) see(20, BOOK.x, BOOK.y, `Read page ${next + 1} aloud`, v.v[2], 76); else if (c >= 0) see(22, BOOK.x, BOOK.y, `Not yet. Page ${next + 1} goes first`, 0, 76);
    if (c < 0) v.th.forEach((q, i) => { if (q[2] === T_LIVE) see(i, q[0], q[1], i <= next + 1 ? `Catch page ${i + 1}` : `Page ${i + 1}: too soon, it will bite`, 0, 62); });
    see(21, GRIP.x, GRIP.y, 'Hold the book open', 0, 46);
  },
  use: (h, key, p) => {
    const v = h.v, c = h.carrying(p.id);
    if (key === 21) { v[1] = h.party === 1 ? 8 : 0.4; return; }
    if (key === 20) {
      if (c !== v[0]) return; if (v[2] === 0) h.sfx('ui-page', 0.8);
      v[2] += (h.dt / 2.5) * p.rate; if (v[2] < 1) return;
      const i = v[0]; v[2] = 0; v[0]++; h.th[c] = [BOOK.x, BOOK.y, T_DELIVERED, 0]; h.tally(v[0], PAGES); h.say(TALE[i], 'The story'); h.sfx('spellbook', 0.6); h.shards(1); h.fx('read', BOOK.x, BOOK.y - 30, i);
      if (i === 4) { v[3] = 1; v[6] = -0.6; h.sfx('roar', 0.7); h.summon(BOOTS); h.summon(null); } else if (i === 5) { v[3] = 2; v[6] = -0.5; h.sfx('holy-chord', 0.7); }
      if (v[0] >= PAGES) h.done(); return;
    }
    if (key >= 20 || c >= 0 || h.th[key][2] !== T_LIVE || !(p.tap || p.bot)) return;
    if (key <= v[0] + 1) { h.take(key, p.id); h.sfx('ui-equip', 0.6); return; }
    if (!p.tap) return; h.hurt(p.id, 8); h.sfx('slash', 0.5); const s = pageV(key); v[s] = (h.rnd() - 0.5) * 420; v[s + 1] = -200; h.fx('tear', p.x, p.y);
  },
  jobs: (h, p) => {
    const v = h.v, c = h.carrying(p.id), out: Job[] = [], held = h.people.some((q) => q.id !== p.id && q.hold && dist(q, GRIP) < 46), s = untilGust(h), grip: Job = { key: 'grip', ...GRIP, work: true, near: 22 };
    if (h.party === 1) { if (s < 4.5 && v[1] < 3.8 + Math.max(0, s) * 0.6 && (dist(p, GRIP) < 330 || s < 3)) return [grip]; } else if (s < 4 && !held && c < 0 && v[0] > 0) out.push(grip);
    if (c >= 0) return [c === v[0] ? { key: 'read', x: BOOK.x + 26, y: BOOK.y + 24, work: true, near: 34 } : { key: 'wait', x: BOOK.x + 76, y: BOOK.y + 34, near: 30 }];
    // The one after next is only worth holding while somebody else can still go for the next.
    const spare = h.th[v[0]]?.[2] === T_CARRIED || h.people.some((q) => q.id !== p.id && h.carrying(q.id) < 0);
    for (const i of spare ? [v[0], v[0] + 1] : [v[0]]) if (h.th[i]?.[2] === T_LIVE) { const q = h.th[i], z = pageV(i), l = Math.min(0.6, dist(p, { x: q[0], y: q[1] }) / 260), n = h.nav.nearest(q[0] + v[z] * l, q[1] + v[z + 1] * l); out.push({ key: `page${i}`, x: n.x, y: n.y, work: true, near: 40 }); }
    return out;
  },
  drift: (v, _x, _y, who) => { const p = who >= 0 ? v.whereIs(who) : null, k = gustK(v); if (!p || !k || dist(p, GRIP) > 46 || inLee(v, p.x, p.y)) return null; const a = gustAngle(v); return { x: -Math.cos(a) * k * 105, y: -Math.sin(a) * k * 105 }; },
  danger: (v, x, y) => v.v[3] === 1 && v.v[6] > 0 && Math.hypot(x - v.v[4], y - v.v[5]) < 98,
  goal: (v) => { const c = v.carrying(v.mySlot), s = untilGust(v); return s < WARN && v.v[1] <= 0 && v.v[0] > 0 ? 'GUST! Somebody hold the book!' : c >= 0 && c === v.v[0] ? 'To the lectern. Read it out loud!' : v.v[0] < PAGES ? `Catch page ${v.v[0] + 1}. Keep it out of the fire` : null; },
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow, bar } = p, next = v.v[0], { x, y } = BOOK;
    // What the censors lit.
    for (let i = 0; i < 9; i++) { const a = i * 0.7, fx = FIRE.x + Math.cos(a) * 26, fy = FIRE.y + 4 + Math.sin(a) * 13, h = 42 + Math.sin(t * 9 + i * 2) * 13; for (const [q, c] of [[1, 0xd8401a], [0.68, 0xff8a2a], [0.36, 0xffe87a]] as const) { hi.fillStyle(c, 0.9); hi.fillTriangle(fx - 14 * q, fy, fx + 14 * q, fy, fx + Math.sin(t * 7 + i) * 8, fy - h * q); hi.fillEllipse(fx, fy, 28 * q, 13 * q); } } for (let i = 0; i < 12; i++) { const u = (t * 0.4 + i / 12) % 1; air.fillStyle(0xffb04a, 1 - u); air.fillCircle(FIRE.x + Math.sin(i * 7 + t) * 34, FIRE.y - 20 - u * 150, 2.6); }
    // The lectern, and a book as long as your arm.
    g.fillStyle(0x100a14, 0.45); g.fillEllipse(x, y + 26, 118, 32); g.fillStyle(0x140e0a, 1); g.fillRoundedRect(x - 16, y - 8, 32, 36, 4); g.fillStyle(0x7a4a28, 1); g.fillRoundedRect(x - 12, y - 6, 24, 32, 3); g.fillStyle(0x140e0a, 1); g.fillEllipse(x, y + 26, 62, 18); g.fillStyle(0x9a6238, 1); g.fillEllipse(x, y + 24, 54, 13);
    const flap = v.v[1] > 0 ? 0 : gustK(v) + (untilGust(v) < WARN ? 0.25 : 0), lift = Math.sin(t * 22) * 10 * flap;
    g.fillStyle(0x140e18, 1); g.fillRoundedRect(x - 58, y - 46, 116, 52, 6); g.fillStyle(0x8a2a3a, 1); g.fillRoundedRect(x - 55, y - 43, 110, 46, 5); for (const s of [-1, 1]) { g.fillStyle(0xd8ccb0, 1); g.fillRoundedRect(x + (s < 0 ? -51 : 2), y - 41, 49, 40, 3); g.fillStyle(0xfcf6e4, 1); g.fillRoundedRect(x + (s < 0 ? -50 : 2), y - 43, 48, 39, 3); } g.fillStyle(0xa89878, 0.6); g.fillRect(x - 3, y - 43, 6, 39);
    if (next > 0) picture(g, x - 26, y - 24, 1, next - 1, t); if (next > 1) for (let i = 0; i < 5; i++) { g.fillStyle(0x6a5a5a, 0.7); g.fillRect(x + 8, y - 37 + i * 6, 34 - (i * 7) % 13, 2); }
    if (flap) { hi.fillStyle(0xfcf6e4, 1); hi.fillTriangle(x, y - 42, x, y - 6, x + 38, y - 50 + lift); hi.lineStyle(2, 0x140e18, 1); hi.strokeTriangle(x, y - 42, x, y - 6, x + 38, y - 50 + lift); }
    for (let i = 0; i < PAGES; i++) { const px = x - 42 + i * 12, on = i < next; g.fillStyle(0x140e18, 1); g.fillCircle(px, y + 40, 5); g.fillStyle(on ? 0xffd45a : 0x5a4a5a, 1); g.fillCircle(px, y + 40, 3.4); }
    const held = v.v[1] > 0, soon = untilGust(v) < WARN; g.lineStyle(2.5, held ? 0x8affb0 : 0xfff4dc, 0.7); g.strokeEllipse(GRIP.x - 8, GRIP.y + 6, 46, 24); if (held) { hi.fillStyle(0x140e18, 1); hi.fillRoundedRect(x - 60, y - 34, 16, 13, 6); hi.fillStyle(0xf0c8a0, 1); hi.fillRoundedRect(x - 58, y - 32, 12, 9, 4); } else if (soon && next > 0) { ring(GRIP.x - 8, GRIP.y + 4, 34, 0xff9a5a); arrow(GRIP.x - 18, GRIP.y - 52 + Math.sin(t * 7) * 6, Math.PI / 2, 0xff9a5a); }
    if (v.v[2] > 0) bar(x, y - 66, 84, v.v[2], 0xffd45a);
    const c = v.carrying(v.mySlot); if (c >= 0 && c === next) { ring(x + 10, y + 16, 56, 0xffd45a); arrow(x + 10, y - 84 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd45a); }
    v.th.forEach((q, i) => {
      if (q[2] !== T_LIVE && q[2] !== T_CARRIED) return;
      const up = q[2] === T_CARRIED, l = up ? air : hi, a = up ? 0 : Math.sin(t * 2.6 + i) * 0.3, bob = up ? 54 : 16 + Math.sin(t * 3 + i * 2) * 7, py = q[1] - bob, ok = i <= next + 1, w = 19, h = 25;
      if (!up) { g.fillStyle(0x100a14, 0.3); g.fillEllipse(q[0], q[1] + 8, 40, 14); if (i === next) { ring(q[0], q[1] + 4, 40, 0xffd45a); arrow(q[0], py - 48 + Math.sin(t * 6) * 6, Math.PI / 2, 0xffd45a); } }
      const P = (dx: number, dy: number): Pt => ({ x: q[0] + dx * Math.cos(a) - dy * Math.sin(a), y: py + dx * Math.sin(a) + dy * Math.cos(a) }), quad = (s: number, col: number, al: number): void => { const A = [P(-w * s, -h * s), P(w * s, -h * s + Math.sin(t * 7 + i) * 3), P(w * s, h * s), P(-w * s, h * s + Math.sin(t * 6 + i) * 3)]; l.fillStyle(col, al); l.beginPath(); l.moveTo(A[0].x, A[0].y); for (const z of A) l.lineTo(z.x, z.y); l.closePath(); l.fillPath(); };
      quad(1.14, 0x140e18, ok ? 1 : 0.65); quad(1, ok ? 0xfff8e4 : 0xb8b0a8, ok ? 1 : 0.8); picture(l, q[0], py + 6, 0.8, i, t);
      p.text(`pg${i}`, q[0] - 9, py - 15, String(i + 1), 15, ok ? '#7a1a2a' : '#6a6060'); 
    });
    if (v.v[3]) { const o = t * 0.55, mad = v.v[3] === 1, aim = v.v[6] > 0, dx = 600 + Math.cos(o) * 330, dy = 230 + Math.sin(o * 2) * 70; if (aim) { const tx = v.v[4], ty = v.v[5], k = clamp01(1 - v.v[6] / 1.6); g.fillStyle(mad ? 0xff5a3a : 0xffc85a, 0.18 + 0.16 * k); g.fillEllipse(tx, ty, 170, 128); ring(tx, ty, 84, mad ? 0xff5a3a : 0xffc85a); for (let i = 0; i < 6; i++) { const u = (t * 1.8 + i / 6) % 1; air.fillStyle(0xff9a4a, 0.75 * k); air.fillCircle(dx + (tx - dx) * u, dy + (ty - dy) * u, 5 + u * 9); } } paperDragon(air, dx, dy, t, Math.cos(o + Math.PI / 2) < 0 ? -1 : 1, mad); }
  },
  onFx: (kind, [x, y, i]) => ({ ms: kind === 'read' ? 1300 : 560, paint: ({ hi, air, t }, k) => { if (kind === 'read') { for (let n = 0; n < 10; n++) { const a = n * 0.63 + k * 2; air.fillStyle(n % 2 ? 0xffd45a : 0xffffff, 1 - k); air.fillCircle(x + Math.cos(a) * 80 * k, y - 60 * k + Math.sin(a) * 40 * k, 5 * (1 - k)); } air.fillStyle(0xfff8e4, 0.85 * (1 - k)); air.fillCircle(x, y - 40 - k * 34, 30); picture(air, x, y - 40 - k * 34, 1.2, i, t); } else spray(hi, x, y, k, kind === 'burn' ? 60 : 46, 10, kind === 'burn' ? 0xffa04a : 0xfff4dc); } }),
};
/** What is on each page. Drawn as if by somebody with one pencil and a lot of feeling. */
function picture(g: G, x: number, y: number, s: number, i: number, t: number): void {
  const L = (a: number, b: number, c: number, d: number, col: number, w = 2.4): void => { g.lineStyle(w * s, col, 1); g.lineBetween(x + a * s, y + b * s, x + c * s, y + d * s); }, C = (a: number, b: number, r: number, col: number): void => { g.fillStyle(col, 1); g.fillCircle(x + a * s, y + b * s, r * s); };
  if (i === 0) { C(0, 4, 7, 0xe8a878); C(-3, 3, 1.3, 0x1a1218); C(3, 3, 1.3, 0x1a1218); L(-8, -1, 8, -1, 0x3a7ac8, 4); } else if (i === 1) { g.fillStyle(0x3a8a4a, 1); g.fillEllipse(x, y + 2 * s, 11 * s, 16 * s); C(-2, -1, 2, 0xa8e8a0); } else if (i === 2) { for (let n = 0; n < 5; n++) { L(Math.sin(n) * 4, 12 - n * 5, Math.sin(n + 1) * 4, 7 - n * 5, 0x3a8a4a, 3); C(Math.sin(n) * 4 + (n % 2 ? 5 : -5), 9 - n * 5, 2.6, 0x5ab85a); } } else if (i === 3) { C(0, 2, 10, 0xd8a070); C(-4, 0, 1.8, 0x1a1218); C(4, 0, 1.8, 0x1a1218); L(-4, 6, 4, 6, 0x6a2a1a); L(-11, 13, 11, 13, 0x5a6a8a, 4); } else if (i === 4) { C(1, 2, 8, 0xc8402a); g.fillStyle(0xc8402a, 1); g.fillTriangle(x - 6 * s, y - 4 * s, x - 2 * s, y - 13 * s, x + 2 * s, y - 5 * s); g.fillTriangle(x + 2 * s, y - 5 * s, x + 7 * s, y - 13 * s, x + 8 * s, y - 2 * s); C(4, 0, 1.7, 0xffffff); L(-13, 9, -6, 6, 0xc8402a, 3.4); } else if (i === 5) { C(-6, 5, 5, 0xe8a878); C(6, 1, 7, 0xc8402a); C(4, 0, 1.4, 0xffffff); L(-2, 3, 0, 2, 0x1a1218); } else if (i === 6) { g.fillStyle(0x5a6a8a, 1); g.slice(x, y + 3 * s, 10 * s, 0, Math.PI); g.fillPath(); for (let n = -1; n < 2; n++) L(n * 5, -1, n * 5 + Math.sin(t * 3 + n) * 3, -9, 0xa8a0b0, 2); } else { C(0, 5, 6, 0xffd45a); for (let n = 0; n < 7; n++) L(Math.cos(n * 0.9) * 8, 5 + Math.sin(n * 0.9) * 8, Math.cos(n * 0.9) * 12, 5 + Math.sin(n * 0.9) * 12, 0xffa83a); }
}
/** Folded out of page five: paper, creases, and a very small amount of string. */
function paperDragon(g: G, x: number, y: number, t: number, s: number, mad: boolean): void {
  const c = mad ? 0xe8543a : 0x4ab88a, d = mixC(c, 0x000000, 0.35), l = mixC(c, 0xffffff, 0.4), f = Math.sin(t * 6) * 26, T = (a: Pt, b: Pt, e: Pt, col: number): void => { g.fillStyle(0x140e18, 1); g.lineStyle(4, 0x140e18, 1); g.strokeTriangle(x + s * a.x, y + a.y, x + s * b.x, y + b.y, x + s * e.x, y + e.y); g.fillStyle(col, 1); g.fillTriangle(x + s * a.x, y + a.y, x + s * b.x, y + b.y, x + s * e.x, y + e.y); };
  T({ x: -6, y: -8 }, { x: -58, y: -52 + f }, { x: 26, y: -10 }, d);
  for (let i = 5; i > 0; i--) { const q = Math.sin(t * 4 - i * 0.7) * 7; T({ x: -22 - i * 16, y: q - 9 + i }, { x: -22 - i * 16, y: q + 9 - i }, { x: -44 - i * 16, y: Math.sin(t * 4 - (i + 1) * 0.7) * 7 }, i % 2 ? c : l); }
  g.fillStyle(0x140e18, 1); g.fillCircle(x, y, 28); g.fillStyle(c, 1); g.fillCircle(x, y, 25); g.fillStyle(l, 1); g.fillTriangle(x - 22, y - 8, x + 22, y - 8, x, y - 24); g.fillStyle(d, 0.6); g.fillTriangle(x - 18, y + 12, x + 18, y + 12, x, y + 25);
  const hx = x + s * 38, hy = y - 14 + Math.sin(t * 3) * 4; g.fillStyle(0x140e18, 1); g.fillCircle(hx, hy, 20); g.fillStyle(c, 1); g.fillCircle(hx, hy, 17); T({ x: 50, y: hy - y - 6 }, { x: 50, y: hy - y + 9 }, { x: 74, y: hy - y + 3 }, l); T({ x: 28, y: hy - y - 14 }, { x: 36, y: hy - y - 17 }, { x: 20, y: hy - y - 34 }, 0xfff4dc);
  g.fillStyle(0xffffff, 1); g.fillCircle(hx + s * 4, hy - 4, 7); g.fillStyle(0x140e18, 1); g.fillCircle(hx + s * 6, hy - 4, 3.4); if (mad) { g.lineStyle(4, 0x140e18, 1); g.lineBetween(hx - s * 4, hy - 14, hx + s * 12, hy - 8); } else { g.lineStyle(2.5, 0x140e18, 1); g.beginPath(); g.arc(hx + s * 12, hy + 4, 6, 0.2, Math.PI - 0.2); g.strokePath(); }
  T({ x: -14, y: -4 }, { x: 18, y: -6 }, { x: -34, y: -66 - f }, l); T({ x: -14, y: -4 }, { x: -34, y: -66 - f }, { x: -52, y: -26 - f * 0.6 }, c);
}

// ── 8. The Squall Warden ─────────────────────────────────────────────

const POSTS: Pt[] = [{ x: 470, y: 270 }, { x: 770, y: 300 }, { x: 440, y: 560 }, { x: 800, y: 540 }], THROW = 235, HOLDS = 9;
const bossOf = (v: View): View['husks'][number] | undefined => v.husks.find((k) => k.variant.id === WARDEN);
/** v: [his health 0–1, on the ground (s), four lines: seconds left on him (0 = on its post), four posts: winding back (s), four throws 0–1, he has turned up]. */
export const squall: Script = {
  name: 'hook the Squall Warden and haul him down',
  crew: 2,
  begin: (h) => { h.v.push(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); h.summon(WARDEN, 650, 420, 2200); h.sfx('boss-intro', 0.9); },
  tick: (h) => {
    const v = h.v, boss = bossOf(h);
    if (boss) v[14] = 1; else if (v[14]) { h.progress(1); h.done(); return; } else return;
    v[0] = Math.max(0.001, boss.hp / boss.maxHp); h.progress(v[0]); const was = v[1]; v[1] = Math.max(0, v[1] - h.dt);
    let on = 0;
    for (let i = 0; i < 4; i++) {
      v[6 + i] = Math.max(0, v[6 + i] - h.dt);
      if (v[2 + i] > 0) {
        const kept = h.people.some((p) => p.hold && dist(p, POSTS[i]) < 62);
        v[2 + i] = kept ? Math.min(HOLDS, v[2 + i] + h.dt * 0.4) : v[2 + i] - h.dt * (gustK(h) > 0.4 ? 1.8 : 1);
        if (v[2 + i] <= 0) { v[2 + i] = 0; v[6 + i] = 2; h.sfx('snap-back', 0.7); h.fx('snap', POSTS[i].x, POSTS[i].y, boss.x, boss.y - 30); } else on++;
      }
      if (!h.people.some((p) => p.hold && dist(p, POSTS[i]) < 62)) v[10 + i] = Math.max(0, v[10 + i] - h.dt);
    }
    if (v[1] <= 0 && on >= (h.party === 1 ? 1 : 2)) { v[1] = 6.5; boss.takeForeignDamage(boss.maxHp * 0.09); h.sfx('quake', 1); h.fx('thud', boss.x, boss.y + 20); h.shards(2); h.say('He is DOWN! His feet are on the floor! Everybody, everything!'); }
    if (was > 0 && v[1] <= 0) { // Up again, and it comes off him in a ring.
      for (let i = 0; i < 4; i++) if (v[2 + i] > 0) { v[2 + i] = 0; v[6 + i] = 2.4; h.fx('snap', POSTS[i].x, POSTS[i].y, boss.x, boss.y - 30); }
      h.sfx('gust', 1); h.fx('burst', boss.x, boss.y); for (const p of h.people) { const d = Math.hypot(p.x - boss.x, p.y - boss.y) || 1; if (d < 210) h.shove(p.id, ((p.x - boss.x) / d) * 560, ((p.y - boss.y) / d) * 560); }
    }
  },
  focus: (v, _who, see) => { const b = bossOf(v); POSTS.forEach((q, i) => { if (v.v[2 + i] > 0) see(10 + i, q.x, q.y, 'Hang on to the line', v.v[2 + i] / HOLDS, 64); else if (v.v[6 + i] <= 0 && b) see(i, q.x, q.y, dist(b, q) < THROW ? 'Throw the hook!' : 'He is too far off. Bring him here', v.v[10 + i], 64); }); },
  use: (h, key, p) => {
    if (key >= 10) return; const v = h.v, b = bossOf(h), q = POSTS[key]; if (!b || v[6 + key] > 0 || dist(b, q) > THROW) return;
    v[10 + key] += (h.dt / 0.9) * p.rate; if (v[10 + key] < 1) return;
    v[10 + key] = 0; v[2 + key] = HOLDS; h.sfx('grapple', 0.9); h.fx('hook', q.x, q.y, b.x, b.y - 30);
    if (v[1] <= 0) h.say(h.party === 1 ? 'Got him!' : ['Got him! One more line, quick, the other post!', 'He is on the hook! It will not hold on its own!'][Math.floor(h.rnd() * 2)]);
  },
  jobs: (h, p) => {
    const v = h.v, b = bossOf(h); if (!b || v[1] > 0.4) return [];
    const near = POSTS.map((q, i) => ({ q, i, d: dist(q, b) })).filter((o) => o.d < THROW - 6 && v[2 + o.i] <= 0 && v[6 + o.i] <= 0).sort((x, y) => dist(x.q, p) - dist(y.q, p));
    const out: Job[] = near.map((o): Job => ({ key: `post${o.i}`, x: o.q.x, y: o.q.y + 26, work: true, near: 30 }));
    POSTS.forEach((q, i) => { if (v[2 + i] > 0) out.push({ key: `keep${i}`, x: q.x, y: q.y + 26, work: true, near: 30 }); });
    // Nobody can reach him: go and stand somewhere that will bring him to a hook.
    if (!out.length) { const o = POSTS.map((q, i) => ({ q, i })).filter((z) => v[6 + z.i] <= 0).sort((x, y) => dist(x.q, b) - dist(y.q, b))[0]; if (o) out.push({ key: `lure${o.i}`, x: o.q.x, y: o.q.y + 26, near: 34 }); }
    return out;
  },
  anchor: (h) => { const b = bossOf(h); return b ? { x: b.x, y: b.y, r: 240 } : null; },
  pace: (h, k) => { if (k.variant.id !== WARDEN) return 1; if (h.v[1] > 0) return 0; return h.v.slice(2, 6).some((n) => n > 0) ? 0.3 : 1; },
  goal: (v) => { const n = v.v.slice(2, 6).filter((q) => q > 0).length; return v.v[1] > 0 ? 'He is on the ground. HIT HIM!' : n && v.v[14] ? 'One line is on him. Get another!' : null; },
  paint: (p) => {
    const { g, hi, v, t, ring, arrow, bar } = p, b = bossOf(v), down = v.v[1] > 0;
    POSTS.forEach((q, i) => {
      const on = v.v[2 + i], back = v.v[6 + i], can = !!b && !on && back <= 0 && !down, inR = can && dist(b!, q) < THROW;
      if (can) { g.lineStyle(2, inR ? 0x8affb0 : 0xffffff, inR ? 0.45 : 0.13); g.strokeCircle(q.x, q.y, THROW); }
      post(g, q.x, q.y, 46, 0x7a5632, true); g.fillStyle(0x140e0a, 1); g.fillCircle(q.x, q.y - 24, 14); g.fillStyle(0xc89a4a, 1); g.fillCircle(q.x, q.y - 24, 11); for (let n = 0; n < 3; n++) { g.lineStyle(2, 0x7a5a24, 1); g.strokeCircle(q.x, q.y - 24, 9 - n * 3); }
      const wh = (on || back ? t * 7 : 0) + 0.6; g.lineStyle(4, 0xe8dcc0, 1); g.lineBetween(q.x, q.y - 24, q.x + Math.cos(wh) * 18, q.y - 24 + Math.sin(wh) * 18); g.fillStyle(0xd84a3a, 1); g.fillCircle(q.x + Math.cos(wh) * 18, q.y - 24 + Math.sin(wh) * 18, 4.5);
      if (on > 0 && b) { rope(hi, { x: q.x, y: q.y - 26 }, { x: b.x, y: b.y - 26 }, on < 3 ? 0xff8a6a : 0xf0dca8, 4, 0.97, t * 5); bar(q.x, q.y - 62, 52, on / HOLDS, on < 3 ? 0xff7a5a : 0x8affb0); } else if (back <= 0) hook(hi, q.x - 14, q.y - 6, 1, 0.3);
      if (v.v[10 + i] > 0) { bar(q.x, q.y - 62, 52, v.v[10 + i], 0xffd070); hook(hi, q.x + Math.cos(t * 16) * 30, q.y - 40 + Math.sin(t * 16) * 14, 1.1, t * 16); }
      if (inR) { ring(q.x, q.y + 4, 36, 0x8affb0); arrow(q.x, q.y - 84 + Math.sin(t * 7) * 6, Math.PI / 2, 0x8affb0); }
    });
  },
  onFx: (kind, [x, y, x2, y2]) => (kind === 'hook' ? { ms: 260, paint: ({ hi }, k) => { hook(hi, x + (x2 - x) * k, y - 30 + (y2 - y + 30) * k - Math.sin(k * 3.14) * 40, 1.3, k * 12); } }
    : kind === 'snap' ? { ms: 420, paint: ({ hi }, k) => { const q = 1 - k; stroke(hi, [{ x, y: y - 26 }, { x: x + (x2 - x) * 0.5 * q, y: y + (y2 - y) * 0.5 * q - 60 * k }, { x: x + (x2 - x) * q, y: y + (y2 - y) * q }], 4, 0xf0dca8, q); } }
      : kind === 'burst' || kind === 'call' ? { ms: 700, paint: ({ hi, air }, k) => { for (let i = 0; i < 3; i++) { const q = clamp01(k * 1.3 - i * 0.14); hi.lineStyle(8 * (1 - q), 0xe8f6ff, 1 - q); hi.strokeEllipse(x, y, q * 460, q * 340); } puffs(air, x, y, k, 190, 14, 0xe8f0ff); } }
        : { ms: 620, paint: ({ g, hi }, k) => { spray(hi, x, y, k, 130, 18, 0xc8b898); for (let i = 0; i < 8; i++) { g.lineStyle(4 * (1 - k), 0x1a1814, 1 - k); g.lineBetween(x, y, x + Math.cos(i * 0.8) * 120 * Math.min(1, k * 3), y + Math.sin(i * 0.8) * 80 * Math.min(1, k * 3)); } } }),
};
function hook(g: G, x: number, y: number, s: number, a: number): void { for (const [w, c] of [[8, 0x140e0a], [4.5, 0xc8d0dc]] as const) { g.lineStyle(w * s, c, 1); g.lineBetween(x, y - 10 * s, x, y + 2 * s); for (let i = 0; i < 3; i++) { const q = a + i * 2.1, e = Math.cos(q); g.beginPath(); g.moveTo(x, y + 4 * s); g.lineTo(x + e * 7 * s, y + 9 * s); g.lineTo(x + e * 13 * s, y + 1 * s); g.strokePath(); } } }

// ── 9. The wind-doors ────────────────────────────────────────────────

const HUB: Pt = { x: 600, y: 404 }, ARM = 150, FLAT = 0.78, PAWL: Pt = { x: 600, y: 590 }, SAILS: Pt[] = [{ x: 400, y: 500 }, { x: 800, y: 330 }];
const turnFor = (h: { party: number }): number => (h.party === 1 ? 2.3 : 3.2);
/** Which way round it has to go: the second door was hung by somebody left-handed. */
const way = (v: View): number => (v.v[3] ? -1 : 1);
const armAng = (v: View, i: number): number => v.v[1] + (i * Math.PI) / 2;
const armEnd = (v: View, i: number, r = ARM): Pt => ({ x: HUB.x + Math.cos(armAng(v, i)) * r, y: HUB.y + Math.sin(armAng(v, i)) * r * FLAT });
/** How much of the wind a sail there would catch, in the direction that is wanted: −1 to 1. */
const bite = (v: View, i: number): number => Math.sin(gustAngle(v) - armAng(v, i)) * way(v);
const sailOn = (v: View, i: number): number => [0, 1].find((n) => v.v[5 + n] === i) ?? -1;
/** v: [this door 0–1, the vane's angle, pawl held (s), first door open, how fast it is turning, which arm each sail is on (−1 none)]. th: the two sails. */
export const vane: Script = {
  name: 'set the sails so the gust winds the doors open',
  crew: 3,
  begin: (h) => { h.v.push(0, 0.5, 0, 0, 0, -1, -1); for (const s of SAILS) h.th.push([s.x, s.y, T_GROUND, 0]); h.tally(0, 2); },
  tick: (h) => {
    const v = h.v, k = gustK(h); v[2] = Math.max(0, v[2] - h.dt);
    let push = 0; for (let i = 0; i < 4; i++) if (sailOn(h, i) >= 0) push += bite(h, i);
    const want = k * push * 1.08, held = v[2] > 0; v[4] += (want - v[4]) * Math.min(1, h.dt * 3);
    let w = v[4]; if (held) w = Math.max(0, w); else if (k <= 0.05 && v[0] > 0) w = -0.075;
    if (v[0] <= 0 && w < 0) w = 0;
    v[0] = clamp01(v[0] + (w * h.dt) / turnFor(h)); v[1] += w * way(h) * h.dt;
    if (Math.abs(w) > 0.12 && h.rnd() < h.dt * 3) h.sfx('gear-turn', 0.4);
    for (const n of [0, 1]) if (v[5 + n] >= 0) { const e = armEnd(h, v[5 + n]); h.th[n] = [e.x, e.y, T_DONE, 0]; if (Math.abs(w) > 0.25) h.smite(e.x, e.y, 52, 420 * h.dt); }
    h.progress((v[3] + v[0]) / 2);
    if (v[0] < 1) return;
    h.sfx('quake', 0.8); h.fx('door', v[3] ? 630 : 570, 690); h.shards(2);
    if (v[3]) { h.tally(2, 2); h.done(); return; }
    v[3] = 1; v[0] = 0; v[4] = 0; h.tally(1, 2); h.say('That is the left one. The right one winds the OTHER way. Of course it does. Move the sails across!'); h.summon(BOOTS); h.summon(KITE); h.summon(KITE);
  },
  focus: (v, who, see) => {
    const c = v.carrying(who);
    if (c >= 0) for (let i = 0; i < 4; i++) { if (sailOn(v, i) >= 0) continue; const e = armEnd(v, i), b = bite(v, i); see(10 + i, e.x, e.y, b > 0.3 ? 'Hang the sail (good side)' : b < -0.3 ? 'Hang the sail (it will turn it BACK)' : 'Hang the sail (edge on, no use)', 0, 64); }
    else v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(i, q[0], q[1], 'Shoulder the sail', 0, 62); else if (q[2] === T_DONE && gustK(v) < 0.1) see(i, q[0], q[1], 'Unhook the sail', 0, 60); });
    see(20, PAWL.x, PAWL.y, 'Hold the catch, so it cannot slip back', 0, 62);
  },
  use: (h, key, p) => {
    const v = h.v, c = h.carrying(p.id);
    if (key === 20) { v[2] = h.party === 1 ? 9 : 0.4; return; }
    if (!p.tap) return;
    if (key >= 10) { if (c < 0 || sailOn(h, key - 10) >= 0) return; const e = armEnd(h, key - 10); v[5 + c] = key - 10; h.th[c] = [e.x, e.y, T_DONE, 0]; h.sfx('ui-equip', 0.8); h.fx('hang', e.x, e.y); } else if (c < 0 && (h.th[key][2] === T_GROUND || (h.th[key][2] === T_DONE && gustK(h) < 0.1))) { v[5 + key] = -1; h.take(key, p.id); h.sfx('cloak', 0.5); }
  },
  jobs: (h, p) => {
    const v = h.v, c = h.carrying(p.id), out: Job[] = [], held = h.people.some((q) => q.id !== p.id && q.hold && dist(q, PAWL) < 62), s = untilGust(h);
    const free = [0, 1, 2, 3].map((i) => ({ i, b: bite(h, i) })).filter((o) => sailOn(h, o.i) < 0).sort((x, y) => y.b - x.b);
    const others = h.people.filter((q) => q.id !== p.id && h.carrying(q.id) >= 0).length;
    if (c >= 0) { const o = free[Math.min(others && !p.bot ? 0 : others ? 1 : 0, free.length - 1)]; const e = armEnd(h, o.i, ARM + 22); return [{ key: `hang${o.i}`, ...e, work: true, near: 38 }]; }
    const pawl: Job = { key: 'pawl', x: PAWL.x, y: PAWL.y + 6, work: true, near: 34 };
    if (h.party > 1 && !held && v[0] > 0) out.push(pawl);
    if (s > 1.2) for (const n of [0, 1]) { const at = v[5 + n], q = h.th[n]; if (q[2] === T_GROUND && (free[0]?.b ?? 0) > 0.2) out.push({ key: `sail${n}`, x: q[0], y: q[1], work: true, near: 36 }); else if (at >= 0 && bite(h, at) < 0.25 && free[0] && free[0].b > bite(h, at) + 0.35) { const e = armEnd(h, at, ARM + 22); out.push({ key: `sail${n}`, ...e, work: true, near: 38 }); } }
    if (h.party === 1) { if (v[0] > 0 && v[2] < 1.2 || (dist(p, PAWL) < 60 && v[2] < 8.5)) out.push(pawl); } else if (!held) out.push(pawl);
    return out;
  },
  // It is a sail. You are holding it. It is windy.
  drift: (v, x, y, who) => { const k = gustK(v); if (!k || who < 0) return null; const a = gustAngle(v), p = v.whereIs(who); if (p && dist(p, PAWL) < 58) return inLee(v, x, y) ? null : { x: -Math.cos(a) * k * 105, y: -Math.sin(a) * k * 105 }; return v.carrying(who) >= 0 ? { x: Math.cos(a) * k * 120, y: Math.sin(a) * k * 120 } : null; },
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.86 : 1),
  goal: (v) => { const c = v.carrying(v.mySlot), k = gustK(v), up = [0, 1].filter((n) => v.v[5 + n] >= 0), good = up.reduce((n, i) => n + bite(v, v.v[5 + i]), 0); return c >= 0 ? 'Hang it on a GREEN arm, before the wind comes' : k > 0.2 && good < -0.1 ? 'It is winding BACK! Somebody hold the catch!' : v.v[0] > 0.02 && v.v[2] <= 0 ? 'Hold the catch, it is slipping back' : up.length < 2 ? 'Carry the sails to the green arms' : null; },
  paint: (p) => {
    const { g, hi, v, t, ring, arrow, bar } = p, { x, y } = HUB, a = gustAngle(v), done = !!v.st.dn, mine = v.carrying(v.mySlot) >= 0;
    // Which way it has to go, in a ring of brass arrows let into the floor.
    g.lineStyle(9, 0x140e0a, 0.7); g.strokeEllipse(x, y, ARM * 2 + 70, (ARM * 2 + 70) * FLAT); g.lineStyle(5, 0xb8842c, 1); g.strokeEllipse(x, y, ARM * 2 + 70, (ARM * 2 + 70) * FLAT);
    for (let i = 0; i < 8; i++) { const q = (i / 8) * 6.283 + way(v) * t * 0.18, r = ARM + 35; arrow(x + Math.cos(q) * r, y + Math.sin(q) * r * FLAT, q + way(v) * 1.571, 0xffd45a, 0.85); }
    // Rod to the catch.
    g.lineStyle(10, 0x140e0a, 1); g.lineBetween(x, y + 20, PAWL.x, PAWL.y - 10); g.lineStyle(5, 0x8a96a8, 1); g.lineBetween(x, y + 20, PAWL.x, PAWL.y - 10);
    for (const i of [0, 1, 2, 3].sort((m, n) => Math.sin(armAng(v, m)) - Math.sin(armAng(v, n)))) {
      const e = armEnd(v, i), b = bite(v, i), has = sailOn(v, i) >= 0, good = b > 0.3, col = good ? 0x7aff9a : b < -0.3 ? 0xff6a5a : 0xb8b8b8;
      g.fillStyle(0x080a08, 0.3); g.fillEllipse((x + e.x) / 2, (y + e.y) / 2 + 12, Math.abs(e.x - x) + 26, Math.abs(e.y - y) + 14);
      g.lineStyle(18, 0x140e0a, 1); g.lineBetween(x, y - 6, e.x, e.y - 6); g.lineStyle(12, 0x8a5f34, 1); g.lineBetween(x, y - 6, e.x, e.y - 6); g.lineStyle(3, 0xc8955a, 1); g.lineBetween(x, y - 10, e.x, e.y - 10);
      g.fillStyle(0x140e0a, 1); g.fillCircle(e.x, e.y - 6, 13); g.fillStyle(col, 1); g.fillCircle(e.x, e.y - 6, 9.5); g.fillStyle(0xffffff, 0.7); g.fillCircle(e.x - 3, e.y - 9, 3);
      if (has) sail(hi, e.x, e.y - 8, armAng(v, i), a, gustK(v), t, i); else if (good && !done && (mine || untilGust(v) < 7)) { ring(e.x, e.y, 34, 0x7aff9a); if (mine) arrow(e.x, e.y - 50 + Math.sin(t * 6) * 5, Math.PI / 2, 0x7aff9a); }
    }
    hi.fillStyle(0x140e0a, 1); hi.fillCircle(x, y - 10, 29); hi.fillStyle(0xb8842c, 1); hi.fillCircle(x, y - 10, 25); hi.fillStyle(0xf0c860, 1); hi.fillEllipse(x - 5, y - 18, 28, 15); for (let i = 0; i < 6; i++) { const q = v.v[1] + i * 1.047; hi.fillStyle(0x5a3a14, 1); hi.fillCircle(x + Math.cos(q) * 17, y - 10 + Math.sin(q) * 17, 3.4); }
    // The catch, and how far this door has come.
    const on = v.v[2] > 0, lean = on ? -0.9 : 0.5; g.fillStyle(0x080a08, 0.45); g.fillEllipse(PAWL.x, PAWL.y + 10, 62, 20); g.fillStyle(0x140e0a, 1); g.fillRoundedRect(PAWL.x - 24, PAWL.y - 16, 48, 28, 6); g.fillStyle(0x6a7688, 1); g.fillRoundedRect(PAWL.x - 20, PAWL.y - 12, 40, 20, 4); for (const [w, c] of [[10, 0x140e0a], [5, 0xd8dce4]] as const) { hi.lineStyle(w, c, 1); hi.lineBetween(PAWL.x, PAWL.y - 6, PAWL.x + Math.sin(lean) * 34, PAWL.y - 6 - Math.cos(lean) * 34); } hi.fillStyle(on ? 0x5ad07a : 0xd8402a, 1); hi.fillCircle(PAWL.x + Math.sin(lean) * 34, PAWL.y - 6 - Math.cos(lean) * 34, 8);
    if (!on && v.v[0] > 0.02 && !done) { ring(PAWL.x, PAWL.y + 4, 38, 0xffb05a); arrow(PAWL.x + 44, PAWL.y - 26, 2.6, 0xffb05a); } if (!done) bar(PAWL.x, PAWL.y + 34, 130, v.v[0], v.v[4] < -0.1 && !on ? 0xff6a5a : 0xffd45a);
    v.th.forEach((q) => { if (q[2] === T_GROUND) { g.fillStyle(0x080a08, 0.4); g.fillEllipse(q[0], q[1] + 10, 92, 26); rolled(g, q[0], q[1], t); ring(q[0], q[1] + 4, 40, 0xffd45a); } else if (q[2] === T_CARRIED) rolled(hi, q[0], q[1] - 42, t); });
  },
  onFx: (kind, [x, y]) => ({ ms: 700, paint: ({ hi }, k) => { puffs(hi, x, y - 10, k, kind === 'door' ? 130 : 54, kind === 'door' ? 16 : 8, kind === 'door' ? 0xd8c8a8 : 0xffffff); } }),
};
function rolled(g: G, x: number, y: number, t: number): void { const w = Math.sin(t * 3) * 1.5; g.lineStyle(26, 0x140e0a, 1); g.lineBetween(x - 34, y + 6 + w, x + 34, y - 8 - w); g.lineStyle(20, 0xf0e6cc, 1); g.lineBetween(x - 33, y + 6 + w, x + 33, y - 8 - w); g.lineStyle(5, 0xffffff, 0.8); g.lineBetween(x - 32, y - 1 + w, x + 32, y - 15 - w); for (const q of [-20, 0, 20]) { g.lineStyle(5, 0xc8483a, 1); g.lineBetween(x + q - 2, y - 11 - q * 0.2, x + q + 2, y + 9 - q * 0.2); } g.fillStyle(0x140e0a, 1); g.fillCircle(x - 43, y + 8, 5); g.fillCircle(x + 43, y - 10, 5); }
/** Canvas on an arm, bellied out to leeward. */
function sail(g: G, x: number, y: number, arm: number, wind: number, k: number, t: number, i: number): void {
  const ux = Math.cos(arm), uy = Math.sin(arm) * FLAT, belly = 8 + k * 34 + Math.sin(t * (k ? 15 : 3) + i) * (2 + k * 4), bx = Math.cos(wind) * belly, by = Math.sin(wind) * belly * 0.7, A = { x: x - ux * 74, y: y - uy * 74 }, B = { x: x + ux * 16, y: y + uy * 16 }, H = 70;
  const quad = (grow: number, c: number): void => { g.fillStyle(c, 1); g.beginPath(); g.moveTo(A.x - ux * grow, A.y + grow); g.lineTo(B.x + ux * grow, B.y + grow); for (let n = 0; n <= 6; n++) { const u = n / 6, s = Math.sin(u * Math.PI); g.lineTo(B.x + ux * grow + bx * s, B.y - H * u - grow * u + by * s); } for (let n = 6; n >= 0; n--) { const u = n / 6, s = Math.sin(u * Math.PI); g.lineTo(A.x - ux * grow + bx * s, A.y - H * u - grow * u + by * s + (n ? 0 : grow)); } g.closePath(); g.fillPath(); };
  if (Math.abs(ux) > 0.25) { quad(4, 0x140e0a); quad(0, 0xf4ead0); } else { const s = 13; g.fillStyle(0x140e0a, 1); g.fillEllipse(x + bx * 0.5 - ux * 30, y - H / 2 - uy * 30, s * 2 + Math.abs(bx) + 8, H + 62); g.fillStyle(0xf4ead0, 1); g.fillEllipse(x + bx * 0.5 - ux * 30, y - H / 2 - uy * 30, s * 2 + Math.abs(bx), H + 54); }
  const cx = (A.x + B.x) / 2 + bx, cy = (A.y + B.y) / 2 - H / 2 + by; g.fillStyle(0xc8483a, 1); g.fillCircle(cx, cy, 13); g.fillStyle(0xf4ead0, 1); g.fillCircle(cx, cy, 8); g.fillStyle(0xc8483a, 1); g.fillCircle(cx, cy, 4);
  for (const P of [A, B]) { g.lineStyle(7, 0x140e0a, 1); g.lineBetween(P.x, P.y + 4, P.x, P.y - H - 6); g.lineStyle(3.5, 0xb88a54, 1); g.lineBetween(P.x, P.y + 4, P.x, P.y - H - 6); }
}
/** Two leaves of the wall the Court kept the weather behind. */
export function windDoors({ g, hi, v }: Paint, r: Rect): void {
  const st = v?.st.v ?? [], open = [st[3] ? 1 : st[0] ?? 0, st[3] ? st[0] ?? 0 : 0], w = r.w / 2, h = r.h + 44, y = r.y - 40;
  g.fillStyle(0x2a2434, 1); g.fillRect(r.x, y, r.w, h); g.fillStyle(0x8a90c8, 1); g.fillRect(r.x + 4, y + 4, r.w - 8, h - 4);
  open.forEach((k, i) => { const lw = w * (1 - 0.82 * clamp01(k)), x = i ? r.x + r.w - lw : r.x; g.fillStyle(0x140e0a, 1); g.fillRect(x, y, lw, h); g.fillStyle(i ? 0x3a6a9a : 0x4a7aaa, 1); g.fillRect(x + 3, y + 3, Math.max(1, lw - 6), h - 6); for (let n = 0; n < 3; n++) { g.fillStyle(0xc89a4a, 1); g.fillRect(x + 3, y + 10 + n * (h - 28) / 2, Math.max(1, lw - 6), 7); } if (lw > 34) { const cx = x + lw / 2, cy = y + h / 2; for (let n = 0; n < 4; n++) { g.lineStyle(4, 0xf0e6cc, 1); g.lineBetween(cx, cy, cx + Math.cos(n * 1.571 + k * 9) * 17, cy + Math.sin(n * 1.571 + k * 9) * 17); } g.fillStyle(0xffd45a, 1); g.fillCircle(cx, cy, 5); } });
  hi.fillStyle(0x140e0a, 1); hi.fillRoundedRect(r.x - 66, y - 16, r.w + 132, 18, 6); hi.fillStyle(0x9a8a92, 1); hi.fillRoundedRect(r.x - 63, y - 13, r.w + 126, 12, 5); hi.fillStyle(0xc8bcc0, 1); hi.fillRect(r.x - 60, y - 13, r.w + 120, 3);
}
