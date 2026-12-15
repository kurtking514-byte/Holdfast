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
  base?: BaseLayout; // set when this is your own base, under attack (siege.ts)
}

/**
 * Your base as a fight map. Its buildings are solid ('H', or 'h' for small things like barrels)
 * and drawn with their own pictures; the fence has gaps where the Hollows get in.
 */
export interface BaseLayout {
  site: string; // which main building to draw
  sprites: { id: number; type: string; x: number; y: number; w: number; h: number; damage: number }[]; // tiles, in the fight map
  houses: [number, number][]; // fight-map tile index, building id: what the undead claw at
  lights: { x: number; y: number }[]; // burning fire barrels and floodlights (tile centres)
  shock?: boolean; // the fence is wired and the Generator is running (power.ts)
  crops: { x: number; y: number }[]; // farm tiles, drawn as crops on the ground
  gaps: { x: number; y: number }[]; // holes in the fence (fight-map tiles), shown faintly in the dark
  wooden?: number[]; // fight-map tiles of wooden buildings: fire can catch them
  traps?: [number, number][]; // fight-map tile index, building id: fire traps ready to go off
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
    if (kind === 'S') return rnd() < 0.3 ? { water: n(3, 6) } : { food: n(4, 8) };
    return { food: n(4, 8), ...(rnd() < 0.5 ? { materials: n(4, 8) } : {}), ...(rnd() < 0.4 ? { water: n(4, 8) } : {}) };
  }
  if (bias === 'materials') {
    if (kind === 'S' && rnd() < 0.2) return {};
    return kind === 'S' ? { materials: n(4, 9) } : { materials: n(10, 16), ...(rnd() < 0.25 ? { ammo: n(2, 4) } : {}), ...(rnd() < 0.3 ? { wood: n(4, 8) } : {}) };
  }
  if (bias === 'ammo') {
    if (kind === 'S') return rnd() < 0.5 ? { food: n(2, 5) } : { ammo: n(2, 4) };
    return { ammo: n(5, 9), ...(rnd() < 0.3 ? { materials: n(4, 8) } : {}) };
  }
  if (kind === 'S') {
    const v = rnd();
    if (v < 0.25) return {}; // already picked clean
    if (v < 0.6) return { food: n(3, 6) };
    if (v < 0.78) return { water: n(2, 5) }; // a bottle or two
    return { ammo: n(2, 3) };
  }
  const loot: Partial<Record<ResourceId, number>> = { materials: n(8, 14) };
  if (rnd() < 0.4) loot.ammo = n(3, 5);
  if (rnd() < 0.35) loot.wood = n(3, 7); // planks, a broken chair, a crate to burn
  return loot;
}

/** Fight numbers. Distances are in tiles, times in seconds. */
/** The kinds of undead, and how they differ. Speeds are tiles per second. */
export type UndeadKind = 'shambler' | 'runner' | 'brute' | 'screamer' | 'crawler' | 'bloater' | 'climber' | 'alpha';
/** The kinds that turn up as a share of a zone's undead (the alpha is one of a kind, rolled apart). */
export const MIX_KINDS: UndeadKind[] = ['runner', 'brute', 'screamer', 'crawler', 'bloater', 'climber'];
export interface UndeadStats {
  name: string;
  hp: number;
  speed: number; // chasing
  search: number; // walking to a noise
  idle: number;
  bite: number;
  bash: number; // damage per second to a door or barricade
  sight: number;
  infect: number; // chance that a bite gets infected
}
export const UNDEAD: Record<UndeadKind, UndeadStats> = {
  shambler: { name: 'shambler', hp: 8, speed: 1.0, search: 0.6, idle: 0.35, bite: 2, bash: 1, sight: 5, infect: 0.06 },
  runner: { name: 'runner', hp: 4, speed: 2.1, search: 1.3, idle: 0.5, bite: 1, bash: 0.5, sight: 6, infect: 0.07 },
  brute: { name: 'brute', hp: 26, speed: 0.75, search: 0.5, idle: 0.3, bite: 4, bash: 4, sight: 4, infect: 0.04 },
  screamer: { name: 'screamer', hp: 6, speed: 1.0, search: 0.6, idle: 0.35, bite: 1, bash: 0.5, sight: 6, infect: 0.06 },
  // Lies low and still; you only see it up close. Lunges when you come near.
  crawler: { name: 'crawler', hp: 5, speed: 1.6, search: 0.4, idle: 0.08, bite: 2, bash: 0.5, sight: 4, infect: 0.08 },
  // Swollen and slow. Bursts into a cloud of gas when it dies.
  bloater: { name: 'bloater', hp: 10, speed: 0.7, search: 0.5, idle: 0.3, bite: 1, bash: 1, sight: 4, infect: 0.05 },
  // Goes over fences, cars and barricades instead of through them.
  climber: { name: 'climber', hp: 6, speed: 1.2, search: 0.8, idle: 0.4, bite: 2, bash: 0.5, sight: 6, infect: 0.06 },
  // Rare. The undead near it are faster, see further and hunt together.
  alpha: { name: 'alpha', hp: 30, speed: 1.15, search: 0.8, idle: 0.4, bite: 3, bash: 3, sight: 7, infect: 0.06 },
};

/**
 * What share of a zone's undead are each new kind. They appear as the days go by:
 * runners from day 3, crawlers from day 4, screamers from day 5, climbers from day 6,
 * brutes from day 7 and bloaters from day 8. Dangerous zones get them a day or two sooner.
 */
export function undeadMix(day: number, danger: number): Record<UndeadKind, number> {
  const d = day + (danger - 1);
  const from = (start: number, first: number, max: number) => (d >= start ? Math.min(max, first + 0.01 * (d - start)) : 0);
  const runner = d >= 3 ? Math.min(0.3, 0.06 + 0.02 * (d - 3)) : 0;
  const m = {
    runner,
    crawler: from(4, 0.04, 0.12),
    screamer: from(5, 0.05, 0.12),
    climber: from(6, 0.04, 0.12),
    brute: from(7, 0.04, 0.14),
    bloater: from(8, 0.03, 0.1),
    alpha: 0,
  };
  // At most 70% special kinds: there are always plenty of plain shamblers
  const special = MIX_KINDS.reduce((a, k) => a + m[k as keyof typeof m], 0);
  if (special > 0.7) for (const k of MIX_KINDS) m[k as keyof typeof m] *= 0.7 / special;
  return { shambler: 1 - Math.min(0.7, special), ...m };
}

/** The chance that a zone has an alpha leading its undead: from day 10 (sooner in dangerous zones). */
export function alphaChance(day: number, danger: number): number {
  const d = day + (danger - 1);
  return d >= 10 ? Math.min(0.5, 0.15 + 0.04 * (d - 10)) : 0;
}

export function rollKind(mix: Record<UndeadKind, number>, rnd: () => number = Math.random): UndeadKind {
  let r = rnd();
  for (const k of MIX_KINDS) {
    if (r < mix[k]) return k;
    r -= mix[k];
  }
  return 'shambler';
}

/** True when this game hour (any number of hours since the start) is at night. */
export function isNight(time: number): boolean {
  const h = ((time % 24) + 24) % 24;
  return h >= Z.NIGHT_FROM || h < Z.NIGHT_TO;
}

/** "runners and screamers": the new kinds that can turn up on this day in a zone this dangerous. */
export function newKindsText(day: number, danger: number): string {
  const m = undeadMix(day, danger);
  const kinds = (['runner', 'crawler', 'screamer', 'climber', 'brute', 'bloater'] as UndeadKind[]).filter((k) => m[k] > 0).map((k) => `${k}s`);
  if (alphaChance(day, danger) > 0) kinds.push('maybe an alpha');
  return kinds.length <= 1 ? kinds.join('') : `${kinds.slice(0, -1).join(', ')} and ${kinds[kinds.length - 1]}`;
}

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
  NOISE_BELL: 14, // the Choir's hand bell: nearly as far as a car alarm
  BELL_TIME: 12, // seconds it's rung for

  DOOR_HP: 20,
  BARRICADE_HP: 30,
  PIT_DAMAGE: 6, // a spike pit at the base: kills most of a shambler
  PIT_STUCK: 5, // and holds it, thrashing, this many seconds
  BASH_DPS: 1, // damage per second each bashing shambler does to a door or barricade
  BARRICADE_COST: 5,
  BARRICADE_TIME: 4,
  LOOT_TIME: 3,
  HEAL_EVERY: 3, // seconds between a medic's patch-ups

  // Panic
  PANIC_TIME: 4, // seconds a panicking survivor runs for the way out
  PANIC_AT: 0.35, // share of health left that tests their nerve
  PANIC_MORALE: 55, // morale below this can panic: chance (55 - morale)%, at most 45%
  HEAL_REACH: 2.5, // tiles

  // Hordes and screamers
  FLOCK_RADIUS: 4, // idle undead drift toward others this close
  RECRUIT_EVERY: 1, // seconds: a moving undead pulls in idle ones nearby this often
  PUSH_BONUS: 0.3, // each extra undead bashing the same door adds this much to every one's damage
  SCREAM_RADIUS: 14, // every undead this close comes running
  SCREAM_COOLDOWN: 10,
  // The newer kinds
  CRAWLER_HEAR: 4, // tiles further, and through walls, for someone who hears the Hum
  CRAWLER_SPOT: 2.5, // tiles: a crawler stays hidden until someone gets this close (scouts see 1.5 further)
  AMBUSH_MULT: 2, // a hidden crawler's first bite does this much more
  CLIMB_SPEED: 0.45, // share of its speed a climber keeps while going over something
  GAS_RADIUS: 1.6, // a bloater's cloud
  GAS_TIME: 6, // seconds it hangs there
  GAS_DPS: 0.8, // health lost per second inside it
  ALPHA_RADIUS: 6, // the undead this close to an alpha follow its lead
  ALPHA_SPEED: 1.2,
  ALPHA_SIGHT: 2,
  FALTER_TIME: 6, // seconds the ones it led stand lost after it dies
  FENCE_HP: 40, // a stretch of your fence, when a big crowd leans on it (base fights)
  FENCE_COST: 8, // what pushing through the fence costs a Hollow, when planning a way in
  MUSTER_TIME: 12, // seconds a big crowd gathers out in the dark before it comes on together
  WAVE_EVERY: 4, // seconds: the rest of a crowd too big for the ground outside the fence comes up this often...
  WAVE_SIZE: 12, // ...this many at a time
  SCREAM_WINDUP: 1.2, // seconds a screamer stands drawing breath: kill it now and it never screams
  SNEAK_MULT: 2, // melee on undead that aren't chasing you, or people still on guard

  // Fire (step 12d)
  WOOD_PACK: 8, // wood a squad takes for fires
  WOOD_BASE: 12, // wood handed out from the stores when they come for the base
  FIRE_COST: 3, // wood to light a fire
  FIRE_LIGHT: 1.2, // seconds to get it going
  CHARGE_SET: 1.5, // seconds to set a quarry charge (step 18a)
  CHARGE_FUSE: 4, // seconds on the fuse: time to get clear
  CHARGE_R: 2.4, // tiles: anything this close is caught in it
  CHARGE_DMG: 160, // at the middle; less further out
  CHARGE_WALL: 1.3, // tiles: walls this close are blown open (not at your own base)
  CHARGE_NOISE: 30, // every Hollow for a long way hears it
  FIRE_GROUND: 15, // seconds a fire on open ground burns
  FIRE_BARRICADE: 25,
  FIRE_NEST: 30,
  FIRE_WOOD: 20, // a fence or a tree
  FIRE_HOUSE: 40, // a wooden building at the base
  FIRE_TRAP: 20, // a fire trap going off
  FIRE_DPS: 3, // health lost per second in the flames
  FIRE_AFTER: 2, // seconds a Hollow keeps burning after it's out of the flames
  FIRE_BRUTE: 2, // brutes burn twice as fast
  FIRE_SPREAD: 0.04, // a second: the chance a fire catches each wooden thing touching it (about half, over a fence's 20 seconds)
  FIRE_RAIN: 2, // in rain, fires burn out this much faster (and spread half as well)
  FIRE_AVOID: 8, // what stepping into fire costs a Hollow, when planning a way round
  NEST_NOISE: 30, // a nest going up: every Hollow in the zone hears it

  // Night
  NIGHT_FROM: 20, // hours
  NIGHT_TO: 6,
  NIGHT_SPEED: 1.2, // the undead move faster in the dark
  NIGHT_HEARING: 1.25, // and hear further
  NIGHT_SIGHT: -1.5, // but see less (tiles)
  NIGHT_PEOPLE_SIGHT: 4.5, // faction people's sight at night
  LIGHT_RADIUS: 4.5, // tiles lit around each survivor at night
  LAMP_RADIUS: 3.2, // round a fire barrel or a lit window at the base
  FIRE_GLOW: 2.5, // round anything burning
  DARK_HIT: 0.25, // the chance to hit a Hollow out in the dark, past every light (aim adds to it)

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
