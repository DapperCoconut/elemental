# Perfect Void

A four-person boss opened from the Hub's shrine: Subterfuge, Wood, Earth and Electricity (`VOID_ELS`), any mix of people and bots.
It runs in ArenaScene as `hub: { mode: 'void', id, slots }` on the 1200×800 room. Everything is in `src/voidboss/`.

| File | What |
|---|---|
| `VoidLobby.ts` | The platforms (`VOID_PADS` in `HubMap`), who is on them, `vd-go`, `startVoid`. The `void` callout sends one regular per empty platform (`Visit.el`) |
| `VoidKit.ts` | The fight on one machine: bodies, own player, party, messages, possession, ending |
| `VoidSim.ts` | Host only: health, orbs, rune, his combos, minions, the heart |
| `VoidMoves.ts` | Every attack as a pure function of its age. `hits` judges it, `danger` is what bots see, `handPose` poses his hands |
| `VoidBots.ts` | The simplified party, `MISREAD` (how often a bot fails to see an attack) and `powerOf(aura)` |
| `VoidStage.ts`, `VoidArt.ts` | Layers, bars, banners; the drawings |
| `VoidHooks.ts` | `voidFight`: what the four real kits ask while it runs. Null anywhere else |
| `VoidTypes.ts` | Geometry, `PHASE_HP`, `PHASE_HURT`, `FOES`, the wire format and `cleanVoid` |
| `VoidRewards.ts` | Electricity→Memory, Wood→Death, Subterfuge→Alkaline, Earth→Space, betrayal→Forsake; owned already → Epic Treasure Crate |

## Rules

- No upgrades, masteries, charms, focuses, potions or dodge. SPACE jumps. Ultimates are pinned to 0 before phase 4, then charge at half speed.
- Phases 1–2: only orbs and Earth's rocks (`asRock`) hurt him. 2: tired for 8 s after each combo, orbs count double. 3: kill a wave, then 20 s open.
  4: anything hurts him. 5: his heart takes somebody other than Wood.
- The jump, the shield and being hit are judged on the machine of whoever is hit (bots: the host). Blows go to the host as `vd-h`.
- Hits on boss bodies are filtered by `immortalityHitFilter`; Heart Shock on him is one count, `w.heart`.
- Host = whoever launched it (the id starts with their uid). Somebody who leaves or is silent for 6 s becomes a bot; the next person in slot order takes over (`sim.adopt`).
- Two wipes restart the phase; the third loses.

## Testing

`.verify-void.mjs <lobby|look|kits|bots|full|ends|wipe|sync> [arg] [shots]`, parts side by side. `full` is four bots start to finish: about 12:30–15:30 of game
time, won about five times in six. Run several after touching any number; nothing else says whether it is still a fight.
