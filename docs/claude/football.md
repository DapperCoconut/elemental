# Football

Three a side on the Hub's pitch, people or regulars. It took the coliseum's place. All in `src/football/`; an arena mode of the Hub
(`hub.mode === 'ball'`), run by `HubArenaKit` like the mine and Perfect Void.

| File | What |
|---|---|
| `BallTypes.ts` | Sizes, clocks, the match's state, the `fb-*` messages and their cleaning, `worthOf` (the MVP score) |
| `BallSim.ts` | The ball and the referee, no Phaser: rolling, boards, posts, goals, assists, saves, the shootout |
| `BallKit.ts` | The arena half: the ball's body, everybody's place, the line between machines, the end |
| `BallAway.ts` | Ends the three ultimates that would keep their owner out of the match (Spore, Signal, Passion) after 10 s |
| `BallBots.ts` | Keeper, chaser and support, and one trick for each kind of element |
| `BallArt.ts`, `BallStage.ts` | Pitch, crowd, ball, goals; scoreboard, banners, result board |
| `BallLobby.ts`, `BallPanel.ts` | `Football`: the one lobby in a Hub; its menu |
| `HubPitch.ts`, `Kickabout.ts` | The pitch in the Hub, a live match shown on it, Rook and Fenn passing in between |
| `BallRewards.ts` | What a win pays |

## The ball is the `npc`

A blank enemy body sits in the `npc` seat, so every kit already aims at it. `struck` turns damage (after its own vulnerability) into speed, away from
`sourceX/Y`, else from the player: `force(n) = 150 n^0.42`, hits within a third of a second counted together, ticks at 35 %. `feel` reads what a kit did to
the body by hand (velocity, or a moved position) and passes it on. `settle` reads slows and stuns off the body, and undoes whatever would hide, kill or
carry it off. It never loses health. A new kit that stuns through its own field needs that field in `settle`.

Wood, Death and Immortality do no damage, so whatever they cast kicks a ball in front of them (`GENTLE`).

Nobody else on the pitch has a body, so nothing can hit them. You cannot go under 1 health yourself.

## Who runs it

The host (the uid at the front of `hub.id`) runs `BallSim` and the bots; the others roll the ball on between messages, move it at once when they hit it, and
send that as `fb-h`. Everybody pays only themselves. Somebody silent for 6 s of match time, or gone from the Hub, becomes a regular; if that was the host the
next seat takes over. Heard from again, they get their seat back, but not the match.

## Rules

First to 3, or most after 5 minutes. A tie: each side's best person (a regular if there is none) shoots at a moving board, 20 s a turn, each key once
(`ONCE_MS` after first use it locks). More goals in a round wins, and there are more rounds until somebody has. A held ball is let go after 2.5 s and cannot be
held again for 2. A win pays a Common Treasure Crate, and the winners' MVP an Adrenaline Shard. A loss, or leaving, pays nothing.

MVP score (`worthOf`): goal 25, assist 12, save 2, shot 1, shootout goal 6, and a point for every 600 px the ball was moved up the pitch. A side of
regulars facing more people than it has plays slower and less exactly (`keen` in `BallBots`), or one person rarely beats them.

## The lobby

Whoever steps up first keeps it and tells everybody in the Hub (`fb-l`); the rest ask (`fb-j`). Two at once: the lower uid's stays. It goes at READY from all, or
after 30 s. It runs on its own timer because the element grid pauses the Hub's scenes. Walking off the grass gives the place up.

## Testing

`node .verify-football.mjs <part> [arg] [shots]` (parts listed at its top; `sweep 1/6` … `6/6` is every element, `person fire:3` plays matches with real keys,
`sync` and `exits` are two clients with the script as the wire). Restart the dev server after editing `src/football`.
