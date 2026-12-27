/**
 * How each ability is shown off in the Hunter's Journal: what a player would do with the mouse and the keys, on a clock.
 *
 * The keys go through the arena's own input, so nothing here knows how an ability works. Places are arena places
 * (960x640); the window shows x 96-864, y 64-576, so keep the action inside that.
 */

export type Spot = [x: number, y: number];
export interface Step {
  /** Milliseconds from the start. */
  at: number;
  /** Move the cursor here over the next `over` ms (180). 'foe' follows the target from then on. */
  aim?: Spot | 'foe';
  over?: number;
  /** Press this: 'Click' or a key's letter. */
  press?: string;
  /** Hold it this long (70 is a tap). */
  hold?: number;
}
export interface MoveScript {
  you: Spot;
  foe: Spot;
  /** Upgrade slots owned. */
  upgrades?: string[];
  /** Mastered, with this ability on SHIFT (`{ shift: id }`), or none. */
  binds?: Record<string, string>;
  steps: Step[];
  /** When it starts over. */
  length: number;
  /** The still: when to take it, and the middle and width of what it frames (its height is two thirds of that). */
  photo: { at: number; x: number; y: number; w: number };
}

export const MOVE_SCRIPTS: Record<string, MoveScript> = {
  'fire:fireball': {
    you: [370, 335], foe: [620, 300], length: 5600, photo: { at: 1010, x: 495, y: 312, w: 350 },
    steps: [
      { at: 200, aim: 'foe' }, { at: 700, press: 'Click' }, { at: 1500, press: 'Click' },
      // In close, and held: the flamethrower.
      { at: 2300, press: 'D', hold: 600 }, { at: 3100, press: 'Click', hold: 1600 },
    ],
  },
  'fire:flame-dash': {
    you: [420, 330], foe: [480, 300], length: 4600, photo: { at: 1090, x: 500, y: 300, w: 420 },
    steps: [
      { at: 200, aim: [720, 190], over: 400 }, { at: 900, press: 'E' },
      { at: 1700, aim: [400, 380], over: 400 }, { at: 2700, press: 'E' },
    ],
  },
  'fire:pressure-bomb': {
    you: [270, 340], foe: [600, 310], length: 4600, photo: { at: 2330, x: 540, y: 315, w: 450 },
    steps: [{ at: 200, aim: 'foe' }, { at: 700, press: 'R' }, { at: 900, press: 'S', hold: 300 }],
  },
  'fire:flame-body': {
    you: [300, 420], foe: [660, 300], length: 5200, photo: { at: 1500, x: 455, y: 405, w: 270 },
    steps: [
      { at: 200, aim: 'foe' }, { at: 300, press: 'D', hold: 500 }, { at: 1000, press: 'F' },
      { at: 1400, press: 'D', hold: 700 }, { at: 1900, press: 'W', hold: 600 }, { at: 2500, press: 'A', hold: 900 }, { at: 3200, press: 'S', hold: 500 },
      { at: 4200, press: 'F' },
    ],
  },
  'fire:flame-nuke': {
    you: [430, 320], foe: [580, 300], length: 5200, photo: { at: 2920, x: 480, y: 320, w: 620 },
    steps: [{ at: 200, aim: 'foe' }, { at: 700, press: 'Q' }],
  },

  // ── Upgrades ──
  'fire:up-click': {
    you: [440, 330], foe: [560, 300], length: 5600, upgrades: ['click'], photo: { at: 1250, x: 500, y: 310, w: 300 },
    steps: [{ at: 200, aim: 'foe' }, { at: 600, press: 'Click', hold: 900 }, { at: 1700, press: 'A', hold: 500 }],
  },
  'fire:up-e': {
    you: [380, 370], foe: [500, 300], length: 4400, upgrades: ['e'], photo: { at: 960, x: 480, y: 310, w: 380 },
    steps: [{ at: 200, aim: [720, 200], over: 400 }, { at: 700, press: 'E' }, { at: 1500, aim: [330, 400], over: 400 }, { at: 2500, press: 'E' }],
  },
  'fire:up-r': {
    you: [270, 340], foe: [580, 310], length: 5000, upgrades: ['r'], photo: { at: 3080, x: 560, y: 315, w: 400 },
    steps: [{ at: 200, aim: 'foe' }, { at: 700, press: 'R' }, { at: 900, press: 'S', hold: 300 }],
  },
  'fire:up-f': {
    you: [340, 340], foe: [600, 300], length: 5800, upgrades: ['f'], photo: { at: 1950, x: 470, y: 318, w: 380 },
    steps: [{ at: 200, aim: 'foe' }, { at: 600, press: 'F' }, { at: 1200, press: 'Click' }, { at: 1800, press: 'Click' }, { at: 2500, press: 'R' }, { at: 2700, press: 'S', hold: 400 }, { at: 5200, press: 'F' }],
  },
  'fire:up-q': {
    // Too slow to leave, so it catches both.
    you: [430, 330], foe: [560, 290], length: 7200, upgrades: ['f', 'q'], photo: { at: 4980, x: 440, y: 320, w: 620 },
    steps: [{ at: 200, aim: 'foe' }, { at: 500, press: 'F' }, { at: 900, press: 'Q' }, { at: 2300, press: 'F' }, { at: 2900, press: 'A', hold: 300 }],
  },

  // ── Mastery ──
  'fire:burning-body': {
    you: [530, 330], foe: [600, 300], length: 5000, binds: {}, photo: { at: 2700, x: 590, y: 300, w: 330 },
    steps: [{ at: 100, aim: 'foe' }, { at: 400, press: 'R' }, { at: 1200, aim: [330, 400], over: 300 }, { at: 1880, press: 'E' }],
  },
  'fire:heatwave': {
    you: [330, 330], foe: [600, 300], length: 4400, binds: { shift: 'heatwave' }, photo: { at: 1000, x: 480, y: 312, w: 380 },
    steps: [{ at: 200, aim: 'foe' }, { at: 700, press: 'Shift' }, { at: 2000, press: 'Click' }, { at: 2900, press: 'Click' }],
  },

  // ── Combos ──
  'fire:one-two': {
    you: [400, 370], foe: [600, 310], length: 4600, photo: { at: 2090, x: 550, y: 310, w: 420 },
    steps: [{ at: 100, aim: 'foe' }, { at: 500, press: 'R' }, { at: 700, press: 'D', hold: 660 }, { at: 1400, aim: [380, 200], over: 300 }, { at: 1960, press: 'E' }],
  },
  'fire:furnace': {
    you: [330, 330], foe: [600, 300], length: 5200, upgrades: ['f'], photo: { at: 2300, x: 540, y: 312, w: 300 },
    steps: [{ at: 200, aim: 'foe' }, { at: 600, press: 'F' }, { at: 1000, press: 'D', hold: 400 }, { at: 1500, press: 'Click', hold: 1800 }, { at: 4300, press: 'F' }],
  },
  'fire:sunstruck': {
    you: [420, 330], foe: [590, 300], length: 5200, binds: { shift: 'heatwave' }, photo: { at: 3180, x: 480, y: 320, w: 600 },
    steps: [{ at: 200, aim: 'foe' }, { at: 500, press: 'Shift' }, { at: 1050, press: 'Q' }],
  },
  'fire:molten': {
    you: [340, 330], foe: [600, 300], length: 5600, upgrades: ['click'], binds: { shift: 'heatwave' }, photo: { at: 2500, x: 500, y: 312, w: 340 },
    steps: [{ at: 200, aim: 'foe' }, { at: 700, press: 'Shift' }, { at: 1700, press: 'Click' }],
  },
  'fire:getaway': {
    you: [520, 330], foe: [640, 300], length: 7000, upgrades: ['f', 'q'], photo: { at: 4980, x: 460, y: 320, w: 660 },
    steps: [{ at: 200, aim: 'foe' }, { at: 500, press: 'F' }, { at: 900, press: 'Q' }, { at: 3000, press: 'A', hold: 850 }, { at: 5800, press: 'F' }],
  },
};
