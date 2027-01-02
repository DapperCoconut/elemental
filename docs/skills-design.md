# The Skills: design

**Status: approved by the user and built 2027-01-01.** Where this and `src/skills/Ladders.ts` differ, the Ladders are the truth. Code notes: `docs/claude/skills.md`.
Numbers are starting points to tune in play.

## 1. The idea

Five skills run through the whole game: **Mining, Fishing, Gardening, Seafaring, Crafting**. Each has one way of working, everywhere.
A court does not bring a new minigame. It brings the **next lesson** in a skill, and that lesson stays in the world for good.

Four rules decide whether something belongs:

1. **It comes back.** Every lesson appears again in at least two later places.
2. **Each skill stands alone.** Mining can go to 99 without fishing, and so on. No skill's tools or recipes need another gathering skill.
   **Crafting is where all of them cash out**: everything gathered makes at least two things worth having.
3. **It stays useful.** Recipes of every tier also ask for materials from the tier below.
4. **It leaves a mark.** Doing it gives levels, a tool, a recipe or a permanent perk, never only a prize.

`node .check-skills.mjs` will test rules 1 to 3 against the data tables, so later content cannot quietly break them.

## 2. Levels

- 1 to 99 in each skill. Levels belong to the **profile**: the campaign and the Hub both raise and use them.
- About **10 hours of active play** to 99 in one skill, so about 50 for all five. Waiting for plants does not count as play.
- The curve is gentle: level 20 at about 30 minutes, 40 at 1½ hours, 60 at 3½, 80 at 6½, 99 at 10.
- Every level gives a little: +0.5% yield in that skill. Every fifth level opens something: a recipe, a tool, a spot, a job type.
- At 99: a cape (worn in the isles and the Hub) with a perk. See section 11.

**You never need a skill to finish the story.** The main path asks only for fights. Side quests, side seas and deep floors ask for levels.

## 3. Five tiers

The isles open in order, so each pair of isles is a tier.

| Tier | Isles | Level | Metal | Timber | Cloth | Gem |
|---|---|---|---|---|---|---|
| 1 | Brandmark, Drowned Reach | 1 | Brasslode | Driftwood | Flax | Cinderglass |
| 2 | Thornwild, Highspire | 20 | Bone-iron | Heartwood | Briar-silk | Amber |
| 3 | Bedrock Hold, Voltreach | 40 | Brandsteel | Ironbark | Rubbercloth | Geode |
| 4 | Fangmire, Lotterhaven | 60 | Duskgold | Gravewood | Websilk | Onyx |
| 5 | Choirholm, Solmara | 80 | Sunsteel | Singing Cedar | Dawnweave | Prism |

- **Two materials have no tier and are always wanted:** Clinker (fuel for every smelt) and Saltpetre (kegs, cannon shot, plant feed).
- A tier's bar or plank is made from its own material **plus one refined piece of the tier below**. So Brasslode is still worth digging at level 90.
- Brandsteel moves to tier 3. Heartcoal becomes a rare find at any tier, used in the best recipes. Anything already owned is converted, not lost.

## 4. How mechanics carry over

Each skill has its own ladder, and its mechanics come in four kinds. Not every mechanic is in every place, but every one matters in several.

| Kind | How often | In mining |
|---|---|---|
| **Staple** | Nearly everywhere, and upgraded all game | Pickaxe, kegs, veins, guardians |
| **Regular** | Five to eight places, with a new use in some | Lamp and dark floors, fossils and relics, pit props |
| **Special** | Two to four places | Oil seams, drifting ore, living ore, sounding |
| **Anywhere find** | Can turn up in nearly any place once you are deep or skilled enough | Shadow Ore, fallen stars, geodes |

- **Every staple and regular has a home court**, where it goes further than anywhere else and where its special tool is learned. That tool then works everywhere.
- A new court adds **one** new mechanic and brings back a few that suit it. It never brings back everything.
- An anywhere find is never needed to finish a place. It is there for **the most gain**, and asks for the right tool.
- A few places really do need a tool, such as a lamp on Slickharbor's lower floors. The story never does.
- **Every place looks like nowhere else**: its own rock, light, colours, monsters, guardian and sound.

**Cashing out.** Each gathering skill makes its own tools, its own potions, its own ship parts, and coins from what is left.

## 5. Mining

**A mine is a fight underground with your own kit.** It uses the real arena, as the Hub's mine does.

- Floors of rock, ore and monsters. Break enough to find the way down, or dig everything.
- Your attacks break rock. **The pickaxe is passive** (close up, a click swings it too): it multiplies damage to rock and sets the hardest ore you can break.
  Each attack also lands a small pickaxe blow, so an element with weak or odd damage can still mine.
- Your real health carries from floor to floor. **Your brewed potions work down here**, which is what gets you deeper:
  one fight's worth of a potion lasts three floors. Beating a guardian restores part of your health.
- Every third floor has a guardian. The haul is safe when you ride the lift. Lose, and you keep half.
- Kegs (Saltpetre and Clinker) are placed with right click from a small pouch. They are an item you bring to **any** mine.
- Left alone in a mine, ore grows back over time, so old mines are worth a visit.

### Kegs: the staple

| Mining | Keg | What it does | Learned in |
|---|---|---|---|
| 15 | Keg | Breaks a cluster; three or more ore in one blast pay double | Powder |
| 30 | Oil Keg | Sets fire to oil seams, which burn through what they touch | Slickharbor |
| 36 | Shaped Keg | Blasts one way only, so it can spare a fossil beside it | Ossuary |
| 42 | Sticky Keg | Clings to what it hits, moving ore and monsters included | Orbit |
| 58 | Linked Kegs | Several go off together | Circuit |
| 78 | Vein Charge | The blast runs along a vein, breaks all of it for extra ore, and stops short of the Heart | Brass |
| 92 | Great Keg | Any two of the above at once | Tribunal |

### Veins: the other staple

Ore grows in veins. Break a piece and the next one glints. At the end is the **Vein Heart**, worth more than the rest of the vein. A plain keg clears a vein
quickly but ruins half a Heart. Hearts make the best pickaxes, sockets and X potions; small ones go into the early versions.

| Mining | What changes |
|---|---|
| 5 | Veins appear, with small Hearts |
| 20 | They fork: more ore one way, a better Heart the other |
| 35 | Some turn to Shadow Ore partway and need a lamp to finish |
| 50 | They drop through the floor and carry on below, to a bigger Heart |
| 65 | Living veins pull away: cut them off |
| 76 | Crossing veins give a mixed ore found nowhere else |
| 90 | The Mother Vein: one a day, through several old mines, with the best Heart in the game |

**Home court: Brass.** Its veins are the pipes of a buried organ: longer, always crossing, several to a floor. Finishing every vein on a floor opens a
bonus Heart chamber. The Vein Charge is learned here and hits hardest here.

### Ore Eaters: the living regular

Big soft beasts that eat ore off the floor and carry it about. Kill one and it gives back half as much again of everything it ate; let it grow and it becomes a Glutton, worth far more and much worse to
fight. Levels add baiting them with thrown ore, a collar to keep one on a chain as a pet that eats rubbish and leaves gems, and a runaway that turns up a floor deeper with your ore still inside. Home: Shackle.

### Lamps: the regular

Oil Lamp (22), Brass Lantern (45, shows hidden rooms), Hooded Lantern (62, can be dimmed), Star Lantern (82). They are crafted from ore and oil found in mines.

- Some floors are dark: workable without a lamp, but slow, risky and poor. Slickharbor, Rubble and Cavern need one further down.
- **Shadow Ore** grows on nearly any mine's deep floors (5 and below) from Mining 35. Without a lamp it is a smudge your attacks pass straight through.
  **In lamplight it turns solid and can be mined**, for as long as you keep the light on it. A better lamp holds it longer and finds richer seams.
  It makes the best sockets, late pickaxes and the Shadow Potion. Old mines have it too, so Brandmark's deep floors are worth a lamp.

### The fourteen mines

| Mining | Mine | New here | Brought back | How it looks |
|---|---|---|---|---|
| 1 | Powder | Kegs | – | Striped sandy rock, rope lifts, stencilled barrels, black seams |
| 18 | Slickharbor | Lamps, oil seams | Kegs | Glossy black walls, rainbow slicks, a flooded bottom |
| 25 | Ossuary | Fossils | Kegs, lamp | Ribs for arches, pale marrow rock, red veins |
| 32 | Orbit | Drifting ore | Kegs, fossils | Broken moon rock hanging over open stars |
| 36 | Starfall | Fallen stars, which then land in any mine | Kegs, drifting ore | An open crater at night, glowing blue craters |
| 40 | Stonehold | Pit props, floors 10 and below | Kegs, lamp, fossils | Huge square-cut halls and stone giants |
| 45 | Rubble | Buried rooms | Lamp, oil seams, relics | A crushed city, street lamps, doors in the rock |
| 50 | Geode | Geodes, cut into sockets | Kegs, props, lamp | Crystal caves that throw colour |
| 54 | Circuit | Ore carts, the first helper | Kegs, fallen stars | Green board rock, copper tracks, blinking lights |
| 62 | Shackle | Living ore, which sleeps in the dark | Lamp, kegs, props | Chained walls and something breathing |
| 68 | Treasury | Deep runs: pay climbs until you leave | Carts, buried rooms, kegs | Gold brick, vault doors, falling coins |
| 76 | Brass | The home of veins; the Vein Charge | Kegs, geodes, living ore | Organ pipes grown out of rock |
| 82 | Cavern | Sounding for hidden ore | Lamp, crossing veins, drifting ore | Near black, lit by ripples of sound |
| 90 | Tribunal | The Long Dig: 30 floors | Everything, a few at a time | White marble that darkens floor by floor |

Each also has one spot for a much higher level than the rest of it, so an early mine stays one of the good places to train.

**Removed:** the steam drill, its gauge, the heart counter and the Undercroft. What was spent on the drill is refunded.

**Hub mine:** the same rules, pickaxe, levels and XP, still paying shards. Stone's pick-braces stack with pickaxes.

## 6. Fishing

- Cast by eye beside a shadow, then reel. Big fish may leap out and fight you. All of this exists and stays.
- **Where:** fishing courts, ports, the open sea and the Hub's pool. Every other court loses its pond.
- Every water has common fish, its isle's fish, a rare one and a **monster**.
- Each catch has a grade: plain, bronze, silver, gold or diamond, with a guaranteed gold and diamond after enough catches.
- Every fish has a use: potion oil, feed, bait or ship sealing. None is only for selling.

**The same four kinds.** Staples: bait, big fish that fight, grades. Regulars: night water, depth, traps and nets. Specials: lava, cloud, sand, ice, charged water.
Anywhere find: **spirit fish**, in nearly any old water at night, which only the right lure can catch.

**Lava:** level 15 and a heatproof rod open the Caldera. Lava pools return in later fishing waters and on volcanic islands, each with new creatures.

## 7. Gardening

- Beds are in gardening courts and the Hub only. Plants still grow in real time with the game closed.
- **Three speeds:** quick crops (5 to 15 minutes, for feed and fibre), day crops (1 to 8 hours, for potions and dyes), and trees (12 to 24 hours, for
  timber, cut again and again).
- While you wait you can help: feed, prune, lead bees, clear pests. Help shortens the wait or raises the yield; neglect never kills a plant.
- Plants that stand beside the right neighbour can produce a new kind. Finding these is part of the skill.

**The same four kinds.** Staples: feeding, bees, neighbours that make new plants. Regulars: compost, trees, pots, pests. Specials: the beanstalk, blood plants,
mutations, sun crops. Anywhere find: **golden and prismatic plants**, in any bed tended well enough.

## 8. Seafaring

- You start with a raft at Emberport. The block builder, steering, runes and sin worms all stay.
- **Blocks and fittings are made only from materials, never bought with coins.** Wrecks, cargo jobs and islands give enough to build any ship, so Seafaring stands alone.
  Ore, timber, cloth and fish oil can be crafted into ship parts too: a faster way for somebody who has them, never the only way.
- The first raft is given to you, and a wreck can always be patched with tier 1 materials, so nobody is ever stranded.
- On the water: shoals to net, wrecks to salvage, cargo to carry, monsters to hunt, races to sail, islands to find.
- **Rough water** closes the side seas until your ship has the right part. Routes between the ten isles are never closed this way.

| Side sea | What keeps you out | What lets you in | What is there |
|---|---|---|---|
| The Kelp Maze | weed stops the ship | Heartwood hull | fibre, tier 2 seeds, tidepool islands |
| The Squalls | storms snap masts | storm rigging | cloud shoals, race course |
| The Icefield | ice breaks hulls | plated bow | frozen wrecks, ice fishing, meteor ore |
| The Dead Calm | no wind | engine | lost ships, smugglers, ghost fish |
| The Dark | nothing can be seen | great lantern and compass | the best of every skill, and its monsters |

**Islands** hold lost recipes, wreck parts and monsters, and now and then a small extra spot for another skill.

**The same four kinds.** Staples: steering, salvage, upgrades. Regulars: storms, cargo, sea fights. Specials: ice, smuggling, races. Anywhere find: **ghost ships**, which a compass can follow.

## 9. Crafting

- One skill, one **workbench** in every court. Four tabs: Smithing, Carpentry, Weaving, Brewing. All raise the same level.
- It makes tools, ship parts, kegs, feed, bait and potions.
- No fighting gear. Potions stay the way gathering helps you fight.
- **Recipes open by gathering**, as well as by level. Collect 25, 100, 500 and 2,000 of something to open its four recipes.
- Tools have two sockets for gems: faster, luckier, more yield, or more XP. This is where you chase maximum yield.

### Brewing

Nothing you gather heals or strengthens you by itself. It goes into **potions**, which work across the game.

**Every skill brews its own potions**: herbs make herb potions, fish make fish potions, ore makes ore potions, and sea finds make sea potions. The four basics
(Damage, Heal, Speed, Clock) can be brewed from any of them, so nobody is ever missing a skill.

| Crafting level | What opens |
|---|---|
| 1 | Lesser potions of the four basics (Damage, Heal, Speed, Clock), from tier 1 ingredients |
| 20 | Basic potions; isle brews; mining and fishing potions |
| 40 | Greater potions; splash potions; the first new court brews |
| 60 | Brewing two effects into one bottle; the strong court brews |
| 80 | X sizes, each from the rarest find of its own skill |
| 99 | One brew in five makes a second bottle |

- **The ingredient chooses the potion, and its tier sets the size.** Learn that once and you can guess a recipe you have not found.
- About twenty **new potions**, two an isle, each needing something that isle's courts gather. Brandmark's four (Magmaskin, Cinderjaw, Sunspill, Candle Mead) are the pattern.
- Bigger brews use smaller bottles as well as raw ingredients, so early potions keep being made.
- Potions stay out of ranked, as now.

## 10. The sixty courts

F fishing, M mining, G gardening, S seafaring. 18, 14, 18 and 10, with at least one of each on every isle.
"Returns" names where the lesson shows up again. Courts also reuse every earlier lesson of their skill.

| Isle | Court | | Lesson | Returns |
|---|---|---|---|---|
| **Brandmark** | Hearth | G | Feeding beds; bellows that warm a bed | potter's kiln beds, every cold isle |
| | Candlewick | G | Hives and leading bees | every garden; crossbreeding needs bees |
| | Powder | M | Kegs, blasting clusters for double ore | every mine, wreck salvage |
| | Boilerworks | S | Engines; hooking salvage off wrecks | Dead Calm, every sea |
| | Corona | F | Charged water: let go at the discharge | Dynamo, storms at sea |
| | Caldera | F | Lava fishing | deep mines, volcanic islands |
| **Drowned Reach** | Tidewater | F | Crab traps left out and collected | every port, every coast |
| | Rimefast | F | Cutting holes and fishing ice | Icefield, Cathedral cloister |
| | Abyssal | F | Line weight chooses the depth | the open sea, the Dark |
| | Slickharbor | M | Oil: burn it off, or bottle it for lamps | dark floors, night fishing |
| | Inkwell | G | Fibre and dyes | sails, nets, Mural |
| | Sailmaker | S | Sails and wind; cargo runs | every sea, smuggling |
| **Thornwild** | Wildhunt | F | Tracking a monster by its signs | sea hunts, hunting jobs |
| | Confection | F | Mixing bait to choose what bites | every water |
| | Ossuary | M | Fossils: finish the rock gently | museum sets, bone feed |
| | Bloom | G | Crossbreeding neighbours | every garden after |
| | Spore | G | Compost; plants that want the dark | every bed, mine floors |
| | Heartwood | S | Hulls and timber; charting islands | Kelp Maze, every tier of hull |
| **Highspire** | Galeward | F | Fishing upwards, into cloud | the Squalls, Starfall peaks |
| | Orbit | M | Drifting ore you knock together | meteor ore, Cavern |
| | Starfall | M | Fallen stars: rare ore that lands in any mine | every mine, the Icefield |
| | Slumber | G | Trees, cut again and again | timber of every tier |
| | Fable | G | The beanstalk: climb it, fight at each leaf | a higher stalk on three later isles |
| | Stormeye | S | Storm rigging; races | the Squalls, the regatta |
| **Bedrock Hold** | Dunesea | F | Sand fishing: read the ripples | desert islands, sandy mine floors |
| | Stonehold | M | Pit props: open and hold deep floors | floors 10 and below everywhere |
| | Geode | M | Geodes, cracked and cut at the bench | tool sockets |
| | Rubble | M | Buried rooms, keys and relics | museum sets, sunken ruins |
| | Potter | G | Pots: plants you can carry | a garden on deck, glasshouses |
| | Forge | S | Plating and the icebreaking bow | the Icefield, sea fights |
| **Voltreach** | Dynamo | F | Shoals: chain one catch into the next | shoals at sea |
| | Superposition | F | Two shadows, one real | the Masquerade, ghost fish |
| | Circuit | M | Ore carts: your first helper | carts for any mine |
| | Halflife | G | Mutations: odd, better, unstable plants | every garden after |
| | Bounce | G | Tapping rubber trees | seals, cart belts, tier 3 cloth |
| | Lodestar | S | Compass and charts; treasure hunts | the Dark, buried rooms |
| **Fangmire** | Umbral | F | Night water, fished by oil lamp | the Dark, Lantern |
| | Web | F | Weaving nets; nets that work alone | crew trawling, fish helper |
| | Shackle | M | Living ore: rock that fights back | every mine below floor 6 |
| | Fang | G | Poison plants, pests, and plants that hunt pests | every garden after |
| | Grave | G | Blood plants, fed by your kills | jobs, mine and sea monsters |
| | Cloak | S | Hidden holds; smuggling past patrols | the Dead Calm, richer cargo |
| **Lotterhaven** | Card | F | Wagering a catch for a better grade | every water |
| | Remembrance | F | Releasing fish that come back bigger | every water, museum records |
| | Treasury | M | Deep runs: pay rises the longer you stay down | every mine |
| | Clockwork | G | Sprinklers: the garden helper | every garden |
| | Mind | G | Visitors who order crops | every garden, then ports |
| | War | S | Cannon and sea-monster bounties | every sea, the Dark |
| **Choirholm** | Hush | F | Quiet fishing: shy, rare shadows | the Dark, Arcane |
| | Brass | M | The home of veins; the Vein Charge | every mine |
| | Cavern | M | Sounding for ore hidden in the walls | every mine |
| | Cathedral | G | Arranging a garden so beds boost each other | every garden |
| | Libretto | G | Making seeds from your best plants | every garden |
| | Masquerade | S | Hiring and training crew; the regatta | every sea |
| **Solmara** | Lantern | F | Spirit fish that come to light | the Dark, old waters at night |
| | Arcane | F | Enchanted lures; the legend in every water | all old waters |
| | Tribunal | M | The Long Dig: 30 floors, every lesson | the mining summit |
| | Noon | G | Sun crops: the strongest, slowest plants | the best potions |
| | Mural | G | Golden and prismatic versions of every plant | all old gardens |
| | Workshop | S | Masterwork ships: one chosen ship power | the seafaring summit |

**The last isles send you back.** Arcane, Lantern and Mural add something to every old water and garden, so Brandmark is worth visiting at level 90.

**Changed from the first map:** ten courts became seafaring (Boilerworks, Sailmaker, Heartwood, Stormeye, Forge, Lodestar, Cloak, War, Masquerade, Workshop).
Ossuary became mining so Thornwild still has a mine. Bounce was going to be the sports court; it is now a garden, as a sport there would be a one-off.

## 11. Things to chase

- **Jobs (the Slayer part).** A board in every court gives one job at a time: hunt, dig, catch, grow, deliver or sail. Hunting jobs send you after court champions,
  mine monsters and sea monsters. Finishing jobs in a row raises the pay. Jobs give XP and **Marks**, spent on focuses, new job types, boss jobs,
  bigger pouches and blocking a job you dislike. Five board ranks, one per tier.
- **Isle checklists.** Easy, medium, hard and elite for each isle, each mixing all five skills with its fights. Each tier gives a permanent perk there; the elite
  one works everywhere.
- **The Museum.** A log of every ore, fish, plant, relic and monster, with best grade and count. Filling a page pays.
- **Helpers (late).** Ore cart, working net, sprinkler, deckhand. They fill up after 8 hours, work at about a quarter of your speed, and only gather tiers below your
  best. They keep you in old materials; they never replace playing.
- **Capes at 99**, working across the whole game outside ranked and online fights:
  - Mining: one rock in ten pays twice, in the Hub's mine too.
  - Fishing: every Angler Potion lasts twice as long.
  - Gardening: every harvest may return its seed.
  - Seafaring: cargo and salvage pay a crate more often.
  - Crafting: one brew in five makes a second bottle.
- **The Master's Cape**, for all five: its own look, a bench that brews **any potion**, including X sizes, and a second cape perk worn with the first.

**All 100 homeless focuses get a home**, most of them easy to reach. The 10 already placed in Brandmark move into this table; any you have won you keep.

| Source | Focuses |
|---|---|
| Job boards, for Marks | 25 |
| Museum pages | 20 |
| Isle checklists, two an isle | 20 |
| Guardians, monster fish and sea monsters | 15 |
| The ten isle quests | 10 |
| Skill levels 50 and 99 | 10 |

## 12. Court quests

- **3 or 4 per court**, replacing today's 5 or 6, and **one long quest per isle**. The eight givers on the Quest Board are not touched.
- Every quest fight is kept, with its foe and its gimmick, and the prince's story quest is kept. New quests are written around them.
- Each court quest uses its court's skill, the workbench and a fight. None is only "fetch 5". The isle quests are the ones that bring several skills together.
- Side quests may ask for a level, always one you can have by then. The prince's quest never does.
- Rewards are mostly things to keep: a recipe, a tool, a route, a spot, a perk. XP comes too.
- Orbs are the main way to grow genes, so the total paid across all quests stays the same.

**A court quest: "One Big Bang" (Powder).** Hobb wants the old seam opened. Dig Saltpetre → craft three kegs → beat the floor 3 guardian to reach the wall →
blast the seam, which opens a side gallery for good → Matchwright Scritch is waiting in it (the existing fight). *Reward: the Large Keg recipe and the gallery.*

**An isle quest: "The King's Road Out" (Brandmark).** The king sank the only ship that ever fled him, and its chart was torn in three. One piece is under floor 6 of the
Lode. One is in Old Cinderjaw's belly. One is pressed in wax, and only bees from Candlewick will lead you to it. Build a ship that can reach the wreck,
salvage its strongbox, and face the captain who sank it. *Reward: a focus, a wreck site that refills, and the ship's figurehead.*

## 13. What happens to what exists

| Now | Becomes |
|---|---|
| Brandmark | **Rebuilt as the first isle in the new style**: all six courts, every trade board, goal and quest. Beds, hives, lava and the Glass Pool survive as lessons; Boilerworks becomes the engine and salvage yard |
| The shipwright's prices | Gone. Parts are made, and coins buy no block or fitting |
| `DigScene`, steam drill, Undercroft | Removed; the Powder mine is rebuilt in the arena |
| Notice boards and one-time goals | Workbench, jobs and checklists |
| Ponds in the 42 other courts | Removed, and their quests rewritten. Isle and rare fish still bite at ports |
| Anglers | Stay as shops and buyers; brewing moves to the bench, with the new recipes |
| Hub mine, garden, pool | Same places, now giving XP and using your tools |
| Ships already built | Kept whole, with spare parts |

Levels, tools, recipes and **materials** belong to the profile, like potions. Ships, quests and story belong to the campaign slot. A new slot starts its story fresh, but
you do not level again.

## 14. Building it

All ten isles are built before it is called done. The order is set by what depends on what:

1. **Shared systems:** levels, materials, bench, save, museum, and `.check-skills.mjs`.
2. **The four gathering skills** in their full form: arena mines, fishing grades, beds, sea activities, side seas.
3. **Jobs, checklists, helpers, capes, focuses.**
4. **Courts and quests**, isle by isle in order, each isle checked before the next.
5. **Balance pass** over the whole run: time to level, and no material that piles up or runs short.

Each part is run in the real game by script as it lands. Gathering together with friends comes later; until then, as now, a party has no mines and guests cannot sail.
