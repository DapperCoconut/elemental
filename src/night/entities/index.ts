import type { Entity } from './Entity';
import { LightsOut } from './LightsOut';
import { Longlegs } from './Longlegs';
import { Skitter } from './Skitter';
import { Sprinter } from './Sprinter';
import { Twins } from './Twins';

export type { Entity, EntityId, Scare, Stand } from './Entity';
export { LightsOut, Longlegs, Skitter, Sprinter, Twins };

/** A fresh five, in the order they wake. */
export const theFive = (): [Longlegs, Sprinter, Skitter, Twins, LightsOut] => [new Longlegs(), new Sprinter(), new Skitter(), new Twins(), new LightsOut()];
