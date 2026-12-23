import type { InvasionMap, MapRoomMeta } from '../InvasionMap';

/**
 * A journey as InvasionKit sees it: a map where the "room" is the screen the party is on. There are
 * no doors, no room health and nothing to pick a target from; the director does all of that.
 */
export class JourneyMap implements InvasionMap {
  currentRoom = 0;
  hp: number[] = [];
  lost: boolean[] = [];
  readonly isApocalypse = false;
  /** Where a body with nowhere to be goes. */
  home = { x: 600, y: 400 };

  setTheme(): void {}
  reset(): void { this.currentRoom = 0; }
  destroyHud(): void {}
  setTarget(): void {}
  setApocalypse(): void {}
  setCorruptionReadout(): void {}
  update(): void {}
  standingRooms(): number[] { return []; }
  allOuterRoomsLost(): boolean { return false; }
  damageRoom(): boolean { return false; }
  windowSpawn(): { x: number; y: number } { return { ...this.home }; }
  roomMeta(): MapRoomMeta { return { name: '', emoji: '' }; }

  // The half of CityMap the companion kit asks for.
  allElementPos(): { x: number; y: number } { return this.home; }
  jumpTo(): void {}
  gatesOf(): [] { return []; }
  laneExit(): never { throw new Error('a journey has no lanes'); }
  mainArrival(): { x: number; y: number } { return this.home; }
  laneArrival(): { x: number; y: number } { return this.home; }
}
