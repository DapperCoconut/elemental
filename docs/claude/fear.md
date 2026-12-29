# Fear (element id `silence`, kit `FearKit`)

Files: `FearKit.ts` (state, rules, bot, relays), `FearVisuals.ts` + `FearDreadVisuals.ts` (art), `FearSoul.ts` (the torn-out soul),
`FearHaunt.ts` (base Q, the doors in the arena), `src/night/duel/` (Q+).

## Upgrades and mastery (2026-12-29)

| | |
|---|---|
| Click+ Phantom | `scare.phantom`: the shot stays where it was cast, the body is free |
| E+ Stalk | `doStalk`: E while hidden. Enemies within 230px not stalked for 5s are frightened and the creep starts over; with none it only uncloaks |
| R+ Chain Drag | `capturesPointer` takes a press on the cage. Under 150ms it is still a Jumpscare |
| F+ Phantom Flicker | `doPanic` while hidden. 20 damage or any cast breaks it. Survived: the creep goes on and `trap` waits for the next real `uncloak` (a Stalk that hides you again does not spring it) |
| Q+ | the night, below |
| Banshee Wail (SHIFT) | `beginWail` / `updateWail` / `tear`. A soul is a `BodySection` at half damage: enemy body or player part. Body and soul struck within 130ms pay 50% of the body's half again |
| The Only Thing to Fear | `updateDread`: distance to the nearest enemy, 130 to 520px, drives `Fighter.fearIncomingMult`, damage and the rig |

A panicked fighter is silenced (`silencedUntil`): nothing works but the click.

## The night in a fight

- `HauntNight` extends `Night`: 40s, thirstier, no losing. Nothing hunts by itself; `order(who, at)` sends one. `catch` bites and sends it home.
- `HauntDuel` is one machine's seat (`office` or `map`). The night always runs where the office is; a remote map gets `fear-nv` pictures and `fear-nb` bites,
  and sends `fear-no` orders. The Fear's machine decides the damage.
- While it is on, the arena's physics and input are off and both fighters are `fearNight`: only hits marked `nightBite` (or relayed ones) land.
- Only in `plainDuel()` fights. Elsewhere (Invasion, bosses, 2V2, the Hub's rooms) Q+ keeps the arena doors and its bites splash 220px.
- The office pictures take several seconds of CPU. `HauntArt.bakeAhead` paints them a little every frame whenever the bot or opponent is a Fear with Q+.

Checks: `node .check-haunt.mjs` (balance, no browser), `.verify-fear.mjs` (base kit, `PART=1|2`), `.verify-fear-kit.mjs <kit|wail|office|map|net|bot|focus|horde>`.
