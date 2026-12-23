import { glow, type G } from '../../../../isles/art/IsleArt';
import { CARD_BLACK, CARD_RED, chipStack, GILT, GILT_DARK, GILT_LIT, IVORY, MAHOGANY, MAHOGANY_LIT, playingCard } from '../../../../isles/content/fate/isle/house/art';
import { drumBarrel } from '../../../../isles/content/fate/isle/port/art';
import { clamp01, dist, isleHusk, type Job, type Script } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { handWheel, spray } from '../kit';
import { cardBurst, coinBurst, slab, ticket, wedge } from './bits';

// ── 10. Find the lady ────────────────────────────────────────────────

const BOSS = isleHusk('fate', 'boss'), STAND: Pt = { x: 600, y: 292 };
const SPOTS: Pt[] = [{ x: 340, y: 500 }, { x: 600, y: 512 }, { x: 860, y: 500 }], ON = 58;
const WAIT = 0, SHOW = 1, MIX = 2, PICK = 3, TURN = 4;
const SHOWN = 2, PICKING = 4.4, TURNED = 1.4;
/** v: [his health (his own tick writes it), dealing (s left), busted (s left), which spot card 0 (the lady), 1 and 2 are on, the two cards changing places, how far 0–1, changes left, what he is doing, for how much longer (s), rounds dealt, seen him yet, cheated this round]. */
export const lady: Script = {
  name: 'find the lady under the Pit Boss',
  crew: 2,
  begin: (h) => { h.v.push(1, 0, 0, 0, 1, 2, -1, -1, 0, 0, WAIT, 6, 0, 0, 0); h.summon(BOSS, STAND.x, STAND.y, 2200); h.sfx('boss-intro', 0.9); },
  tick: (h) => {
    const v = h.v, boss = h.husks.find((k) => k.variant.id === BOSS);
    if (boss) v[13] = 1; else if (v[13]) { v[1] = v[2] = 0; v[10] = WAIT; h.progress(1); h.fx('beaten', STAND.x, 420); h.done(); return; } else return;
    h.progress(v[0]); v[2] = Math.max(0, v[2] - h.dt);
    const was = v[11]; v[11] = Math.max(0, was - h.dt); v[1] = v[10] === WAIT || v[10] === TURN ? 0 : 1;
    if (v[10] === WAIT) {
      if (v[2] > 0 || v[11] > 0 || dist(boss, STAND) > 60) { if (v[2] > 0) v[11] = Math.max(v[11], 5.5); return; }
      v[10] = SHOW; v[11] = SHOWN; v[12]++; v[14] = 0; h.sfx('card-shuffle', 0.9);
      const order = [[0, 1, 2], [1, 0, 2], [2, 1, 0], [1, 2, 0]][Math.floor(h.rnd() * 4)]; [v[3], v[4], v[5]] = order;
      if (v[12] === 1) h.say('Find the lady. She is right there. Now… she is not. Take all the time you like. You have four seconds.', 'The Pit Boss');
      return;
    }
    // Two of them change places.
    if (v[6] >= 0) {
      v[8] = Math.min(1, v[8] + h.dt / Math.max(0.36, 0.62 - v[12] * 0.05));
      if (v[8] >= 1) { const a = v[6], b = v[7]; [v[3 + a], v[3 + b]] = [v[3 + b], v[3 + a]]; v[6] = v[7] = -1; v[8] = 0; }
      return;
    }
    if (v[10] === SHOW) { if (v[11] <= 0) { v[10] = MIX; v[9] = Math.min(7, 2 + v[12]); h.sfx('card-throw', 0.6); v[11] = 0.4; } return; }
    if (v[10] === MIX) {
      if (v[11] > 0) return;
      if (v[9] <= 0) { v[10] = PICK; v[11] = PICKING; h.sfx('whistle', 0.5); return; }
      v[9]--; const a = Math.floor(h.rnd() * 3); v[6] = a; v[7] = (a + 1 + Math.floor(h.rnd() * 2)) % 3; h.sfx('card-throw', 0.45); return;
    }
    if (v[10] === PICK) {
      if (Math.ceil(was) !== Math.ceil(v[11])) h.sfx('countdown-tick', 0.6);
      // Below half he cheats. You can see him do it, if you are looking.
      if (v[0] < 0.55 && !v[14] && v[11] < 2.9) { v[14] = 1; v[6] = 0; v[7] = 1 + Math.floor(h.rnd() * 2); h.sfx('fear-giggle', 0.7); if (v[12] < 7) h.say('He moved it! He moved it AFTER! I saw your elbow, you great moustache!'); return; }
      if (v[11] > 0) return;
      v[10] = TURN; v[11] = TURNED; h.sfx('card-throw', 1);
      const at = SPOTS[v[3]], found = h.people.filter((p) => dist(p, at) < ON);
      for (const c of [1, 2]) { const s = SPOTS[v[3 + c]]; h.blast(s.x, s.y, 84, 0xc82a3a, 30, 120); h.fx('wrong', s.x, s.y); }
      if (found.length) {
        // More hands on her, longer he is speechless.
        v[2] = 4.6 + found.length * 1.1; boss.incomingDamageMultiplier = 1; boss.takeForeignDamage(boss.maxHp * 0.13); h.fx('found', at.x, at.y); h.sfx('jackpot', 0.9); h.shards(2);
        h.say(v[12] % 2 ? 'There she is! He is BUSTED! Hit him! Hit him in the waistcoat!' : 'Found her! Look at his face! Now, while he is counting!');
      } else { h.summon(isleHusk('fate', 'joker')); h.sfx('defeat', 0.35); h.say(v[12] === 1 ? 'Nobody? Watch the red one. It is only ever the red one. Stand on her when the cards turn.' : 'The House thanks you.', v[12] === 1 ? undefined : 'The Pit Boss'); }
      return;
    }
    if (v[11] <= 0) { v[10] = WAIT; v[11] = 6; }
  },
  // Back to his mark to deal; rooted while he does it, and while he cannot believe it.
  lure: (h, k) => (k.variant.id === BOSS && h.v[2] <= 0 && (h.v[10] !== WAIT || h.v[11] < 2.5) ? STAND : null),
  pace: (h, k) => (k.variant.id !== BOSS ? 1 : h.v[2] > 0 ? 0 : h.v[10] !== WAIT || h.v[11] < 2.5 ? (dist(k, STAND) < 26 ? 0 : 2.2) : 1),
  jobs: (h, p) => {
    const v = h.v; if (v[10] !== PICK && v[10] !== MIX) return [];
    // Bots do not gamble. They back whoever does; and if nobody will, one of them has been watching.
    if (p.bot) {
      const you = h.people.filter((q) => !q.bot).map((q) => SPOTS.findIndex((s) => dist(q, s) < ON)).find((i) => i >= 0);
      if (v[10] !== PICK) return [];
      if (you === undefined) return v[11] < 1.9 && v[6] < 0 ? [{ key: 'watching', ...SPOTS[v[3]], near: 26 }] : [];
      return [{ key: `back${you}`, x: SPOTS[you].x + (p.id % 2 ? 24 : -24), y: SPOTS[you].y + 10, many: true, near: 18 }];
    }
    const on = v[6] === 0 ? v[3 + v[7]] : v[7] === 0 ? v[3 + v[6]] : v[3]; return [{ key: `lady${on}`, ...SPOTS[on], near: 18, many: true }];
  },
  anchor: () => ({ x: 600, y: 440, r: 210 }),
  danger: (v, x, y) => v.v[10] === PICK && v.v[11] < 1 && [1, 2].some((c) => Math.hypot(x - SPOTS[v.v[3 + c]].x, y - SPOTS[v.v[3 + c]].y) < 88) && Math.hypot(x - SPOTS[v.v[3]].x, y - SPOTS[v.v[3]].y) > 70,
  goal: (v) => { const w = v.v[10]; return v.v[2] > 0 ? 'He is BUSTED. Everything you have!' : w === SHOW ? 'There is the lady. Do not take your eyes off her' : w === MIX ? 'Follow the lady…' : w === PICK ? `Stand on the lady before they turn: ${Math.ceil(v.v[11])}` : null; },
  paint: ({ g, hi, air, v, t, ring, arrow, text }) => {
    const [, , , , , , a, b, k, , what, left] = v.v; if (what === undefined) return;
    // Three places on the table he brought with him.
    SPOTS.forEach((s, i) => { const on = dist(v.me, s) < ON && !v.me.downed; g.fillStyle(0x140806, 0.6); g.fillEllipse(s.x, s.y + 6, 158, 118); g.fillStyle(0x14502e, 0.95); g.fillEllipse(s.x, s.y, 148, 108); g.lineStyle(4, on && what === PICK ? 0x8affb0 : GILT, 1); g.strokeEllipse(s.x, s.y, 148, 108); g.lineStyle(1.5, GILT_LIT, 0.5); g.strokeEllipse(s.x, s.y, 134, 95); if (what === WAIT) { g.fillStyle(GILT, 0.5); g.fillCircle(s.x, s.y, 13); g.fillStyle(0x14502e, 1); g.fillCircle(s.x, s.y, 9); } if (what === PICK) { ring(s.x, s.y + 4, 62, on ? 0x8affb0 : 0xffe08a); if (!on) arrow(s.x, s.y - 88 + Math.sin(t * 6 + i) * 6, Math.PI / 2, 0xffe08a, 0.9); } });
    if (what === WAIT) return;
    const e = k * k * (3 - 2 * k), at = (c: number): Pt & { up: number } => { const s = SPOTS[v.v[3 + c]]; if (c !== a && c !== b) return { ...s, up: 0 }; const o = SPOTS[v.v[3 + (c === a ? b : a)]], sgn = c === a ? 1 : -1; return { x: s.x + (o.x - s.x) * e, y: s.y + (o.y - s.y) * e + Math.sin(e * Math.PI) * 74 * sgn, up: Math.sin(e * Math.PI) }; };
    const flip = what === SHOW ? (left > 0.35 ? 1 : left / 0.35) : what === TURN ? clamp01((TURNED - left) / 0.28) : 1, face = what === SHOW || what === TURN;
    [0, 1, 2].map((c) => ({ c, ...at(c) })).sort((p, q) => p.y - q.y).forEach(({ c, x, y, up }) => {
      g.fillStyle(0x000000, 0.35); g.fillEllipse(x + 6, y + 10 + up * 10, 88, 66); const G2 = up > 0.02 ? hi : g, yy = y - 4 - up * 16;
      if (face) { playingCard(G2, x, yy, 72, 98, 0, c ? { suit: c === 1 ? 'spade' : 'club', pips: c + 1 } : { suit: 'heart', pips: 1 }, 1, Math.max(0.05, flip)); if (!c && flip > 0.6) queen(G2, x, yy, t); if (!c && what === SHOW) { ring(x, y, 60, 0xff6a80); arrow(x, y - 84 + Math.sin(t * 7) * 6, Math.PI / 2, 0xff6a80); } } else playingCard(G2, x, yy, 72, 98, Math.sin(t * 3 + c * 2) * 0.02 + up * 0.12, 'back');
    });
    if (what === PICK) { const n = clamp01(left / PICKING); for (let i = 0; i < 24; i++) if (i / 24 < n) wedge(air, 600, 400, 24, 34, -Math.PI / 2 + (i * Math.PI) / 12, -Math.PI / 2 + ((i + 0.7) * Math.PI) / 12, left < 1.5 ? 0xff5a3a : GILT_LIT, 0.95); text('pick', 600, 400, `${Math.ceil(left)}`, 24, left < 1.5 ? '#ff9a7a' : '#ffe08a'); }
  },
  onFx: (kind, [x, y]) => kind === 'wrong' ? { ms: 900, paint: ({ hi }, k) => cardBurst(hi, x, y, k, 14, 170) } : kind === 'found' ? { ms: 1000, paint: ({ hi, air }, k) => { coinBurst(hi, x, y, k, 22, 170); for (let i = 0; i < 6; i++) { const q = i * 1.05; air.fillStyle(0xff5a74, 1 - k); air.fillCircle(x + Math.cos(q) * k * 120, y - 40 + Math.sin(q) * k * 80, 7 * (1 - k)); } } }
    : { ms: 2600, paint: ({ hi }, k) => { cardBurst(hi, x, y - 60, k, 46, 420); coinBurst(hi, x, y - 60, k, 30, 300); } },
};
/** The lady herself. She has been moved about a good deal and she is tired of it. */
function queen(g: G, x: number, y: number, t: number): void {
  g.fillStyle(0xfaf4e4, 1); g.fillRect(x - 25, y - 32, 50, 64);
  slab(g, [{ x: x - 22, y: y + 32 }, { x: x + 22, y: y + 32 }, { x: x + 13, y: y + 8 }, { x: x - 13, y: y + 8 }], CARD_RED, 0x3a0408, 2); for (let i = -1; i <= 1; i++) { g.fillStyle(GILT, 1); g.fillCircle(x + i * 9, y + 24, 3); }
  g.fillStyle(0x3a1a10, 1); g.fillCircle(x, y - 6, 19); g.fillStyle(0xf0c8a0, 1); g.fillCircle(x, y - 3, 15); g.fillStyle(0x3a1a10, 1); g.fillEllipse(x, y - 15, 28, 10);
  const blink = Math.sin(t * 1.7) > 0.96 ? 0.15 : 1; for (const s of [-1, 1]) { g.fillStyle(0xffffff, 1); g.fillEllipse(x + s * 6, y - 3, 9, 10 * blink); g.fillStyle(0x1a1010, 1); g.fillEllipse(x + s * 6 + Math.sin(t) * 1.5, y - 2, 4.5, 6 * blink); g.fillStyle(0xf08a80, 0.6); g.fillCircle(x + s * 10, y + 4, 2.6); }
  g.fillStyle(CARD_RED, 1); g.fillEllipse(x, y + 6, 6, 3);
  slab(g, [{ x: x - 16, y: y - 17 }, { x: x - 19, y: y - 31 }, { x: x - 8, y: y - 23 }, { x, y: y - 34 }, { x: x + 8, y: y - 23 }, { x: x + 19, y: y - 31 }, { x: x + 16, y: y - 17 }], GILT, 0x3a2404, 2); g.fillStyle(CARD_RED, 1); g.fillCircle(x, y - 22, 2.6);
}

// ── 11. Your number is called ────────────────────────────────────────

const AXLE: Pt = { x: 600, y: 94 }, CRANK: Pt = { x: 600, y: 246 }, DESKS: Pt[] = [{ x: 160, y: 578 }, { x: 740, y: 578 }], GANG: Pt = { x: 600, y: 616 };
const PASSES = (party: number): number => (party === 1 ? 9 : 11), DOUBLE = 4, MISSES = 3, STAMP = 0.9;
const WIND = 0, CALLED = 1, ABOARD = 2;
/** Everybody's Lot has had a number on it since they were born. */
export const lotOf = (id: number): number => (id < 10 ? [7, 13, 21, 30][id] ?? 40 + id : [4, 18, 26][id - 10] ?? 50 + id);
const callSecs = (party: number): number => (party === 1 ? 13 : 12);
/** v: [passes, misses, the drum 0–1, what is happening, seconds left, first called (−1), second called (−1), the first one's window, the second one's, how far stamped, how far stamped, the window has moved, who is aboard (bits), drum turning (s)]. */
export const yourNumber: Script = {
  name: 'your number is called',
  finale: true,
  crew: 1,
  begin: (h) => { h.v.push(0, 0, 0, WIND, 0, -1, -1, 0, 1, 0, 0, 0, 0, 0); h.tally(0, PASSES(h.party)); },
  tick: (h) => {
    const v = h.v, all = PASSES(h.party); v[13] = Math.max(0, v[13] - h.dt);
    if (v[3] === ABOARD) {
      h.timer(-1); for (const p of h.people) if (dist(p, GANG) < 78 && !(v[12] & bit(p.id))) { v[12] |= bit(p.id); h.sfx('unlock', 0.6); h.fx('stamp', p.x, p.y); }
      h.progress(0.94 + 0.06 * (h.people.filter((p) => v[12] & bit(p.id)).length / Math.max(1, h.people.length)));
      if (h.people.length && h.people.every((p) => v[12] & bit(p.id))) { h.sfx('train-horn', 1); h.done(); }
      return;
    }
    h.progress((v[0] / all) * 0.94);
    if (v[3] === WIND) {
      h.timer(-1); if (v[2] < 1) return;
      // Out it comes.
      const who = [...h.people]; for (let i = who.length - 1; i > 0; i--) { const j = Math.floor(h.rnd() * (i + 1)); [who[i], who[j]] = [who[j], who[i]]; }
      // Everybody gets a turn before anybody gets two.
      if (h.party > 1 && who[0] && v[0] % 3 === 0) who.sort((a, b) => Number(a.bot) - Number(b.bot));
      if (!who.length) return;
      const first = who[0], far = dist(first, DESKS[0]) > dist(first, DESKS[1]) ? 0 : 1;
      v[2] = 0; v[3] = CALLED; v[4] = callSecs(h.party); v[5] = first.id; v[6] = v[0] >= DOUBLE && v[0] % 2 === 0 && who[1] ? who[1].id : -1; v[7] = h.rnd() < 0.75 ? far : 1 - far; v[8] = 1 - v[7]; v[9] = v[10] = v[11] = 0;
      h.sfx('judgement', 0.9); h.fx('call'); h.summon(null, undefined, undefined, 900); if (v[0] % 2) h.summon(isleHusk('fate', v[0] % 4 === 1 ? 'croupier' : 'joker'), undefined, undefined, 900);
      const n = `${lotOf(v[5])}${v[6] >= 0 ? ` AND ${lotOf(v[6])}` : ''}`; h.say(v[0] === 0 ? `NUMBER ${n}! Look over your heads! ${lotOf(v[5])}, get to the lit window! Everybody else, clear them a road!` : `NUMBER ${n}!`);
      return;
    }
    const was = v[4]; v[4] = Math.max(0, was - h.dt); h.timer(v[4]); if (v[4] < 4 && Math.ceil(was) !== Math.ceil(v[4])) h.sfx('countdown-tick', 0.7);
    // Somebody fell: the ticket goes to the nearest pair of hands.
    for (const i of [0, 1]) { const id = v[5 + i]; if (id < 0 || v[9 + i] >= 1 || h.person(id)) continue; const at = h.whereIs(id) ?? CRANK, next = h.people.filter((p) => p.id !== v[6 - i]).sort((a, b) => dist(a, at) - dist(b, at))[0]; if (next) { v[5 + i] = next.id; v[4] = Math.max(v[4], 7); h.fx('pass', at.x, at.y, next.x, next.y); h.sfx('card-throw', 0.8); h.say(`${lotOf(id)} is down! ${lotOf(next.id)}, take the ticket! RUN!`); } }
    // From the sixth on, the clerk at that window has gone to lunch.
    if (v[0] >= 5 && v[0] % 2 === 1 && !v[11] && v[4] < callSecs(h.party) - 2.6 && v[9] <= 0) { v[11] = 1; v[7] = 1 - v[7]; v[8] = 1 - v[7]; v[4] += 5; h.sfx('ui-denied', 0.9); h.fx('shut', DESKS[1 - v[7]].x, DESKS[1 - v[7]].y); h.say('"POSITION CLOSED"? You cannot do that! The OTHER window! Go!'); }
    if ((v[9] >= 1 || v[5] < 0) && (v[10] >= 1 || v[6] < 0)) {
      v[0]++; v[3] = WIND; v[5] = v[6] = -1; h.tally(v[0], all); h.sfx('jackpot', 0.7); h.shards(2);
      for (const p of h.people) h.heal(p.id, 0.06);
      if (v[0] >= all) { v[3] = ABOARD; h.sfx('train-horn', 0.9); h.say('That is every ticket there is! Down the jetty! All of you! GO!', 'Captain Evens'); for (let i = 0; i < 4; i++) h.summon(null); return; }
      const line: Record<number, string> = { 1: 'Stamped! One place on the boat. Wind it again! It will not call itself!', 3: 'She is round the point! I can see her funnel!', 4: 'Two at a time now! The drum is as fed up as we are!', 8: 'Nearly the lot! Ha. The Lot.' }; if (line[v[0]]) h.say(line[v[0]]);
      return;
    }
    if (v[4] > 0) return;
    v[1]++; v[3] = WIND; v[5] = v[6] = -1; h.sfx('defeat', 0.5); h.fx('late'); h.summon(null); h.summon(isleHusk('fate', 'debtor'));
    if (v[1] >= MISSES) { h.lose('Three numbers called, and nobody came. She has sailed.'); return; }
    h.say(v[1] === 1 ? 'Too late, and they have shut the hatch. Captain Evens says she will stand two of those. Not three.' : 'That is two! One more and she sails without us!');
  },
  focus: (v, who, see) => {
    if (v.v[3] === WIND) { see(0, CRANK.x, CRANK.y, 'Wind the drum', v.v[2], 74); return; }
    if (v.v[3] === CALLED) for (const i of [0, 1]) if (v.v[5 + i] === who && v.v[9 + i] < 1) { const d = DESKS[v.v[7 + i]]; see(1 + i, d.x, d.y, `Hand in number ${lotOf(who)}`, v.v[9 + i], 72); }
  },
  use: (h, k, p) => {
    const v = h.v;
    if (k === 0) { if (v[3] !== WIND) return; v[2] = Math.min(1, v[2] + (h.dt / (h.party === 1 ? 4 : 7)) * p.rate); v[13] = 0.2; if (h.rnd() < h.dt * 4) h.sfx('dice', 0.35); return; }
    const i = k - 1; if (v[3] !== CALLED || v[5 + i] !== p.id || v[9 + i] >= 1) return;
    v[9 + i] = Math.min(1, v[9 + i] + h.dt / STAMP); if (v[9 + i] >= 1) { h.sfx('stone-slam', 0.7); h.fx('stamp', DESKS[v[7 + i]].x, DESKS[v[7 + i]].y); h.smite(p.x, p.y, 130, 90); }
  },
  jobs: (h, p) => {
    const v = h.v;
    if (v[3] === ABOARD) return [{ key: 'gang', x: GANG.x + ((p.id % 4) - 1.5) * 18, y: GANG.y, all: true, many: true, near: 30 }];
    if (v[3] === WIND) return [{ key: 'wind', x: CRANK.x, y: CRANK.y + 20, work: true, near: 22, many: true }];
    const out: Job[] = []; for (const i of [0, 1]) if (v[5 + i] === p.id && v[9 + i] < 1) out.push({ key: `desk${i}`, ...DESKS[v[7 + i]], y: DESKS[v[7 + i]].y + 12, work: true, near: 24, all: true });
    return out;
  },
  // The rest of you go where the ticket is going.
  anchor: (h) => { const id = h.v[5]; if (h.v[3] !== CALLED || id < 0) return { x: 600, y: 330, r: 190 }; const p = h.whereIs(id) ?? CRANK, d = DESKS[h.v[7]]; return { x: (p.x + d.x) / 2, y: (p.y + d.y) / 2, r: 150 }; },
  // They were called too, once.
  lure: (h, k) => { if (h.v[3] !== CALLED || h.nearest(k.x, k.y, 60)) return null; const c = [5, 6].map((i) => (h.v[i] >= 0 && h.v[i + 4] < 1 ? h.whereIs(h.v[i]) : null)).filter((q): q is Pt => !!q).sort((a, b) => dist(a, k) - dist(b, k))[0]; return c ? { x: c.x, y: c.y } : null; },
  goal: (v) => {
    const s = v.v; if (s[3] === ABOARD) return 'Down to the gangway, everybody!';
    if (s[3] === WIND) return `Wind the drum: hold E at the crank${s[1] ? `. ${MISSES - s[1]} more missed and she sails` : ''}`;
    const mine = [0, 1].find((i) => s[5 + i] === v.mySlot && s[9 + i] < 1); if (mine !== undefined) return `NUMBER ${lotOf(v.mySlot)} IS YOU! Get to the ${s[7 + mine] ? 'RIGHT' : 'LEFT'} window!`;
    const left = [0, 1].filter((i) => s[5 + i] >= 0 && s[9 + i] < 1).map((i) => lotOf(s[5 + i])); return left.length ? `Number ${left.join(' and ')}. They are after them. Clear the way!` : null;
  },
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow, text, bar } = p, s = v.v, all = s[3] === ABOARD, called = s[3] === CALLED, share = s[0] / Math.max(1, v.st.n[1]);
    ferry(g, 1380 - 505 * clamp01(all ? 1 : share * share * 0.35 + share * 0.6), 700, t, all);
    // The great drum, full of everybody.
    drumBarrel(hi, AXLE.x, AXLE.y, s[2] * 14 + t * (s[13] > 0 ? 0.6 : 0.05), t);
    handWheel(g, CRANK.x, CRANK.y - 26, 24, s[13] > 0 ? t * 7 : s[2] * 9, CARD_RED); if (s[3] === WIND) { ring(CRANK.x, CRANK.y + 8, 48, GILT_LIT); arrow(CRANK.x, CRANK.y + 74 + Math.sin(t * 5) * 6, -Math.PI / 2, GILT_LIT); bar(CRANK.x, CRANK.y - 62, 90, s[2], GILT_LIT); }
    // The windows: a lit one is a gold mouth in the dark.
    DESKS.forEach((d, i) => {
      const who = called ? [0, 1].filter((n) => s[5 + n] >= 0 && s[7 + n] === i && s[9 + n] < 1) : [], lit = who.length > 0, mine = who.some((n) => s[5 + n] === v.mySlot), y = d.y - 58;
      slab(hi, [{ x: d.x - 44, y: y - 14 }, { x: d.x + 44, y: y - 14 }, { x: d.x + 44, y: y + 17 }, { x: d.x - 44, y: y + 17 }], lit ? 0xffd860 : 0x2a1c1c, 0x140806, 4);
      if (lit) { for (let n = 0; n < 11; n++) { hi.fillStyle((n + Math.floor(t * 8)) % 2 ? 0xffffff : CARD_RED, 1); hi.fillCircle(d.x - 45 + n * 9, y - 20, 4); } text(`desk${i}`, d.x, y + 1, who.map((n) => lotOf(s[5 + n])).join(' · '), 21, '#7a0a14'); glow(air, d.x, d.y, 100, 0xffd860, 0.07, 4); g.fillStyle(0xffd860, 0.3 + 0.12 * Math.sin(t * 9)); g.fillEllipse(d.x, d.y + 8, 132, 62); ring(d.x, d.y + 6, 58, mine ? 0x8affb0 : 0xffe08a); if (mine) for (let n = 0; n < 2; n++) arrow(d.x, y - 50 - n * 26 + Math.sin(t * 7) * 6, Math.PI / 2, 0x8affb0); for (const n of who) if (s[9 + n] > 0) bar(d.x, y - 34, 80, s[9 + n], 0x5aff90); }
      else { for (let n = 0; n < 5; n++) { hi.lineStyle(2, 0x5a4040, 1); hi.lineBetween(d.x - 40, y - 9 + n * 6, d.x + 40, y - 9 + n * 6); } text(`desk${i}`, d.x, y + 2, 'CLOSED', 11, '#c8a890'); }
    });
    // Everybody's number, and whose it is.
    if (!all) v.everyone().forEach((q) => { const n = [0, 1].find((i) => called && s[5 + i] === q.id && s[9 + i] < 1), hot = n !== undefined, y = q.y - (hot ? 66 + Math.abs(Math.sin(t * 6)) * 7 : 54); ticket(hi, q.x, y, hot ? 1.25 : 0.72, hot); text(`lot${q.id}`, q.x - (hot ? 4 : 2.5), y, `${lotOf(q.id)}`, hot ? 18 : 11, hot ? '#7a0a14' : '#4a3420'); if (!hot) return; const d = DESKS[s[7 + n]]; ring(q.x, q.y + 14, 34, 0xffd860); for (let i = 0; i < 12; i++) { const u = (i / 12 + t * 0.55) % 1, dx = d.x - q.x, dy = d.y - q.y; g.fillStyle(0xffe08a, 0.75 * Math.sin(u * Math.PI)); g.fillCircle(q.x + dx * u, q.y + 14 + dy * u, 5); } if (q.id === v.mySlot) { const a = Math.atan2(d.y - q.y, d.x - q.x); arrow(q.x + Math.cos(a) * 58, q.y + Math.sin(a) * 58, a, 0xffe08a); } });
    // How many she will stand for.
    for (let i = 0; i < MISSES; i++) { const x = 480 - i * 30, y = 236; g.fillStyle(0x140806, 1); g.fillCircle(x, y, 12); g.fillStyle(i < s[1] ? CARD_BLACK : GILT, 1); g.fillCircle(x, y, 10); if (i < s[1]) { g.lineStyle(3.5, 0xff5a4a, 1); g.lineBetween(x - 5, y - 5, x + 5, y + 5); g.lineBetween(x + 5, y - 5, x - 5, y + 5); } else { g.fillStyle(GILT_LIT, 1); g.fillCircle(x, y, 5); } }
    if (all) { ring(GANG.x, GANG.y, 76, 0x8affb0); for (let i = 0; i < 3; i++) arrow(GANG.x, GANG.y - 96 - i * 32 + ((t * 40) % 32), Math.PI / 2, 0x8affb0, 0.9 - i * 0.2); }
  },
  onFx: (kind, [x, y, x2, y2]) => kind === 'call' ? { ms: 1100, paint: ({ air }, k) => { const by = AXLE.y + 60 + Math.abs(Math.sin(k * 7)) * -50 * (1 - k) + k * 40; coinBurst(air, AXLE.x, AXLE.y + 40, k, 20, 200); air.fillStyle(0x140806, 1 - k * 0.6); air.fillCircle(AXLE.x, by, 21); air.fillStyle(IVORY, 1 - k * 0.6); air.fillCircle(AXLE.x, by, 18); air.fillStyle(CARD_RED, 1 - k * 0.6); air.fillRect(AXLE.x - 17, by - 4, 34, 8); } }
    : kind === 'pass' ? { ms: 420, paint: ({ hi }, k) => ticket(hi, x + (x2 - x) * k, y + (y2 - y) * k - Math.sin(k * 3.14) * 90, 1.2, true) }
      : kind === 'shut' ? { ms: 800, paint: ({ hi }, k) => { slab(hi, [{ x: x - 46, y: y - 74 }, { x: x + 46, y: y - 74 }, { x: x + 46, y: y - 74 + Math.min(1, k * 4) * 34 }, { x: x - 46, y: y - 74 + Math.min(1, k * 4) * 34 }], 0x5a5a68, 0x140806, 4); spray(hi, x, y - 44, k, 60, 9, 0xd0d0e0); } }
        : kind === 'late' ? { ms: 900, paint: ({ hi }, k) => { for (const d of DESKS) cardBurst(hi, d.x, d.y - 40, k, 12, 130); } } : { ms: 700, paint: ({ hi }, k) => coinBurst(hi, x, y - 20, k, 14, 120) },
};
const bit = (id: number): number => 1 << (id < 10 ? id : id - 6);
/** The Long Odds, Captain Evens: her paddle wheel used to be somebody's roulette table. */
function ferry(g: G, x: number, y: number, t: number, wait: boolean): void {
  const yy = y + Math.sin(t * 1.3) * 3, P = (...q: [number, number][]): Pt[] => q.map(([a, b]) => ({ x: x + a, y: yy + b }));
  for (let i = 0; i < 5; i++) { const u = (t * 0.6 + i / 5) % 1; g.lineStyle(3, 0xd0e8f0, 0.5 * (1 - u)); g.strokeEllipse(x + 10, y + 50, 420 + u * 90, 30 + u * 26); }
  slab(g, P([-214, 4], [206, -4], [226, 20], [196, 58], [-176, 58]), 0x2a1c26, 0x0c0608, 5); slab(g, P([-206, 10], [212, 2], [216, 16], [-198, 24]), CARD_RED, 0, 0); g.fillStyle(GILT, 1); for (let i = 0; i < 13; i++) g.fillCircle(x - 184 + i * 31, yy + 36, 4);
  // Two decks of cabin, lit, all the windows card-shaped.
  slab(g, P([-150, -44], [150, -44], [156, 6], [-156, 8]), 0xf0e4c8, 0x0c0608, 4); slab(g, P([-104, -84], [96, -84], [100, -44], [-108, -44]), 0xe0d0ac, 0x0c0608, 4);
  for (let i = 0; i < 8; i++) { const wx = x - 134 + i * 38; if (Math.abs(wx - x - 6) < 58) continue; g.fillStyle(0x3a2418, 1); g.fillRoundedRect(wx - 10, yy - 36, 20, 28, 4); g.fillStyle(0xffd880, 0.85 + 0.15 * Math.sin(t * 3 + i)); g.fillRoundedRect(wx - 7, yy - 33, 14, 22, 3); g.fillStyle(i % 2 ? CARD_RED : CARD_BLACK, 1); g.fillCircle(wx, yy - 22, 3); }
  for (let i = 0; i < 5; i++) { g.fillStyle(0xffd880, 1); g.fillRoundedRect(x - 88 + i * 40, yy - 74, 16, 20, 3); }
  g.fillStyle(MAHOGANY, 1); g.fillRect(x - 162, yy - 49, 324, 7); g.fillStyle(MAHOGANY_LIT, 1); g.fillRect(x - 114, yy - 90, 222, 7);
  // Funnels: a stack of chips each.
  for (const [q, s] of [[-54, 0], [46, 1.4]] as const) { chipStack(g, x + q, yy - 90, 13, q < 0 ? CARD_RED : CARD_BLACK, 15); for (let i = 0; i < 5; i++) { const u = (t * 0.35 + i / 5 + s) % 1; g.fillStyle(0xd8d0c8, 0.5 * (1 - u)); g.fillCircle(x + q + 12 * u + Math.sin(u * 7 + s) * 10, yy - 146 - u * 74, 9 + u * 20); } }
  // The wheel.
  const cx = x + 6, cy = yy + 8, r = 54, a = t * (wait ? 0.5 : 2.4);
  g.fillStyle(0x0c0608, 1); g.fillCircle(cx, cy, r + 6); g.fillStyle(MAHOGANY, 1); g.fillCircle(cx, cy, r + 2);
  for (let i = 0; i < 12; i++) { wedge(g, cx, cy, 14, r - 2, a + (i * Math.PI) / 6, a + ((i + 1) * Math.PI) / 6, i % 2 ? CARD_RED : 0x1c1820); const q = a + (i * Math.PI) / 6; g.lineStyle(5, GILT_DARK, 1); g.lineBetween(cx + Math.cos(q) * 14, cy + Math.sin(q) * 14, cx + Math.cos(q) * (r + 3), cy + Math.sin(q) * (r + 3)); }
  g.lineStyle(3, GILT, 1); g.strokeCircle(cx, cy, r); g.fillStyle(GILT, 1); g.fillCircle(cx, cy, 14); g.fillStyle(GILT_LIT, 1); g.fillCircle(cx - 4, cy - 4, 5);
  slab(g, P([-62, 12], [74, 12], [74, 19], [-62, 19]), GILT_DARK, 0x0c0608, 2);
  if (wait) slab(g, P([-196, 2], [-176, 2], [-232, 34], [-256, 30]), 0x8a5a2c, 0x0c0608, 3);
}
