# The Hub

TitleScene's first door. A market in the middle, a mine below it, a shrine at its west end, a football pitch to its right, bots so it is never empty,
and whoever else is playing. No server: PeerJS rooms with known ids.

## Files

| File | What |
|---|---|
| `hub/HubNet.ts` | `Hub`: joining, hosting, host handover, presence, chat, private messages, gem damage. Not `Net`. |
| `hub/HubTypes.ts` | Message shapes and the `clean*` functions every incoming value goes through |
| `hub/HubSave.ts`, `HubMe.ts` | Name, element, stall, listings, sales; my card and my duel loadout |
| `hub/HubTrade.ts` | Buying and selling at stalls; the regulars shopping at yours |
| `hub/HubWorth.ts` | What everything is worth, and how long it takes to sell at a price |
| `hub/HubBarter.ts`, `scenes/hub/TradePanel.ts` | Trading face to face; its table |
| `hub/HubDuel.ts` | Challenges, launching the cave / bot fights / player duels |
| `hub/HubArenaKit.ts` | The arena half: opens the mine, hands a mine, duel, boss or match its hooks |
| `hub/HubMine.ts`, `HubPay.ts` | The gem table and rules; banking a broken gem |
| `hub/MineKit.ts`, `MineFoes.ts`, `MineArt.ts` | The mine in the arena: floors and dungeons; what fights; how it looks |
| `hub/HubGoods.ts`, `ShrineArt.ts` | Anything that can be sold, traded or auctioned; the shrine |
| `hub/HubBots.ts` | The bots: seven with a post, ten regulars who stroll; their stock, positions, builds |
| `hub/HubStroll.ts` | The regulars on foot; `route` in `HubMap` finds their way |
| `hub/HubCalls.ts`, `scenes/hub/CallPanel.ts` | Callouts: who comes, what they want, haggling; the menu and their offers |
| `hub/HubLots.ts` | The auction's rules, run by the keeper of the room: moods, limits, bidding |
| `hub/HubAuction.ts`, `AuctionStage.ts`, `scenes/hub/AuctionPanel.ts` | My side of the auction and settling; the block and what is said there; its menu |
| `hub/HubGarden.ts`, `GardenArt.ts`, `scenes/hub/GardenPanel.ts` | The garden: rules and save; how it looks; its menu |
| `hub/HubMap.ts`, `HubArt.ts` | Layout and walkability; ground, stalls, pit |
| `hub/ChatFilter.ts` | Word filter for chat and names |

## Rooms

Four public rooms of 16 (`elemental-hub-1-<protocol>-<c|n>-<n>`). The first player in hosts; when they leave, another takes the id over.
Two people opening at the same moment can land in different rooms; a lone host looks at the others after 25–40 s and merges.
Cheat saves only meet cheat saves. `Hub` stays connected while its player is in the cave or a duel, so stalls keep selling.

Bots are pure functions of `Hub.now` (the host's clock): nothing about them is sent. The regulars' *goals* are; each machine walks its own copy there.
Anything that changes the bot list or how they are dealt changes what everybody sees: bump `HUB_VERSION`.

## Callouts

E with nothing in reach, C, or the loudspeaker button. What is said goes out as chat (`callIn` also takes it typed, "im mining"), and two or three free
regulars walk over: with offers for your things (`sell`, your open stall first), their own to sell (`buy`), a swap, a challenge (fightable where you stand),
or to come down the mine (`Calls.party`, `MineKit.drawParty`: they hit what you hit, and it counts as yours). 20 s between callouts; they wait 45 s.
Haggling moves a price towards `Ask.last`; the first "that is as far as I go" is a warning, and after it they may leave. "I'm auctioning" makes your lot `hot`.
Other machines show visitors too, but picked by their own dice, and only the caller's can be dealt with.

## The auction

South-east of the market (`BLOCK`). One lot at a time, `Hub.lot`, run by the keeper of the room and sent whenever it changes (`lot`, `bid`, `heat`).
A regular puts something up 70–150 s after the last lot, opening at 30–65 % of its worth; the block is anybody's in between.

- **Moods** (`moodOf`, from the lot's id): war 30 % (the two keenest go to 112–162 % of its worth and answer each other fast), cool 14 %, usual the rest. Called
  over: 42 % and 5 %, and two more bidders. On average a lot opened at half brings about 0.97 of its worth; one opened at 130 % sells one time in four.
- A bid stands 11 s; 40 s for the first. A bidder who leaves the Hub starts it again; a seller who leaves takes the lot along.
- **Nothing changes hands until the hammer.** Against a regular each side settles alone. Between two players the winner collects through the stall exchange
  (`Trade.claim`, `Trade.auction.owes`). What is on the block is held back from stall and table.

Run `node .check-auction.mjs` after touching limits, timing, `HAUNTS` or anything that blocks the way.

## Prices

Sellers ask what they like; `worthOf(id, state)` is only the recommendation. It is the work of getting the thing, in shards: a court charm is
the court's own champions' coins and difficulty against the shop price, plus the road there (180–720); fish 520–790; star signs 2400; elemental
shards 800; seeds 70 % of the gardener's price; potions `bottleWorth`; Item Crates 85 % of the Shop's price; fish their coin price; each ascension adds 224. The regulars buy from open stalls: `saleMs` is the average wait (1 min at 70 %, 4 at 100 %, 15 at
130 %, never past 220 %), rolled by the stall owner's machine only. Bot asking prices (`asking`) wander from 62 % to 156 %.

## Trading face to face

TRADE on anybody's card. A bot (`botPack`: a trader's stall stock, or what the others carry) makes up its side to about match yours, re-offers on
request, and agrees to anything worth it by its own taste (±7 %) within its purse. Two players: `ask → yes`, numbered `set`s, `ok` to two exact
numbers, then the asker leads `go → done → fin`. Same promise as a sale: a dead line leaves things with both, never neither. What is on the table
is held back from the stall (`Barter.holds`).

## Trades at a stall

`buy → deal → paid → done`. The seller's charm goes only on `paid`, which the buyer repeats until `done`. A line that dies in the
middle leaves the charm with both, never with neither. The buyer pays the price they clicked, whatever `deal` says. Charms move with
xp and ascension (`takeCharm` / `receiveCharm`), out of the seller's collection and crests. Clients are trusted; there is no server to check them.

**Economy** unlocks at 1,000 shards earned by selling, all told (`noteEarned`, `SALES_FOR_ECONOMY` in `HubSave.ts`): stall sales, and goods traded
face to face for shards, less any shards paid in the same trade. Your stall shows the count until then.

**Goods** (`HubGoods.ts`): a charm's id, or `shard:`, `seed:`, `potion:<bottle key>`, `crate:`, `fish:` or `stuff:` (nucleus, divine nucleus, nightmare
fuel, corrupt shards by the fifty). `pileOf` holds everything about a sort that piles up. To make something new sellable, add it there, give it a price in
`HubWorth`, add it to `allOwned`, let the bots deal it (`sundry` in `HubBots`) and bump `HUB_VERSION`: stalls, trades, auction and callouts follow.
`noRoomFor` says why somebody cannot take a thing (a charm they own; fish with no campaign slot). A stall holds 8 (`MAX_LISTINGS`), a trader's 6–8.
Bots buy everything but never deal seasonal potions, The Cure, golden or event seeds, Wax or the isles' own Vile Crates: each is meant to be got one way.
Not goods: focuses, rods and chalices.

## The mine

`ArenaScene` with `hub: { mode: 'mine' }`, run by `MineKit`. Four floors; `GEMS` in `HubMine.ts` is one flat list with a `floor` on each row.
Floors change inside one match (`lay`), so health, cooldowns and anything a kit built carry over. Ladders, trapdoors and the chest are
`pads`: stand on one for a second. Everything that can be hit is a 400-health fighter with `minHpFloor = 1`; real health is `Hub.gems` on a
floor and `Foe.hp` in a dungeon. A floor's first gem sits in the npc seat. Bodies are pooled, never destroyed. Progress is locked.

- **Pay** (`reward`): everyone who did 6 % of it. Crystals pay shards, mimics corrupt shards, the Elder 60 corrupt and 3 nightmare fuel.
- **Mimics** (`GemState.m`, floors 2–4) are rolled by the host when a crystal grows. Awake means hurt; unhit for 40 s they heal and sleep.
  Health is shared, but **each machine moves and attacks with its own copy**, so two players see one mimic in different places.
- **The Elder** (floor 4, 9000 health, 15 min to return): snip, slam (falling rocks), lunge; faster under half health. `MineFoes.ts`.
- **Dungeons** (`ROOMS`): a rock (10 %) or crystal (3 %) you were paid for may uncover a trapdoor, for you only; always under a rock in cheat mode.
  Five timed floors, not shared with other players; Digby and Opal come too. Out of time puts you back on the floor you left.
- **Elemental shards** (`PlayerData.elementShards`, `HubGoods.ts`): lead, copper, steel, mercury, stone. The shrine (`ShrineArt.ts`) turns one into its
  element (`MINE_ELEMENTS`). They sell on a stall as `shard:<element>`, or trade.

To add gems: append to `GEMS` (never reorder: indices are on the wire) and bump `HUB_VERSION`.

## Football, and duels

The pitch (`FIELD`, `onField`) is where the coliseum stood: see `football.md`. While a match is on, its host's `HubPos.b` is drawn on the grass.
Anybody can be challenged from their card, wherever they are. Bots pay `SHARD_REWARDS` for their level; player duels pay nothing, since two friends
could trade wins. Players duel over `Net`, exactly like an online lobby match; to the rest of the Hub they are `z: 'away'`.
A rival silent for 10 s on both `Net` and `Hub` forfeits (`rivalGone`): `Net` alone does not notice a closed tab.

## Perfect Void

The four platforms round the shrine (`VOID_PADS`, `VoidLobby`) and the seventh callout: see `perfect-void.md`.

## Testing

`.verify-hub.mjs <title|look|panels|market|sell|trade|goods|swap|mine|floors|mimic|elder|dungeon|kick|shrine|garden|calls|auction|sweep|duel|online|bids|exits>`. `swap` is two clients trading with the script as the wire (lost messages included). `online`, `bids` and `exits` run two clients over the public
PeerJS broker: run them alone. The other parts are cut off from it, so they can run side by side. `sweep 0/6` … `5/6` takes every element down the cave;
`CONTROL=1` repeats it on an ordinary fighter. Some elements land nothing with the script's hands in either; that says nothing about gems.

## The garden

South of the pitch (`GARDEN`, `BED_AT`, `GARDENER` in `HubMap`): `HubGarden.ts` (seeds, beds, save key `elemental_garden`), `GardenArt.ts`,
`scenes/hub/GardenPanel.ts`. Four beds to start, up to twelve for shards. Seeds: shard, potion, nucleus, crate. A bed stores when it was planted,
so it grows by the clock with the game closed; what it bears is rolled as it is planted. Cheat saves grow 60 times as fast. Everyone sees only
their own plants: nothing about them is sent. Run `node .check-garden.mjs` and `.verify-hub.mjs garden`.

- **The shrine's menu** (`HubUiScene.openShrine`): every shard you hold, dragged (or clicked) onto the altar, then ATTUNE. `TROPHY_SHARDS` (adrenaline, glass, code) are
  won from football and the isles' secret bosses, never mined or dealt by bots.
- **Golden Seed**: 1 % from picking any other plant (`GOLDEN_CHANCE`). Seven days to ripen, always great loot, and the seed comes back. Never sold by
  the gardener, except to a cheat save.
- **Event seeds** (`SeedDef.season`): Dark, Oct 18–31, bears Harvest; Jolly, Dec 18–31, bears Joviality. 600 shards, a day to ripen, three of the
  season's own potions each (`SEASONAL` in `PotionDefs`, from nowhere else). Owning the element already makes it an Epic Treasure Crate. Sold only
  in season by the player's own clock (always in cheat mode), but planted and traded all year.
- **Pollination** (`pollenChance`): 4 %, golden 20 %, settled at planting and shown by bees from halfway. Bears twice, and 25 % of them hold a Wax
  Shard, which the shrine turns into Wax. `MINE_SHARDS` is what the mine and the bots deal in; `SHARD_ELEMENTS` adds Wax.
- What a bed bears (`Planted.got`) is a list of tokens separated by spaces; `pay` reads it.
- **Seeds are goods** (`seed:<id>`): stalls and trades take them like shards. `seedWorth` is 70 % of the gardener's price while they sell it, so
  reselling is no living.

## The pool

North of the market (`POOL`, `ANGLER` in `HubMap`): fishing with the last-played campaign slot's rod and bag, so it needs a slot. The Angler
sells the three plain rods for shards and buys fish. A Sea Potion of an isle makes the pool that isle's water for ten minutes, for you only.
Mining Potions multiply damage to rocks (`rockMult`), and so does a pick-brace from Stone's quests (`braceMult`); mimics sometimes hold one. Fight potions do nothing in the mine.
