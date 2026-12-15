// Gear: what people carry and wear, and what it does. Everyone always has a melee weapon
// and a pistol; the rest is found in zones, made at the Workshop, or taken from the fallen.

import type { Look, Melee } from './people';

export type GunId = 'pistol' | 'shotgun' | 'rifle';
export type HeadId = 'bikehelmet' | 'riothelmet' | 'hood';
export type BodyId = 'hoodie' | 'overalls' | 'policevest' | 'riotarmour' | 'scrubs' | 'hazmat';
export type BackId = 'backpack';
export type GearId = Melee | GunId | HeadId | BodyId | BackId;
export type GearSlot = 'melee' | 'gun' | 'head' | 'body' | 'back';

/** What someone has in each slot. It all lives in their look, so it's drawn. */
export function slotItem(l: Look, slot: GearSlot): GearId | null {
  if (slot === 'melee') return l.weapon;
  if (slot === 'gun') return l.gun ?? 'pistol';
  return l[slot] ?? null;
}

export interface GearDef {
  slot: GearSlot;
  name: string;
  icon: string;
  desc: string;
  make?: number; // materials to make it at the Workshop
  // Melee
  dmg?: number;
  cd?: number; // cooldown multiplier
  // Guns
  range?: number; // extra tiles
  hit?: number; // added to the chance to hit
  // Anything
  noise?: number; // multiplies the noise of their blows and shots
  hp?: number;
  armour?: number; // taken off every hit (never below 1)
  bulletArmour?: number; // taken off gunshots only
  infect?: number; // multiplies the chance a bite gets infected
  speed?: number;
  search?: number; // multiplies the time to search a crate
  loot?: number; // multiplies what they find
  heal?: number; // multiplies how often a medic patches someone up
  gas?: number; // multiplies the harm from a bloater's gas
  forge?: { materials: number; ammo: number }; // made at the Gunsmith
}

export const GEAR: Record<GearId, GearDef> = {
  // Melee: quiet and free, but you have to get close
  knife: { slot: 'melee', name: 'Knife', icon: '🔪', desc: 'Quick and quiet. 3 damage.', dmg: 3, cd: 0.8, noise: 0.7, make: 8 },
  pipe: { slot: 'melee', name: 'Pipe', icon: '🔩', desc: '3 damage.', dmg: 3, make: 6 },
  crowbar: { slot: 'melee', name: 'Crowbar', icon: '🪝', desc: '3.5 damage.', dmg: 3.5 },
  bat: { slot: 'melee', name: 'Bat', icon: '🏏', desc: '4 damage, a little slow and loud.', dmg: 4, cd: 1.15, noise: 1.1 },
  machete: { slot: 'melee', name: 'Machete', icon: '🗡', desc: '5 damage. The best blade there is.', dmg: 5, cd: 1, noise: 0.9, make: 30 },
  // Guns: kill from range, but loud, and they need ammo
  pistol: { slot: 'gun', name: 'Pistol', icon: '🔫', desc: 'Everyone has one. 6 damage.', dmg: 6 },
  shotgun: { slot: 'gun', name: 'Shotgun', icon: '💥', desc: '11 damage and easy to hit with, but short range, slow and very loud.', dmg: 11, range: -2, cd: 1.6, hit: 0.1, noise: 1.35 , forge: { materials: 40, ammo: 12 } },
  rifle: { slot: 'gun', name: 'Rifle', icon: '🔭', desc: '9 damage from 3 tiles further, slow and loud.', dmg: 9, range: 3, cd: 1.7, hit: 0.05, noise: 1.2 , forge: { materials: 55, ammo: 12 } },
  // Head
  bikehelmet: { slot: 'head', name: 'Bike helmet', icon: '⛑', desc: '+1 health.', hp: 1, make: 12 },
  riothelmet: { slot: 'head', name: 'Riot helmet', icon: '🪖', desc: '+2 health, but 5% slower.', hp: 2, speed: 0.95 },
  hood: { slot: 'head', name: 'Dark hood', icon: '🧣', desc: 'A little quieter: 15% less noise.', noise: 0.85, make: 6 },
  // Body
  hoodie: { slot: 'body', name: 'Dark hoodie', icon: '🧥', desc: 'Quieter: 30% less noise. No protection.', noise: 0.7, make: 12 },
  overalls: { slot: 'body', name: 'Work overalls', icon: '👖', desc: 'Lots of pockets: searches a quarter faster.', search: 0.75, make: 12 },
  policevest: { slot: 'body', name: 'Police vest', icon: '🦺', desc: 'Gunshots do 2 less damage.', bulletArmour: 2 },
  riotarmour: { slot: 'body', name: 'Riot armour', icon: '🛡', desc: 'Every hit does 1 less damage, and bites rarely break the skin. But 15% slower and louder.', armour: 1, infect: 0.4, speed: 0.85, noise: 1.2 },
  scrubs: { slot: 'body', name: 'Scrubs', icon: '🥼', desc: 'Clean: bites get infected half as often. A medic in scrubs patches people up 50% faster.', infect: 0.5, heal: 1.5 },
  hazmat: { slot: 'body', name: 'Hazmat suit', icon: '☣️', desc: "Safe in a bloater's gas, and bites rarely get through. But hot and stiff: 10% slower.", gas: 0, infect: 0.5, speed: 0.9 },
  // Back
  backpack: { slot: 'back', name: 'Backpack', icon: '🎒', desc: 'Brings home 40% more from crates, but 5% slower.', loot: 1.4, speed: 0.95, make: 20 },
};

export const SLOT_NAME: Record<GearSlot, string> = { melee: 'In hand', gun: 'Gun', head: 'Head', body: 'Body', back: 'Back' };

export const SLOTS: GearSlot[] = ['melee', 'gun', 'head', 'body', 'back'];

/** Everything someone has on, as defs. */
export function wornDefs(l: Look): GearDef[] {
  return SLOTS.map((s) => slotItem(l, s)).filter((g): g is GearId => !!g).map((g) => GEAR[g]);
}

/** Put an item in a slot; returns what came off (a pistol never goes in the stash). */
export function equip(l: Look, item: GearId): GearId | null {
  const slot = GEAR[item].slot;
  const old = slotItem(l, slot);
  if (slot === 'melee') l.weapon = item as Melee;
  else if (slot === 'gun') l.gun = item as GunId;
  else if (slot === 'head') l.head = item as HeadId;
  else if (slot === 'body') l.body = item as BodyId;
  else l.back = item as BackId;
  return old === 'pistol' ? null : old;
}

/** Take off whatever is in a slot (not melee: everyone keeps something in hand). */
export function unequip(l: Look, slot: GearSlot): GearId | null {
  const old = slotItem(l, slot);
  if (slot === 'melee') return null;
  if (slot === 'gun') l.gun = 'pistol';
  else if (slot === 'head') l.head = null;
  else if (slot === 'body') l.body = null;
  else l.back = null;
  return old === 'pistol' ? null : old;
}

/** The gear that can turn up in each kind of zone, the most likely first. */
const FINDS: Record<string, GearId[]> = {
  police: ['policevest', 'riothelmet', 'riotarmour', 'shotgun', 'rifle', 'hazmat'],
  hardware: ['overalls', 'machete', 'crowbar', 'bikehelmet', 'backpack'],
  school: ['backpack', 'bat', 'hoodie', 'bikehelmet'],
  houses: ['hoodie', 'bat', 'backpack', 'shotgun', 'bikehelmet'],
  motel: ['hoodie', 'backpack', 'knife', 'shotgun'],
  supermarket: ['backpack', 'knife', 'hoodie', 'overalls'],
  diner: ['knife', 'hoodie', 'overalls'],
  corner: ['knife', 'bat', 'hood'],
  warehouse: ['overalls', 'crowbar', 'backpack', 'machete', 'hazmat'],
  gasstation: ['overalls', 'crowbar', 'bikehelmet', 'hood'],
  farmstead: ['overalls', 'machete', 'shotgun', 'hood'],
  pharmacy: ['scrubs', 'hazmat', 'knife', 'hood'],
  outdoor: ['rifle', 'backpack', 'machete', 'hood', 'knife', 'hoodie'],
  mall: ['hoodie', 'backpack', 'bat', 'bikehelmet', 'knife', 'overalls', 'scrubs'],
  sawmill: ['overalls', 'crowbar', 'machete', 'bikehelmet', 'hood'],
  crash: ['rifle', 'riothelmet', 'policevest', 'backpack', 'hazmat'],
  checkpoint: ['policevest', 'riothelmet', 'rifle', 'shotgun', 'hazmat', 'riotarmour'],
  dam: ['overalls', 'crowbar', 'hood', 'bikehelmet'],
  clinic: ['scrubs', 'hazmat', 'hood', 'knife'],
  mast: ['overalls', 'hood', 'backpack', 'crowbar'],
  quarry: ['overalls', 'crowbar', 'bikehelmet', 'shotgun'],
};
/** The army's places hold far more gear than a shop. */
const GEAR_MULT: Record<string, number> = { crash: 4, checkpoint: 3 };
export const GEAR_CHANCE = 0.05; // per crate or shelf searched: about one piece in a fully searched zone

/** Maybe some gear in a crate: earlier entries in the zone's list come up more often. */
export function rollGear(kind: string, rnd: () => number = Math.random): GearId | null {
  if (rnd() >= GEAR_CHANCE * (GEAR_MULT[kind] ?? 1)) return null;
  const list = FINDS[kind] ?? FINDS.corner;
  // Weights 5, 4, 3, 2, 1...
  const total = list.reduce((n, _, i) => n + (list.length - i), 0);
  let r = rnd() * total;
  for (let i = 0; i < list.length; i++) {
    r -= list.length - i;
    if (r < 0) return list[i];
  }
  return list[0];
}

/** What the Workshop can make, cheapest first. */
/** What the Gunsmith can make. */
export const FORGEABLE = (Object.keys(GEAR) as GearId[]).filter((g) => GEAR[g].forge);
export const MAKEABLE = (Object.keys(GEAR) as GearId[]).filter((g) => GEAR[g].make).sort((a, b) => GEAR[a].make! - GEAR[b].make!);
