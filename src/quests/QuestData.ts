import { benchKeeper } from '../boss/venom/VenomSave';
import { seededRng } from '../data/MutationTree';
import type { Giver, GiverId, LineId, Quest, QuestBounty, QuestReward, QuestTask } from './QuestTypes';

/**
 * Every quest. Task text is written by `QuestText.ts` from the task itself, so it can never say the wrong number.
 * Bounty ids are saved nowhere but must be unique. Run `node .check-quests.mjs` after a change.
 *
 * Only add a quest at the end of a line: a save remembers how many of a giver's quests are done, not which.
 */

const q = (name: string, brief: string, reward: QuestReward, ...tasks: QuestTask[]): Quest => ({ name, brief, reward, tasks });
const bounty = (name: string, element: string, level: number, mega?: QuestBounty['mega']): QuestTask => ({
  on: 'bounty', bounty: { id: name.toLowerCase().replace(/[^a-z]+/g, '-'), name, element, level, mega },
});

const HUNT: Quest[] = [
  q('Fresh Tracks', 'Bring down three. Any three.', { shards: 60 }, { on: 'win', n: 3 }),
  q('Two Scents', 'I am fire and life. Beat me one of each.', { shards: 80 }, { on: 'win', n: 1, vs: ['fire'] }, { on: 'win', n: 1, vs: ['life'] }),
  q('First Name on the Board', 'Cinderjaw is wanted. Pick BOUNTY in the duel menu to find him.', { shards: 100, crate: 'item-common' }, bounty('Old Cinderjaw', 'fire', 2)),
  q('Thin the Herd', 'Not the same one six times, either.', { shards: 120 }, { on: 'win', n: 6 }, { on: 'win', n: 4, each: 'vs' }),
  q('Bigger Game', 'These ones bite back.', { shards: 140 }, { on: 'win', n: 3, minDifficulty: 3 }),
  q('The Drowned Stag', 'It drinks from the deep end. Learn water first, then take it.', { shards: 170 }, { on: 'win', n: 2, vs: ['water'] }, bounty('The Drowned Stag', 'water', 5)),
  q('Keep the Coat Clean', 'Win, and come back with most of your blood still in you.', { shards: 180 }, { on: 'win', n: 3, minHp: 0.6 }),
  q('Quick and Quiet', 'Short fights. A long one scares off the rest.', { shards: 190 }, { on: 'win', n: 3, within: 45 }),
  q('Two on the Fence', 'Two posters. Two pelts.', { shards: 240 }, bounty('Mossback', 'earth', 8), bounty('Thistle', 'life', 8)),
  q('The Hide Trade', 'Rosa sells what I skin. She has been skimming.', { shards: 260, element: 'leather' }, { on: 'win', n: 5 }, bounty('Rawhide Rosa', 'leather', 10)),
  q('Cold Trail', 'Ice does not leave a scent. Ask around, then find it.', { shards: 270 }, { on: 'win', n: 8, each: 'vs' }, bounty('Whitefang', 'ice', 10)),
  q('Eyes in the Dark', 'Expert ones. They know you are coming.', { shards: 290 }, { on: 'win', n: 3, minDifficulty: 4 }, { on: 'win', n: 1, vs: ['shadow'] }),
  q('Plain Knife', 'Base elements only. A good hunter needs nothing fancy.', { shards: 290 }, { on: 'win', n: 4, as: 'base', minDifficulty: 3 }),
  q('Something in the Storm', 'It killed two of my dogs. Bring it down.', { shards: 330 }, bounty('Thunder Mag', 'electricity', 13)),
  q('The Long Stalk', 'Fifteen. Pack a lunch.', { shards: 360 }, { on: 'win', n: 15 }),
  q('Clean Skins', 'Torn pelts sell for half. Hard ones, hardly a scratch on you.', { shards: 380 }, { on: 'win', n: 3, minHp: 0.7, minDifficulty: 3 }),
  q('Three Heads', 'Three posters left on the wall. Clear it.', { shards: 480 }, bounty('Silkfoot', 'soul', 13), bounty('Gravel Tom', 'gravity', 14), bounty('The Clockmaker', 'sand', 15)),
  q('Top of the Chain', 'Nightmares. The word is not for show.', { shards: 500 }, { on: 'win', n: 2, minDifficulty: 5 }),
  q('Nothing Left to Track', 'One of everything. Well. Fifteen of everything.', { shards: 520 }, { on: 'win', n: 15, each: 'vs' }),
  q('The Glass Eagle', 'It has circled my camp for a year. Tonight it comes down.', { shards: 800, element: 'obsidian' }, { on: 'win', n: 5, minDifficulty: 4 }, bounty('The Glass Eagle', 'obsidian', 19)),
];

const VENOM: Quest[] = [
  q('Wear the Goggles', 'Ruin something first. Then go and use something you made.', { nuclei: 1, shards: 40 }, { on: 'explode', n: 1 }, { on: 'win', n: 1, as: 'lab' }),
  q('Two Vials, Steady Hand', 'One discovery is luck. Make it two.', { nuclei: 1, shards: 50 }, { on: 'fused', n: 2 }),
  q('Write It Down', 'Brew two you already know, and find a third. I will lend you my notes.', { nuclei: 1, shards: 60, journal: 'lab' }, { on: 'fused', n: 3 }, { on: 'sample', n: 2 }),
  q('Field Trial', 'It works in the flask. Does it work in a fight?', { nuclei: 1, shards: 80 }, { on: 'win', n: 3, as: 'lab' }),
  q('Controlled Demolition', 'Pour the same vial twice if you run out of ideas. There is something under this bench: the key is your pay.', { nuclei: 1, shards: 80, key: 'trapdoor' }, { on: 'explode', n: 3 }),
  q('Half the Rack', 'Five discoveries. There are ten on the first shelf.', { nuclei: 2, shards: 100 }, { on: 'fused', n: 5 }),
  q('Side by Side', 'Two different brews, both tested.', { nuclei: 1, shards: 120 }, { on: 'win', n: 2, as: 'lab', each: 'as' }),
  q('Taste Test', 'Four samples. Do not actually taste them.', { nuclei: 2, shards: 110 }, { on: 'sample', n: 4 }),
  q('Know Your Reagents', 'Beat each of the five you have been pouring.', { nuclei: 2, shards: 150 }, { on: 'win', n: 5, vs: 'base', each: 'vs' }),
  q('Something Is Growing', 'It got under the floorboards. Seven discoveries and you can keep it.', { nuclei: 2, shards: 180, element: 'spore' }, { on: 'fused', n: 7 }, { on: 'win', n: 4, as: 'lab' }),
  q('Good Containment', 'Win without spilling much of yourself.', { nuclei: 2, shards: 170 }, { on: 'win', n: 2, as: 'lab', minHp: 0.5 }),
  q('The Full Rack', 'Every base pair there is. All ten.', { nuclei: 3, shards: 240 }, { on: 'fused', n: 10 }),
  q('Other People\'s Work', 'Someone else is brewing. Go and see how theirs hold up.', { nuclei: 2, shards: 200 }, { on: 'win', n: 6, vs: 'lab', each: 'vs' }),
  q('The Other Shelf', 'Abstract vials. Climb Legends for them, and buy the lab its first upgrade.', { nuclei: 4, shards: 260 }, { on: 'fused', n: 1, abstract: true }),
  q('Stress Test', 'Hard opponents, home-made weapons.', { nuclei: 2, shards: 240 }, { on: 'win', n: 3, as: 'lab', minDifficulty: 3 }),
  q('Do Not Mix', 'So I can write down that you should not.', { nuclei: 3, shards: 220 }, { on: 'explode', n: 5 }, { on: 'sample', n: 3 }),
  q('Second Opinion', 'Once is an accident. Three abstract mixes is a result.', { nuclei: 4, shards: 280 }, { on: 'fused', n: 3, abstract: true }),
  q('All Day in the Field', 'Five different brews, five wins.', { nuclei: 3, shards: 320 }, { on: 'win', n: 5, as: 'lab', each: 'as' }),
  q('Patient Zero', 'He was my assistant. Bring him back. Gently is optional.', { nuclei: 3, shards: 350 }, bounty('Patient Zero', 'growth', 14)),
  q('The One You Cannot See', 'It left the jar on its own. Thirteen discoveries, and catch it.', { nuclei: 5, shards: 600, element: 'gas' }, { on: 'fused', n: 13 }, bounty('The Leak', 'gas', 16)),
];

const pair = (name: string, ally: string, element: string, second: string, level: number, mega?: QuestBounty['mega']): QuestTask => {
  const t = bounty(name, element, level, mega) as Extract<QuestTask, { on: 'bounty' }>;
  t.bounty.pair = { ally, second };
  return t;
};

/** Venom's second line, once the thing under the bench is beaten. This is where Divine Nuclei come from. */
const VENOM_HARD: Quest[] = [
  q('Grave Goods', 'You found the other laboratory. Mix one focus up here, and ruin two flasks down there.', { divine: 1, shards: 300 }, { on: 'mixed', n: 1 }, { on: 'explode', n: 2, grave: true }),
  q('Bring a Friend', 'Two of them. I have hired you somebody. Pick BOUNTY in the duel menu.', { divine: 1, shards: 320 }, pair('Slick and Spark', 'ice', 'oil', 'creation', 14)),
  q('It Will Not Hold', 'Two bases and an abstract. Then beat all three back into it.', { divine: 2, shards: 340 }, { on: 'stabilised', n: 1 }),
  q('The Far Shelf', 'Four abstract mixes. They bite the glass.', { divine: 2, shards: 360 }, { on: 'fused', n: 4, abstract: true }),
  q('The Forbidden Key', 'I had the way down locked for a reason. Beat it once more, mix two focuses in the grave, and I will give you the key.', { divine: 2, shards: 400, key: 'forbidden' }, { on: 'venom', n: 1 }, { on: 'mixed', n: 2, lab: 'disgraced' }),
  q('Narrow Minds', 'A focus makes you better at one thing. Show me the one thing.', { divine: 2, shards: 380 }, { on: 'win', n: 4, minDifficulty: 3, focus: true }, { on: 'mixed', n: 5 }),
  q('Held Down', 'Three stabilised, and none of them happy about it.', { divine: 3, shards: 420 }, { on: 'stabilised', n: 3 }),
  q('Bad Chemistry', 'A magnet and a suit of armour. Take somebody who can shout.', { divine: 2, shards: 440 }, pair('Polar Opposites', 'echo', 'magnet', 'metal', 18)),
  q('Peer Review', 'Abstract mixes, tested on people who are good at this.', { divine: 3, shards: 460 }, { on: 'win', n: 4, as: 'abstract', minDifficulty: 4 }, { on: 'fused', n: 6, abstract: true }),
  q('Ink on the Notes', 'Something has been drawing in my margins. It has a friend.', { divine: 3, shards: 600, element: 'ink' }, { on: 'mixed', n: 6, lab: 'lab' }, pair('The Margin Scribbler', 'rubber', 'ink', 'technology', 19)),
  q('Trial, With Gloves', 'Take the unstable ones out. See who falls over first.', { divine: 3, shards: 480 }, { on: 'win', n: 5, as: 'unstable', minDifficulty: 3 }),
  q('Second Dose', 'Me again, under the bench. Finish me with two different elements.', { divine: 3, shards: 500 }, { on: 'venom', n: 2, each: 'as' }),
  q('Grave Focus', 'Six focuses out of the grave. Then wear one where it matters.', { divine: 3, shards: 520 }, { on: 'mixed', n: 6, lab: 'disgraced' }, { on: 'win', n: 3, minDifficulty: 5, focus: true }),
  q('Loud and Quiet', 'One of them you will not see. The other one counts out loud.', { divine: 3, shards: 540 }, pair('Dread Arithmetic', 'plasma', 'silence', 'magic', 21)),
  q('Nothing, In a Jar', 'The hardest thing on my list is nothing at all. Bring me some.', { divine: 4, shards: 900, element: 'void' }, { on: 'stabilised', n: 5 }, bounty('The Empty Jar', 'void', 25)),
  q('Half the Table', 'Seven stabilised. I have cleared a shelf.', { divine: 4, shards: 600 }, { on: 'stabilised', n: 7 }, { on: 'explode', n: 4, grave: true }),
  q('Grave Fever', 'It glows, it is angry, and it used to be a professor. It kept its assistant.', { divine: 4, shards: 640 }, pair('Professor Halflife', 'magma', 'radiation', 'psychic', 24)),
  q('Under the Under', 'You have the key. Go down and see what it opens.', { divine: 4, shards: 700 }, { on: 'venom', n: 1, hard: true }),
  q('The Whole Shelf', 'Every abstract mix there is, and twenty focuses. I will need a bigger book.', { divine: 5, shards: 800 }, { on: 'fused', n: 10, abstract: true }, { on: 'mixed', n: 20 }),
  q('Last Orders', 'Ten unstable, one very old vintner, and we close the bench for the night.', { divine: 8, shards: 1500, element: 'alcohol' }, { on: 'stabilised', n: 10 }, pair('The Vintner', 'subterfuge', 'alcohol', 'gunpowder', 28, ['mega-watchers'])),
];

// ── Venom's third line: no end to it ─────────────────────────────────

const BREWS = ['clock+damage', 'damage+heal', 'heal+speed', 'damage+speed', 'clock+heal', 'clock+speed', 'burning+damage', 'brawler+heal'];
const CHORES: ((n: number) => [name: string, brief: string, ...tasks: QuestTask[]])[] = [
  (n) => ['Stock Rotation', 'Use up what is on the first shelf.', { on: 'win', n: 4 + n, as: 'lab', minDifficulty: 3 }],
  (n) => ['Sharp End', 'The abstract ones go off if you leave them.', { on: 'win', n: 3 + n, as: 'abstract', minDifficulty: 3 }],
  (n) => ['Shaken', 'Unstable ones. Gloves on.', { on: 'win', n: 3 + n, as: 'unstable', minDifficulty: 3 }],
  (n) => ['Quality Control', 'Four samples, and somebody to try them on.', { on: 'sample', n: 4 }, { on: 'win', n: 2 + n, minDifficulty: 4 }],
  (n) => ['Breakages', 'There is always a little of this.', { on: 'explode', n: 2 + n, grave: true }, { on: 'win', n: 2, minDifficulty: 4 }],
  (n) => ['Strong Cultures', 'Only the mutated ones. I scrape them afterwards.', { on: 'points', n: 40 + 15 * n, minMutation: 8 }],
  (n) => ['One Trick', 'Pick a focus and lean on it.', { on: 'win', n: 3 + n, minDifficulty: 4, focus: true }],
  (n) => ['Mixed Batch', 'A different element every time.', { on: 'win', n: 4 + n, each: 'as' }, { on: 'win', n: 1, minDifficulty: 5 }],
  () => ['Another Look Below', 'Back under the bench. It grows back.', { on: 'venom', n: 1 }],
  (n) => ['Night Shift', 'Nightmares. They keep the best hours.', { on: 'win', n: 1 + n, minDifficulty: 5 }],
];
/** Quest `n` (from 0). The ten chores in a different order every ten, each a little longer for the first few rounds. */
function endlessQuest(n: number): Quest {
  const round = Math.floor(n / CHORES.length), rng = seededRng(`venom-endless-${round}`), order = CHORES.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const at = n % CHORES.length, last = at === CHORES.length - 1, [name, brief, ...tasks] = CHORES[order[at]](Math.min(round, 3));
  const brew = BREWS[Math.floor(seededRng(`venom-pay-${n}`)() * BREWS.length)];
  return { name: `${name} #${n + 1}`, brief, tasks, reward: { divine: last ? 3 : 1, nuclei: 2, shards: 250, potions: [`${brew}:${last ? 'x' : 'g'}`], ...(last ? { crate: 'item-epic' as const } : {}) } };
}

const SILENCE: Quest[] = [
  q('Hush', 'Twenty-five. Make them quiet.', { corrupt: 40 }, { on: 'husk', n: 25 }),
  q('Close the Doors', 'Get six stretches of an isle behind you.', { corrupt: 50 }, { on: 'wave', n: 6 }),
  q('Names of the Dead', 'Some carry an element. Write those down.', { corrupt: 60, journal: 'husk' }, { on: 'husk', n: 40 }, { on: 'husk', n: 12, branded: true }),
  q('Put It Out', 'The burning ones.', { corrupt: 80 }, { on: 'husk', n: 8, elements: ['fire', 'oil', 'creation', 'hunt'] }),
  q('Still Standing', 'Eight stretches down one isle.', { corrupt: 90 }, { on: 'reach', wave: 8 }),
  q('Muffled Steps', 'A hundred.', { corrupt: 100 }, { on: 'husk', n: 100 }),
  q('The Loud One', 'One of them still gives orders. End it.', { corrupt: 130 }, { on: 'husk', n: 1, boss: true }),
  q('Cold Hands', 'The wet and the frozen.', { corrupt: 120 }, { on: 'husk', n: 10, elements: ['water', 'ice', 'growth', 'crystal'] }),
  q('A Long Night', 'Fifteen stretches of road. Sleep between, if you can.', { corrupt: 140 }, { on: 'wave', n: 15 }),
  q('Dead Weight', 'The marked ones that came back worse. Then we talk about guns.', { corrupt: 220, element: 'laser' }, { on: 'husk', n: 150 }, { on: 'husk', n: 15, minTier: 2 }),
  q('A Worse Room', 'Same work. Brutal.', { corrupt: 190 }, { on: 'husk', n: 60, difficulty: 'brutal' }),
  q('Do Not Flinch', 'Eight stretches down one isle. Brutal.', { corrupt: 210 }, { on: 'reach', wave: 8, difficulty: 'brutal' }),
  q('Wrong Shapes', 'Abstract husks. Brutal is where they walk.', { corrupt: 210 }, { on: 'husk', n: 15, category: 'abstract' }),
  q('Three Bells', 'Three bosses.', { corrupt: 240 }, { on: 'husk', n: 3, boss: true }),
  q('No Echo', 'Two hundred and fifty.', { corrupt: 250 }, { on: 'husk', n: 250 }),
  q('Nearly Morning', 'Fifteen stretches down one isle.', { corrupt: 300 }, { on: 'reach', wave: 15 }),
  q('Thrice Buried', 'Third-tier husks. They come near the end of an isle.', { corrupt: 300 }, { on: 'husk', n: 15, minTier: 3 }),
  q('The Worst Room', 'Masochistic. Fifty.', { corrupt: 340 }, { on: 'husk', n: 50, difficulty: 'masochistic' }),
  q('What Should Not Walk', 'Corrupt husks. Ten.', { corrupt: 360 }, { on: 'husk', n: 10, category: 'corrupt' }),
  q('Nobody Heard a Thing', 'Finish it. Then you may have my name.', { corrupt: 700, element: 'mute' }, { on: 'husk', n: 300 }, { on: 'husk', n: 3, boss: true }, { on: 'reach', wave: 12, difficulty: 'brutal' }),
];

const HARVEST: Quest[] = [
  q('Seed Money', 'Every mutation you cut down is worth points. Bring me ten.', { shards: 80, corrupt: 20, fuel: 1 }, { on: 'points', n: 10 }),
  q('Turn the Soil', 'Twenty more. The ground is hungry.', { shards: 100, corrupt: 25, fuel: 1 }, { on: 'points', n: 20 }),
  q('First Frost', 'Level five or worse. Three of them.', { shards: 120, corrupt: 30, fuel: 1 }, { on: 'win', n: 3, minMutation: 5 }),
  q('It Grew Too Big', 'A MEGA mutation. The usual kind, many times over. Mind your feet.', { shards: 160, corrupt: 50, fuel: 3 }, bounty('Big Turnip', 'earth', 6, ['mega-quake'])),
  q('Baskets', 'Thirty-five points.', { shards: 150, corrupt: 35, fuel: 2 }, { on: 'points', n: 35 }),
  q('Heads of Wheat', 'The ones with a capstone. You will know them when they start.', { shards: 170, corrupt: 40, fuel: 2 }, { on: 'win', n: 3, capstone: true }),
  q('Choice Cuts', 'Only from level eight and up. The rest is chaff.', { shards: 190, corrupt: 45, fuel: 2 }, { on: 'points', n: 45, minMutation: 8 }),
  q('Hollow-Eyed Nan', 'She watches the field from every side at once.', { shards: 240, corrupt: 70, fuel: 4 }, bounty('Hollow-Eyed Nan', 'echo', 9, ['mega-watchers'])),
  q('Scythe Work', 'Level twelve. Three. Swing low.', { shards: 230, corrupt: 55, fuel: 3 }, { on: 'win', n: 3, minMutation: 12 }),
  q('The Slime Row', 'Something is rooted in the wet end. Pull it out and keep what drips.', { shards: 300, corrupt: 90, fuel: 5, element: 'goo' }, { on: 'points', n: 50 }, bounty('Mother Drip', 'goo', 10, ['mega-heartroot'])),
  q('Second Planting', 'Seventy-five points. We start again.', { shards: 260, corrupt: 60, fuel: 3 }, { on: 'points', n: 75 }),
  q('Crop Rotation', 'Five different ones, level eight or worse.', { shards: 280, corrupt: 65, fuel: 3 }, { on: 'win', n: 5, each: 'vs', minMutation: 8 }),
  q('The Burning Row', 'The ground under her boils over. Do not stand on it.', { shards: 330, corrupt: 100, fuel: 5 }, bounty('Sister Scald', 'fire', 12, ['mega-eruption'])),
  q('Bumper Crop', 'Six capstones. Bring a bigger sack.', { shards: 320, corrupt: 80, fuel: 4 }, { on: 'win', n: 6, capstone: true }),
  q('Black Frost', 'Level fifteen. Three.', { shards: 350, corrupt: 90, fuel: 4 }, { on: 'win', n: 3, minMutation: 15 }),
  q('The Reaper\'s Apprentice', 'Fast hands. He cuts in threes.', { shards: 400, corrupt: 120, fuel: 6 }, bounty('Whistling Sam', 'air', 14, ['mega-crosscut'])),
  q('Fill the Barn', 'A hundred and twenty points.', { shards: 400, corrupt: 100, fuel: 5 }, { on: 'points', n: 120 }),
  q('The Prize Bull', 'He charges, he turns round, he charges again.', { shards: 460, corrupt: 140, fuel: 7 }, bounty('The Prize Bull', 'hunt', 15, ['mega-juggernaut'])),
  q('Last Light', 'Level twenty. Two of them, before it gets dark.', { shards: 480, corrupt: 130, fuel: 6 }, { on: 'win', n: 2, minMutation: 20 }),
  q('Harvest Home', 'One left standing in the field. It is wearing my face. Two MEGAs.', { shards: 900, corrupt: 300, fuel: 15, element: 'marrow' }, { on: 'points', n: 100, minMutation: 8 }, bounty('The Straw King', 'harvest', 17, ['mega-eruption', 'mega-heartroot'])),
];

/** Fish he hands over, by short name. */
const f = (id: string, n: number): [string, number] => [`fish-${id}`, n];

const DEPTHS: Quest[] = [
  q('Get the Line Wet', 'Three fish. Any fish, any water. The Hub has a pool.', { shards: 60, fish: [f('minnow', 3)], potions: ['angler:l'] }, { on: 'fish', n: 3 }),
  q('Bait Money', 'Minnows for bait, perch for lunch.', { shards: 75, fish: [f('carp', 2)], potions: ['angler:l'] }, { on: 'fish', n: 3, fish: ['fish-minnow'] }, { on: 'fish', n: 2, fish: ['fish-perch'] }),
  q('Four in the Book', 'Four kinds. Learn their names and I will give you my book.', { shards: 90, journal: 'fish', potions: ['sea@water:b'] }, { on: 'fish', n: 4, each: 'fish' }),
  q('Rainbow Water', 'Tip a Sea Potion of the Drowned Reach in the Hub\'s pool, or sail there. Same fish.', { shards: 110, fish: [f('eel', 2), f('pike', 1)], potions: ['angler:l', 'sea@life:b'] }, { on: 'fish', n: 3, fish: ['fish-rainbow-shiner'] }),
  q('Old Iron', 'Big ones only. My first rod was dredged up with a boat still on it.', { shards: 140, rod: 'rod-dredge', potions: ['angler:b'] }, { on: 'fish', n: 10 }, { on: 'fish', n: 3, minSize: 0.7 }),
  q('Something Heavy', 'That rod brings up more than fish. Show me.', { shards: 140, fish: [f('mossback-mullet', 2)], potions: ['sea@fire:b', 'sea@earth:b'] }, { on: 'haul', n: 1 }, { on: 'fish', n: 3, isle: 'life' }),
  q('Off the Pier', 'Sea fish. Crab, cod, ray. The pool will not have them unless you salt it.', { shards: 150, fish: [f('herring', 4), f('swordfish', 1)], potions: ['angler:b'] }, { on: 'fish', n: 6, home: ['ocean'] }),
  q('Teeth', 'Eel and pike. Mind your fingers.', { shards: 165, fish: [f('volt-herring', 2)], potions: ['sea@electricity:b', 'angler:l'] }, { on: 'fish', n: 3, fish: ['fish-eel'] }, { on: 'fish', n: 3, fish: ['fish-pike'] }),
  q('Three Tides', 'Three isles, three waters. One of each will do.', { shards: 180, potions: ['sea@air:b', 'sea@slime:b', 'angler:b'] }, { on: 'fish', n: 3, each: 'isle' }),
  q('Storm Coming In', 'Fish bite before a squall. Fill the boat. What is following it is yours.', { shards: 280, element: 'tempest', potions: ['angler:b', 'sea@air:b'] }, { on: 'fish', n: 20 }, { on: 'fish', n: 8, each: 'fish' }),
  q('Home Waters', 'Every isle has a fish that will not leave it. Four of those.', { shards: 220, fish: [f('viper-eel', 2)], potions: ['sea@fate:b', 'sea@sound:b'] }, { on: 'fish', n: 4, home: ['isle'], each: 'fish' }),
  q('Salvage Rights', 'Finders, keepers. Three things that are not fish.', { shards: 230, fish: [f('lotfish', 2)], potions: ['angler:b', 'angler:b'] }, { on: 'haul', n: 3 }),
  q('The Lamp Below', 'Rare ones live in every isle\'s water, one kind to each. Bring me one. Call it with the potion.', { shards: 260, fish: [f('chimefish', 2)], potions: ['sea:b', 'angler:g', 'sea@water:b'] }, { on: 'fish', n: 1, home: ['rare'] }),
  q('Swordsman', 'One swordfish. Then four more monsters, so I know it was not luck.', { shards: 270, potions: ['sea@light:b', 'sea:b', 'angler:b'] }, { on: 'fish', n: 1, fish: ['fish-swordfish'] }, { on: 'fish', n: 4, minSize: 0.85 }),
  q('Fifteen Fathoms', 'Fifteen kinds in the book. Do that and take the rod off my wall.', { shards: 350, rod: 'rod-depths', potions: ['angler:g', 'sea@fire:b'] }, { on: 'logged', n: 15 }, { on: 'fish', n: 15 }),
  q('Deep Freight', 'Now you have a proper rod. Six hauls.', { shards: 330, fish: [f('glint-herring', 3)], potions: ['angler:g', 'sea@electricity:b'] }, { on: 'haul', n: 6 }),
  q('All Weathers', 'Six different waters. No sitting in one spot.', { shards: 350, potions: ['sea@slime:b', 'sea@fate:b', 'sea@sound:b', 'sea:b'] }, { on: 'fish', n: 6, each: 'isle' }),
  q('Two of a Kind You Never See', 'Two rare ones, and not the same one twice.', { shards: 400, fish: [f('lanternfish', 1)], potions: ['angler:x', 'sea:b', 'sea@light:b', 'blast:x'] }, { on: 'fish', n: 2, home: ['rare'], each: 'fish' }),
  q('A Full Hold', 'Forty. I will bring the ice.', { shards: 450, fish: [f('kingscale', 1), f('amber-carp', 1)], potions: ['sea:x', 'angler:g'] }, { on: 'fish', n: 40 }, { on: 'haul', n: 4 }),
  q('What the Anchor Caught', 'Twenty kinds in the book and three rare ones on the deck. Then help me haul this up.', { shards: 850, element: 'corrosion', potions: ['angler:x', 'sea:x', 'blast:x'] }, { on: 'logged', n: 20 }, { on: 'fish', n: 3, home: ['rare'] }, { on: 'haul', n: 5 }),
];

const STONE: Quest[] = [
  q('Listen to the Rock', 'Break two crystals in the mine under the Hub. Listen while you do.', { shards: 70, crate: 'treasure-common', potions: ['mining:l'] }, { on: 'mine', n: 2, kind: 'gem' }),
  q('A Rune on the Wall', 'Some fights have a small rune on the edge of the arena. Press E beside it and beat what it makes.', { shards: 100, crate: 'item-common', potions: ['mining:l'] }, { on: 'anomaly', n: 1 }),
  q('Rubble', 'Plain rocks. The spirits hide under dull things, and so do trapdoors.', { shards: 110, crate: 'treasure-common', potions: ['mining:l', 'mining:l', 'blast:b'] }, { on: 'mine', n: 5, kind: 'rock' }),
  q('The Second Floor', 'Go down one. The songs are lower there.', { shards: 130, crate: 'item-common', potions: ['mining:b', 'blast:b'] }, { on: 'mine', n: 5, kind: 'gem', minFloor: 2 }),
  q('Bound Hands', 'Twelve of anything. I am binding you a brace; your swings will land harder down there.', { shards: 160, brace: 1.35, potions: ['mining:b'] }, { on: 'mine', n: 12 }, { on: 'anomaly', n: 1 }),
  q('It Has Teeth', 'Not every crystal is a crystal. Break one that bites.', { shards: 170, crate: 'treasure-rare', potions: ['mining:l'] }, { on: 'mine', n: 1, kind: 'mimic' }),
  q('Two Marks', 'Two more runes. The ring of stones wants to hear about them.', { shards: 190, crate: 'item-rare', potions: ['mining:b'] }, { on: 'anomaly', n: 2 }),
  q('The Red Seam', 'Third floor. Five.', { shards: 200, crate: 'treasure-rare', potions: ['mining:b', 'mining:l', 'blast:b', 'blast:b'] }, { on: 'mine', n: 5, minFloor: 3 }),
  q('False Idols', 'Three mimics. They do not belong in my circle.', { shards: 220, crate: 'item-rare', potions: ['mining:b'] }, { on: 'mine', n: 3, kind: 'mimic' }),
  q('Older Than Bone', 'Something is asleep in the resin. Dig, and wake it kindly.', { shards: 320, element: 'amber', crate: 'treasure-rare', potions: ['mining:g'] }, { on: 'mine', n: 20 }, { on: 'anomaly', n: 2 }),
  q('Different Voices', 'There are four runes. Beat two that are not alike.', { shards: 250, crate: 'item-rare', potions: ['mining:b', 'mining:b'] }, { on: 'anomaly', n: 2, each: true }),
  q('The Deepest Floor', 'Fourth floor. It is warm down there. It should not be.', { shards: 270, crate: 'treasure-rare', potions: ['mining:g', 'blast:b', 'blast:b'] }, { on: 'mine', n: 6, minFloor: 4 }),
  q('Under the Trapdoor', 'Rocks hide trapdoors. Find one, and clear all five rooms before the time runs out.', { shards: 320, crate: 'item-epic', potions: ['mining:g'] }, { on: 'dungeon', n: 1 }),
  q('Twenty Crystals', 'Crystals. Rocks do not count today.', { shards: 320, crate: 'treasure-epic', potions: ['mining:g', 'mining:b', 'blast:b', 'blast:b', 'blast:b'] }, { on: 'mine', n: 20, kind: 'gem' }),
  q('The Second Binding', 'Three runes and ten from the deep floors. Then I bind your arms again, properly.', { shards: 380, brace: 1.8, potions: ['mining:g'] }, { on: 'anomaly', n: 3 }, { on: 'mine', n: 10, minFloor: 3 }),
  q('The Elder', 'The big one at the bottom. Bring friends, or bring a lot of potion.', { shards: 420, crate: 'treasure-epic', potions: ['mining:x'] }, { on: 'mine', n: 1, kind: 'elder' }),
  q('Against the Clock', 'Two dungeons.', { shards: 430, crate: 'item-epic', potions: ['mining:g', 'mining:g'] }, { on: 'dungeon', n: 2 }),
  q('Teeth on a String', 'Six mimics. I am making a necklace.', { shards: 440, crate: 'treasure-epic', potions: ['mining:g', 'mining:b'] }, { on: 'mine', n: 6, kind: 'mimic' }),
  q('Three of the Four', 'Three runes, no two alike, and a dungeon to finish.', { shards: 480, crate: 'item-legend', potions: ['mining:x', 'blast:b', 'blast:b'] }, { on: 'anomaly', n: 3, each: true }, { on: 'dungeon', n: 1 }),
  q('The Whole Circle', 'All four runes, two dungeons, thirty stones. The spirits will teach you the rest themselves.', { shards: 900, element: 'arcana', crate: 'treasure-legend', potions: ['mining:x'] }, { on: 'anomaly', n: 4, each: true }, { on: 'dungeon', n: 2 }, { on: 'mine', n: 30 }),
];

const LIFE: Quest[] = [
  q('Soft Ground', 'Two seeds in the garden in the Hub. The gardener sells them.', { shards: 60, seeds: [['shard', 2]], potions: ['grow:b'] }, { on: 'plant', n: 2 }),
  q('First Pick', 'Wait for them to ripen. Throw the potion I gave you if you cannot.', { shards: 70, seeds: [['shard', 2], ['potion', 1]], potions: ['grow:b'] }, { on: 'grow', n: 2 }),
  q('A Drop of Green', 'Splash Growth. Every plant it touches moves on three hours.', { shards: 80, seeds: [['potion', 2]], potions: ['grow:b', 'grow:b'] }, { on: 'hasten', n: 3 }),
  q('Something to Drink', 'Potion plants. Green ones.', { shards: 90, seeds: [['nucleus', 1], ['potion', 1]], potions: ['grow:b'] }, { on: 'grow', n: 2, seeds: ['potion'] }),
  q('Elbow Room', 'Five beds. The gardener will clear one for you.', { shards: 150, seeds: [['shard', 3]], potions: ['grow:b'] }, { on: 'beds', n: 5 }, { on: 'plant', n: 4 }),
  q('Mixed Border', 'Three kinds, not three of a kind.', { shards: 120, seeds: [['nucleus', 1], ['crate', 1]], potions: ['grow:b', 'grow:b'] }, { on: 'grow', n: 3, each: true }),
  q('Heart of the Atom', 'Nucleus plants. They hum when they are ready.', { shards: 130, seeds: [['nucleus', 1], ['shard', 2]], potions: ['pollen:b'] }, { on: 'grow', n: 2, seeds: ['nucleus'] }),
  q('Ask the Bees', 'Pollination. Throw it at one plant and it bears double. Bring me that one.', { shards: 150, seeds: [['crate', 1], ['potion', 2]], potions: ['grow:b', 'grow:b'] }, { on: 'grow', n: 1, bees: true }),
  q('Boxes on Stalks', 'Two Crate plants. They take their time.', { shards: 160, seeds: [['crate', 1], ['nucleus', 1]], potions: ['grow:x'] }, { on: 'grow', n: 2, seeds: ['crate'] }),
  q('Slippery Roots', 'Ten picked. Somebody has been skating on my beds; I will send them over to you.', { shards: 280, element: 'friction', seeds: [['nucleus', 2]], potions: ['grow:b', 'grow:b'] }, { on: 'grow', n: 10 }),
  q('Seven Beds', 'Seven cleared, and seven seeds to put in them.', { shards: 300, seeds: [['shard', 4], ['potion', 2]], potions: ['grow:b', 'grow:b'] }, { on: 'beds', n: 7 }, { on: 'plant', n: 7 }),
  q('Spring in an Hour', 'Ten plants splashed. Throw it where they stand close.', { shards: 220, seeds: [['crate', 2]], potions: ['grow:x', 'grow:b'] }, { on: 'hasten', n: 10 }),
  q('Full Baskets', 'Five Shard plants and four Potion plants.', { shards: 230, seeds: [['nucleus', 2], ['crate', 1]], potions: ['pollen:b', 'grow:b'] }, { on: 'grow', n: 5, seeds: ['shard'] }, { on: 'grow', n: 4, seeds: ['potion'] }),
  q('Honey Season', 'Another pollinated one. Look inside before you throw anything away.', { shards: 240, seeds: [['nucleus', 3]], potions: ['grow:b', 'grow:b', 'grow:b'] }, { on: 'grow', n: 1, bees: true }, { on: 'plant', n: 6 }),
  q('Four Corners', 'One of each of the four the gardener always has.', { shards: 260, seeds: [['crate', 2], ['potion', 2]], potions: ['grow:x'] }, { on: 'grow', n: 4, each: true }),
  q('Glowing Rows', 'Five Nucleus plants.', { shards: 280, seeds: [['nucleus', 2], ['crate', 2]], potions: ['grow:x', 'grow:b'] }, { on: 'grow', n: 5, seeds: ['nucleus'] }),
  q('Nine Beds', 'Nine cleared. Twelve planted. It is starting to look like a garden.', { shards: 480, seeds: [['shard', 4], ['nucleus', 2]], potions: ['grow:x'] }, { on: 'beds', n: 9 }, { on: 'plant', n: 12 }),
  q('Heavy Branches', 'Five Crate plants. Prop them up.', { shards: 320, seeds: [['crate', 2]], potions: ['pollen:b', 'pollen:b', 'grow:x'] }, { on: 'grow', n: 5, seeds: ['crate'] }),
  q('The Hive Wakes', 'Two pollinated plants, and fifteen splashed.', { shards: 360, seeds: [['nucleus', 3], ['crate', 2]], potions: ['grow:x', 'grow:x'] }, { on: 'grow', n: 2, bees: true }, { on: 'hasten', n: 15 }),
  q('Everything in Its Row', 'Twenty-five picked, and one of them pollinated. My tidiest friend is coming to inspect. Keep them.', { shards: 900, element: 'authority', seeds: [['golden', 1]], potions: ['grow:x', 'grow:x', 'pollen:b'] }, { on: 'grow', n: 25 }, { on: 'grow', n: 1, bees: true }),
];

const MYTH: Quest[] = [
  q('Every Door at Once', 'A legend is never good at one thing. Show me four.', { shards: 600, nuclei: 4, corrupt: 200, fuel: 6 },
    { on: 'legend', n: 2, rank: 'boss' }, { on: 'reach', wave: 10 }, { on: 'series', n: 1 }, { on: 'win', n: 5, minDifficulty: 4 }),
  q('The Teller and the Tale', 'Cross the sea, climb the sky, clear the field, fill the flask.', { shards: 900, nuclei: 6, corrupt: 300, divine: 1, fuel: 10 },
    { on: 'adventure', n: 6 }, { on: 'legend', n: 12 }, { on: 'points', n: 80 }, { on: 'fused', n: 11 }, { on: 'husk', n: 2, boss: true }),
  q('The Fighter in the Glass', 'It knows your upgrades, your crest and your habits. It is you.', { shards: 1200, nuclei: 8, corrupt: 350, divine: 2, fuel: 12, element: 'mirror' },
    { on: 'win', n: 6, each: 'as' }, { on: 'win', n: 3, minDifficulty: 4, minHp: 0.5 },
    { on: 'bounty', bounty: { id: 'mirror-match', name: 'You', element: 'mirror', level: 0, mirror: true } }),
  q('A Crown, a Crowd and the Stars', 'All of it again, and this time they are ready for you.', { shards: 1600, nuclei: 10, corrupt: 500, divine: 3, fuel: 18 },
    { on: 'legend', n: 1, rank: 'final' }, { on: 'venom', n: 1 }, { on: 'series', n: 3 }, { on: 'reach', wave: 12, difficulty: 'brutal' }, { on: 'adventure', n: 2, big: true }),
  q('Once Upon a You', 'The last page. I am on it.', { shards: 3000, nuclei: 15, corrupt: 1000, divine: 5, fuel: 40, element: 'myth' },
    { on: 'win', n: 5, minDifficulty: 5 }, { on: 'legend', n: 1, rank: 'final' }, { on: 'reach', wave: 15, difficulty: 'brutal' }, { on: 'mixed', n: 3, lab: 'disgraced' }, { on: 'points', n: 150, minMutation: 12 },
    bounty('The First Story', 'myth', 25, ['mega-watchers'])),
];

/**
 * Potions paid on top, by quest number. Hunt pays in quantity, Venom in mixtures, Silence in Slayers (both now and then in a Splash Weakening), Harvest in full bottles of
 * the common four with a Nightmare every fifth, Myth in Economy, Progression and surprises.
 */
const POTIONS: Partial<Record<LineId, Record<number, string[]>>> = {
  hunt: {
    1: ['damage:l', 'heal:l'], 2: ['speed:l', 'speed:l', 'heal:l'], 4: ['damage:b', 'clock:l', 'heal:l'], 5: ['heal:b', 'heal:l', 'speed:l'], 7: ['heal:b', 'heal:b', 'clock:l'],
    8: ['speed:b', 'speed:l', 'clock:l'], 9: ['weaken:b'], 10: ['damage:b', 'damage:b', 'heal:b'], 11: ['clock:b', 'speed:b', 'heal:l', 'heal:l'], 13: ['damage:b', 'heal:b', 'speed:b', 'clock:b'],
    14: ['weaken:b'], 15: ['heal:b', 'heal:b', 'damage:b', 'speed:l', 'clock:l'], 16: ['damage:b', 'clock:b', 'clock:b'], 18: ['damage:g', 'heal:g', 'speed:b', 'clock:b'], 19: ['damage:b', 'damage:b', 'heal:b', 'heal:b', 'speed:b', 'clock:b'], 20: ['weaken:b'],
  },
  venom: {
    3: ['damage+heal:l'], 5: ['clock+speed:l'], 7: ['clock+damage:b'], 9: ['heal+speed:b'], 11: ['damage+speed:b'], 13: ['clock+heal:b'], 15: ['damage+heal:b', 'clock+speed:b'],
    16: ['angler+economy:b'], 18: ['clock+damage:g'], 19: ['heal+speed:g'],
  },
  venomHard: {
    2: ['clock+damage:g'], 3: ['damage+heal:g'], 4: ['economy+progression:g'], 5: ['heal+speed:g', 'damage+speed:g'], 6: ['burning+damage:g'], 7: ['clock+heal:g', 'clock+speed:g'], 8: ['brawler+heal:g'], 9: ['damage+heal:x'],
    11: ['clock+damage:x'], 12: ['damage+speed:x'], 13: ['economy+progression:x'], 14: ['burning+damage:x', 'heal+speed:x'], 16: ['clock+heal:x', 'brawler+damage:x'], 17: ['damage+heal:x', 'clock+speed:x'],
    18: ['clock+damage:x', 'damage+heal:x'], 19: ['economy+progression:x', 'angler+progression:x'], 20: ['clock+damage:x', 'burning+speed:x'],
  },
  silence: {
    1: ['slayer:l'], 2: ['slayer:l'], 4: ['slayer:b'], 6: ['slayer:l', 'slayer:l'], 8: ['slayer:b'], 9: ['slayer:b'], 10: ['weaken:b'], 11: ['slayer:b', 'slayer:l'], 12: ['slayer:g'], 14: ['slayer:b', 'slayer:b'],
    15: ['slayer:g'], 16: ['weaken:b'], 17: ['slayer:g', 'slayer:b'], 18: ['slayer:x'], 19: ['slayer:g', 'slayer:g'], 20: ['weaken:b'],
  },
  harvest: {
    1: ['damage:b', 'heal:b'], 2: ['clock:b', 'speed:b'], 4: ['damage:b'], 5: ['nightmare:b', 'heal:g'], 6: ['damage:b', 'clock:b'], 7: ['speed:g', 'heal:b'], 9: ['damage:g', 'heal:b'],
    10: ['nightmare:b', 'clock:g'], 11: ['heal:g', 'speed:b'], 12: ['damage:g', 'clock:b'], 14: ['heal:g', 'speed:g'], 15: ['nightmare:b', 'damage:g'], 16: ['clock:g', 'heal:g'], 17: ['damage:g', 'speed:g'], 19: ['heal:g', 'clock:g'], 20: ['nightmare:b', 'damage:g', 'heal:g'],
  },
  myth: {
    1: ['economy:b', 'progression:b', 'random:x'], 2: ['economy:g', 'progression:g', 'random:x'], 3: ['economy:g', 'progression:g', 'random:x', 'random:x'],
    4: ['cure:b', 'economy:g', 'random:x'], 5: ['economy:x', 'progression:x', 'random:x', 'random:x'],
  },
};
/** Crates paid on top: a few. */
const CRATES_PAID: Partial<Record<LineId, Record<number, QuestReward['crate']>>> = {
  hunt: { 6: 'item-common', 9: 'item-rare', 12: 'item-rare', 17: 'item-epic', 20: 'item-legend' },
  venom: { 10: 'treasure-rare', 20: 'treasure-epic' },
  venomHard: { 5: 'item-epic', 10: 'treasure-epic', 15: 'treasure-legend', 20: 'item-legend' },
  silence: { 7: 'treasure-rare', 13: 'treasure-epic', 20: 'treasure-legend' },
  harvest: { 8: 'treasure-rare', 18: 'treasure-epic' },
};
const LINES: [LineId, Quest[]][] = [['hunt', HUNT], ['venom', VENOM], ['venomHard', VENOM_HARD], ['silence', SILENCE], ['harvest', HARVEST], ['depths', DEPTHS], ['stone', STONE], ['life', LIFE], ['myth', MYTH]];
for (const [id, line] of LINES) line.forEach((quest, i) => {
  const potions = POTIONS[id]?.[i + 1], crate = CRATES_PAID[id]?.[i + 1];
  quest.reward = { ...quest.reward, ...(potions ? { potions } : {}), ...(crate ? { crate } : {}) };
});

/** Finish this many for Venom and the trapdoor's key is yours; this many of the second line, the forbidden one. */
export const TRAPDOOR_QUEST = VENOM.findIndex((x) => x.reward.key === 'trapdoor') + 1;
export const FORBIDDEN_QUEST = VENOM_HARD.findIndex((x) => x.reward.key === 'forbidden') + 1;

/** Left to right along the board. */
export const GIVERS: readonly (Giver & { id: GiverId })[] = [
  { id: 'hunt', element: 'hunt', name: 'Hunt', title: 'THE HUNTER\'S LODGE', accent: 0xe0702a, unlock: '', quests: HUNT },
  { id: 'venom', element: 'slime', name: 'Venom', title: 'THE BREWING BENCH', accent: 0x66cc44, unlock: 'Discover an element in the Lab.', quests: VENOM, tab: 'BENCH' },
  { id: 'silence', element: 'mute', name: 'Silence', title: 'THE QUIET ROOM', accent: 0xb9b9c6, unlock: 'Get five stretches down an isle in Invasion.', quests: SILENCE },
  { id: 'harvest', element: 'harvest', name: 'Harvest', title: 'THE LAST FIELD', accent: 0xa66ae0, unlock: 'Beat a foe of mutation level 10 or higher.', quests: HARVEST },
  { id: 'depths', element: 'depths', name: 'Depths', title: 'THE LAST PIER', accent: 0x4a9ad8, unlock: 'Catch a fish.', quests: DEPTHS },
  { id: 'stone', element: 'stone', name: 'Stone', title: 'THE RUNE CIRCLE', accent: 0x5ae0c0, unlock: 'Break something in the Hub\'s mine.', quests: STONE },
  { id: 'life', element: 'life', name: 'Life', title: 'THE GREENHOUSE', accent: 0x6fdc4a, unlock: 'Plant a seed in the Hub\'s garden.', quests: LIFE },
  { id: 'myth', element: 'myth', name: 'Myth', title: 'THE STORY TREE', accent: 0x9a86ff, unlock: 'Finish a Legend: beat its final boss.', quests: MYTH },
];

/** The lines taken from one counter. */
export const linesOf = (id: GiverId): LineId[] => (id === 'venom' ? ['venom', 'venomHard', 'venomEndless'] : [id]);
const venomLine = (more: Pick<Giver, 'id' | 'unlock' | 'quests' | 'tab' | 'endless'>): Giver => ({ ...GIVERS.find((g) => g.id === 'venom')!, ...more });
/** Every line there is: the eight above, and what else Venom has. */
export const ALL_LINES: readonly Giver[] = [
  ...GIVERS,
  venomLine({ id: 'venomHard', tab: 'BELOW', unlock: 'Beat what is under the trapdoor.', quests: VENOM_HARD }),
  venomLine({ id: 'venomEndless', tab: 'ENDLESS', unlock: 'Use the forbidden key, and beat what is under the trapdoor then.', quests: [], endless: endlessQuest }),
];
// Who is behind that counter depends on how the fight under it ended.
for (const g of ALL_LINES) if (linesOf('venom').includes(g.id)) Object.defineProperties(g, {
  element: { get: () => benchKeeper().element }, name: { get: () => benchKeeper().name }, skinId: { get: () => benchKeeper().skinId },
});
export const getGiver = (id: LineId): Giver => ALL_LINES.find((g) => g.id === id)!;
export const counterOf = (id: LineId): GiverId => (id === 'venomHard' || id === 'venomEndless' ? 'venom' : id);
/** Quest `n` of a line, from 0. */
export const questAt = (g: Giver, n: number): Quest | undefined => g.endless?.(n) ?? g.quests[n];
/** How long a line is, for "3 of 20". */
export const lineLength = (g: Giver): string => (g.endless ? '∞' : String(g.quests.length));
/** Mutation level a foe must have been at to bring Harvest out. */
export const HARVEST_LEVEL = 10;
/** Invasion wave (on a journey: screen) that brings Silence out. */
export const SILENCE_WAVE = 5;
