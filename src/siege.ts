// The undead come for the base (step 12a, section 14.4). At dusk the Hollows near the base may
// notice it and gather: likelier when it's full of people, bright with fires and loud. How many
// come depends on how many are really out there nearby (12h): in the zones round the base and
// the streets between them. Clear the zones next door and the nights get quieter.
// They come at night from one side or several, through the gaps in the fence, and the fight
// plays out on a map made from the base itself. The factions' homes get the same nights.

import { BRASS_BACK, BUILDINGS, MAP_SIZE } from './data';
import { GameState, isConcrete, quartersOf, rectOf } from './state';
import { BaseLayout, UndeadKind, Z, ZoneDef, isNight, undeadMix } from './zones';
import { fromStreets, isCalm, makeNoise, theDeadRise } from './hollows';
import { FACTIONS, FACTION_IDS, FactionId, nameIn, newsOf } from './factions';
import { CITY, SITE_POS, cityZone, the } from './city';
import { WOODEN, burning, burnDown } from './fire';
import { seasonOf } from './weather';
import type { FightWeather } from './weather';
import { Member, ZoneMemory, ZoneState, makeZone, tickZone } from './zone';
import { fightWeather } from './weather';
import { gainXp } from './sim';
import { XP } from './traits';
import { W, moraleAll } from './wellbeing';
import { lean } from './group';
import { hearGuns } from './director';
import { hearerHome } from './hum';
import { PLANT, plantOn } from './plant';
import { alarmed, generatorFires, runsTonight, shocking } from './power';
import { choirBells } from './pasts';
import { bury, fightMarks } from './history';
import { charterGuards, hiredHome } from './charter';
import { leaderDies } from './leaders';
import { endsAfterAttack } from './endings';
import { waveAttack, waveSize } from './endless';
import { canFight, helpArrive, helpHome, risenAfter, risenFight } from './kin';

type Log = (msg: string) => void;

export const EDGE = 5; // tiles of open ground drawn around the fence in a base fight
export const ATTACK_FROM = 4; // the first day they can come
const ATTACK_BASE = 0.1; // chance a night that the Hollows nearby notice the place, before anything draws them
const PER_PERSON = 0.008; // each person at the base: voices, cooking, the smell of the living
const PER_FIRE = 0.03; // each fire burning at night: seen for miles
const ATTACK_MAX = 0.45;
// Who comes: the Hollows nearby, in the zones round the base and the streets between them
const NEAR = 4.5; // map cells: a zone this far off adds nothing, one right next door nearly all it holds
const STREETS_NEAR = 0.15; // the share of the city's street Hollows wandering round any one place
const NOTICE_BASE = 0.2; // the share of those nearby that come, on a night they notice...
const NOTICE_PER_PERSON = 0.01; // ...more of them for each person...
const NOTICE_PER_FIRE = 0.05; // ...and each fire...
const NOTICE_MAX = 0.7; // ...but never all of them
export const DAWN_SECONDS = 240; // a base fight lasts until dawn: about four minutes
const CLAW_FULL = 60; // seconds of clawing (one shambler) that wreck a building
export const DAMAGE_MAX = 0.9; // a building can be wrecked to this, never quite gone
// A big crowd at the fence (a horde, or a big night's gathering) is more than more of the same
export const CROWD = 25; // this many and they come on at a run, with an alpha leading them
const ALPHA_EVERY = 40; // and one more alpha for every this many
const LEANS = 40; // this many and they lean on the fence until it goes down
const TOUGH_PER = 1 / 150; // the share of brutes, climbers and runners grows with the crowd...
const TOUGH_MAX = 0.45; // ...up to this much more
const GAPS: Record<string, number> = { farmstead: 6, warehouse: 3, gasstation: 4 }; // holes in the fence

export type Side = 'north' | 'east' | 'south' | 'west';
const SIDES: Side[] = ['north', 'east', 'south', 'west'];

export interface Attack {
  at: number; // game time they reach the fence
  size: number; // Hollows coming, already taken from the streets
  sides: Side[];
  warned: boolean; // a lookout saw them gathering
  horde?: boolean; // a horde from the city map (hordes.ts), not just the streets
  dog?: boolean; // the dog warned you (kin.ts)
}

/** Where the fence is broken: tiles on the outer ring of the base. */
export interface Gap {
  x: number;
  y: number;
  patch?: number; // boarded up: how much bashing the boards will take (0 or missing: open)
  work?: number; // hours put into boarding it up so far
  down?: boolean; // a stretch a crowd pushed down: once it's mended, it's fence again
}

export const PATCH_HP = 45; // boards over a gap: half again a barricade put up in a fight
export const PATCH_WOOD = 6;
export const PATCH_HOURS = 2;
export const TRAP_WOOD = 3; // re-laying a fire trap that went off
export const TRAP_HOURS = 1;
/** A gap needs boarding (again) when it's open or its boards are half broken. */
export const needsPatch = (g: Gap) => (g.patch ?? 0) < PATCH_HP / 2;

const ASLEEP_MIN = 12; // seconds to get up, with nobody to wake them
const ASLEEP_MAX = 25;
const WOKEN_MIN = 2; // when the bells or the watch wake them
const WOKEN_MAX = 5;

/** How the base wakes when they come: the lookout's warning, the watch, the bells, or nothing. */
export function waking(s: GameState): { how: 'lookout' | 'watch' | 'bells' | 'none'; watch: string[] } {
  const watch = s.survivors.filter((v) => v.watch && !v.away).map((v) => v.name);
  const how = s.attack?.warned ? 'lookout' : watch.length ? 'watch' : alarmed(s) || s.buildings.some((b) => b.built && b.type === 'bells') ? 'bells' : 'none'; // the alarms work like the bells, only faster
  return { how, watch };
}

/** Seconds someone in bed needs to get up and out of the door (0: up already). */
function wakeTime(s: GameState, v: { sleeping?: boolean }): number {
  const { how } = waking(s);
  if (how === 'lookout' || !v.sleeping) return 0;
  const [lo, hi] = how === 'none' ? [ASLEEP_MIN, ASLEEP_MAX] : alarmed(s) ? [1, 2] : [WOKEN_MIN, WOKEN_MAX]; // sirens: everyone's up at once
  return lo + Math.random() * (hi - lo);
}

/** A few holes in the fence, spread round the sides. */
export function makeGaps(site: string): Gap[] {
  const n = GAPS[site] ?? 4;
  const out: Gap[] = [];
  for (let i = 0; i < n; i++) {
    const side = SIDES[i % 4];
    for (let tries = 0; tries < 20; tries++) {
      const k = 3 + Math.floor(Math.random() * (MAP_SIZE - 6));
      const g = side === 'north' ? { x: k, y: 0 } : side === 'south' ? { x: k, y: MAP_SIZE - 1 } : side === 'west' ? { x: 0, y: k } : { x: MAP_SIZE - 1, y: k };
      if (out.some((o) => Math.abs(o.x - g.x) + Math.abs(o.y - g.y) < 3)) continue;
      out.push(g);
      break;
    }
  }
  return out;
}

/** How likely the Hollows nearby notice a place tonight: its people and its fires. */
function draw(people: number, fires: number): number {
  return Math.min(ATTACK_MAX, ATTACK_BASE + people * PER_PERSON + fires * PER_FIRE);
}

/** The zones near a place that hold Hollows nobody keeps down, and how much of each counts as nearby. */
function nearZones(s: GameState, pos: { x: number; y: number }, skip?: string): { id: string; w: number }[] {
  const out: { id: string; w: number }[] = [];
  for (const z of CITY) {
    const r = s.city[z.id];
    if (!r || z.id === skip || z.site === s.site || r.claimed || r.holder || z.home || r.undead <= 0) continue;
    if (s.trip?.zone === z.id) continue; // your squad is fighting there
    const w = 1 - Math.hypot(z.x - pos.x, z.y - pos.y) / NEAR;
    if (w > 0) out.push({ id: z.id, w });
  }
  return out;
}

/** About how many Hollows are near a place: for the Journal, and to size a night. */
export function hollowsNear(s: GameState, pos: { x: number; y: number }, skip?: string): number {
  return nearZones(s, pos, skip).reduce((n, z) => n + s.city[z.id].undead * z.w, 0) + s.wild * STREETS_NEAR;
}

/**
 * The night's crowd: a share of the Hollows near a place, more of them the more people and fires
 * there are, taken from the zones round it and the streets. Returns how many came.
 */
function gatherNear(s: GameState, pos: { x: number; y: number }, people: number, fires: number, skip?: string): number {
  const share = Math.min(NOTICE_MAX, NOTICE_BASE + people * NOTICE_PER_PERSON + fires * NOTICE_PER_FIRE) * (0.7 + Math.random() * 0.6);
  let got = 0;
  for (const z of nearZones(s, pos, skip)) {
    const r = s.city[z.id];
    const n = Math.min(r.undead, Math.round(r.undead * z.w * share));
    r.undead -= n;
    got += n;
  }
  return got + fromStreets(s, Math.round(s.wild * STREETS_NEAR * share));
}

/** Fires that will burn tonight (counted at dusk: the barrels you have, if the weather is dry). */
function firesTonight(s: GameState): number {
  const gen = generatorFires(s); // the Generator's lights and noise, rain or not
  if (s.quiet || s.weather.kind === 'rain' || s.weather.kind === 'storm' || s.res.wood <= 0) return gen;
  return s.buildings.filter((b) => b.built && BUILDINGS[b.type].fire).length + gen;
}

/**
 * At dusk: do they come tonight? If so, they're taken from the streets now. A Watchtower with a
 * lookout sees them gathering and warns you; otherwise the first you know is the fence.
 */
export function duskRoll(s: GameState, log: Log): void {
  const day = Math.floor(s.time / 24) + 1;
  if (s.attack || day < ATTACK_FROM || isCalm(s) || !s.survivors.length) return;
  const people = s.survivors.length;
  const fires = firesTonight(s);
  let chance = draw(people, fires);
  if (s.weather.kind === 'storm') chance *= 1.5; // thunder sets them moving
  else if (s.weather.kind === 'rain') chance *= 0.7; // they hear less
  if (seasonOf(s) === 'winter') chance *= 0.8; // slow in the cold
  if (plantOn(s)) chance *= PLANT.RESTLESS; // the plant is running: the Hollows are restless
  if (s.ends?.silenced !== undefined) chance *= 0.6; // the Hum is silent: they don't gather the way they did (endings.ts)
  chance *= waveAttack(s); // endless mode: harder every few days (endless.ts)
  chance += choirBells(s, log); // the Choir ringing bells outside the fence
  if (Math.random() >= chance) return;
  const size = Math.round(gatherNear(s, SITE_POS[s.site], people, fires) * waveSize(s));
  if (size < 2) {
    s.wild += size;
    return;
  }
  // Turtle behind your fence and they learn to come from more sides at once
  const hold = s.director.habits.hold ?? 0;
  const nSides = Math.min(4, 1 + Math.floor(size / 8) + (Math.random() < hold ? 1 : 0));
  const sides = [...SIDES].sort(() => Math.random() - 0.5).slice(0, nSides);
  const at = Math.floor(s.time / 24) * 24 + 21 + Math.random() * 6; // between 9 pm and 3 am
  const lookout = s.buildings.some((b) => b.built && BUILDINGS[b.type].watches && b.workers.length);
  const hearer = hearerHome(s); // someone who hears the Hum hears them gathering
  s.attack = { at, size, sides, warned: lookout || !!hearer };
  if (!lookout && hearer) log(`🎧 ${hearer.name} can't sit still. "They're coming tonight. From the ${listSides(sides)}. A lot of them." They can hear them gathering. Light the fires, and get everyone home.`);
  if (lookout) log(`🔭 The lookout sees Hollows gathering to the ${listSides(sides)}, about ${size} of them. They'll be at the fence tonight. Light the fires, and get everyone home.`);
}

export const listSides = (sides: Side[]) =>
  sides.length === 1 ? sides[0] : `${sides.slice(0, -1).join(', ')} and ${sides[sides.length - 1]}`;

/** Is it time? */
export const attackDue = (s: GameState) => !!s.attack && s.time >= s.attack.at;

/** The base as a fight map: open ground around the fence, the fence with its gaps, and the buildings. */
export function baseZoneDef(s: GameState): ZoneDef {
  const W = MAP_SIZE + EDGE * 2;
  const rows: string[][] = Array.from({ length: W }, () => Array.from({ length: W }, () => '"'));
  const at = (x: number, y: number) => ({ x: x + EDGE, y: y + EDGE });
  // A few trees and wrecks outside, for cover and for looks
  for (let k = 0; k < 26; k++) {
    const x = Math.floor(Math.random() * W);
    const y = Math.floor(Math.random() * W);
    const outside = x < EDGE - 1 || y < EDGE - 1 || x > EDGE + MAP_SIZE || y > EDGE + MAP_SIZE;
    if (outside && x > 0 && y > 0 && x < W - 1 && y < W - 1) rows[y][x] = k % 4 === 0 ? 'c' : 'T';
  }
  // The ground inside, soil or concrete
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) rows[y + EDGE][x + EDGE] = isConcrete(s, x, y) ? ',' : '"';
  // The fence round the outer ring, broken where the gaps are
  for (let i = 0; i < MAP_SIZE; i++) {
    for (const [x, y] of [[i, 0], [i, MAP_SIZE - 1], [0, i], [MAP_SIZE - 1, i]]) {
      const gap = s.gaps.find((g) => g.x === x && g.y === y);
      rows[y + EDGE][x + EDGE] = gap ? ',' : 'f'; // boarded gaps become barricades once the fight is set up
    }
  }
  const lay: BaseLayout = { site: s.site, sprites: [], houses: [], lights: [], crops: [], gaps: s.gaps.filter((g) => !g.patch).map((g) => at(g.x, g.y)), wooden: [], traps: [] };
  for (const b of s.buildings) {
    const r = rectOf(b);
    const p = at(r.x, r.y);
    if (b.type === 'farm') {
      if (b.built) for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) lay.crops.push({ x: p.x + x, y: p.y + y });
      continue;
    }
    if (!b.built) continue; // a building site: scaffolding, nothing to hide behind
    if (b.type === 'pit') {
      rows[p.y][p.x] = 'p'; // open ground, to them
      continue;
    }
    if (b.type === 'firetrap') {
      if (!b.spent) {
        rows[p.y][p.x] = 'q'; // open ground too, until one steps on it
        lay.traps!.push([p.y * W + p.x, b.id]);
      }
      continue;
    }
    const small = r.w === 1 && r.h === 1 && !BUILDINGS[b.type].workers && b.type !== 'shelter';
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      rows[p.y + y][p.x + x] = small ? 'h' : 'H';
      if (!small) lay.houses.push([(p.y + y) * W + p.x + x, b.id]);
      if (WOODEN.includes(b.type)) lay.wooden!.push((p.y + y) * W + p.x + x);
    }
    lay.sprites.push({ id: b.id, type: b.type, x: p.x, y: p.y, w: r.w, h: r.h, damage: b.damage ?? 0 });
    if (burning(s, b) || (BUILDINGS[b.type].fire && !s.quiet && isNight(s.attack?.at ?? s.time) && s.res.wood > 0 && s.weather.kind !== 'rain' && s.weather.kind !== 'storm')) {
      lay.lights.push({ x: p.x + 0.5, y: p.y + 0.5 });
    }
  }
  // The Generator's floodlights reach every corner inside the fence; a wired fence bites
  if (runsTonight(s)) for (let y = 2; y < MAP_SIZE; y += 4) for (let x = 2; x < MAP_SIZE; x += 4) lay.lights.push({ x: x + EDGE + 0.5, y: y + EDGE + 0.5 });
  lay.shock = shocking(s);
  for (const d of s.debris) {
    const p = at(d.x, d.y);
    rows[p.y][p.x] = d.tree ? 'T' : 'R';
  }
  // The HQ first: it's what they smell when nobody's home
  lay.sprites.sort((a, b) => (a.type === 'hq' ? -1 : b.type === 'hq' ? 1 : 0));
  return {
    id: 'base', name: 'Your base', desc: 'Your own fence, at night.', danger: '', holds: '',
    map: rows.map((r) => r.join('')), base: lay,
  };
}

/** Where they come from: the open ground outside the chosen sides. */
export function spawnPoints(def: ZoneDef, n: number, sides: Side[]): { x: number; y: number }[] {
  const W = def.map.length;
  const out: { x: number; y: number }[] = [];
  for (let tries = 0; out.length < n && tries < 4000; tries++) {
    const side = sides[out.length % sides.length];
    const k = 2 + Math.floor(Math.random() * (W - 4));
    const d = Math.floor(Math.random() * (EDGE - 1));
    const p = side === 'north' ? { x: k, y: d } : side === 'south' ? { x: k, y: W - 1 - d } : side === 'west' ? { x: d, y: k } : { x: W - 1 - d, y: k };
    if (def.map[p.y][p.x] !== '"' || out.some((o) => o.x === p.x && o.y === p.y)) continue;
    out.push(p);
  }
  return out;
}

/** All the open ground outside the fence on these sides, where the rest of a big crowd comes up. */
function edgeGround(def: ZoneDef, sides: Side[]): { x: number; y: number }[] {
  const W = def.map.length;
  const out: { x: number; y: number }[] = [];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const near = Math.min(...sides.map((sd) => (sd === 'north' ? y : sd === 'south' ? W - 1 - y : sd === 'west' ? x : W - 1 - x)));
    if (near < EDGE - 1 && def.map[y][x] === '"') out.push({ x, y });
  }
  return out;
}

/** What the fight remembers from the city: the kinds of Hollows by now, the weather. */
export function attackMemory(s: GameState, def: ZoneDef, weather: FightWeather): ZoneMemory {
  const a = s.attack!;
  const day = Math.floor(s.time / 24) + 1;
  const at = spawnPoints(def, a.size, a.sides);
  return {
    more: a.size > at.length ? { n: a.size - at.length, at: edgeGround(def, a.sides) } : undefined,
    night: true, weather, mix: crowdMix(undeadMix(day, Math.min(3, 1 + Math.floor(day / 15))), a.size),
    spawnAt: at, dawn: DAWN_SECONDS, street: 0, horde: { every: 0, size: 0 },
    alphas: alphasIn(a.size), rush: a.size >= CROWD, fenceHp: a.size >= LEANS ? Z.FENCE_HP : 0,
  };
}

/** How many alphas lead a crowd this big (none for a small one). */
export const alphasIn = (size: number) => (size >= CROWD ? Math.ceil(size / ALPHA_EVERY) : 0);

/**
 * A big crowd carries more of the hard kinds: the brutes and climbers a whole street of them
 * picks up on the way, and the runners out in front. Plain shamblers make up the difference.
 */
export function crowdMix(mix: Record<UndeadKind, number>, size: number): Record<UndeadKind, number> {
  const extra = Math.min(TOUGH_MAX, Math.max(0, size - CROWD) * TOUGH_PER, Math.max(0, mix.shambler - 0.2));
  if (!extra) return mix;
  return { ...mix, shambler: mix.shambler - extra, brute: mix.brute + extra * 0.45, climber: mix.climber + extra * 0.35, runner: mix.runner + extra * 0.2 };
}

/** After the fight: what the clawing did to the buildings, as a share of each wrecked. */
export function damageFrom(clawed: Map<number, number>): Map<number, number> {
  const out = new Map<number, number>();
  for (const [id, secs] of clawed) out.set(id, Math.min(DAMAGE_MAX, secs / CLAW_FULL));
  return out;
}

/** A building's own damage slows whoever works in it. */
export const damageMult = (damage = 0) => 1 - damage;

/** Repairs: a fifth of a building's cost in materials to mend it fully, worked by idle hands. */
export const REPAIR_HOURS = 3; // for a fully wrecked building, one person
export const repairCost = (type: keyof typeof BUILDINGS, damage: number): number =>
  Math.ceil((BUILDINGS[type].cost.materials ?? 10) * 0.2 * damage);

// ---------- Running and settling a base fight ----------

/** Everyone at home, where they stand, with a share of the base's ammo. */
export function defenders(s: GameState): Member[] {
  const home = s.survivors.filter((v) => !v.away && canFight(v)); // kids and elders hide indoors (kin.ts)
  const each = home.length ? Math.min(AMMO_EACH, Math.floor(s.res.ammo / home.length)) : 0;
  return home.map((v) => {
    // Whoever was in bed comes out of the door of their quarters
    const q = v.sleeping ? quartersOf(s, v) : null;
    const r = q ? rectOf(q) : null;
    const at = r ? { x: r.x + Math.floor(r.w / 2) + EDGE, y: r.y + r.h + EDGE } : { x: Math.floor(v.x) + EDGE, y: Math.floor(v.y) + EDGE };
    return {
      sid: v.id, name: v.name, skill: v.skill, look: v.look, ammo: each, trait: v.trait, xp: v.xp, injury: v.injury, morale: v.morale, hears: v.hum !== undefined,
      at, asleep: wakeTime(s, v), house: q?.id ?? -1,
    };
  });
}
/**
 * What one person grabs when the alarm goes up: a magazine and a few loose rounds. The rest stays
 * in the stores, and anyone who runs dry can fill up again at the Armory or the HQ (zone.ts).
 */
export const AMMO_EACH = 16;

/** The fight at the fence, set up and ready to run. */
export function startAttack(s: GameState, log?: Log): ZoneState {
  const def = baseZoneDef(s);
  charterGuards(s, log ?? (() => {})); // under the Charter, the Ledger's guards come to the fence
  helpArrive(s, log ?? (() => {})); // a faction that saw your fire signal (kin.ts)
  const team = defenders(s);
  // Nobody stands inside a wall: anyone working indoors steps out to the nearest open ground
  for (const m of team) m.at = openNear(def, m.at!);
  // The stores aren't touched until it's over, so a save in the middle of the fight is from before it
  const ammo = team.reduce((n, m) => n + m.ammo, 0);
  const materials = Math.min(30, Math.floor(s.res.materials));
  const wood = Math.min(Z.WOOD_BASE, Math.floor(s.res.wood));
  const z = makeZone(def, team, materials, { ...attackMemory(s, def, fightWeather(s)), wood });
  z.bell = !!s.bell;
  z.dog = s.kin?.dog;
  risenFight(s, z, null, log ?? (() => {})); // one of yours who turned out there, drifted home (kin.ts)
  z.charges = s.charges ?? 0; // quarry charges (step 18a)
  if (s.firebombs) z.fireCost = 2;
  s.charges = 0;
  z.chief = s.leader;
  z.nerve = lean(s).nerve;
  z.store = { left: Math.max(0, Math.floor(s.res.ammo) - ammo), taken: 0, each: AMMO_EACH };
  if (ammo > 0) z.stance = 'loud'; // guns out: it's your own fence
  // The boarded-up gaps: barricades they have to break down
  for (const g of s.gaps) {
    if (!g.patch) continue;
    const i = (g.y + EDGE) * z.w + g.x + EDGE;
    z.tiles[i] = 'B';
    z.hp.set(i, g.patch);
  }
  issued.set(z, { ammo, materials, wood });
  return z;
}

function openNear(def: ZoneDef, p: { x: number; y: number }): { x: number; y: number } {
  const open = (x: number, y: number) => def.map[y]?.[x] === '"' || def.map[y]?.[x] === ',';
  for (let r = 0; r < 6; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (open(p.x + dx, p.y + dy)) return { x: p.x + dx, y: p.y + dy };
  }
  return p;
}

/** Lets the fight play out by itself, by the same rules: everyone holds where they stand and fights. */
export function autoFight(z: ZoneState): void {
  for (let t = 0; !z.result && t < DAWN_SECONDS + 30; t += 0.2) {
    tickZone(z, 0.2);
    z.log.length = 0;
    z.sfx.length = 0;
  }
  if (!z.result) z.result = 'dawn';
}

export interface AttackReport {
  held: boolean; // every Hollow down
  killed: number;
  left: number; // went back to the streets at dawn
  fallen: string[];
  bitten: string[];
  wrecked: { name: string; damage: number }[];
  ammoUsed: number;
  broken: number; // boarded gaps they broke through
  bashed: number; // boarded gaps they bashed at, still standing
  burned: string[]; // buildings the fire took
  fenceBurned: number; // stretches of fence that burned: new gaps
  traps: number; // fire traps that went off
  fenceDown: number; // stretches of fence the crowd pushed down: new gaps
  alphas: number; // alphas that led them
}

/** The fight is over: who's hurt or gone, what the buildings took, what's left in the stores. */
export function endAttack(s: GameState, z: ZoneState, log: Log): AttackReport {
  // Anyone who slept through the whole thing is counted with the rest
  z.squad.push(...z.sleepers.map((sl) => sl.f));
  z.sleepers = [];
  // The undead still standing drift back into the streets with the light
  const behind = z.more?.n ?? 0; // and the ones that never got up to the fence
  s.wild += z.zombies.length + behind;
  // What they fired and built with comes out of the stores; the fallen's bullets are lost with them
  const ammoBack = z.squad.reduce((n, f) => n + f.ammo, 0);
  const out = issued.get(z) ?? { ammo: 0, materials: 0, wood: 0 };
  const restocked = z.store?.taken ?? 0; // filled up again at the Armory or the HQ
  s.res.ammo = Math.max(0, s.res.ammo - out.ammo - restocked + ammoBack);
  s.res.materials = Math.max(0, s.res.materials - out.materials + z.materials);
  s.res.wood = Math.max(0, s.res.wood - out.wood + z.wood);
  const report: AttackReport = {
    held: z.result === 'held', killed: z.kills, left: z.zombies.length + behind, fallen: z.fallen.map((f) => f.name),
    bitten: z.squad.filter((f) => f.bitten).map((f) => f.name), wrecked: [], ammoUsed: Math.max(0, out.ammo + restocked - ammoBack), broken: 0, bashed: 0,
    burned: [], fenceBurned: 0, traps: z.sprung.length, fenceDown: 0, alphas: alphasIn(s.attack?.size ?? 0),
  };
  // Come morning, the spent cases are picked up off the ground for the Armory to reload
  s.brass += Math.round(report.ammoUsed * BRASS_BACK);
  fightersHome(s, z, log);
  hiredHome(s, log, 'base'); // and the Charter's guards go back to the square
  risenAfter(s, z, log);
  // What's left of the boards over the gaps
  for (const g of s.gaps) {
    if (!g.patch) continue;
    const i = (g.y + EDGE) * z.w + g.x + EDGE;
    const was = g.patch;
    g.patch = z.tiles[i] === 'B' ? Math.max(1, Math.round(z.hp.get(i) ?? g.patch)) : 0;
    if (!g.patch) report.broken++;
    else if (g.patch < was) report.bashed++;
  }
  burnedAtBase(s, z, report, log);
  // The marks it leaves: blood where they fell, scorch where it burned (history.ts)
  fightMarks(
    s,
    z.corpses.map((c) => ({ x: c.x - EDGE, y: c.y - EDGE })),
    [...z.burnt.keys()].map((i) => ({ x: (i % z.w) - EDGE, y: Math.floor(i / z.w) - EDGE })),
  );
  // Stretches of fence pushed down: new gaps, as with the ones that burned
  for (let k = 0; k < MAP_SIZE; k++) {
    for (const [x, y] of [[k, 0], [k, MAP_SIZE - 1], [0, k], [MAP_SIZE - 1, k]]) {
      if (z.def.map[y + EDGE][x + EDGE] !== 'f' || z.tiles[(y + EDGE) * z.w + x + EDGE] === 'f' || s.gaps.some((g) => g.x === x && g.y === y)) continue;
      s.gaps.push({ x, y, down: true });
      report.fenceDown++;
    }
  }
  hearGuns(s, z.shots); // the Hollows learn the sound of your guns, here as anywhere
  makeNoise(s, 'base', z.shots); // and the next horde in town hears it
  // The buildings they clawed at
  for (const [id, dmg] of damageFrom(z.clawed)) {
    const b = s.buildings.find((o) => o.id === id);
    if (!b || dmg < 0.05) continue;
    b.damage = Math.min(DAMAGE_MAX, (b.damage ?? 0) + dmg);
    b.repair = 0;
    report.wrecked.push({ name: BUILDINGS[b.type].name, damage: b.damage });
  }
  // Holding the fence lifts everyone; the fallen weigh on them (fightersHome already did that)
  if (report.held && !report.fallen.length) moraleAll(s, W.HELD);
  endsAfterAttack(s, report.held); // a horde broken on your walls (endings.ts)
  helpHome(s, report, log); // the faction that came goes home; the kids and elders come out of hiding (kin.ts)
  s.attack = null;
  return report;
}

/**
 * What the fire did: wooden buildings it caught are gone, burned stretches of fence are new
 * gaps, trees inside the fence are stumps, and the traps that went off need re-laying.
 */
function burnedAtBase(s: GameState, z: ZoneState, report: AttackReport, log: Log): void {
  const lay = z.def.base!;
  const gone = new Set<number>();
  for (const [i, what] of z.burnt) {
    const x = (i % z.w) - EDGE;
    const y = Math.floor(i / z.w) - EDGE;
    if (what === 'H') {
      const id = lay.houses.find(([t]) => t === i)?.[1];
      if (id !== undefined) gone.add(id);
    } else if (what === 'f' && x >= 0 && y >= 0 && x < MAP_SIZE && y < MAP_SIZE && !s.gaps.some((g) => g.x === x && g.y === y)) {
      s.gaps.push({ x, y });
      report.fenceBurned++;
    } else if (what === 'T') {
      s.debris = s.debris.filter((d) => !(d.tree && d.x === x && d.y === y));
    }
  }
  // A building still burning at dawn burns to the ground too
  for (const [i, id] of lay.houses) if (z.fires.has(i) && z.wooden.has(i)) gone.add(id);
  for (const id of gone) {
    const b = s.buildings.find((o) => o.id === id);
    if (!b) continue;
    burnDown(s, b);
    report.burned.push(BUILDINGS[b.type].name);
  }
  if (report.burned.length) log(`🔥 The fire took the ${report.burned.join(' and the ')}. Burned to the ground.`);
  for (const id of z.sprung) {
    const b = s.buildings.find((o) => o.id === id);
    if (b) b.spent = true;
  }
}

/** What was handed out at the start: bullets, and materials for barricades. */
const issued = new WeakMap<ZoneState, { ammo: number; materials: number; wood: number }>();

/**
 * Those who fought come home from it: experience, wounds, bites, and the fallen gone for good.
 * The same for a squad back from a zone and for the people who held the fence.
 */
export function fightersHome(s: GameState, z: ZoneState, log: Log): void {
  for (const f of z.squad) {
    const v = s.survivors.find((x) => x.id === f.sid);
    if (!v) continue;
    gainXp(v, f.kills * XP.KILL + XP.FIGHT, log);
    v.injury = Math.max(0, f.maxHp - f.hp);
    if (f.bitten && !(v.infected > 0)) {
      v.infected = W.INFECTION_HOURS;
      v.cure = 0;
      const clinic = s.buildings.some((b) => b.built && b.type === 'clinic');
      log(`🦠 ${v.name} was bitten. They have ${W.INFECTION_HOURS} hours. ${clinic ? 'Get them to the Clinic.' : 'Without a Clinic, they will turn.'}`);
    }
  }
  const lost = new Set(z.fallen.map((f) => f.sid));
  const own = z.fallen.filter((f) => { const v = s.survivors.find((o) => o.id === f.sid); return !v?.hired && !v?.lent; }); // the Ledger, and a faction that came to help, bury their own
  for (const f of own) bury(s, f.name, z.def.base ? 'fell holding the fence' : `fell fighting at ${the(z.def.name)}`);
  if (own.length) {
    moraleAll(s, W.FRIEND_FELL * own.length);
    for (const f of z.squad) {
      const v = s.survivors.find((x) => x.id === f.sid);
      if (v) v.morale = Math.max(0, v.morale + W.WAS_THERE);
    }
  }
  s.survivors = s.survivors.filter((v) => !lost.has(v.id));
  for (const b of s.buildings) b.workers = b.workers.filter((w) => !lost.has(w));
}

/** No player at the controls (the test bot): the attack plays out by itself. */
export function attackNow(s: GameState, log: Log): AttackReport {
  const z = startAttack(s, log);
  autoFight(z);
  return endAttack(s, z, log);
}

// ---------- The factions' homes get the same nights ----------

const HOME_COVER = 0.5; // a bridge, a church, a hospital, a power plant: walls to fight from, half the bites
const BITE_ARMED = 0.03; // as for their guards out in the zones (hollows.ts)
const BITE_KNIFE = 0.12;
const LOUD_HOME = 8; // an attack this big is heard across town
const HOME_CROWD = 1.5; // a big crowd (alphas, brutes and all) bites half as often again at their gate
const HOME_NIGHT = 4; // Hollows a night each defender can face before dawn: the rest drift off, as at your fence

/** Each dusk, each faction's home rolls the same as yours: its people and its fires draw them. */
export function homesAtNight(s: GameState, log: Log): void {
  const day = Math.floor(s.time / 24) + 1;
  if (day < ATTACK_FROM || isCalm(s)) return;
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    if (f.gone || f.people <= 0) continue;
    const fires = f.stock.wood > 0 && s.weather.kind !== 'rain' && s.weather.kind !== 'storm' ? Math.ceil(f.people / 8) : 0;
    let chance = draw(f.people, fires);
    if (s.weather.kind === 'storm') chance *= 1.5;
    else if (s.weather.kind === 'rain') chance *= 0.7;
    if (seasonOf(s) === 'winter') chance *= 0.8;
    if (plantOn(s)) chance *= PLANT.RESTLESS;
    if (Math.random() >= chance) continue;
    const home = FACTIONS[id].home;
    const size = gatherNear(s, cityZone(home)!, f.people, fires, home);
    if (size) homeAttack(s, id, size, log);
  }
}

/** The fight at their gate, settled the way their guards' fights are: real bullets, real bites. A horde is news even unmet. */
export function homeAttack(s: GameState, id: FactionId, n: number, log: Log, horde = false): void {
  const f = s.factions[id];
  let shots = 0;
  let lost = 0;
  let left = 0;
  // Like your fence, it lasts one night: past what they can face before dawn, the rest drift off
  const facing = Math.min(n, Math.max(4, f.people * HOME_NIGHT));
  s.wild += n - facing;
  let i = 0;
  for (; i < facing && f.people > 0; i++) {
    const armed = f.stock.ammo >= 2;
    if (armed) {
      f.stock.ammo -= 2;
      shots += 2;
    } else if (Math.random() < 0.2) left++; // a knife doesn't always finish it
    if (Math.random() < (armed ? BITE_ARMED : BITE_KNIFE) * HOME_COVER * (n >= CROWD ? HOME_CROWD : 1)) {
      f.people--;
      lost++;
      theDeadRise(s, 1);
      if (Math.random() < 0.25 / Math.max(8, f.people)) leaderDies(s, id, 'horde', log); // nobody is safe at the wall
    }
  }
  s.wild += left;
  hearGuns(s, shots);
  makeNoise(s, FACTIONS[id].home, shots / 2); // a night of gunfire there draws the next horde
  const home = cityZone(FACTIONS[id].home)!;
  if (f.people <= 0 && !f.gone) {
    // Nobody left to hold the gate: the rest of them wander off with the light
    s.wild += facing - i;
  }
  if (horde && n >= LOUD_HOME) {
    const who = f.met ? nameIn(id, true) : 'Whoever lives there';
    newsOf(s, `A horde of about ${n} hit ${the(home.name)} in the night. ${f.people <= 0 ? 'Nobody was left by morning.' : lost ? `${who} lost ${lost === 1 ? 'one of their people' : `${lost} of their people`}.` : `${who} held the gate.`}`, log, f.met ? id : undefined);
    return;
  }
  if (!f.met) return;
  if (lost) newsOf(s, `📻 Hollows came at ${nameIn(id)} at ${the(home.name)} in the night, about ${n} of them. ${lost === 1 ? 'One of them was bitten.' : `${lost} of them were bitten.`}`, log, id);
  else if (n >= LOUD_HOME) newsOf(s, `📻 Gunfire at ${the(home.name)} all night: ${nameIn(id)} holding their gate against the Hollows. They held.`, log, id);
}
