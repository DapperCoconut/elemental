import { level, type SkillId } from './Skills';

/**
 * Everything a level of a skill opens, in one table. The skill guide draws it, `can(id)` asks it, and nothing in the game may open
 * something by level without a row here: `.check-skills.mjs` holds the code to that, both ways.
 *
 * A track is one mechanic and how it grows. Its home is the court that takes it furthest.
 */

export interface Rung { at: number; id: string; name: string; text: string }
export interface Track { id: string; skill: SkillId; name: string; home?: string; text: string; /** Extra in its home court. */ atHome?: string; rungs: Rung[] }
const r = (at: number, id: string, name: string, text: string): Rung => ({ at, id, name, text });

export const TRACKS: readonly Track[] = [
  // ── Mining ───────────────────────────────────────────────────────────
  { id: 'veins', skill: 'mining', name: 'Veins', home: 'brass', text: 'Break a piece of a vein and the next one glints. At the end is its Heart.', atHome: 'Twice as many veins, and clearing them all opens a Heart chamber.', rungs: [
    r(5, 'vein', 'Veins', 'Ore starts to run in veins. Follow the glint to a small Heart.'),
    r(20, 'vein-fork', 'Forks', 'A vein can split: more ore one way, a better Heart the other.'),
    r(35, 'vein-shadow', 'Shadow veins', 'Some turn to Shadow Ore partway. It takes a lamp to finish them.'),
    r(50, 'vein-deep', 'Falling veins', 'A finished vein can carry on a floor down, to a bigger Heart each time.'),
    r(65, 'vein-living', 'Living veins', 'They pull away from you as you dig. Cut them off with a keg.'),
    r(76, 'vein-cross', 'Crossing veins', 'Where two meet there is Crossed Ore, found nowhere else.'),
    r(90, 'vein-mother', 'The Mother Vein', 'Once a day, one of your mines holds the best Heart in the game.')] },
  { id: 'kegs', skill: 'mining', name: 'Kegs', home: 'powder', text: 'Throw one with G. Three or more ore in a blast pay double. V changes the kind.', atHome: 'Blasts reach a third further.', rungs: [
    r(15, 'keg', 'Keg', 'A plain blast. It ruins half a Heart, and fossils.'),
    r(30, 'keg-oil', 'Oil Keg', 'Leaves a fire that keeps burning the rock round it, and runs along oil seams.'),
    r(36, 'keg-shaped', 'Shaped Keg', 'Blasts away from you only, and spares fossils and Hearts.'),
    r(42, 'keg-sticky', 'Sticky Keg', 'Clings to the first thing it touches, drifting ore and monsters too.'),
    r(58, 'keg-linked', 'Linked Kegs', 'Breaks into three.'),
    r(78, 'keg-vein', 'Vein Charge', 'The blast runs along a whole vein for half as much ore again, and stops short of the Heart.'),
    r(92, 'keg-great', 'Great Keg', 'A Vein Charge, a Linked Keg and an Oil Keg at once.')] },
  { id: 'eaters', skill: 'mining', name: 'Ore Eaters', home: 'shackle', text: 'They swallow your ore and swell. Beat one for everything it ate and half again.', atHome: 'The chains hold: a collared Eater can hold twice as much.', rungs: [
    r(8, 'eater', 'Nibblers', 'Small Eaters come for loose ore.'),
    r(20, 'eater-bait', 'Bait', 'B drops ore to draw one where you want it.'),
    r(35, 'eater-shadow', 'Shadow Eaters', 'They live on Shadow Ore. Only lamplight lets you hit them.'),
    r(50, 'eater-nose', 'Noses', 'They follow veins. Follow one to a Heart, and get there first.'),
    r(62, 'eater-collar', 'The Collar', 'Bait an Eater near you to chain it. Feed it all the way down, and fight it at the bottom.'),
    r(75, 'eater-glutton', 'Gluttons', 'One that swallows a Heart becomes a monster with a fortune in it.'),
    r(90, 'eater-old', 'The Old Glutton', 'It roams the deep floors of every mine, a hundred years fat.')] },
  { id: 'lamps', skill: 'mining', name: 'Lamps', home: 'slickharbor', text: 'Some floors are dark, and Shadow Ore can only be mined while your light is on it.', atHome: 'Every floor below the second is dark, and the ore there is richer.', rungs: [
    r(22, 'lamp', 'Oil Lamp', 'Work dark floors without groping.'),
    r(35, 'shadow-ore', 'Shadow Ore', 'Floor 4 and below of nearly any mine. In lamplight it turns solid.'),
    r(45, 'lamp-brass', 'Brass Lantern', 'A wider light that shows buried rooms through the rock.'),
    r(62, 'lamp-hood', 'Hooded Lantern', 'T dims it, so you can pass what sleeps in the dark.'),
    r(82, 'lamp-star', 'Star Lantern', 'Lights most of a floor, and doubles Shadow Ore.')] },
  { id: 'finds', skill: 'mining', name: 'Finds', text: 'Things that turn up in many mines once you know them when you see them.', rungs: [
    r(25, 'fossil', 'Fossils', 'Ossuary first, then most mines. Finish them by hand: a keg breaks them.'),
    r(32, 'drift', 'Drifting ore', 'Orbit first. Hits push it. Knock pieces together for one worth more.'),
    r(36, 'star', 'Fallen stars', 'Starfall first. One can land on any floor, and cools fast.'),
    r(40, 'deep', 'Pit props', 'Opens floors 7 to 12 of every mine.'),
    r(45, 'room', 'Buried rooms', 'Rubble first. Sealed doors in the rock, with chests behind them.'),
    r(50, 'geode', 'Geodes', 'Geode first. Cracked at the workbench for socket stones.'),
    r(54, 'cart', 'Ore cart', 'A cart in any mine you have cleared digs its old ore while you are away.'),
    r(62, 'sleeper', 'Living ore', 'Shackle first. It wakes in your light and fights, and pays for it.'),
    r(68, 'run', 'Deep runs', 'Each floor past the third adds 8% to the haul, until you leave.'),
    r(82, 'sound', 'Sounding', 'Breaking a rock rings out, and shows ore hidden in the walls.')] },
  { id: 'mine-rooms', skill: 'mining', name: 'High seams', text: 'Every mine keeps one place for somebody much better than the rest of it.', rungs: [
    r(30, 'high-1', 'Brandmark and the Reach', 'The rich seams of the Powder mine and Slickharbor.'),
    r(50, 'high-2', 'Thornwild and Highspire', 'The rich seams of Ossuary, Orbit and Starfall.'),
    r(66, 'high-3', 'Bedrock Hold and Voltreach', 'The rich seams of Stonehold, Rubble, Geode and Circuit.'),
    r(80, 'high-4', 'Fangmire and Lotterhaven', 'The rich seams of Shackle and Treasury.'),
    r(94, 'high-5', 'Choirholm and Solmara', 'The rich seams of Brass, Cavern and the Long Dig.')] },

  // ── Fishing ──────────────────────────────────────────────────────────
  { id: 'shoals', skill: 'fishing', name: 'Shoals', home: 'dynamo', text: 'A ring of silver on the water. Each fish you land from it makes the next worth more.', atHome: 'Shoals come twice as often, and the chain never falls below two.', rungs: [
    r(5, 'shoal', 'Shoals', 'Catch inside the ring to build a chain, up to three: +1 fish at three.'),
    r(20, 'shoal-long', 'Long chains', 'Chains run to five, for +2 fish.'),
    r(35, 'shoal-night', 'Ghost shoals', 'A pale ring holds spirit fish. Night bait brings them up.'),
    r(50, 'shoal-move', 'Running shoals', 'The ring swims. Keep up with it and it lasts twice as long.'),
    r(65, 'shoal-frenzy', 'Frenzy', 'At the top of a chain everything in the ring bites at once.'),
    r(76, 'shoal-cross', 'Crossing shoals', 'Where two meet, one cast brings up both kinds.'),
    r(90, 'shoal-great', 'The Great Run', 'Once a day, one of your waters boils with fish.')] },
  { id: 'bait', skill: 'fishing', name: 'Bait', home: 'confection', text: 'B throws a handful. What is in it decides what comes.', atHome: 'One handful lasts for three casts.', rungs: [
    r(8, 'bait-ground', 'Groundbait', 'Calls every shadow in reach.'),
    r(20, 'bait-sweet', 'Sweet bait', 'Calls the isle\'s own fish and the rare ones.'),
    r(35, 'bait-night', 'Night bait', 'Calls spirit fish, in any old water.'),
    r(50, 'bait-blood', 'Blood bait', 'Calls the biggest thing down there.'),
    r(72, 'bait-gold', 'Gilded bait', 'The next fish is one grade better.')] },
  { id: 'snatchers', skill: 'fishing', name: 'Snatchers', home: 'wildhunt', text: 'A great shadow that takes the fish off your line. Land it and you have everything it stole.', atHome: 'You can read its trail, and it comes when you want it.', rungs: [
    r(12, 'snatch', 'Snatchers', 'One may go for your fish as you reel. Let it, and reel the Snatcher instead.'),
    r(28, 'snatch-full', 'Full bellies', 'The more it has stolen, the harder it pulls, and the more falls out.'),
    r(48, 'snatch-lava', 'Everywhere', 'They come to lava, ice, cloud and sand too.'),
    r(62, 'snatch-tag', 'The Tag', 'Let one go with a tag in it. It steals for you until you land it.'),
    r(75, 'snatch-gorge', 'Gorgers', 'One with five fish in it comes out of the water to fight.'),
    r(90, 'snatch-old', 'The Old Gorger', 'It knows every water, and has been eating since before the kings.')] },
  { id: 'grades', skill: 'fishing', name: 'Grades', home: 'card', text: 'Some fish are finer than others. A better one counts as more of everything.', atHome: 'The house plays fair here: wagers win more often.', rungs: [
    r(10, 'grade-bronze', 'Bronze', 'Counts as two fish.'),
    r(25, 'grade-silver', 'Silver', 'Counts as three.'),
    r(40, 'grade-gold', 'Gold', 'Counts as five. Certain by the 60th of a kind.'),
    r(55, 'grade-wager', 'Wagers', 'F with a fish landed: throw it back for a grade better, or nothing.'),
    r(70, 'grade-diamond', 'Diamond', 'Counts as ten. Certain by the 300th of a kind.'),
    r(85, 'grade-twice', 'Double or nothing', 'Wager twice on the same fish.')] },
  { id: 'waters', skill: 'fishing', name: 'Waters', text: 'Each strange water asks for one thing of you, and then turns up in others.', rungs: [
    r(1, 'water-fresh', 'Still and salt water', 'Ports, the sea and the plain courts.'),
    r(15, 'water-lava', 'Lava', 'Let the line cool. The Caldera, and fire islands out at sea.'),
    r(18, 'water-charged', 'Charged water', 'Let go at the discharge. Corona, Dynamo, and storms at sea.'),
    r(22, 'trap', 'Crab traps', 'Set one in any water and come back: Tidewater first.'),
    r(24, 'water-ice', 'Ice', 'The hole closes. Rimefast, and the Icefield.'),
    r(30, 'depth', 'Line weights', 'Abyssal first. Hold the cast to sink it: deep fish are bigger.'),
    r(34, 'water-cloud', 'Cloud', 'They only bite on the gust. Galeward, and the Squalls.'),
    r(40, 'water-sand', 'Sand', 'No shadows, only ripples. Dunesea, and desert islands.'),
    r(46, 'water-twin', 'Twin water', 'Two shadows, and one is real. Superposition, and the Arcane font.'),
    r(58, 'water-night', 'Night water', 'They see your line in the light. Umbral, Remembrance, the Dark.'),
    r(64, 'net', 'Working nets', 'Web first. A net in any water fishes its lesser kinds for you.'),
    r(70, 'free', 'Letting go', 'Remembrance first. R lets a fish go. It is half as big again next time.'),
    r(78, 'water-quiet', 'Quiet water', 'A cast too close scares the lot. Hush, and the last isles.'),
    r(85, 'spirit', 'Spirit light', 'Lantern first. Spirit fish come to any water by themselves.'),
    r(92, 'legend', 'Legends', 'Arcane first. Every water has one, and only one.')] },

  // ── Gardening ────────────────────────────────────────────────────────
  { id: 'giants', skill: 'gardening', name: 'Giants', home: 'cathedral', text: 'Two of the same plant side by side can grow into one enormous one.', atHome: 'Half as likely again.', rungs: [
    r(5, 'giant', 'Giants', 'Neighbours of a kind may join. A giant bears three times as much.'),
    r(20, 'giant-sign', 'Signs', 'A giant shows from halfway, so you can feed it up.'),
    r(35, 'giant-shade', 'Shade giants', 'The plants of the dark join too.'),
    r(50, 'giant-seed', 'Giant seeds', 'A giant always gives both its seeds back.'),
    r(65, 'giant-walk', 'Restless giants', 'Some pull up their roots. Hold them down for twice as much.'),
    r(76, 'giant-twin', 'Twin hearts', 'Giants of two crossing kinds can join as well, and bear both.'),
    r(90, 'giant-world', 'The World Bloom', 'Once a day, one of your gardens wakes up with something in it as big as a house.')] },
  { id: 'crosses', skill: 'gardening', name: 'Crosses', home: 'bloom', text: 'Plant two kinds side by side and the bed between them may come up as something new.', atHome: 'Crosses come twice as often.', rungs: [
    r(7, 'cross', 'Crosses', 'The first ten new kinds, each from two you know.'),
    r(30, 'cross-two', 'Crosses of crosses', 'The next ten.'),
    r(50, 'cross-odd', 'Mutations', 'Halflife first. Any bed may come up strange: double, or nothing at all.'),
    r(68, 'cross-seed', 'Seed saving', 'Libretto first. A cross gives its own seed.'),
    r(85, 'cross-prism', 'Prismatic', 'Mural first. Any plant can come up prismatic, for ten times as much.')] },
  { id: 'grubs', skill: 'gardening', name: 'Greedy Grubs', home: 'fang', text: 'They get at your plants and swell. Squash one for what it ate and half again.', atHome: 'Snapjaws guard the beds, and every grub here is a fat one.', rungs: [
    r(8, 'grub', 'Grubs', 'A grub eats growing time. Get it late and it is worth more.'),
    r(24, 'grub-lure', 'Lure leaf', 'Brings a grub to the bed you choose.'),
    r(38, 'grub-silk', 'Silk', 'Fat ones are full of it.'),
    r(52, 'grub-jar', 'The Jar', 'Keep a fat one as feed: a plant eats it and ripens at once.'),
    r(64, 'grub-moth', 'Moths', 'One left alone turns into a moth, and pollinates the whole garden.'),
    r(75, 'grub-queen', 'Grub Queens', 'One that finishes a plant is a monster with a harvest in it.')] },
  { id: 'soil', skill: 'gardening', name: 'Soil and care', home: 'spore', text: 'Waiting is the work. These make it shorter, or worth more.', atHome: 'Compost is twice as good.', rungs: [
    r(1, 'feed', 'Feeding', 'Dig fish in, up to three, to hurry a plant.'),
    r(3, 'bellows', 'Bellows', 'Hearth first. Good pumps hurry every bed by the fire.'),
    r(10, 'compost', 'Compost', 'Spore first. Dig it into an empty bed for a fifth more.'),
    r(14, 'bees', 'Bees', 'Candlewick first. Lead a swarm to a plant and it bears double.'),
    r(28, 'compost-rich', 'Rich compost', 'Two fifths more.'),
    r(44, 'pots', 'Pots', 'Potter first. Two beds of your own beside every workbench.'),
    r(56, 'compost-black', 'Black soil', 'Three fifths more, and giants come more often.'),
    r(70, 'sprinkler', 'Sprinklers', 'Clockwork first. A garden that tends itself while you are away.'),
    r(78, 'visitors', 'Visitors', 'Mind first. People turn up wanting what you grow, and pay far over the price.'),
    r(92, 'noon', 'Long noon', 'Noon first. Everything ripens a fifth faster, everywhere.')] },
  { id: 'kinds', skill: 'gardening', name: 'Kinds', text: 'What you can grow.', rungs: [
    r(1, 'kind-quick', 'Quick crops', 'Ready in minutes: flax, and feed.'),
    r(4, 'kind-day', 'Day plants', 'Ready in hours: most of what potions are made from.'),
    r(12, 'kind-blood', 'Blood plants', 'They want fights won, not hours.'),
    r(16, 'kind-tree', 'Trees', 'Slumber first. A day to grow, then cut again and again.'),
    r(26, 'kind-stalk', 'The beanstalk', 'Fable first. Climb it: a fight at every leaf.'),
    r(34, 'kind-shade', 'Shade plants', 'Spore first. They only grow beside something taller.'),
    r(60, 'kind-dusk', 'Dusk plants', 'Grave first. Poison, silk and gravewood.'),
    r(80, 'kind-sun', 'Sun crops', 'Noon first. The slowest and the best.')] },

  // ── Seafaring ────────────────────────────────────────────────────────
  { id: 'currents', skill: 'seafaring', name: 'Currents', home: 'sailmaker', text: 'Bright roads in the water. Ride one from ring to ring and there is something at the end.', atHome: 'Currents start at the quay.', rungs: [
    r(5, 'current', 'Currents', 'Sail ring to ring for speed, and a cache at the last.'),
    r(20, 'current-fork', 'Forks', 'One way is longer, the other has the better cache.'),
    r(35, 'current-dark', 'Dark currents', 'The rings only show in a ship\'s lantern.'),
    r(50, 'current-long', 'Long currents', 'A finished current can run on to another, with a bigger cache.'),
    r(65, 'current-wild', 'Wild currents', 'The rings drift away from you.'),
    r(76, 'current-cross', 'Crossings', 'Where two meet there is a whirl of flotsam.'),
    r(90, 'current-great', 'The Great Current', 'Once a day, round half the sea.')] },
  { id: 'wrecks', skill: 'seafaring', name: 'Wrecks', home: 'boilerworks', text: 'Bring the ship alongside and winch. Keep the strain off the red.', atHome: 'A wreck off Brandmark fills again every hour.', rungs: [
    r(1, 'wreck', 'Flotsam and wrecks', 'Small wrecks in the near sea.'),
    r(18, 'wreck-hold', 'Holds', 'Merchantmen, with a hold to open.'),
    r(36, 'wreck-war', 'Warships', 'Plate and cannon.'),
    r(54, 'wreck-gold', 'Treasure ships', 'Gold, and something guarding it.'),
    r(72, 'wreck-ghost', 'Ghost ships', 'Only a compass finds one, and it will not stay.'),
    r(88, 'wreck-king', 'The King\'s Fleet', 'What the first ten monarchs sailed in.')] },
  { id: 'gulpers', skill: 'seafaring', name: 'Gulpers', home: 'war', text: 'They swallow flotsam, and anything else that floats. Gun one down for all of it and half again.', atHome: 'The War Court pays a bounty on every one.', rungs: [
    r(8, 'gulp', 'Gulpers', 'Round, slow, and full of other people\'s cargo.'),
    r(22, 'gulp-bait', 'Chum', 'B throws fish over the side to bring one to your guns.'),
    r(38, 'gulp-ram', 'Rammers', 'They come back at you.'),
    r(52, 'gulp-wreck', 'Wreck eaters', 'One that has been at a wreck is worth a wreck.'),
    r(75, 'gulp-levi', 'Leviathans', 'One that swallows a ship is as big as an isle.'),
    r(90, 'gulp-old', 'The Old Leviathan', 'Somewhere in the Dark.')] },
  { id: 'trade', skill: 'seafaring', name: 'Trade', home: 'cloak', text: 'Take a cargo at one dock and land it at another.', atHome: 'Smugglers pay half as much again.', rungs: [
    r(3, 'cargo', 'Cargo', 'Any dock has some. Quick deliveries pay more.'),
    r(26, 'race', 'Races', 'Stormeye first. Against the clock, round the buoys.'),
    r(46, 'chart', 'Treasure charts', 'Lodestar first. A compass, a cross, and a dig.'),
    r(60, 'smuggle', 'Smuggling', 'Cloak first. Patrols will look for you. It pays three times.'),
    r(70, 'crew', 'Crew', 'Masquerade first. They man the winch and the guns, and trawl while you are away.'),
    r(86, 'power', 'Masterworks', 'Workshop first. Give your ship one great power.')] },
  { id: 'seas', skill: 'seafaring', name: 'Seas and ships', text: 'The rough waters, and what a ship needs to enter them.', rungs: [
    r(1, 'sea-open', 'Open water', 'The sea between the isles.'),
    r(16, 'sea-kelp', 'The Kelp Maze', 'A keel cutter. Fibre, seeds and islands.'),
    r(28, 'sea-squall', 'The Squalls', 'Storm rigging. Storm glass and cloud shoals.'),
    r(42, 'sea-ice', 'The Icefield', 'An icebreaker bow. Frozen wrecks and fallen stars.'),
    r(58, 'sea-calm', 'The Dead Calm', 'An engine. Lost ships that nobody came back for.'),
    r(74, 'sea-dark', 'The Dark', 'A great lantern. The best of the sea, and its worst.')] },

  // ── Crafting ─────────────────────────────────────────────────────────
  { id: 'brewing', skill: 'crafting', name: 'Brewing', text: 'The ingredient says which potion, and how deep it came from says how big.', rungs: [
    r(1, 'brew-l', 'Lesser potions', 'One fight.'),
    r(20, 'brew-b', 'Basic potions', 'Two fights. Isle brews, and the timed ones.'),
    r(40, 'brew-g', 'Greater potions', 'Three fights. Splash potions.'),
    r(60, 'brew-mix', 'Mixed bottles', 'Two effects in one.'),
    r(80, 'brew-x', 'X potions', 'One fight, and more than twice as strong.')] },
  { id: 'smithing', skill: 'crafting', name: 'Tools', text: 'Pickaxes, rods, garden tools and ship\'s gear. Each tier asks for some of the last.', rungs: [
    r(1, 'tools-1', 'First tools', 'Brasslode, driftwood and flax.'),
    r(20, 'tools-2', 'Second tools', 'Bonestone, heartwood and kelp.'),
    r(40, 'tools-3', 'Third tools', 'Brandsteel, ironbark and storm glass.'),
    r(60, 'tools-4', 'Fourth tools', 'Duskgold, gravewood and silk.'),
    r(80, 'tools-5', 'Fifth tools', 'Sunsteel, singing cedar and dawn silk.'),
    r(95, 'tools-6', 'Heart tools', 'Made round a Mother Heart or something as rare.')] },
  { id: 'sockets', skill: 'crafting', name: 'Sockets', text: 'Set stones in your tools: faster, luckier, more of everything, or more xp.', rungs: [
    r(15, 'socket', 'One socket', 'Each tool takes a stone.'),
    r(50, 'socket-two', 'Two sockets', 'Each tool takes a second.'),
    r(75, 'socket-three', 'Three sockets', 'And a third.')] },
  { id: 'hands', skill: 'crafting', name: 'Good hands', text: 'What practice does.', rungs: [
    r(10, 'hands-spare', 'Waste not', 'One craft in ten gives its materials back.'),
    r(35, 'hands-bulk', 'Batches', 'Make five at a time.'),
    r(55, 'hands-double', 'Masterwork', 'One potion in twenty fills two bottles.'),
    r(70, 'hands-spare2', 'Waste nothing', 'One craft in five gives its materials back.'),
    r(99, 'hands-five', 'Two bottles', 'One potion in five fills two bottles.')] },
];

const RUNGS = new Map(TRACKS.flatMap((t) => t.rungs.map((x) => [x.id, { ...x, skill: t.skill, track: t }] as const)));
export const rung = (id: string): (Rung & { skill: SkillId; track: Track }) | undefined => RUNGS.get(id);
export const allRungs = (): string[] => [...RUNGS.keys()];
/** Is this open yet? */
export function can(id: string): boolean { const x = RUNGS.get(id); return !!x && level(x.skill) >= x.at; }
export const needText = (id: string): string => { const x = RUNGS.get(id); return x ? `${x.skill[0].toUpperCase()}${x.skill.slice(1)} ${x.at}` : ''; };
/** What a level opens, for the banner and the guide. */
export const opensAt = (skill: SkillId, at: number): Rung[] => TRACKS.filter((t) => t.skill === skill).flatMap((t) => t.rungs.filter((x) => x.at === at));
export const homeOf = (track: string): string | undefined => TRACKS.find((t) => t.id === track)?.home;
