import { ElementCodex } from '../AbilityCodex';

/**
 * Fate — an element you do not get to choose the abilities of.
 *
 * Verified against `src/elements/fate.ts`, `kits/FateKit.ts`, the five shop upgrades in
 * `data/Upgrades.ts`, the Paper perk in `data/Perks.ts` and the two mastery enhancements in
 * `data/Mastery.ts`.
 */
const fate: ElementCodex = {
  identity:
    'A dealer with three cards fanned out across the top of the screen, and no idea what is in '
    + 'them until the deck says. The click does not have an effect — it has whatever the '
    + 'highlighted card has, out of seventeen completely different ones. Around it: a sidestep that '
    + 'leaves decoy cards behind and draws a fresh one whenever a decoy is shot, a die rolled over '
    + 'the head that can be clicked, thrown or simply held, four clover leaves whose luck can be '
    + 'handed to somebody else, and a roulette wheel you bet your hand on. Fate '
    + 'is the only element where the correct play is a function of what you happened to draw.',

  passives: [
    {
      emoji: '🃏',
      name: 'The Hand',
      basics:
        'You play from a hand of 3 cards, drawn at random from the pool, '
        + 'with one card refilling into an empty slot automatically every 5 seconds. Click a card in the '
        + 'fan or press 1–3 to highlight it; a clicked die acts on whatever is '
        + 'highlighted. Every card is a real playing card that survives 3 throws, tearing a little more '
        + 'each time, and is shredded on the last one.',
      effects: [
        { tag: 'utility', label: 'The hand', detail: '3 cards. Drawn at random from the pool.' },
        { tag: 'utility', label: 'The refill', detail: '1 card back every 5 seconds into an empty slot, automatically.' },
        { tag: 'utility', label: 'Choosing one', detail: 'Click a card in the fan, or press 1–3, to highlight it. A clicked die acts on the highlighted card.' },
        { tag: 'utility', label: 'Three throws a card', detail: 'Each card can be thrown 3 times before it is shredded. The pips along its foot count what is left, and it frays, rips and stains as it wears. A die rolled 2 repairs it.' },
      ],
      notes: [
        'With only three cards every draw matters — Side Shuffle\'s decoys are the only way to draw faster than the 5-second clock.',
        'The 0.35 second cooldown on the click is the same whatever the card is, so a hand full of 5-damage cards throws exactly as fast as a hand full of 35-damage ones.',
      ],
    },
    {
      emoji: '🎴',
      name: 'The Deck',
      basics:
        'All seventeen cards are in the pool from the start: Laser, Burst, Barrier, Explosion, Infect, '
        + 'Coin, Heal, Buff, Lightning, Boomerang, Slash, Phase, Striker, Pulse, Chill, Chain and Emperor. '
        + 'The Emperor is 10× rarer than any other. Coin reflects, Heal heals and Buff buffs; '
        + 'the rest are attacks.',
      effects: [
        { tag: 'utility', label: 'Seventeen cards', detail: 'All of them drawable from the start, at even odds apart from the Emperor.' },
        { tag: 'utility', label: 'The Emperor', detail: '10× rarer than any other card, unless you chose a deck. A 12-shot volley.' },
        { tag: 'utility', label: 'Three of them are not attacks', detail: 'Coin, Heal and Buff deal no damage: one reflects, one heals, one buffs.' },
      ],
      notes: [
        'Stacked Decks (Click+) is the way to narrow the pool, for when three Coins in a row is not funny any more.',
      ],
    },
  ],

  abilities: {
    'fate-card-throw': {
      basics:
        'Throws whichever card is highlighted at the cursor — one of 17 different effects, all listed '
        + 'below. The modifiers ride the card rather than the throw: a glyph doubles it, luck can write modifiers on it, '
        + 'and stars on its type add 15% each. Every card lasts 3 throws. 0.35s cooldown, shared across every card.',
      cast: 'Click, at the cursor. 0.35s cooldown, shared across every card. Each throw uses up one of the card\'s 3 uses.',
      effects: [
        { tag: 'utility', label: 'Whatever is highlighted', detail: 'One of 17 different effects. See the table below for every one of them.' },
        { tag: 'utility', label: 'The modifiers ride the card', detail: 'A glyph doubles it for every throw it has left, and each star on its type adds 15% — properties of the card rather than of the throw.' },
      ],
      variants: {
        label: 'The seventeen cards',
        variants: [
          { emoji: '🔴', name: 'Laser', description: '15 damage, hitscan.' },
          { emoji: '💥', name: 'Burst', description: '5 bullets at 7 damage each in a cone.' },
          { emoji: '🛡️', name: 'Barrier', description: 'A ring of 18 bullets at 5 damage each around you, plus a shield charge that blocks your next whole hit (2 if glyphed, at most 3 held).' },
          { emoji: '💣', name: 'Explosion', description: '20 damage in an area.' },
          { emoji: '☠️', name: 'Infect', description: '3 hits of 6 damage plus poison.' },
          { emoji: '🪙', name: 'Coin', description: 'No damage of its own — it reflects bullets back at double damage. The mastery requirement Ricochet is 50 of these bounces.' },
          { emoji: '💚', name: 'Heal', description: '12 orbs worth 10 health each, scattered round the arena.' },
          { emoji: '💪', name: 'Buff', description: '+20% speed, +20% damage and +20% damage reduction for 8 seconds.' },
          { emoji: '⚡', name: 'Lightning', description: '20 damage and a 2-second stun — the hardest control in the deck.' },
          { emoji: '🪃', name: 'Boomerang', description: 'Orbits you for 3 seconds, 15 damage to anything it touches.' },
          { emoji: '⚔️', name: 'Slash', description: 'A close red arc for 15.' },
          { emoji: '💨', name: 'Phase', description: 'A blink dash at the cursor dealing 10 through anything on the way.' },
          { emoji: '⚫', name: 'Striker', description: 'A very slow black shot for 35 — the biggest single number in the deck.' },
          { emoji: '🌀', name: 'Pulse', description: '10 damage in an area plus knockback.' },
          { emoji: '❄️', name: 'Chill', description: 'A snowball: 5 damage and a large 50% slow.' },
          { emoji: '🔗', name: 'Chain', description: '10 damage of chaining lightning.' },
          { emoji: '👑', name: 'Emperor', description: 'A volley of 12 bullets at 3 damage each — and 10× rarer than anything else in the pool.' },
        ],
      },
      upgrade: {
        basics:
          'At the start of the match you choose one of five decks, and every card you draw comes out of it. '
          + 'Each has eight cards at its own odds, apart from Wild, which is all seventeen.',
        effects: [
          { tag: 'utility', label: 'High Noon', detail: 'Laser, Burst and Coin twice each, Striker and Phase. Bounce the guns off the Coins.', requiresUpgrade: 'click' },
          { tag: 'utility', label: 'Long Reign', detail: 'Chain and Infect twice each, Heal, Buff, Barrier and the Emperor.', requiresUpgrade: 'click' },
          { tag: 'utility', label: 'Storm Front', detail: 'Chill, Explosion and Chain twice each, Lightning and Pulse.', requiresUpgrade: 'click' },
          { tag: 'utility', label: 'Close Quarters', detail: 'Slash and Phase twice each, Boomerang, Pulse, Burst and Buff.', requiresUpgrade: 'click' },
          { tag: 'utility', label: 'Wild', detail: 'All 17 cards, with an Emperor no rarer than the rest.', requiresUpgrade: 'click' },
        ],
      },
      notes: [
        'The cooldown is on the key, not on the card, so the throttle is 0.35 seconds regardless of what you happened to draw.',
      ],
    },

    'fate-side-shuffle': {
      basics:
        'A quick sidestep 160px to the right of wherever you are aiming, dealing five face-down cards '
        + 'onto the floor along the way. The cards are decoys: for 2.6 seconds, any enemy bullet that '
        + 'touches one is eaten by it — a shot you dodged — and the deck instantly deals you a card for '
        + 'it (or, with a full hand, puts one throw back on your most worn card). 5s cooldown.',
      cast: 'E. Dashes right of the cursor. 5s cooldown.',
      effects: [
        { tag: 'movement', label: 'The sidestep', detail: '160px to the right of your aim in 0.19s — strafe past a shot rather than backing away from it.' },
        { tag: 'summon', label: 'Five decoys', detail: 'Face-down cards dealt along the path. Each lasts 2.6 seconds and eats the first enemy bullet that touches it.' },
        { tag: 'resource', label: 'A dodge pays', detail: 'Every decoy that is shot instantly draws you 1 card. With a full hand, your most worn card gets 1 throw back instead.' },
      ],
      upgrade: {
        basics:
          'Decoys that run out without being shot turn red and fly at the enemy for 6 damage each. They '
          + 'curve toward them, but a hard sidestep still beats one.',
        effects: [
          { tag: 'damage', label: 'The cutters', detail: '6 damage a card, up to five a cast. A shot decoy draws you a card instead, so each one pays either way.', requiresUpgrade: 'e' },
        ],
      },
      notes: [
        'The decoys only catch bullets — a beam, a blast or a melee swing goes straight through them.',
        '"Right" is relative to the cursor, so aiming at the foe makes it a strafe; aiming away makes it a different direction entirely.',
      ],
    },

    'fate-dice-of-doom': {
      basics:
        'Rolls a die into the air above your head; after half a second it lands on a face from 1 to 6. '
        + 'Then you choose. Click it to spend it on a boost, drag it away and let go to throw it as a '
        + 'projectile, or leave it where it is for a passive bonus that lasts until you use it. Drag it '
        + 'onto a card in your hand to click it onto that card. Pressing R again rolls a new die over '
        + 'the old one. 8s cooldown.',
      cast: 'R to roll; then click the die, drag-and-release it, or leave it held. R again rerolls. 8s cooldown.',
      effects: [
        { tag: 'buff', label: 'Click', detail: '1: glyph the card — double effect for every throw it has left. 2: repair the card to full uses. 3: +50% speed for 5s. 4: 25% shorter cooldowns for 5s. 5: 25% dodge for 5s. 6: a star on that card\'s type, +15% power on every future draw of it (3 stars max).' },
        { tag: 'damage', label: 'Drag', detail: '1: a 32-damage die. 2: 18 damage that heals you 18. 3: 18 damage and a 40% slow for 3s. 4: 18 damage and 3s off all your cooldowns. 5: three small dice for 6 each, every one that hits banks a guaranteed dodge (3 max). 6: a very slow die for 55.' },
        { tag: 'buff', label: 'Held', detail: '1: +15% damage. 2: 3 HP per second. 3: +15% speed. 4: 10% shorter cooldowns. 5: 10% dodge. 6: star boosts doubled.' },
      ],
      upgrade: {
        basics:
          'Keep holding R after you roll and you turn the die yourself. It starts at 1 and goes up by one '
          + 'every half second until you let go, stopping at 6. A tap still rolls it.',
        effects: [
          { tag: 'utility', label: 'Your pick', detail: '1 to 6, half a second a face: a 6 takes two and a half seconds of holding.', requiresUpgrade: 'r' },
        ],
      },
      notes: [
        'Stars belong to the card type, not the card: star a Laser and every Laser you draw for the rest of the match carries it.',
        'A held die is a passive you are choosing over everything else the face could do — and the cooldown keeps running while you hold it.',
      ],
    },

    'fate-clover-cleave': {
      basics:
        'Four clover leaves circle you for 5 seconds, cutting anyone they touch. The colour is rolled when '
        + 'you cast: half the time green, half the time red. When the timer runs out, green buffs all your '
        + 'stats and red weakens them, for 8 seconds. Deal 25 damage to one enemy during the timer, with '
        + 'anything, and it happens to them instead. 10s cooldown.',
      cast: 'F. 10s cooldown.',
      effects: [
        { tag: 'damage', label: 'The leaves', detail: '5 damage a touch, circling 58px out. One enemy can be cut about three times a second.' },
        { tag: 'buff', label: 'Green', detail: '+30% damage and speed, 25% less damage taken, 25% shorter cooldowns, for 8 seconds.' },
        { tag: 'debuff', label: 'Red', detail: '25% less damage and speed, 30% more damage taken, 30% longer cooldowns, for 8 seconds.' },
        { tag: 'utility', label: 'Whose it is', detail: 'The first enemy to take 25 damage in the timer gets it, good or bad. The four dots under them count it.' },
      ],
      upgrade: {
        basics:
          'One clover in ten comes up gold, and it comes out of the red half: 50% green, 40% red, 10% gold.',
        effects: [
          { tag: 'buff', label: 'The jackpot', detail: '+75% damage, +60% speed, half damage taken, half cooldowns and 5 health a second, for 10 seconds.', requiresUpgrade: 'f' },
        ],
      },
      notes: [
        'With a green or gold clover up, going easy on them for five seconds is the play.',
      ],
    },

    'fate-all-in': {
      basics:
        'Press Q to open the table, click the cards in your hand you want to wager (or press 1–3), then '
        + 'press Q again to bet them. The cards leave your hand at once, and a wheel orbits you at 100px, '
        + 'following the cursor for 3 seconds. When it lands, anything within 50px of it takes the cards\' '
        + 'worth — 20 per card plus 6 for every throw it had left, doubled by a glyph, '
        + 'raised by stars. Miss and the cards are simply gone. 25s cooldown.',
      cast: 'Q, click cards to wager, Q again to bet (Q with none picked cancels). Ultimate. 25s cooldown.',
      effects: [
        { tag: 'damage', label: 'The win', detail: 'Each wagered card is worth 20 + 6 per use left (a fresh card is 38), ×2 glyphed, ×1.5 if Honed, +15% per star. Three fresh cards land for 114.' },
        { tag: 'cost', label: 'The loss', detail: 'The wagered cards were thrown on the table either way. Miss, and all of them were sacrificed for nothing.' },
        { tag: 'area', label: 'The spin', detail: '3 seconds, 50px radius, and you can keep repositioning the wheel with the cursor for all of it. It is aimed at the moment it lands, not at the moment it is cast.' },
      ],
      upgrade: {
        basics:
          'Hold Q while the wheel is out. Each second held adds 40% to its damage and takes a quarter off '
          + 'its size: held for all 3 seconds it hits for 2.2× and is a quarter as wide.',
        effects: [
          { tag: 'damage', label: 'Holding', detail: '+40% damage a second.', requiresUpgrade: 'q' },
          { tag: 'cost', label: 'Shrinking', detail: '25% smaller a second, down to a quarter of its size.', requiresUpgrade: 'q' },
        ],
      },
      notes: [
        'A bot cannot steer the wheel with a cursor, so its wheel turns toward you at a walkable pace — and it bets its whole hand.',
      ],
    },
  },

  perks: {
    paper: {
      basics:
        'Right-click fires a five-card spread from the hand all at once, and the damage is the poker '
        + 'hand it makes — per card, across all five: high card 1, pair 2, two pair 4, three of a kind 6, '
        + 'straight 8, flush 10, full house 14, four of a kind 20, straight flush 30, royal flush 40. 2s '
        + 'cooldown.',
      cast: 'Right-click. 2s cooldown.',
      effects: [
        { tag: 'damage', label: 'The scale', detail: 'High card 1, pair 2, two pair 4, three of a kind 6, straight 8, flush 10, full house 14, four of a kind 20, straight flush 30, royal flush 40 — per card, across all five.' },
        { tag: 'utility', label: 'Five at once', detail: 'A spread from the hand, fired together rather than one at a time.' },
      ],
      notes: [
        'A four of a kind is 20 per card across five cards — a hundred damage from one right-click — which makes a narrow deck matter a great deal.',
        'An eight-card deck makes pairs and better far more likely than all seventeen do.',
      ],
    },
  },

  mastery: {
    'force-the-hand': {
      basics:
        'A golden luck bar at the top of the screen. Bad breaks fill it, a full bar makes your attacks crit '
        + 'more, and you can pour it out to make the next thing you do luckier. Now and then a card is '
        + 'dealt with a modifier already on it.',
      cast: 'Passive. Hold the button under the bar, or right-click, to pour luck. A whole bar takes 3 seconds.',
      effects: [
        { tag: 'resource', label: 'What fills it', detail: 'A plain card drawn +3. A die that rolls 1, 2 or 3: +14, +9, +5. All In missed +30, up to +55 if you held it. A red clover +12 on them, +22 on you.' },
        { tag: 'damage', label: 'Lucky hits', detail: 'Up to a 20% chance at a full bar for an attack to deal 2x. Each one spends 12 luck.' },
        { tag: 'utility', label: 'Some poured', detail: 'Better odds of a modified card, a high roll or a good clover, and more damage and width on All In.' },
        { tag: 'utility', label: '60% poured', detail: 'Two modifiers on the card you throw, a 5 or 6, or a clover that is never red and often gold.' },
        { tag: 'utility', label: 'A whole bar', detail: 'Three modifiers, two 6 dice at once, or a sure jackpot clover.' },
      ],
      variants: {
        label: 'The six modifiers',
        variants: [
          { emoji: '👯', name: 'Twin', description: 'Every throw happens twice.' },
          { emoji: '♾️', name: 'Lasting', description: '2 more throws. On a tarot card, 1 more use.' },
          { emoji: '🗡️', name: 'Honed', description: '50% more damage.' },
          { emoji: '🎴', name: 'Drawing', description: 'Throwing it deals you a card.' },
          { emoji: '🟥', name: 'Crimson', description: 'Throwing it sends two red cutting cards at the enemy, 8 damage each.' },
          { emoji: '✨', name: 'Blessed', description: 'Throwing it heals you 6.' },
        ],
      },
    },
    fateweaver: {
      basics:
        'Turns you into a hooded scribe with a deck of tarot cards, and changes all five keys. You start with '
        + '3 random cards (with Stacked Decks, one of four starter decks) and add to them as you fight. '
        + 'Each card has one use, then goes back round. The luck bar becomes a karma bar: strong plays '
        + 'fill it and taking damage drains it.',
      cast: 'SHIFT to put the hood up, and SHIFT again to leave. 20s cooldown after leaving.',
      effects: [
        { tag: 'utility', label: 'Click: Tarot', detail: 'Play the card you are holding. A free card comes every 3.75 seconds up to 3 in hand; right-click draws one now for 6 karma, up to 5.' },
        { tag: 'movement', label: 'E: Draw', detail: 'Dash back, then take one of three cards for your deck. A second costs 15 karma. With Card Cutter, press E again to throw all three at the enemy instead.' },
        { tag: 'utility', label: 'R: Modify', detail: 'Roll a modifier onto the held card for good, for 5 karma. One a card, or three with Loaded Dice, at 22 karma for each after the first.' },
        { tag: 'area', label: 'F: Reroll', detail: 'Six dark orbs spiral out for 9 damage each and your hand is redrawn. With Jackpot! you get different cards and one more of them.' },
        { tag: 'utility', label: 'Q: Purge', detail: 'See your whole deck and burn any of it but one card, for 18 karma off each. With Never Quit!, a red field and 8 red shots a card as well. Uses All In\'s charge.' },
        { tag: 'cost', label: 'Karma', detail: 'Hits on you crit up to 35% of the time. From 25 karma enemy shots bend toward you. From 70, red lightning strikes where you stand for 10: move off the mark.' },
      ],
      variants: {
        label: 'The eleven cards',
        variants: [
          { emoji: '🤹', name: 'The Fool', description: 'Three balls circle you for 3 seconds, 6 a touch, then fly at the enemy one at a time for 14.' },
          { emoji: '🤴', name: 'The King', description: 'Three swords, one after another, 13 each.' },
          { emoji: '😇', name: 'The Angel', description: 'Heal 22 and take 35% less damage for 4 seconds.' },
          { emoji: '🩸', name: 'The Martyr', description: 'Costs 12 health. +35% damage and +30% speed for 5 seconds. Free under the Angel.' },
          { emoji: '🪄', name: 'The Stick', description: 'A full swing round you for 24. The Fool\'s balls stay up 4 seconds longer and go three times as fast.' },
          { emoji: '🔥', name: 'The Flame', description: 'Breathe fire for 2 seconds and set them burning.' },
          { emoji: '🔱', name: 'The Demon', description: 'A pitchfork for 10, then 8 slashes of 4. Slashes hit 50% harder on anyone burning.' },
          { emoji: '👸', name: 'The Queen', description: 'A magic ball for 18, plus 12 for each King in your deck.' },
          { emoji: '🪓', name: 'The Executioner', description: 'Dash in and swing an axe for 20, up to 2.4× on low health, or 3.2× if they are plagued.' },
          { emoji: '🗡️', name: 'The Traitor', description: 'Twenty red knives. Plays itself from your hand when you play a King or Queen.' },
          { emoji: '💀', name: 'The Reaper', description: 'Charge a ball of plague: 16, then poison, a 35% slow and 25% weaker attacks for 5 seconds. Your next attack carries plague and hits 35% harder; Flame and Demon also last longer.' },
        ],
      },
    },
  },
};

export default fate;
