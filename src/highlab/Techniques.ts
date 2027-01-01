import { skill, tagsOf, type Skill, type Tag } from './Skill';

/**
 * The training effects of the holographic grounds: a technique makes an ability, and two mods bend it. Every row is
 * plain numbers for `LabFight`. Text says what it does and never a number the row might drift away from; the podium
 * prints the real numbers beside it.
 */

export interface TechDef { id: string; name: string; drawer: string; text: string; s: Skill; /** Only fits Q. */ ult?: boolean }
export interface ModDef { id: string; name: string; drawer: string; text: string; /** It must have one of these. Nothing here means anything will do. */ needs?: readonly Tag[]; apply(s: Skill): void }

export const TECH_DRAWERS = ['Shots', 'Blades', 'Blasts', 'Beams', 'Movement', 'Fields', 'Guards', 'Summons', 'Finishers'] as const;
export const MOD_DRAWERS = ['Power', 'Flight', 'Affliction', 'Rhythm', 'Blessing', 'Lasting'] as const;

const t = (id: string, name: string, drawer: (typeof TECH_DRAWERS)[number], text: string, s: Partial<Skill>, ult = false): TechDef => ({ id, name, drawer, text, s: skill(s), ...(ult ? { ult } : {}) });

export const TECHS: readonly TechDef[] = [
  // ── Shots
  t('heavy', 'Heavy Bolt', 'Shots', 'Launch one high-damage projectile.', { look: 'bolt', dmg: 24, cd: 4200, speed: 620, range: 620, r: 11, wind: 120 }),
  t('fan', 'Triple Fan', 'Shots', 'Three shots in a fan.', { look: 'orb', dmg: 9, n: 3, fan: 0.5, cd: 3800 }),
  t('volley', 'Rapid Volley', 'Shots', 'Six quick shots, one after another.', { look: 'needle', dmg: 4.5, times: 6, every: 80, cd: 4200, speed: 720, r: 5 }),
  t('disc', 'Returning Disc', 'Shots', 'A disc that flies out, passes through everyone and comes back.', { look: 'disc', dmg: 11, cd: 4200, range: 330, r: 14, pierce: 9, back: true }),
  t('bomb', 'Arcing Bomb', 'Shots', 'Lob a bomb over everything. It bursts where it lands.', { look: 'bomb', lob: true, dmg: 20, cd: 5000, range: 420, speed: 460, boom: 78 }),
  t('seekers', 'Seeker Swarm', 'Shots', 'Four little stars that hunt the enemy down.', { look: 'star', dmg: 5.5, n: 4, fan: 2.2, home: 3.6, speed: 380, range: 640, r: 6, cd: 5200 }),
  t('harpoon', 'Chain Harpoon', 'Shots', 'A harpoon that drags whoever it hits back to you, dazed.', { look: 'hook', dmg: 15, reel: true, stun: 250, speed: 820, range: 440, r: 8, cd: 5600 }),
  t('wave', 'Crescent Wave', 'Shots', 'A wide crescent that cuts through everything in its path.', { look: 'crescent', dmg: 15, speed: 500, range: 460, r: 24, pierce: 9, cd: 4500 }),
  t('ricochet', 'Ricochet', 'Shots', 'A shot that bounces off the walls four times.', { look: 'shell', dmg: 13, speed: 660, range: 1800, r: 8, bounce: 4, cd: 4600 }),
  // ── Blades
  t('cleave', 'Great Cleave', 'Blades', 'One huge swing in front of you.', { form: 'arc', look: 'steel', dmg: 22, r: 108, fan: 2.4, cd: 4000, wind: 100 }),
  t('whirl', 'Whirlwind', 'Blades', 'Spin round three times, cutting everyone near you.', { form: 'ring', look: 'steel', dmg: 8.5, r: 86, times: 3, every: 190, cd: 5500 }),
  t('thrust', 'Long Thrust', 'Blades', 'A thrust three times as long as your arm.', { form: 'beam', look: 'steel', dmg: 19, range: 215, r: 16, cd: 3600 }),
  t('flurry', 'Flurry', 'Blades', 'Five fast cuts.', { form: 'arc', look: 'steel', dmg: 5.5, r: 74, fan: 1.6, times: 5, every: 85, cd: 4200 }),
  t('rising', 'Rising Cut', 'Blades', 'A cut that throws them away from you.', { form: 'arc', look: 'crescent', dmg: 16, r: 84, fan: 1.8, knock: 420, cd: 4800 }),
  t('cross', 'Cross Slash', 'Blades', 'Two cuts, then a crescent flies on from them.', { form: 'arc', look: 'steel', dmg: 9, r: 78, fan: 1.7, times: 2, every: 140, trail: 10, cd: 4600 }),
  // ── Blasts
  t('nova', 'Nova', 'Blasts', 'A burst all around you.', { form: 'ring', look: 'holy', dmg: 17, r: 118, cd: 5200, wind: 160 }),
  t('meteor', 'Meteor', 'Blasts', 'Call a meteor down on a spot.', { form: 'drop', look: 'fire', dmg: 32, r: 82, delay: 850, range: 560, cd: 6500 }),
  t('barrage', 'Sky Barrage', 'Blasts', 'Seven small strikes scattered round a spot.', { form: 'drop', look: 'star', dmg: 10, n: 7, gap: 120, r: 42, delay: 500, every: 110, range: 560, cd: 7000 }),
  t('fissure', 'Fissure', 'Blasts', 'The ground splits in a line away from you.', { form: 'drop', look: 'spike', dmg: 15, n: 6, line: 58, r: 38, delay: 160, every: 70, cd: 5000 }),
  t('quake', 'Quake', 'Blasts', 'Three shocks, each wider than the last.', { form: 'ring', look: 'spike', dmg: 9, r: 74, times: 3, every: 320, grow: 36, slow: 0.25, cd: 6500 }),
  t('mark', 'Mark of Doom', 'Blasts', 'Brands the nearest enemy. A second later it goes off on them, wherever they are.', { form: 'drop', look: 'void', dmg: 18, stick: true, r: 56, delay: 1100, range: 420, cd: 6000 }),
  // ── Beams
  t('lance', 'Lance of Light', 'Beams', 'After a moment, a beam strikes everything in a line.', { form: 'beam', look: 'holy', dmg: 23, range: 680, r: 10, wind: 320, cd: 5000 }),
  t('sweep', 'Sweeping Ray', 'Beams', 'A ray that sweeps across in front of you.', { form: 'beam', look: 'fire', dmg: 4.2, range: 330, r: 9, times: 9, every: 55, fan: 1.5, cd: 5200 }),
  t('pulse', 'Pulse Beam', 'Beams', 'Four beams, one after another.', { form: 'beam', look: 'bolt', dmg: 7.5, range: 460, r: 7, times: 4, every: 170, cd: 5000 }),
  t('drain', 'Life Tether', 'Beams', 'A line to the nearest enemy that drains them into you until it snaps.', { form: 'tether', look: 'void', dmg: 2.6, range: 250, life: 2400, tick: 200, leech: 0.4, cd: 7500 }),
  t('storm', 'Storm Link', 'Beams', 'A crackling line to the nearest enemy that shocks and slows them.', { form: 'tether', look: 'bolt', dmg: 3.4, range: 310, life: 1800, tick: 200, slow: 0.25, slowMs: 400, cd: 6500 }),
  // ── Movement
  t('rush', 'Piercing Rush', 'Movement', 'Dash through people, hurting each one.', { form: 'move', look: 'steel', dmg: 15, range: 230, ms: 180, r: 26, cd: 4800 }),
  t('blink', 'Blink', 'Movement', 'Vanish and appear at the cursor.', { form: 'move', look: 'void', move: 'blink', range: 220, cd: 4200 }),
  t('leap', 'Leap Slam', 'Movement', 'Jump to the cursor and slam down.', { form: 'move', look: 'spike', move: 'leap', dmg: 18, range: 290, ms: 420, r: 76, cd: 6000 }),
  t('disengage', 'Disengage', 'Movement', 'Dash away from the cursor, much faster for a moment after.', { form: 'move', look: 'feather', range: 210, ms: 170, away: true, haste: 0.35, selfMs: 1500, cd: 5000 }),
  t('comet', 'Comet Step', 'Movement', 'A short dash that ends in a burst.', { form: 'move', look: 'fire', dmg: 6, range: 160, ms: 140, r: 22, after: 13, cd: 4600 }),
  t('charge', 'Bull Charge', 'Movement', 'A long, slower charge that stuns.', { form: 'move', look: 'holy', dmg: 14, range: 330, ms: 420, r: 30, stun: 550, cd: 7500 }),
  // ── Fields
  t('burning', 'Burning Ground', 'Fields', 'Set a patch of floor alight.', { form: 'zone', look: 'fire', dmg: 4.5, r: 74, life: 4000, tick: 400, range: 420, cd: 7000 }),
  t('well', 'Gravity Well', 'Fields', 'A dark pool that drags people to its middle.', { form: 'zone', look: 'void', dmg: 3, r: 112, life: 3000, tick: 300, pull: 130, range: 420, cd: 8500 }),
  t('frost', 'Frost Field', 'Fields', 'Ice that slows whoever stands on it.', { form: 'zone', look: 'frost', dmg: 3, r: 98, life: 4500, tick: 400, slow: 0.4, slowMs: 700, range: 420, cd: 8000 }),
  t('thorns', 'Thorn Wall', 'Fields', 'A row of thorns across the cursor.', { form: 'zone', look: 'thorn', dmg: 5, n: 5, line: 46, r: 28, life: 5000, tick: 350, range: 380, cd: 8500 }),
  t('mines', 'Mine Trio', 'Fields', 'Three mines that go off when somebody comes near.', { form: 'trap', look: 'bomb', dmg: 15, n: 3, gap: 44, r: 58, life: 9000, range: 340, cd: 8000 }),
  t('sanctuary', 'Sanctuary', 'Fields', 'Holy ground that burns enemies, and heals you as you cast it.', { form: 'zone', look: 'holy', dmg: 3, r: 90, life: 4000, tick: 400, follow: true, heal: 12, cd: 9000 }),
  // ── Guards
  t('bulwark', 'Bulwark', 'Guards', 'A shield that soaks up damage.', { form: 'self', look: 'holy', shield: 34, selfMs: 6000, cd: 9000 }),
  t('ironskin', 'Iron Skin', 'Guards', 'Take much less damage for a while.', { form: 'self', look: 'steel', ward: 0.45, selfMs: 3000, cd: 9000 }),
  t('mirror', 'Mirror Guard', 'Guards', 'For a moment, half of every hit goes back to whoever dealt it.', { form: 'self', look: 'frost', mirror: 0.5, ward: 0.3, selfMs: 2200, cd: 9500 }),
  t('wind', 'Second Wind', 'Guards', 'Heal, shake off anything slowing you, and move a little faster.', { form: 'self', look: 'feather', heal: 28, cleanse: true, haste: 0.15, selfMs: 1500, cd: 10000 }),
  t('warcry', 'War Cry', 'Guards', 'Hit harder for a while.', { form: 'self', look: 'fire', might: 0.4, selfMs: 4500, cd: 9500 }),
  t('overdrive', 'Overdrive', 'Guards', 'Move faster, and everything you do recharges faster.', { form: 'self', look: 'bolt', haste: 0.3, rush: 0.35, selfMs: 4500, cd: 9500 }),
  // ── Summons
  t('squire', 'Squire', 'Summons', 'A little swordsman who fights beside you.', { form: 'minion', look: 'steel', minion: 'squire', dmg: 6, hp: 45, life: 12000, cd: 10000 }),
  t('sharpshooter', 'Sharpshooter', 'Summons', 'A little archer who shoots from far off.', { form: 'minion', look: 'arrow', minion: 'archer', dmg: 5, hp: 26, life: 12000, cd: 10000 }),
  t('bombers', 'Bombers', 'Summons', 'Three little runners who blow up when they get there.', { form: 'minion', look: 'bomb', minion: 'bomber', n: 3, dmg: 0.1, burst: 13, hp: 12, life: 7000, cd: 9500 }),
  t('wolves', 'Wolf Pair', 'Summons', 'Two fast wolves that bite.', { form: 'minion', look: 'feather', minion: 'wolf', n: 2, dmg: 4, hp: 24, life: 9000, cd: 10500 }),
  t('turret', 'Turret', 'Summons', 'A turret at the cursor that shoots whoever is near.', { form: 'minion', look: 'bullet', minion: 'turret', dmg: 5, hp: 60, life: 10000, range: 300, cd: 11000 }),
  t('blades', 'Orbiting Blades', 'Summons', 'Three blades circle you, cutting anyone they touch.', { form: 'orbit', look: 'steel', n: 3, dmg: 6, r: 74, life: 6000, cd: 9000 }),
  // ── Finishers
  t('judgement', 'Judgement', 'Finishers', 'A beam as wide as a road.', { form: 'beam', look: 'holy', dmg: 50, range: 1100, r: 46, wind: 700 }, true),
  t('starfall', 'Starfall', 'Finishers', 'The sky empties itself onto the field.', { form: 'drop', look: 'star', dmg: 17, n: 18, gap: 270, r: 58, delay: 600, every: 90, range: 700 }, true),
  t('cataclysm', 'Cataclysm', 'Finishers', 'Everything near you is blown away.', { form: 'ring', look: 'fire', dmg: 46, r: 215, wind: 600, knock: 460 }, true),
  t('thousand', 'Thousand Cuts', 'Finishers', 'Fifteen cuts, too fast to follow.', { form: 'arc', look: 'crescent', dmg: 5.4, r: 125, fan: 2.4, times: 15, every: 60 }, true),
  t('ascend', 'Ascension', 'Finishers', 'For seven seconds: stronger, faster, tougher.', { form: 'self', look: 'holy', might: 0.35, haste: 0.25, ward: 0.25, rush: 0.3, shield: 20, selfMs: 7000 }, true),
  t('legion', 'Call the Legion', 'Finishers', 'Five squires come down to fight.', { form: 'minion', look: 'steel', minion: 'squire', n: 5, dmg: 4, hp: 32, life: 11000 }, true),
];

const m = (id: string, name: string, drawer: (typeof MOD_DRAWERS)[number], text: string, needs: readonly Tag[] | null, apply: (s: Skill) => void): ModDef => ({ id, name, drawer, text, ...(needs ? { needs } : {}), apply });
/** Percentages of what the technique already has. */
const by = (s: Skill, k: number): void => { s.dmg *= k; s.after *= k; s.trail *= k; s.burst *= k; };

export const MODS: readonly ModDef[] = [
  // ── Power: when it hits harder
  m('heavier', 'Heavier', 'Power', 'Hits much harder, and takes a little longer to come back.', ['hit'], (s) => { by(s, 1.3); s.cd *= 1.15; }),
  m('farshot', 'Long Reach', 'Power', 'Deals more the further away they are.', ['hit'], (s) => { s.far += 0.6; }),
  m('close', 'Point Blank', 'Power', 'Deals more the closer they are.', ['hit'], (s) => { s.near += 0.55; }),
  m('execute', 'Executioner', 'Power', 'Deals half as much again to anyone under a third of their health.', ['hit'], (s) => { s.low += 0.5; }),
  m('opener', 'First Blood', 'Power', 'Deals much more to anyone who is nearly unhurt.', ['hit'], (s) => { s.fresh += 0.5; }),
  m('desperate', 'Desperation', 'Power', 'Deals more the more health you have lost.', ['hit'], (s) => { s.hurt += 0.6; }),
  m('keen', 'Keen Eye', 'Power', 'One hit in five lands twice as hard.', ['hit'], (s) => { s.crit += 0.2; }),
  m('running', 'Running Start', 'Power', 'Deals more while you are moving.', ['hit'], (s) => { s.moving += 0.25; }),
  m('planted', 'Planted Feet', 'Power', 'Deals more if you have stood still for half a second.', ['hit'], (s) => { s.planted += 0.4; }),
  m('slayer', 'Giant Slayer', 'Power', 'Also deals a share of their full health, the bigger the better.', ['hit'], (s) => { s.giant += 0.02; }),
  m('grudge', 'Grudge', 'Power', 'Each hit on the same enemy makes the next one stronger.', ['hit'], (s) => { s.grudge += 0.07; }),
  m('ambush', 'Ambush', 'Power', 'Deals much more from behind.', ['hit'], (s) => { s.behind += 0.6; }),
  // ── Flight: its shape
  m('extra', 'Two More', 'Flight', 'Two more of them, each a little weaker.', ['shot'], (s) => { s.n += 2; s.fan = Math.max(s.fan, 0.34) * 1.2; by(s, 0.72); }),
  m('swift', 'Swift', 'Flight', 'Flies much faster and further.', ['shot'], (s) => { s.speed *= 1.55; s.range *= 1.2; }),
  m('homing', 'Homing', 'Flight', 'Turns toward the enemy as it flies.', ['shot'], (s) => { s.home += 2.4; }),
  m('piercing', 'Piercing', 'Flight', 'Goes through everyone it hits.', ['shot'], (s) => { s.pierce += 9; s.dmg *= 1.08; }),
  m('bouncing', 'Bouncing', 'Flight', 'Bounces off three walls.', ['shot'], (s) => { s.bounce += 3; s.range *= 1.8; }),
  m('return', 'Boomerang', 'Flight', 'Comes back to you, and can hit again on the way.', ['shot'], (s) => { s.back = true; s.pierce += 9; }),
  m('splitting', 'Splitting', 'Flight', 'Breaks into three when it hits or runs out.', ['shot'], (s) => { s.split += 3; }),
  m('explosive', 'Explosive Tip', 'Flight', 'Bursts when it hits.', ['shot'], (s) => { s.boom = Math.max(s.boom * 1.3, 54); }),
  m('weaving', 'Weaving', 'Flight', 'Swings from side to side, covering more ground, and hits a little harder.', ['shot'], (s) => { s.weave += 34; s.dmg *= 1.12; }),
  m('giantshot', 'Slow Giant', 'Flight', 'Twice the size, half the speed, and harder.', ['shot'], (s) => { s.r *= 2; s.speed *= 0.55; s.dmg *= 1.28; }),
  m('wider', 'Wider', 'Flight', 'Reaches much further round.', ['area', 'swing'], (s) => { s.r *= 1.35; if (s.form === 'arc') s.fan *= 1.2; }),
  m('longer', 'Longer', 'Flight', 'Reaches further out.', ['shot', 'swing', 'move'], (s) => { s.range *= 1.4; if (s.form === 'arc' || s.form === 'ring') s.r *= 1.2; }),
  // ── Affliction: what it leaves on them
  m('burning', 'Burning', 'Affliction', 'Sets them alight.', ['hit'], (s) => { s.burn += 4; }),
  m('chilling', 'Chilling', 'Affliction', 'Slows them.', ['hit'], (s) => { s.slow = Math.min(0.6, s.slow + 0.3); s.slowMs += 400; }),
  m('concuss', 'Concussive', 'Affliction', 'Stuns them for a moment.', ['hit'], (s) => { s.stun += s.times > 1 || s.n > 3 ? 160 : 450; }),
  m('shove', 'Shoving', 'Affliction', 'Throws them away from you.', ['hit'], (s) => { s.knock += 340; }),
  m('magnet', 'Magnetic', 'Affliction', 'Drags them toward you.', ['hit'], (s) => { s.knock -= 300; }),
  m('bleeding', 'Rending', 'Affliction', 'Makes them bleed whenever they move.', ['hit'], (s) => { s.bleed += 5; }),
  m('exposing', 'Exposing', 'Affliction', 'They take more from everything you do for a while.', ['hit'], (s) => { s.expose += 0.15; }),
  m('weakening', 'Weakening', 'Affliction', 'They deal less to you for a while.', ['hit'], (s) => { s.weaken += 0.2; }),
  m('doom', 'Doomed', 'Affliction', 'A second later, they feel a third of it again.', ['hit'], (s) => { s.doom += 0.35; }),
  m('chain', 'Chain Lightning', 'Affliction', 'Jumps to another enemy, or strikes the same one again if they are alone.', ['hit'], (s) => { s.zap += 0.35; }),
  // ── Rhythm: how it is cast
  m('encore', 'Encore', 'Rhythm', 'Goes off a second time, half as strong.', null, (s) => { s.echo += 0.5; s.cd *= 1.1; }),
  m('quick', 'Quick Hands', 'Rhythm', 'Comes back much sooner, a little weaker.', null, (s) => { s.cd *= 0.72; by(s, 0.92); }),
  m('stock', 'Two in Hand', 'Rhythm', 'Holds two uses.', null, (s) => { s.stock += 1; }),
  m('overload', 'Overload', 'Rhythm', 'Much stronger, and takes much longer to come back.', ['hit'], (s) => { by(s, 1.8); s.cd *= 1.4; }),
  m('blood', 'Blood Price', 'Rhythm', 'Costs some of your health, and hits far harder.', ['hit'], (s) => { by(s, 1.5); s.cost += 0.05; }),
  m('refund', 'Hot Streak', 'Rhythm', 'Landing it brings it back sooner.', ['hit'], (s) => { s.refund += 0.3; }),
  m('third', 'Third Time', 'Rhythm', 'Every third use lands twice as hard.', ['hit'], (s) => { s.third += 1; }),
  m('aftershock', 'Aftershock', 'Rhythm', 'A burst goes off around you as well.', null, (s) => { s.after += 8; }),
  m('parting', 'Parting Gift', 'Rhythm', 'Leaves a bomb where you stood.', null, (s) => { s.gift += 14; }),
  m('footwork', 'Footwork', 'Rhythm', 'You slip a short way in the direction you are moving.', null, (s) => { s.step += 95; }),
  m('patient', 'Patience', 'Rhythm', 'A longer wind-up, and hits harder.', ['hit'], (s) => { s.wind += 260; by(s, 1.35); }),
  // ── Blessing: what it does for you
  m('leech', 'Leeching', 'Blessing', 'Heals you for part of what it deals.', ['hit'], (s) => { s.leech += 0.25; }),
  m('guarded', 'Guarded', 'Blessing', 'Gives you a small shield.', null, (s) => { s.shield += 9; }),
  m('mending', 'Mending', 'Blessing', 'Heals you a little.', null, (s) => { s.heal += 8; }),
  m('fleet', 'Fleet', 'Blessing', 'You move faster for a while after.', null, (s) => { s.haste += 0.22; }),
  m('warding', 'Warding', 'Blessing', 'You take less damage for a while after.', null, (s) => { s.ward = Math.min(0.6, s.ward + 0.18); }),
  m('inspired', 'Inspired', 'Blessing', 'You hit harder for a while after.', null, (s) => { s.might += 0.14; }),
  m('prickly', 'Prickly', 'Blessing', 'For a while, anyone who hits you is hurt.', null, (s) => { s.thorns += 4; }),
  m('cleansing', 'Cleansing', 'Blessing', 'Shakes off slows, burns and poison, and heals you a little.', null, (s) => { s.cleanse = true; s.heal += 4; }),
  // ── Lasting: fields, traps and summons
  m('lasting', 'Lasting', 'Lasting', 'Stays much longer.', ['lasting', 'summon'], (s) => { s.life *= 1.5; }),
  m('onemore', 'One More', 'Lasting', 'One more of them.', ['summon', 'lasting'], (s) => { s.n += 1; s.gap = Math.max(s.gap, 58); by(s, 0.92); }),
  m('hardy', 'Hardy', 'Lasting', 'Summons have twice the health.', ['summon'], (s) => { s.hp *= 2; }),
  m('angry', 'Angry', 'Lasting', 'Hurts more, more often.', ['summon', 'lasting'], (s) => { by(s, 1.3); s.tick *= 0.9; }),
  m('deathburst', 'Last Laugh', 'Lasting', 'Each one blows up when it ends.', ['summon', 'lasting'], (s) => { s.burst += 11; }),
  m('growing', 'Growing', 'Lasting', 'Spreads as it lasts.', ['spread'], (s) => { s.grow += s.r * 0.5; }),
  m('clinging', 'Clinging', 'Lasting', 'Follows you around, and hurts a little more.', ['placed'], (s) => { s.follow = true; s.loyal = true; s.dmg *= 1.1; }),
  m('vortex', 'Vortex', 'Lasting', 'Drags people toward its middle.', ['area', 'lasting'], (s) => { s.pull += 95; }),
];

export const TECH_MAP = new Map(TECHS.map((x) => [x.id, x]));
export const MOD_MAP = new Map(MODS.map((x) => [x.id, x]));

export type SkillSlot = 'e' | 'r' | 'f' | 'q';
export const SKILL_SLOTS: readonly SkillSlot[] = ['e', 'r', 'f', 'q'];

export function modFits(mod: ModDef, tech: TechDef): boolean {
  if (!mod.needs) return true;
  const tags = tagsOf(tech.s);
  return mod.needs.some((n) => tags.has(n));
}

/** Any technique can be a Q, where it is bigger; the finishers are made for it. */
export function buildSkill(tech: TechDef, mods: readonly (ModDef | undefined)[], slot: SkillSlot): Skill {
  const s: Skill = { ...tech.s };
  if (slot === 'q' && !tech.ult) {
    by(s, 1.9); s.r *= 1.3; s.range *= 1.15; s.life *= 1.25; s.hp *= 1.4; s.heal *= 1.6; s.shield *= 1.6; s.selfMs *= 1.4;
    if (s.form === 'shot' && s.n > 1) s.n += 2;
  }
  for (const mod of mods) if (mod && modFits(mod, tech)) mod.apply(s);
  if (slot === 'q') { s.cd = 400; s.stock = 1; s.refund = 0; }
  s.n = Math.min(24, Math.round(s.n));
  s.stun = Math.min(1100, s.stun);
  return s;
}
