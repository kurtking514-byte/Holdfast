// Zones: hand-made city blocks the squad fights in. Each map is a list of rows, one letter per tile.

import { ResourceId } from './data';

/*
 * Map letters
 *   "  dirt / weeds        ,  sidewalk or lot       .  road         E  the way in and out
 *   _  floor indoors       #  wall                  +  door (closed) /  door (open)
 *   f  fence               T  tree                  b  oil drum     c  wrecked car
 *   a  car with a working alarm                     L  crate (loot)  S  shelf (loot)
 *   z  a shambler outdoors Z  a shambler indoors
 */
export type LootBias = 'food' | 'materials' | 'ammo' | 'mixed';

export interface ZoneDef {
  id: string;
  name: string;
  desc: string;
  danger: string;
  holds: string;
  map: string[];
  loot?: LootBias; // what its crates and shelves lean toward
}

export const CORNER_STORE: ZoneDef = {
  id: 'corner-store',
  name: 'Corner Store',
  desc: 'A corner store and a house on a quiet street, with a parking lot and a garage across the road.',
  danger: 'Low: about 14 shamblers',
  holds: 'Food on the store shelves, materials and some ammo in crates',
  map: [
    'ffffffffffffffffffffffffffffff',
    '""""""z""b"""""""""""z""b"""""',
    '""####+#####"""###+#########""',
    '""#___#____#"b"#___________#""',
    '""#_L_#__Z_#"""#_SS_SS_SS__#""',
    '""#___+____#"z"#______Z____#""',
    '""#####____#"""#_SS_SS_SS__#""',
    '""#_S___Z__#b""#_____Z_____#""',
    '""#________#"""#L_______L__#""',
    '""####+#####"""####++#######""',
    ',,,,T,,,,,,,,,T,,,,,,,,,,,,T,,',
    'EE......cc.............cc.....',
    'EE..........z.......z.........',
    'EE...............cc.......z...',
    'EE............................',
    ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    'f,,,,,,,,,,,,,,,,,,########,,,',
    'f,,,cc,,,a,,,,,z,,,#__L___#,,,',
    'f,,,,,,,,,,,,,,,,,,#__Z___#,,,',
    'f,,,,,,z,,,,,cc,,,,#______#,,,',
    'f,,,cc,,,,,,,,,,,,,+______#,,,',
    'f,,,,,,,,,,z,,,,,,,########,,,',
  ],
};

/** What a crate or shelf holds, rolled when the squad arrives. */
export function rollLoot(kind: 'L' | 'S', rnd: () => number, bias: LootBias = 'mixed'): Partial<Record<ResourceId, number>> {
  const n = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  if (bias === 'food') {
    if (rnd() < 0.15) return {};
    return kind === 'S' ? { food: n(4, 8) } : { food: n(4, 8), ...(rnd() < 0.5 ? { materials: n(4, 8) } : {}) };
  }
  if (bias === 'materials') {
    if (kind === 'S' && rnd() < 0.2) return {};
    return kind === 'S' ? { materials: n(4, 9) } : { materials: n(10, 16), ...(rnd() < 0.25 ? { ammo: n(2, 4) } : {}) };
  }
  if (bias === 'ammo') {
    if (kind === 'S') return rnd() < 0.5 ? { food: n(2, 5) } : { ammo: n(2, 4) };
    return { ammo: n(5, 9), ...(rnd() < 0.3 ? { materials: n(4, 8) } : {}) };
  }
  if (kind === 'S') {
    const v = rnd();
    if (v < 0.25) return {}; // already picked clean
    if (v < 0.75) return { food: n(3, 6) };
    return { ammo: n(2, 3) };
  }
  const loot: Partial<Record<ResourceId, number>> = { materials: n(8, 14) };
  if (rnd() < 0.4) loot.ammo = n(3, 5);
  return loot;
}

/** Fight numbers. Distances are in tiles, times in seconds. */
export const Z = {
  MAX_SQUAD: 4,
  AMMO_PACK: 6, // rounds each survivor takes from the base
  MATERIALS_PACK: 15, // materials the squad takes for barricades

  SURVIVOR_HP: 10,
  SURVIVOR_SPEED: 2.4,
  MELEE_REACH: 1.3,
  MELEE_DMG: 3,
  MELEE_COOLDOWN: 0.8,
  SHOT_RANGE: 6,
  SHOT_DMG: 6,
  SHOT_COOLDOWN: 0.7,

  ZOMBIE_HP: 8,
  ZOMBIE_SPEED: 1.0, // chasing
  ZOMBIE_SEARCH_SPEED: 0.6,
  ZOMBIE_IDLE_SPEED: 0.35,
  BITE_REACH: 1.05,
  BITE_DMG: 2,
  BITE_COOLDOWN: 1.2,
  SIGHT: 5,
  FORGET_AFTER: 3, // seconds without seeing a survivor before a chaser goes to search instead
  SEARCH_TIME: 7, // seconds a shambler pokes around where it heard something
  FOLLOW_RADIUS: 2.5, // idle shamblers this close to one that starts chasing go after it

  NOISE_MELEE: 3,
  NOISE_SHOT: 12,
  NOISE_BASH: 5,
  NOISE_ALARM: 16,
  ALARM_TIME: 12,

  DOOR_HP: 20,
  BARRICADE_HP: 30,
  BASH_DPS: 1, // damage per second each bashing shambler does to a door or barricade
  BARRICADE_COST: 5,
  BARRICADE_TIME: 4,
  LOOT_TIME: 3,

  // Faction people defending a zone they hold
  RAIDER_HP: 14,
  RAIDER_SPEED: 2.0,
  RAIDER_SIGHT: 7,
  RAIDER_SHOT_RANGE: 7, // a little further than yours
  RAIDER_SHOT_COOLDOWN: 1.1,
  RAIDER_SHOT_DMG: 3,
  RAIDER_MELEE_DMG: 2,
  RAIDER_HIT: 0.55, // chance to hit someone out in the open
  COVER_HIT: 0.3, // ...and someone behind cover
  SURVIVOR_HIT_PERSON: 0.7, // your shots at a person in the open (they duck; Hollows don't)
  SURVIVOR_COVER_HIT: 0.4, // ...and at a person behind cover
  RAIDER_FLEE_HP: 5, // they run when hurt this badly, or when half of them are down
  ALERT_RADIUS: 8, // a shout reaches everyone in the group this close
  SHOTS_PER_WANDERER: 5, // in a held zone, every this many shots draws a Hollow in from the road
};
