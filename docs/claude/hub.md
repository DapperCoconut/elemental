# The Hub

TitleScene's first door. A market in the middle, a mine below it, a shrine at its west end, a coliseum to its right, bots so it is never empty,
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
| `hub/HubArenaKit.ts` | The arena half: opens the mine, reports a duel to the crowd |
| `hub/HubMine.ts`, `HubPay.ts` | The gem table and rules; banking a broken gem |
| `hub/MineKit.ts`, `MineFoes.ts`, `MineArt.ts` | The mine in the arena: floors and dungeons; what fights; how it looks |
| `hub/HubGoods.ts`, `ShrineArt.ts` | Anything a stall can hold, elemental shards included; the shrine |
| `hub/HubBots.ts` | The seven bots, their stock, positions, builds |
| `hub/HubMap.ts`, `HubArt.ts` | Layout and walkability; ground, stalls, coliseum, pit |
| `hub/ChatFilter.ts` | Word filter for chat and names |

## Rooms

Four public rooms of 16 (`elemental-hub-1-<protocol>-<c|n>-<n>`). The first player in hosts; when they leave, another takes the id over.
Two people opening at the same moment can land in different rooms; a lone host looks at the others after 25–40 s and merges.
Cheat saves only meet cheat saves. `Hub` stays connected while its player is in the cave or a duel, so stalls keep selling.

Bots are pure functions of `Hub.now` (the host's clock): nothing about them is sent.

## Prices

Sellers ask what they like; `worthOf(id, state)` is only the recommendation. It is the work of getting the thing, in shards: a court charm is
the court's own champions' coins and difficulty against the shop price, plus the road there (180–720); fish 520–790; star signs 2400; elemental
shards 800; each ascension adds 224. The regulars buy from open stalls: `saleMs` is the average wait (1 min at 70 %, 4 at 100 %, 15 at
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

Focuses are not sold yet: `Listing.kind` is there for them once they can be earned outside cheat mode.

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

## The coliseum

Challenges need both on the sand (`inRing`). Bots pay `SHARD_REWARDS` for their level; player duels pay nothing, since two friends could trade wins.
Players duel over `Net`, exactly like an online lobby match. The crowd sees `HubPos.d` (position, health, cast count), side 1 mirrored.
A rival silent for 10 s on both `Net` and `Hub` forfeits (`rivalGone`): `Net` alone does not notice a closed tab.

## Testing

`.verify-hub.mjs <title|look|panels|market|sell|trade|swap|mine|floors|mimic|elder|dungeon|kick|shrine|sweep|duel|watch|online|exits>`. `swap` is two clients trading with the script as the wire (lost messages included). `online` and `exits` run two clients over the public
PeerJS broker: run them alone. The other parts are cut off from it, so they can run side by side. `sweep 0/6` … `5/6` takes every element down the cave;
`CONTROL=1` repeats it on an ordinary fighter. Some elements land nothing with the script's hands in either; that says nothing about gems.

## The pool

North of the market (`POOL`, `ANGLER` in `HubMap`): fishing with the last-played campaign slot's rod and bag, so it needs a slot. The Angler
sells the three plain rods for shards and buys fish. A Sea Potion of an isle makes the pool that isle's water for ten minutes, for you only.
Mining Potions multiply damage to rocks (`rockMult`), and so does a pick-brace from Stone's quests (`braceMult`); mimics sometimes hold one. Fight potions do nothing in the mine.
