import type { StatKind } from './FortuneVisuals';

/**
 * Gold's Battle Pass (mastery) — the track, with no drawing in it.
 *
 * An endless ladder of rewards bought with the purse, one tier at a time and always the next one.
 * Each tier costs a little more than the last. The first thirty are written out below; after them
 * the pass goes on in ten-tier **seasons** made by `rewardAt`, which has an answer for every tier
 * there is. What a tier gives lasts the match and is never lost to a Rebirth.
 *
 * `rewardAt` depends on nothing but the tier, so an online replica, the bot and the codex all read
 * the same pass.
 */

/** Machines only the pass builds. Each has a level; a season's Mk tiers raise it. */
export type PassMachine = 'goose' | 'meteor' | 'tesla' | 'miner' | 'cat' | 'vault' | 'portal' | 'cannon';
/** What the pass puts in the alchemist's own hands. */
export type PassGear = 'ingot' | 'eight' | 'parachute';

export type PassReward =
  | { type: 'stat'; kind: StatKind; n: number }
  | { type: 'machine'; id: PassMachine }
  | { type: 'gear'; id: PassGear }
  | { type: 'jet' }
  | { type: 'overclock' }
  | { type: 'polish' }
  | { type: 'coupon' }
  | { type: 'headstart' }
  | { type: 'goldhp'; n: number }
  | { type: 'token' };

// ── Numbers ──────────────────────────────────────────────────────────────────
export const JET_BELT = 2;
export const OVERCLOCK_STEP = 0.12;
export const POLISH_STEP = 0.2;
export const COUPON_OFF = 0.25;

export const GOOSE_MS = 8000;
export const GOOSE_VALUE = 10;
export const METEOR_MS = 14_000;
export const METEOR_VALUE = 20;
export const TESLA_MS = 5000;
export const TESLA_FLAT = 1;
export const MINER_CHANCE = 0.25;
export const CAT_CHANCE = 0.08;
export const CAT_MULT = 5;
export const VAULT_MS = 10_000;
export const VAULT_RATE = 0.05;
export const VAULT_CAP = 12;
export const PORTAL_CHANCE = 0.25;
/** The refinery cannon fires once this many pieces have been refined. */
export const CANNON_PIECES = 8;
export const CANNON_DAMAGE = 12;

/** Ingot in the Grass: every so many throws of Fray. */
export const INGOT_EVERY = 4;
export const INGOT_DAMAGE = 12;
export const EIGHT_DAMAGE = 18;
export const EIGHT_RADIUS = 80;
export const PARACHUTE_GOLD_HP = 80;

/** What `level` machines or pieces of gear are worth next to one: half as much again per level. */
export const mk = (level: number): number => 1 + 0.5 * Math.max(0, level - 1);

// ── The track ────────────────────────────────────────────────────────────────
const stat = (kind: StatKind, n = 1): PassReward => ({ type: 'stat', kind, n });
const machine = (id: PassMachine): PassReward => ({ type: 'machine', id });
const gear = (id: PassGear): PassReward => ({ type: 'gear', id });

const TRACK: PassReward[] = [
  { type: 'jet' }, stat('might'), machine('goose'), stat('vigor'), gear('ingot'),
  { type: 'goldhp', n: 40 }, { type: 'coupon' }, stat('haste', 2), machine('cat'), gear('eight'),
  stat('greed', 2), machine('tesla'), stat('hide', 2), { type: 'overclock' }, machine('cannon'),
  stat('mend', 2), { type: 'headstart' }, stat('might', 2), machine('vault'), { type: 'token' },
  stat('stride', 2), machine('miner'), { type: 'goldhp', n: 80 }, stat('sheaf', 2), machine('portal'),
  stat('vigor', 3), machine('meteor'), stat('haste', 3), stat('might', 3), gear('parachute'),
];
export const FIRST_SEASON = TRACK.length;
export const SEASON_LENGTH = 10;

const SEASON_STATS: StatKind[] = ['might', 'hide', 'vigor', 'haste', 'greed', 'mend', 'stride', 'sheaf'];
const SEASON_MKS: PassReward[] = [
  machine('goose'), machine('cannon'), machine('meteor'), gear('eight'), machine('tesla'),
  gear('ingot'), machine('vault'), machine('cat'), machine('miner'),
];

/** 1 for the first thirty tiers, then one more every ten. */
export function seasonOf(tier: number): number {
  return tier <= FIRST_SEASON ? 1 : 2 + Math.floor((tier - FIRST_SEASON - 1) / SEASON_LENGTH);
}

/** What tier `tier` (from 1) gives. There is no last tier. */
export function rewardAt(tier: number): PassReward {
  if (tier <= FIRST_SEASON) return TRACK[Math.max(0, tier - 1)];
  const past = seasonOf(tier) - 2;
  const step = (tier - FIRST_SEASON - 1) % SEASON_LENGTH;
  // Four stat tiers and two Mk tiers a season, each list carrying on where the last season left it.
  const nextStat = (i: number): PassReward => stat(SEASON_STATS[(past * 4 + i) % SEASON_STATS.length], 3 + past);
  const nextMk = (i: number): PassReward => SEASON_MKS[(past * 2 + i) % SEASON_MKS.length];
  switch (step) {
    case 0: return nextStat(0);
    case 1: return { type: 'overclock' };
    case 2: return nextStat(1);
    case 3: return nextMk(0);
    case 4: return { type: 'goldhp', n: 100 + 40 * past };
    case 5: return nextStat(2);
    case 6: return { type: 'polish' };
    case 7: return nextStat(3);
    case 8: return nextMk(1);
    default: return { type: 'token' };
  }
}

/** Gold for tier `tier`: 8 for the first, about 33 by the tenth, 67 by the twentieth, 115 by the thirtieth. */
export function tierPrice(tier: number): number {
  return Math.round(8 * Math.pow(1.07, tier - 1) + 2 * (tier - 1));
}

const STAT_NAME: Record<StatKind, string> = {
  might: 'Might', hide: 'Gilded Hide', stride: 'Stride', haste: 'Haste',
  vigor: 'Vigor', greed: 'Greed', sheaf: 'Sheaf', mend: 'Mend',
};
const MACHINE_NAME: Record<PassMachine, string> = {
  goose: 'Golden Goose', meteor: 'Golden Meteor', tesla: 'Tesla Coil', miner: 'Hired Miner',
  cat: 'Lucky Cat', vault: 'Bank Vault', portal: 'Second Pass', cannon: 'Refinery Cannon',
};
const GEAR_NAME: Record<PassGear, string> = {
  ingot: 'Ingot in the Grass', eight: 'Magic 8-Ball', parachute: 'Golden Parachute',
};

export function rewardName(r: PassReward): string {
  switch (r.type) {
    case 'stat': return STAT_NAME[r.kind];
    case 'machine': return MACHINE_NAME[r.id];
    case 'gear': return GEAR_NAME[r.id];
    case 'jet': return 'Jet Belt';
    case 'overclock': return 'Overclock';
    case 'polish': return 'Refinery Polish';
    case 'coupon': return 'Coupon Book';
    case 'headstart': return 'Head Start';
    case 'goldhp': return 'Gold Health';
    case 'token': return 'Rebirth Token';
  }
}

const pct = (v: number): string => `${Math.round(v * 100)}%`;
const r1 = (v: number): string => `${Math.round(v * 10) / 10}`;

/** One line on what a reward does, at the level it would reach. Stat lines are the kit's to write. */
export function rewardLine(r: Exclude<PassReward, { type: 'stat' }>, level: number): string {
  const m = mk(level);
  switch (r.type) {
    case 'jet': return `the belt runs ${JET_BELT}x as fast`;
    case 'overclock': return `every dropper ${pct(OVERCLOCK_STEP)} faster`;
    case 'polish': return `the refiner pays +${pct(POLISH_STEP)}`;
    case 'coupon': return `tycoon pads cost ${pct(COUPON_OFF)} less`;
    case 'headstart': return 'Rebirth leaves two droppers and an upgrader';
    case 'goldhp': return `+${r.n} gold health, right now`;
    case 'token': return 'one more Rebirth this match';
    case 'machine':
      switch (r.id) {
        case 'goose': return `lays an egg worth ${r1(GOOSE_VALUE * m)} every ${GOOSE_MS / 1000}s`;
        case 'meteor': return `ore worth ${r1(METEOR_VALUE * m)} falls every ${METEOR_MS / 1000}s`;
        case 'tesla': return `every ${TESLA_MS / 1000}s, +${r1(TESLA_FLAT * m)} to all ore on the belt`;
        case 'miner': return `${pct(Math.min(1, MINER_CHANCE * m))} chance to split a piece in two`;
        case 'cat': return `${pct(CAT_CHANCE * m)} of pieces pay ${CAT_MULT}x`;
        case 'vault': return `${pct(VAULT_RATE)} interest every ${VAULT_MS / 1000}s, up to ${r1(VAULT_CAP * m)}`;
        case 'portal': return `${pct(PORTAL_CHANCE)} of pieces ride the belt twice`;
        case 'cannon': return `every ${CANNON_PIECES} pieces, fires for ${r1(CANNON_DAMAGE * m)}`;
      }
      break;
    case 'gear':
      switch (r.id) {
        case 'ingot': return `every ${INGOT_EVERY}th Fray also throws an ingot for ${r1(INGOT_DAMAGE * m)}`;
        case 'eight': return `one ball a rack explodes for ${r1(EIGHT_DAMAGE * m)}`;
        case 'parachute': return `survive one killing blow with ${PARACHUTE_GOLD_HP} gold health`;
      }
  }
  return '';
}
