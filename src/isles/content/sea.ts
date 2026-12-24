import type { DockUpgradeDef } from '../IslesTypes';

/** What a dock fits to any ship, whatever it is built of. The blocks themselves are in `sea/ShipBlocks`. */
export const DOCK_UPGRADES: DockUpgradeDef[] = [
  { id: 'sails', name: 'Oiled Sails', text: '+12% speed per level: shorter crossings', prices: [120, 280, 560] },
  { id: 'rudder', name: 'Long Rudder', text: 'Turns tighter, and steers wide on a crossing: fewer rocks find the hull per level', prices: [100, 240, 480] },
  { id: 'pump', name: 'Bilge Pump', text: 'Slowly repairs hull at sea', prices: [220, 520] },
];
