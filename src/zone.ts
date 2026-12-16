// The fight in a zone: survivors on orders, shamblers that hear, see and chase, doors and barricades.
// Positions are in tiles (a unit at the middle of tile 3,4 is at 3.5,4.5). Time is in seconds.

import { ResourceId, SkillId } from './data';
import { UNDEAD, UndeadKind, Z, ZoneDef, rollKind, rollLoot, undeadMix } from './zones';
import { FightStats, TraitId, fightStats, rankOf } from './traits';
import { GEAR, GearId, rollGear, slotItem, SLOTS } from './gear';
import type { Sfx } from './sound';
import { Look } from './people';
import { noteById } from './story';
import { POWER } from './power';
import type { FightWeather } from './weather';

const CLEAR: FightWeather = { kind: 'clear', hear: 1, sight: 0, speed: 1, thunder: false };

export type Stance = 'quiet' | 'loud';
type P = { x: number; y: number };
type Who = 'survivor' | 'zombie' | 'climber';
/** What a climber can go over (slowly) instead of bashing through or walking round. */
const CLIMB = new Set(['f', 'B', 'c', 'a', 'b', 'h', 'R']); // 'h' barrels and wells at the base, 'R' rubble

export interface Order {
  kind: 'move' | 'attack' | 'door' | 'search' | 'alarm' | 'barricade' | 'fire' | 'charge';
  x: number; // the tile it's about
  y: number;
  id?: number; // the shambler, for 'attack'
  started?: boolean; // barricade or fire: materials or wood already used
}

interface Unit {
  id: number;
  x: number;
  y: number;
  hp: number;
  path: P[]; // tiles still to walk through, next first
  cool: number; // seconds until the next attack
  hit: number; // seconds left of the white flash after being hit
  moving: boolean; // moved this tick (for the walk animation)
  fx: number; // where it last looked, for drawing
  fy: number;
}

export interface Fighter extends Unit {
  sid: number; // the survivor's id back at the base
  name: string;
  hears?: boolean; // hears the Hum: hears crawlers further off, through walls (hum.ts)
  skill: SkillId;
  look: Look;
  trait: TraitId;
  xp: number;
  st: FightStats; // what their skill, trait and rank do here
  maxHp: number;
  kills: number;
  healT: number; // medics: seconds until they can patch someone up again
  morale: number;
  bitten: boolean; // a bite got infected
  panic: number; // seconds left running in a panic
  shaken: boolean; // their nerve has been tested at low health already
  ammo: number;
  act: number; // seconds since the last swing or shot (for drawing)
  actKind: 'melee' | 'shot' | null;
  order: Order | null;
  work: number; // seconds spent on the current search or barricade
  repath: number;
}

/** Someone asleep in their quarters when the Hollows came: not out in the fight until they're up. */
export interface Sleeper {
  f: Fighter;
  wake: number; // seconds until they're up and out of the door
  house: number; // the building they sleep in (-1: out in the open, no bed)
}

export interface Shambler extends Unit {
  kind: UndeadKind;
  screamT: number; // screamers: seconds until they can scream again
  windup: number; // screamers: seconds left drawing breath before the scream (-1: not screaming)
  hidden: boolean; // crawlers: not spotted yet (you can't see or target it)
  led: boolean; // near an alpha: faster, sharper eyes
  falter: number; // seconds left standing lost after the alpha that led it died
  flockT: number; // seconds until it next pulls in idle undead nearby
  state: 'idle' | 'search' | 'chase';
  goal: P | null; // where it heard something
  lastSeen: P | null;
  seenAgo: number;
  searchLeft: number;
  target: number | null; // fighter id
  repath: number;
  idleT: number;
  bash: number; // tile index it is bashing, or -1
  noiseT: number;
  stuck: number; // seconds left caught in a spike pit
  burn: number; // seconds left on fire
  known?: { name: string; look: Look; skill: SkillId }; // one of yours who died out here and got up again (kin.ts, step 25)
}

/** A faction member defending a zone they hold: they take cover, shoot back and run when losing. */
export interface Raider extends Unit {
  faction: string; // a FactionId
  look: Look;
  ammo: number;
  state: 'guard' | 'fight' | 'flee';
  cover: P | null; // the tile they're heading for to shoot from
  act: number; // seconds since the last swing or shot (for drawing)
  actKind: 'melee' | 'shot' | null;
  repath: number;
  bash: number; // always -1: people open doors, they don't bash them
  idleT: number;
}

/** Anything the squad fights. */
export type Foe = Shambler | Raider;
export const isRaider = (u: object): u is Raider => 'faction' in u;
const isFighter = (u: object): u is Fighter => 'sid' in u;

export interface Fx {
  kind: 'slash' | 'shot' | 'noise' | 'blood' | 'scream' | 'heal' | 'smoke' | 'splinters' | 'pop' | 'flare';
  x: number;
  y: number;
  x2: number;
  y2: number;
  r: number;
  t: number; // age
  life: number;
}

export interface Corpse { x: number; y: number; zombie: boolean; kind?: UndeadKind; skill?: SkillId; look?: Look; flip: boolean }

export interface ZoneState {
  fireCost?: number; // wood a fire takes: less with the Kindled's firebombs (step 20b)
  def: ZoneDef;
  w: number;
  h: number;
  tiles: string[]; // one letter per tile; changes as doors open and barricades go up
  under: string[]; // the ground under each tile, for drawing
  hp: Map<number, number>; // health of doors and barricades, by tile index
  loot: Map<number, Partial<Record<ResourceId, number>> | null>; // null once searched
  squad: Fighter[];
  fallen: { name: string; skill: SkillId; sid: number }[];
  zombies: Shambler[];
  corpses: Corpse[];
  fx: Fx[];
  found: Record<ResourceId, number>;
  materials: number; // carried, for barricades
  wood: number; // carried, for fires
  charges: number; // quarry explosives carried (step 18a)
  bombs: { x: number; y: number; t: number }[]; // charges set and burning down
  fires: Map<number, number>; // burning tiles, and seconds each has left
  burnt: Map<number, string>; // tiles that burned out, and what they were ('f' fence, 'B', 'T', 'N', 'H')
  wooden: Set<number>; // at your base: tiles of wooden buildings, which fire can catch
  nest: number; // the nest's tile (-1: none)
  nestBurned: boolean; // set alight in this fight
  candles: boolean; // the Choir left candles round it
  sprung: number[]; // fire traps that went off (building ids)
  kills: number;
  shots: number; // guns fired (the factions hear about it)
  stance: Stance;
  selected: Set<number>;
  alarm: { x: number; y: number; t: number; pulse: number } | null;
  bell?: boolean; // the squad has the Choir's hand bell (pasts.ts)
  dog?: string; // your dog, at the base: it smells crawlers coming before anyone sees them (kin.ts)
  chief?: number; // your group's leader (survivor id), if they're in this fight: steadies the others (group.ts)
  nerve?: number; // the leader's lean on panicking: a Shooter's group is braver
  ambush?: number; // the leader's lean on ambushes: a Scout's group is safer on trips
  ring?: { id: number; t: number; pulse: number } | null; // someone is ringing it: the Hollows come to them
  result: null | 'left' | 'wiped' | 'held' | 'dawn'; // held: every Hollow at the base is down; dawn: the rest drift off
  base: boolean; // a fight at your own base
  dawnIn: number; // seconds until the sky greys (base fights)
  fenceHp: number; // base fights: a big crowd can push the fence down (0: it holds)
  rush: boolean; // base fights: they come on at a run
  more: { n: number; at: P[]; t: number } | null; // base fights: the rest of a big crowd, still coming up behind
  muster: number; // base fights: seconds a big crowd spends gathering out in the dark before it comes on together
  rushAt: P | null; // where it's going once it does
  store?: { left: number; taken: number; each: number }; // base fights: the rounds still in the stores, for anyone who runs dry
  smellIn: number; // seconds to the next time the Hollows outside catch the scent of the living
  clawed: Map<number, number>;
  sleepers: Sleeper[]; // at the base: still in bed // building id: seconds of clawing it took (base fights)
  log: string[]; // messages for the player, picked up by the main loop
  nextId: number;
  notesLeft: string[]; // story notes still hidden in this zone's crates and shelves
  notesFound: string[]; // picked up this trip
  people: Raider[]; // faction members holding this zone
  faction: string | null; // who holds it (a FactionId), if anyone
  factionName: string; // "the Tollmen", for messages
  peopleStart: number;
  peopleKilled: number;
  peopleFled: number;
  peopleShots: number; // bullets they fired: their faction loses them for good
  peopleAmmoLost: number; // bullets the fallen were carrying, lost with them
  peopleAlerted: boolean;
  peopleGone: boolean; // all of them dead or run off (said once)
  gunfire: number; // shots fired here by anyone (they draw Hollows in from the road)
  night: boolean; // the fight started in the dark
  weather: FightWeather; // rain dulls their hearing, fog hides everyone, the cold slows them
  thunderIn: number; // seconds to the next crack of thunder (in a storm)
  mix: Record<UndeadKind, number>; // what share of newcomers are runners, brutes, screamers
  pushWarned: Set<number>; // doors and barricades we've already warned about a crowd at
  // What the director watches, and what it set up
  melees: number; // melee blows struck by the squad
  sneaks: number; // of those, blows on undead that weren't chasing (or guards who hadn't noticed)
  chokeKills: number; // undead killed while bashing at a door or barricade
  sightBonus: number; // tiles added to every undead's sight
  horde: { every: number; size: number }; // gunfire brings this many in from the street every N shots
  street: number; // Hollows in the streets outside, the most gunfire can draw in
  drawn: number; // how many it drew in
  gearAt: Map<number, GearId[]>; // gear waiting in crates and shelves
  foundGear: GearId[]; // picked up this trip
  dropped: GearId[]; // left behind by the fallen on this trip
  leftover: GearId[]; // left by the fallen on an earlier trip and not found yet
  dropBox: number; // the crate where the leftover gear lies (-1: none)
  gas: { x: number; y: number; t: number }[]; // bloater clouds, and seconds each has left
  told: Set<string>; // one-time tips already shown in this fight
  sfx: { name: Sfx; x: number; y: number }[]; // sounds to play, picked up by the main loop
  shake: number; // how hard the screen shakes right now (fades by itself)
}

/** A sound at a spot in the zone. Only a fight on screen plays them. */
function sfx(z: ZoneState, name: Sfx, u: { x: number; y: number }): void {
  if (z.sfx.length < 40) z.sfx.push({ name, x: u.x, y: u.y });
}

// ---------- The map ----------

const GROUND = new Set(['"', ',', '.', 'E', '_', '/', '-', 'p', 'q']); // 'p' a spike pit, 'q' a fire trap at the base: open ground, until you step in it
const SIGHT_BLOCK = new Set(['#', '+', 'H']); // 'H': a building at your base

export const idx = (z: ZoneState, x: number, y: number) => y * z.w + x;
export const inside = (z: ZoneState, x: number, y: number) => x >= 0 && y >= 0 && x < z.w && y < z.h;
export const tileAt = (z: ZoneState, x: number, y: number) => (inside(z, x, y) ? z.tiles[idx(z, x, y)] : '#');
const isGround = (z: ZoneState, x: number, y: number) => GROUND.has(tileAt(z, x, y));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
const tileOf = (u: { x: number; y: number }): P => ({ x: Math.floor(u.x), y: Math.floor(u.y) });

/** What it costs to step onto a tile when planning a route (Infinity = never). */
function stepCost(t: string, who: Who): number {
  if (GROUND.has(t)) return 1;
  if (who === 'climber' && CLIMB.has(t)) return 3;
  if (t === '+') return who === 'survivor' ? 2 : 6; // survivors open doors, shamblers bash them
  if (t === 'B') return who === 'zombie' ? 8 : Infinity;
  return Infinity;
}

/** A route over tiles (8 directions, no cutting corners). Returns the tiles to walk, or null. */
export function findPath(z: ZoneState, from: P, isGoal: (x: number, y: number) => boolean, toward: P, who: Who, maxNodes = 1500): P[] | null {
  const start = idx(z, from.x, from.y);
  const g = new Map<number, number>([[start, 0]]);
  const came = new Map<number, number>();
  const open: { i: number; f: number }[] = [{ i: start, f: 0 }];
  const closed = new Set<number>();
  const h = (x: number, y: number) => {
    const dx = Math.abs(x - toward.x);
    const dy = Math.abs(y - toward.y);
    return Math.max(dx, dy) + 0.41 * Math.min(dx, dy);
  };
  let n = 0;
  while (open.length && n++ < maxNodes) {
    let best = 0;
    for (let k = 1; k < open.length; k++) if (open[k].f < open[best].f) best = k;
    const { i } = open.splice(best, 1)[0];
    if (closed.has(i)) continue;
    closed.add(i);
    const x = i % z.w;
    const y = Math.floor(i / z.w);
    if (i !== start && isGoal(x, y)) {
      const path: P[] = [];
      for (let c = i; c !== start; c = came.get(c)!) path.push({ x: c % z.w, y: Math.floor(c / z.w) });
      return path.reverse();
    }
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (!inside(z, nx, ny)) continue;
        // Diagonal steps only between two open tiles, so nobody slips through a wall corner or past a door
        if (dx && dy && (!isGround(z, x + dx, y) || !isGround(z, x, y + dy) || !isGround(z, nx, ny))) continue;
        const ni = idx(z, nx, ny);
        const t = tileAt(z, nx, ny);
        const c = (t === 'f' && who === 'zombie' && z.fenceHp ? Z.FENCE_COST : stepCost(t, who)) + (z.fires.has(ni) ? (who === 'survivor' ? 20 : Z.FIRE_AVOID) : 0);
        if (c === Infinity) continue;
        const ng = g.get(i)! + c * (dx && dy ? 1.41 : 1);
        if (ng < (g.get(ni) ?? Infinity)) {
          g.set(ni, ng);
          came.set(ni, i);
          open.push({ i: ni, f: ng + h(nx, ny) });
        }
      }
    }
  }
  return null;
}

/** True when nothing that blocks sight (walls, closed doors) stands between the two points. */
export function canSee(z: ZoneState, ax: number, ay: number, bx: number, by: number): boolean {
  const d = dist(ax, ay, bx, by);
  const steps = Math.ceil(d / 0.25);
  const a = idx(z, Math.floor(ax), Math.floor(ay));
  const b = idx(z, Math.floor(bx), Math.floor(by));
  for (let k = 1; k < steps; k++) {
    const x = ax + ((bx - ax) * k) / steps;
    const y = ay + ((by - ay) * k) / steps;
    const i = idx(z, Math.floor(x), Math.floor(y));
    if (i === a || i === b) continue;
    if (SIGHT_BLOCK.has(tileAt(z, Math.floor(x), Math.floor(y)))) return false;
  }
  return true;
}

function occupied(z: ZoneState, x: number, y: number): boolean {
  const near = (u: Unit) => Math.floor(u.x) === x && Math.floor(u.y) === y;
  return z.squad.some(near) || z.zombies.some(near) || z.people.some(near);
}

// ---------- Setting up ----------

export interface Member { sid: number; name: string; skill: SkillId; look: Look; ammo: number; trait: TraitId; xp: number; injury?: number; morale?: number; hears?: boolean; at?: { x: number; y: number }; asleep?: number; house?: number }

/** What the zone remembers from earlier trips. */
export interface ZoneMemory {
  undead?: number; // how many shamblers are in it now (default: every one on the map)
  searched?: number[]; // crates and shelves already emptied
  notes?: string[]; // story notes still hidden here
  people?: { faction: string; name: string; looks: Look[]; ammo: number }; // a faction holds it
  night?: boolean;
  weather?: FightWeather;
  mix?: Record<UndeadKind, number>; // see undeadMix
  sightBonus?: number;
  horde?: { every: number; size: number };
  street?: number; // Hollows in the city's streets (s.wild); left out, there are always more
  gearKind?: string; // which kind of zone, for the gear that can turn up
  dropped?: GearId[]; // gear the fallen left here on earlier trips
  alpha?: boolean; // an alpha leads the undead here
  alphas?: number; // a base attack: this many alphas lead the crowd, spread round its sides
  fenceHp?: number; // a base attack big enough to lean on the fence: each stretch takes this much (0: it holds)
  rush?: boolean; // a base attack that knows where it's going: they come on at a run, not a search
  more?: { n: number; at: { x: number; y: number }[] }; // a base attack too big for the ground outside: the rest, and where they come up from
  spawnAt?: { x: number; y: number }[]; // where the undead start (a base attack: outside the fence)
  dawn?: number; // seconds until dawn, for a base attack
  nest?: boolean; // the Hollows have made a nest here (nests.ts)
  candles?: boolean; // and the Choir has left candles round it
  wood?: number; // carried, for fires
  charges?: number; // quarry charges carried (step 18a)
}

export function makeZone(def: ZoneDef, members: Member[], materials: number, mem: ZoneMemory = {}): ZoneState {
  const h = def.map.length;
  const w = def.map[0].length;
  const z: ZoneState = {
    def, w, h,
    tiles: [], under: [],
    hp: new Map(), loot: new Map(),
    squad: [], sleepers: [], fallen: [], zombies: [], corpses: [], fx: [],
    found: { food: 0, materials: 0, wood: 0, ammo: 0, water: 0 },
    materials, wood: mem.wood ?? 0, charges: mem.charges ?? 0, bombs: [], fires: new Map(), burnt: new Map(), wooden: new Set(def.base?.wooden ?? []), nest: -1, nestBurned: false, candles: !!mem.candles, sprung: [],
    kills: 0, shots: 0, stance: 'quiet', selected: new Set(), alarm: null, result: null, log: [], nextId: 1,
    notesLeft: [...(mem.notes ?? [])], notesFound: [],
    people: [], faction: null, factionName: '', peopleStart: 0, peopleKilled: 0, peopleFled: 0, peopleShots: 0, peopleAmmoLost: 0, peopleAlerted: false, peopleGone: false, gunfire: 0,
    night: mem.night ?? false, weather: mem.weather ?? CLEAR, thunderIn: 15 + Math.random() * 20, mix: mem.mix ?? undeadMix(1, 1), pushWarned: new Set(),
    melees: 0, sneaks: 0, chokeKills: 0, sightBonus: mem.sightBonus ?? 0,
    horde: mem.horde ?? { every: mem.people ? Z.SHOTS_PER_WANDERER : 0, size: 1 },
    street: mem.street ?? 999, drawn: 0,
    gearAt: new Map(), foundGear: [], dropped: [], leftover: [], dropBox: -1,
    gas: [], told: new Set(), sfx: [], shake: 0,
    base: !!def.base, dawnIn: mem.dawn ?? 0, fenceHp: mem.fenceHp ?? 0, rush: !!mem.rush, more: mem.more?.n ? { ...mem.more, t: Z.WAVE_EVERY } : null, muster: 0, rushAt: null, smellIn: 1, clawed: new Map(),
  };
  const raw = def.map.join('');
  const spawns: P[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let t = raw[y * w + x];
      if (t === 'z' || t === 'Z') {
        spawns.push({ x, y });
        t = t === 'Z' ? '_' : groundNear(def, x, y);
      }
      z.tiles.push(t);
      z.under.push(t === '+' || t === '/' ? '_' : t);
    }
  }
  for (let i = 0; i < z.tiles.length; i++) {
    const t = z.tiles[i];
    if (t === '+' || t === '/') z.hp.set(i, Z.DOOR_HP);
    if (t === 'f' && z.fenceHp) z.hp.set(i, z.fenceHp);
    if (t === 'L' || t === 'S') z.loot.set(i, rollLoot(t, Math.random, def.loot));
  }
  for (const i of mem.searched ?? []) if (z.loot.has(i)) z.loot.set(i, null);
  // Some crates hold gear; anything the fallen left lies in one of them, searched or not
  const boxes = [...z.loot.keys()];
  for (const i of boxes) {
    if (z.loot.get(i) === null) continue;
    const g = rollGear(mem.gearKind ?? 'corner');
    if (g) z.gearAt.set(i, [g]);
  }
  if (mem.dropped?.length && boxes.length) {
    const i = boxes[Math.floor(Math.random() * boxes.length)];
    if (z.loot.get(i) === null) z.loot.set(i, {});
    z.gearAt.set(i, [...(z.gearAt.get(i) ?? []), ...mem.dropped]);
    z.leftover = [...mem.dropped];
    z.dropBox = i;
  }
  // The squad arrives on the way-in tiles, spread out
  const entry: P[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (z.tiles[idx(z, x, y)] === 'E') entry.push({ x, y });
  entry.sort((a, b) => b.x - a.x || Math.abs(a.y - h / 2) - Math.abs(b.y - h / 2));
  members.forEach((m, k) => {
    const p = m.at ?? entry[k % entry.length];
    const st = fightStats(m.skill, m.trait, m.xp, m.look);
    z.squad.push({
      id: z.nextId++, sid: m.sid, name: m.name, skill: m.skill, look: m.look, ammo: m.ammo,
      trait: m.trait, xp: m.xp, hears: m.hears, st, maxHp: st.maxHp, kills: 0, healT: 2,
      morale: m.morale ?? 65, bitten: false, panic: 0, shaken: false,
      x: p.x + 0.5, y: p.y + 0.5, hp: Math.max(1, Math.round(st.maxHp - (m.injury ?? 0))), path: [], cool: 0, hit: 0, moving: false, fx: 1, fy: 0,
      order: null, work: 0, repath: 0, act: 9, actKind: null,
    });
    // Asleep in their quarters: kept out of the fight until they wake
    if ((m.asleep ?? 0) > 0) z.sleepers.push({ f: z.squad.pop()!, wake: m.asleep!, house: m.house ?? -1 });
  });
  // Only as many shamblers as the zone holds now: the ones killed on earlier trips stay dead,
  // and newcomers wander in on open ground away from the way in.
  if (mem.spawnAt) spawns.push(...mem.spawnAt);
  else if (mem.undead !== undefined) {
    for (let i = spawns.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [spawns[i], spawns[j]] = [spawns[j], spawns[i]];
    }
    spawns.length = Math.min(spawns.length, mem.undead);
    for (let tries = 0; spawns.length < mem.undead && tries < 2000; tries++) {
      const x = 6 + Math.floor(Math.random() * (w - 6));
      const y = Math.floor(Math.random() * h);
      const t = z.tiles[idx(z, x, y)];
      if ((t === '"' || t === ',' || t === '.') && !spawns.some((p) => p.x === x && p.y === y)) spawns.push({ x, y });
    }
  }
  for (const p of spawns) z.zombies.push(makeShambler(z, p, rollKind(z.mix)));
  // An alpha waits deepest in, furthest from the way in
  if (mem.alpha && z.zombies.length) {
    const a = z.zombies.reduce((b, zb) => (zb.x > b.x ? zb : b));
    a.kind = 'alpha';
    a.hp = UNDEAD.alpha.hp;
    a.hidden = false;
  }
  // At the base, a big crowd has alphas of its own, spread through it (the spawn points go round the sides in turn)
  const nA = Math.min(mem.alphas ?? 0, z.zombies.length);
  for (let k = 0; k < nA; k++) {
    const a = z.zombies[Math.floor(((k + 0.5) * z.zombies.length) / nA)];
    a.kind = 'alpha';
    a.hp = UNDEAD.alpha.hp;
    a.hidden = false;
  }
  // A big crowd at the base gathers first, out in the dark in the middle of each side it came from
  if (mem.rush && mem.spawnAt) {
    z.muster = Z.MUSTER_TIME;
    z.log.push(`A big crowd is gathering out in the dark${mem.alphas ? `, ${mem.alphas === 1 ? 'an alpha' : `${mem.alphas} alphas`} among them` : ''}. When they come, they'll come all at once.`);
    for (const zb of z.zombies) {
      zb.state = 'search';
      zb.goal = musterPoint(z, zb);
      zb.searchLeft = Z.MUSTER_TIME * 2;
    }
  }
  if (mem.people) placePeople(z, mem.people, spawns);
  if (mem.nest) placeNest(z);
  for (const f of z.squad) z.selected.add(f.id);
  return z;
}

/** The nest: a mound on open ground deep in the zone, away from the way in. */
function placeNest(z: ZoneState): void {
  const spots: P[] = [];
  for (let y = 1; y < z.h - 1; y++) {
    for (let x = Math.floor(z.w * 0.55); x < z.w - 1; x++) {
      const t = z.tiles[idx(z, x, y)];
      if (t === '"' || t === ',' || t === '.') spots.push({ x, y });
    }
  }
  if (!spots.length) return;
  // The same spot every trip: picked by a hash of where it is, not by chance
  let seed = 2166136261;
  for (const ch of z.def.id) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const h = (p: P) => Math.imul(Math.imul(p.x + 1, 73856093) ^ Math.imul(p.y + 1, 19349663) ^ seed, 2246822519) >>> 0;
  spots.sort((a, b) => h(a) - h(b));
  const p = spots[0];
  z.nest = idx(z, p.x, p.y);
  z.tiles[z.nest] = 'N';
}

function makeShambler(z: ZoneState, p: P, kind: UndeadKind): Shambler {
  return {
    id: z.nextId++, kind, x: p.x + 0.5, y: p.y + 0.5, hp: UNDEAD[kind].hp, path: [], cool: 0, hit: 0, moving: false,
    fx: Math.random() < 0.5 ? -1 : 1, fy: 0, screamT: 0, windup: -1, flockT: Math.random(),
    hidden: kind === 'crawler', led: false, falter: 0, stuck: 0, burn: 0,
    state: 'idle', goal: null, lastSeen: null, seenAgo: 0, searchLeft: 0, target: null, repath: 0,
    idleT: Math.random() * 5, bash: -1, noiseT: 0,
  };
}

/** How fast this one moves right now: its kind, faster in the dark and near an alpha. */
const pace = (z: ZoneState, zb: Shambler, how: 'speed' | 'search' | 'idle') =>
  UNDEAD[zb.kind][how] * (z.night ? Z.NIGHT_SPEED : 1) * (zb.led ? Z.ALPHA_SPEED : 1) * z.weather.speed;

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Faction people stand guard indoors where they can, spread out, away from the way in. */
function placePeople(z: ZoneState, g: NonNullable<ZoneMemory['people']>, taken: P[]): void {
  z.faction = g.faction;
  z.factionName = g.name;
  const floor: P[] = [];
  const open: P[] = [];
  for (let y = 0; y < z.h; y++) {
    for (let x = 8; x < z.w; x++) {
      const t = z.tiles[idx(z, x, y)];
      if (t === '_') floor.push({ x, y });
      else if (t === '.' || t === ',' || t === '"') open.push({ x, y });
    }
  }
  const spots: P[] = [];
  for (const p of [...shuffle(floor), ...shuffle(open)]) {
    if (spots.length >= g.looks.length) break;
    if (spots.some((q) => dist(q.x, q.y, p.x, p.y) < 3) || taken.some((q) => q.x === p.x && q.y === p.y)) continue;
    spots.push(p);
  }
  g.looks.forEach((look, k) => {
    const p = spots[k];
    if (!p) return;
    z.people.push({
      id: z.nextId++, faction: g.faction, look, ammo: g.ammo,
      x: p.x + 0.5, y: p.y + 0.5, hp: Z.RAIDER_HP, path: [], cool: 0, hit: 0, moving: false,
      fx: Math.random() < 0.5 ? -1 : 1, fy: 0,
      state: 'guard', cover: null, act: 9, actKind: null, repath: 0, bash: -1, idleT: Math.random() * 3,
    });
  });
  z.peopleStart = z.people.length;
}

/** The ground a map-maker's shambler mark stands on: whatever most of its neighbors are. */
function groundNear(def: ZoneDef, x: number, y: number): string {
  const count = new Map<string, number>();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const t = def.map[y + dy]?.[x + dx];
    if (t && GROUND.has(t)) count.set(t, (count.get(t) ?? 0) + 1);
  }
  let best = ',';
  let n = 0;
  for (const [t, c] of count) if (c > n) [best, n] = [t, c];
  return best === 'E' ? '.' : best;
}

// ---------- Noise ----------

/**
 * A sound: every shambler within r tiles (less through walls) walks over to search there.
 * Sounds the undead make themselves (bashing) only stir the idle ones.
 */
export function noise(z: ZoneState, x: number, y: number, r: number, byUndead = false): void {
  z.fx.push({ kind: 'noise', x, y, x2: x, y2: y, r, t: 0, life: 0.9 });
  // Guards hear it too
  if (!byUndead) for (const p of z.people) if (p.state === 'guard' && dist(p.x, p.y, x, y) <= r * 0.7) alertPeople(z, p);
  const goal = { x: Math.floor(x), y: Math.floor(y) };
  if (z.muster > 0) return; // a crowd gathering holds together: only what it sees sets one off
  for (const zb of z.zombies) {
    if (zb.state === 'chase' || (byUndead && zb.state !== 'idle')) continue;
    let d = dist(zb.x, zb.y, x, y);
    if (!canSee(z, zb.x, zb.y, x, y)) d *= 1.5; // walls muffle sound
    if (d > r * (z.night ? Z.NIGHT_HEARING : 1) * (byUndead ? 1 : z.weather.hear)) continue;
    zb.searchLeft = Z.SEARCH_TIME;
    // Already heading that way: keep going
    if (zb.state === 'search' && zb.goal && Math.abs(zb.goal.x - goal.x) <= 2 && Math.abs(zb.goal.y - goal.y) <= 2) continue;
    zb.state = 'search';
    zb.goal = goal;
    zb.path = [];
    zb.repath = Math.random() * 0.5; // they don't all turn at once
  }
}

// ---------- Moving ----------

function walkable(z: ZoneState, x: number, y: number, climb = false): boolean {
  return isGround(z, Math.floor(x), Math.floor(y)) || (climb && CLIMB.has(tileAt(z, Math.floor(x), Math.floor(y))));
}

/** Walks along the path. Survivors open closed doors on the way; shamblers stop and bash them. */
function follow(z: ZoneState, u: Unit, speed: number, dt: number, who: Who): void {
  let left = speed * dt;
  while (left > 0 && u.path.length) {
    const next = u.path[0];
    const i = idx(z, next.x, next.y);
    const t = z.tiles[i];
    // A climber goes over fences, cars and barricades, slowly
    const climbing = who === 'climber' && (CLIMB.has(t) || CLIMB.has(tileAt(z, Math.floor(u.x), Math.floor(u.y))));
    if (climbing && t === 'B' && !z.told.has(`climb${i}`)) {
      z.told.add(`climb${i}`);
      z.log.push('A climber is going right over the barricade!');
    }
    const mult = climbing ? Z.CLIMB_SPEED : 1;
    if (climbing && CLIMB.has(t)) {
      // nothing to open or bash: on it goes
    } else if (t === '+') {
      if (who === 'survivor') {
        z.tiles[i] = '/';
        sfx(z, 'door', next);
      }
      else {
        (u as Shambler).bash = i;
        return;
      }
    } else if (t === 'B' || (t === 'f' && z.fenceHp && who === 'zombie')) {
      if (who === 'zombie') (u as Shambler).bash = i;
      else u.path = [];
      return;
    } else if (!GROUND.has(t)) {
      u.path = []; // something got built in the way
      return;
    }
    const tx = next.x + 0.5;
    const ty = next.y + 0.5;
    const d = dist(u.x, u.y, tx, ty);
    if (d <= left * mult) {
      u.x = tx;
      u.y = ty;
      left -= d / mult;
      u.path.shift();
    } else {
      u.x += ((tx - u.x) / d) * left * mult;
      u.y += ((ty - u.y) / d) * left * mult;
      left = 0;
    }
    u.fx = tx - u.x || u.fx;
    u.fy = ty - u.y;
    u.moving = true;
  }
}

/** Steps straight at a point (used up close, where a route isn't needed), sliding along walls. */
function stepToward(z: ZoneState, u: Unit, tx: number, ty: number, speed: number, dt: number, stopAt: number, climb = false): void {
  const d = dist(u.x, u.y, tx, ty);
  if (d <= stopAt) return;
  const s = Math.min(speed * dt, d - stopAt);
  const nx = u.x + ((tx - u.x) / d) * s;
  const ny = u.y + ((ty - u.y) / d) * s;
  if (walkable(z, nx, ny, climb)) [u.x, u.y] = [nx, ny];
  else if (walkable(z, nx, u.y, climb)) u.x = nx;
  else if (walkable(z, u.x, ny, climb)) u.y = ny;
  u.fx = tx - u.x;
  u.fy = ty - u.y;
  u.moving = true;
}

/**
 * Keeps bodies from piling onto one spot. Survivors shove shamblers aside rather than the
 * other way round, so a slow shambler on the road can't pin a running survivor in place.
 */
function separate(z: ZoneState): void {
  const nf = z.squad.length;
  const all: Unit[] = [...z.squad, ...z.people, ...z.zombies];
  for (let a = 0; a < all.length; a++) {
    for (let b = a + 1; b < all.length; b++) {
      const u = all[a];
      const v = all[b];
      const d = dist(u.x, u.y, v.x, v.y);
      const want = 0.5;
      if (d >= want) continue;
      const nx = d > 0.001 ? (u.x - v.x) / d : Math.random() - 0.5;
      const ny = d > 0.001 ? (u.y - v.y) / d : Math.random() - 0.5;
      // A survivor (u) meeting a shambler (v): the shambler gives way, if it has room to
      // Nobody shoves a brute: it shoves you
      const brute = 'kind' in v && (v as Shambler).kind === 'brute';
      const shove = a < nf && b >= nf && !brute;
      const pu = shove ? 0 : brute ? want - d : (want - d) / 2;
      let pv = shove ? want - d : brute ? 0 : (want - d) / 2;
      if (shove && !walkable(z, v.x - nx * pv, v.y - ny * pv)) pv = 0;
      const rest = shove && !pv ? want - d : pu;
      if (rest && walkable(z, u.x + nx * rest, u.y + ny * rest)) {
        u.x += nx * rest;
        u.y += ny * rest;
      }
      if (pv && walkable(z, v.x - nx * pv, v.y - ny * pv)) {
        v.x -= nx * pv;
        v.y -= ny * pv;
      }
    }
  }
}

// ---------- Fighting ----------

function canMelee(z: ZoneState, f: Fighter, zb: Foe): boolean {
  if (dist(f.x, f.y, zb.x, zb.y) <= Z.MELEE_REACH && canSee(z, f.x, f.y, zb.x, zb.y)) return true;
  // Across a barricade: hit the ones bashing at it from the other side
  if (!isRaider(zb) && zb.bash >= 0 && z.tiles[zb.bash] === 'B') {
    const bx = zb.bash % z.w;
    const by = Math.floor(zb.bash / z.w);
    const t = tileOf(f);
    return Math.abs(t.x - bx) <= 1 && Math.abs(t.y - by) <= 1;
  }
  return false;
}

function canShoot(z: ZoneState, f: Fighter, zb: Foe): boolean {
  return z.stance === 'loud' && f.ammo > 0 && dist(f.x, f.y, zb.x, zb.y) <= Z.SHOT_RANGE + f.st.range && canSee(z, f.x, f.y, zb.x, zb.y);
}

function strike(z: ZoneState, f: Fighter, zb: Foe): void {
  f.cool = Z.MELEE_COOLDOWN * f.st.meleeCd;
  f.act = 0;
  f.actKind = 'melee';
  f.fx = zb.x - f.x;
  f.fy = zb.y - f.y;
  z.fx.push({ kind: 'slash', x: zb.x, y: zb.y, x2: f.x, y2: f.y, r: 0, t: 0, life: 0.25 });
  sfx(z, 'slash', f);
  sfx(z, 'hit', zb);
  noise(z, f.x, f.y, Z.NOISE_MELEE * f.st.meleeNoise);
  // A blow they didn't see coming hits twice as hard
  const sneak = isRaider(zb) ? zb.state === 'guard' : zb.state !== 'chase';
  z.melees++;
  if (sneak) z.sneaks++;
  hurt(z, zb, f.st.meleeDmg * (sneak ? Z.SNEAK_MULT : 1), f);
}

function shoot(z: ZoneState, f: Fighter, zb: Foe): void {
  f.cool = Z.SHOT_COOLDOWN * f.st.shotCd;
  f.act = 0;
  f.actKind = 'shot';
  z.shots++;
  f.ammo--;
  f.fx = zb.x - f.x;
  f.fy = zb.y - f.y;
  const base = !isRaider(zb) ? (lit(z, zb) ? 0.85 : Z.DARK_HIT) : inCover(z, zb, f) ? Z.SURVIVOR_COVER_HIT : Z.SURVIVOR_HIT_PERSON;
  const hit = Math.random() < Math.min(0.97, f.st.aim + base);
  const miss = hit ? 0 : 0.6;
  z.fx.push({ kind: 'shot', x: f.x, y: f.y, x2: zb.x + miss, y2: zb.y - miss, r: 0, t: 0, life: 0.12 });
  noise(z, f.x, f.y, Z.NOISE_SHOT * f.st.shotNoise);
  const gun = f.look.outfit ? 'pistol' : f.look.gun ?? 'pistol';
  sfx(z, gun === 'shotgun' ? 'shotgun' : gun === 'rifle' ? 'rifle' : 'shot', f);
  z.fx.push({ kind: 'smoke', x: f.x + Math.sign(zb.x - f.x) * 0.4, y: f.y, x2: 0, y2: 0, r: 0, t: 0, life: gun === 'shotgun' ? 1.3 : 0.9 });
  if (gun === 'shotgun') z.shake = Math.max(z.shake, 0.25);
  gunfire(z);
  if (hit) hurt(z, zb, f.st.shotDmg, f);
  if (f.ammo === 0) z.log.push(`${f.name} is out of ammo.${z.store?.left ? ' Send them to the Armory or the HQ for more.' : ''}`);
}

/**
 * Can you see it to aim at it? By day, yes. At night only inside a light: the glow round each of
 * your people (as drawn), the base's fires and lamps, or anything burning. Out in the dark it's a
 * shape, and most shots at a shape miss.
 */
export function lit(z: ZoneState, p: { x: number; y: number }): boolean {
  if (!z.night) return true;
  if (z.squad.some((f) => dist(f.x, f.y, p.x, p.y) < Z.LIGHT_RADIUS * f.st.light)) return true;
  if ((z.def.base?.lights ?? []).some((l) => dist(l.x, l.y, p.x, p.y) < Z.LAMP_RADIUS)) return true;
  for (const i of z.fires.keys()) if (dist((i % z.w) + 0.5, Math.floor(i / z.w) + 0.5, p.x, p.y) < Z.FIRE_GLOW) return true;
  return false;
}

function hurt(z: ZoneState, foe: Foe, dmg: number, by: Unit): void {
  if (isRaider(foe)) {
    hurtRaider(z, foe, dmg);
    if (foe.hp <= 0 && isFighter(by)) by.kills++;
    return;
  }
  const zb = foe;
  zb.hp -= dmg;
  zb.hit = 0.15;
  zb.hidden = false;
  // It knows where the hit came from
  if (zb.state !== 'chase' && by !== zb) startChase(z, zb, by);
  if (zb.hp > 0) return;
  z.zombies = z.zombies.filter((x) => x !== zb);
  z.corpses.push({ x: zb.x, y: zb.y, zombie: true, kind: zb.kind, flip: zb.fx < 0 });
  z.fx.push({ kind: 'blood', x: zb.x, y: zb.y, x2: 0, y2: 0, r: 0, t: 0, life: 0.5 });
  if (zb.kind === 'bloater') burst(z, zb);
  if (zb.kind === 'alpha') alphaDown(z, zb);
  if (isFighter(by)) {
    z.kills++;
    by.kills++;
    if (zb.bash >= 0) z.chokeKills++;
  } else if (by === zb) z.kills++; // a trap got it
}

function bite(z: ZoneState, zb: Shambler, h: Fighter | Raider): void {
  zb.cool = Z.BITE_COOLDOWN;
  zb.fx = h.x - zb.x;
  zb.fy = h.y - zb.y;
  // A crawler nobody had spotted gets a free, hard bite in
  const ambush = zb.hidden;
  zb.hidden = false;
  const dmg = UNDEAD[zb.kind].bite * (ambush ? Z.AMBUSH_MULT * (z.ambush ?? 1) : 1);
  if (ambush && !isRaider(h)) z.log.push(`A crawler lunges out of nowhere at ${h.name}!`);
  sfx(z, 'bite', h);
  if (isRaider(h)) hurtRaider(z, h, dmg);
  else {
    if (!h.bitten && Math.random() < UNDEAD[zb.kind].infect * h.st.infect) {
      h.bitten = true;
      z.log.push(`${h.name} was bitten! It's in the blood. They'll need a Clinic once home.`);
    }
    damageFighter(z, h, dmg);
  }
}

function damageFighter(z: ZoneState, f: Fighter, dmg: number, bullet = false): void {
  f.hp -= Math.max(1, dmg - f.st.armour - (bullet ? f.st.bulletArmour : 0));
  f.hit = 0.15;
  z.fx.push({ kind: 'blood', x: f.x, y: f.y, x2: 0, y2: 0, r: 0, t: 0, life: 0.4 });
  sfx(z, 'hurt', f);
  z.shake = Math.max(z.shake, 0.3);
  hurtCheck(z, f);
}

/** After losing health: their nerve is tested when badly hurt, and at 0 they fall. */
function hurtCheck(z: ZoneState, f: Fighter): void {
  if (f.hp > 0) {
    if (!f.shaken && f.hp <= f.maxHp * Z.PANIC_AT) {
      f.shaken = true;
      nerve(z, f);
    }
    return;
  }
  z.squad = z.squad.filter((x) => x !== f);
  z.selected.delete(f.id);
  z.fallen.push({ name: f.name, skill: f.skill, sid: f.sid });
  // What they carried stays here with them
  for (const slot of SLOTS) {
    const g = slotItem(f.look, slot);
    if (g && g !== 'pistol') z.dropped.push(g);
  }
  z.corpses.push({ x: f.x, y: f.y, zombie: false, skill: f.skill, look: f.look, flip: f.fx < 0 });
  z.log.push(rankOf(f.xp) === 2 ? `${f.name}, one of your veterans, has fallen.` : `${f.name} has fallen.`);
  sfx(z, 'fall', f);
  z.shake = Math.max(z.shake, 0.6);
  if (!z.squad.length && !z.sleepers.length) z.result = 'wiped';
  // Watching a friend go down tests everyone's nerve
  else for (const m of z.squad) nerve(z, m);
}

/**
 * Do they hold, or break and run? Low morale makes it likelier, brave ones never break, and
 * a leader in the squad halves the chance.
 */
function nerve(z: ZoneState, f: Fighter): void {
  if (f.panic > 0 || f.trait === 'brave') return;
  let chance = Math.min(0.45, Math.max(0, (Z.PANIC_MORALE - f.morale) / 100));
  if (z.squad.some((m) => m !== f && m.trait === 'leader')) chance /= 2;
  if (z.squad.some((m) => m !== f && m.sid === z.chief && m.hp > 0)) chance /= 2; // your leader is here, standing
  chance *= z.nerve ?? 1;
  if (Math.random() >= chance) return;
  const exits: P[] = [];
  for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) if (tileAt(z, x, y) === 'E') exits.push({ x, y });
  if (!exits.length) return;
  const here = tileOf(f);
  exits.sort((a, b) => dist(a.x, a.y, here.x, here.y) - dist(b.x, b.y, here.x, here.y));
  const goal = exits[0];
  f.path = findPath(z, here, (x, y) => x === goal.x && y === goal.y, goal, 'survivor') ?? [];
  f.order = null;
  f.panic = Z.PANIC_TIME;
  z.selected.delete(f.id);
  z.log.push(`${f.name} panics and runs!`);
}

function startChase(z: ZoneState, zb: Shambler, f: Unit): void {
  const was = zb.state;
  zb.state = 'chase';
  zb.target = f.id;
  zb.lastSeen = tileOf(f);
  zb.seenAgo = 0;
  zb.repath = 0;
  if (was === 'chase') return;
  sfx(z, 'groan', zb);
  // The ones nearby turn to follow it: the start of a horde
  for (const o of z.zombies) {
    if (o === zb || o.state !== 'idle') continue;
    if (dist(o.x, o.y, zb.x, zb.y) <= Z.FOLLOW_RADIUS) {
      o.state = 'search';
      o.goal = tileOf(zb);
      o.searchLeft = Z.SEARCH_TIME;
      o.path = [];
      o.repath = 0.2 + Math.random() * 0.4;
    }
  }
}

// ---------- Shamblers ----------

function updateShambler(z: ZoneState, zb: Shambler, dt: number): void {
  zb.cool -= dt;
  zb.hit -= dt;
  zb.repath -= dt;
  // Caught in a spike pit: thrashing on the stakes, going nowhere
  if (zb.stuck > 0) {
    zb.stuck -= dt;
    zb.path = [];
    return;
  }
  zb.screamT -= dt;
  zb.flockT -= dt;
  zb.bash = -1;
  const who: Who = zb.kind === 'climber' ? 'climber' : 'zombie';

  // Their alpha just died: they stagger about, lost, for a while
  if (zb.falter > 0) {
    zb.falter -= dt;
    zb.idleT -= dt;
    if (zb.idleT <= 0) {
      zb.idleT = 0.8 + Math.random() * 1.2;
      const p = randomGroundNear(z, tileOf(zb), 1);
      if (p) zb.path = [p];
    }
    follow(z, zb, pace(z, zb, 'idle'), dt, who);
    return;
  }

  // Look for survivors
  let seen: Fighter | Raider | null = null;
  let best = Math.max(1, UNDEAD[zb.kind].sight + (z.night ? Z.NIGHT_SIGHT : 0) + z.sightBonus + (zb.led ? Z.ALPHA_SIGHT : 0) + z.weather.sight);
  for (const f of [...z.squad, ...z.people]) {
    const d = dist(zb.x, zb.y, f.x, f.y);
    if (d <= best && canSee(z, zb.x, zb.y, f.x, f.y)) {
      best = d;
      seen = f;
    }
  }
  if (seen && zb.kind === 'screamer' && zb.screamT <= 0 && zb.windup < 0) zb.windup = Z.SCREAM_WINDUP;
  // Drawing breath: it stands still, then screams at whoever it saw
  if (zb.windup >= 0) {
    zb.windup -= dt;
    if (seen) [zb.fx, zb.fy] = [seen.x - zb.x, seen.y - zb.y];
    if (zb.windup < 0) scream(z, zb, seen ?? zb);
    else return;
  }
  if (seen) startChase(z, zb, seen);
  // An alpha sets every one it leads on whoever it has seen
  if (seen && zb.kind === 'alpha') for (const o of z.zombies) if (o.led && o.state !== 'chase' && o.falter <= 0) startChase(z, o, seen);
  if (!seen && zb.state === 'chase') {
    zb.seenAgo += dt;
    if (zb.seenAgo > Z.FORGET_AFTER) {
      zb.state = 'search';
      zb.goal = zb.lastSeen;
      zb.searchLeft = Z.SEARCH_TIME;
      zb.path = [];
    }
  }

  if (zb.state === 'chase') {
    const f = z.squad.find((x) => x.id === zb.target) ?? z.people.find((x) => x.id === zb.target);
    if (!f) {
      zb.state = 'search';
      zb.goal = zb.lastSeen;
      zb.searchLeft = Z.SEARCH_TIME;
      return;
    }
    if (seen === f) zb.lastSeen = tileOf(f);
    const d = dist(zb.x, zb.y, f.x, f.y);
    if (d <= Z.BITE_REACH && canSee(z, zb.x, zb.y, f.x, f.y)) {
      zb.path = [];
      if (zb.cool <= 0) bite(z, zb, f);
      return;
    }
    if (d < 1.8 && seen === f) {
      zb.path = [];
      stepToward(z, zb, f.x, f.y, pace(z, zb, 'speed'), dt, Z.BITE_REACH * 0.9, who === 'climber');
      return;
    }
    if (zb.repath <= 0 || !zb.path.length) {
      zb.repath = 0.5 + Math.random() * 0.3;
      const goal = seen === f ? tileOf(f) : zb.lastSeen!;
      zb.path = findPath(z, tileOf(zb), (x, y) => x === goal.x && y === goal.y, goal, who) ?? [];
    }
    follow(z, zb, pace(z, zb, 'speed'), dt, who);
  } else if (zb.state === 'search') {
    const goal = zb.goal!;
    const here = tileOf(zb);
    if (here.x === goal.x && here.y === goal.y && !zb.path.length) {
      // Arrived: poke around for a while, then lose interest
      zb.searchLeft -= dt;
      zb.idleT -= dt;
      if (zb.idleT <= 0) {
        zb.idleT = 1.5 + Math.random() * 2;
        const p = randomGroundNear(z, goal, 2);
        if (p) zb.path = findPath(z, here, (x, y) => x === p.x && y === p.y, p, who, 200) ?? [];
      }
      if (zb.searchLeft <= 0) {
        zb.state = 'idle';
        zb.idleT = 2 + Math.random() * 4;
      }
    } else if (!zb.path.length && zb.repath <= 0) {
      zb.repath = 1;
      zb.path = findPath(z, here, (x, y) => x === goal.x && y === goal.y, goal, who) ?? [];
      if (!zb.path.length) zb.goal = here; // can't get there: search where it stands
    }
    follow(z, zb, pace(z, zb, z.rush ? 'speed' : 'search'), dt, who);
    if (!zb.path.length && (here.x !== goal.x || here.y !== goal.y)) zb.searchLeft -= dt;
    // Flocking: one on the move pulls the idle ones near it along
    if (zb.moving && zb.flockT <= 0) {
      zb.flockT = Z.RECRUIT_EVERY;
      for (const o of z.zombies) {
        if (o === zb || o.state !== 'idle' || dist(o.x, o.y, zb.x, zb.y) > Z.FOLLOW_RADIUS) continue;
        o.state = 'search';
        o.goal = goal;
        o.searchLeft = Z.SEARCH_TIME;
        o.path = [];
        o.repath = 0.2 + Math.random() * 0.5;
      }
    }
  } else {
    zb.idleT -= dt;
    if (zb.idleT <= 0) {
      zb.idleT = 3 + Math.random() * 5;
      const p = flockStep(z, zb) ?? randomGroundNear(z, tileOf(zb), 1);
      if (p) zb.path = [p];
    }
    follow(z, zb, pace(z, zb, 'idle'), dt, who);
  }

  // Bashing a door or barricade in the way makes noise (the damage is done in bashPass)
  if (zb.bash >= 0) {
    zb.noiseT -= dt;
    if (zb.noiseT <= 0) {
      zb.noiseT = 2;
      noise(z, zb.x, zb.y, Z.NOISE_BASH, true);
      sfx(z, 'bash', zb);
    }
  }
}

/**
 * Doors and barricades take damage from everyone bashing them at once. A crowd pushes
 * harder than the same number one at a time: each extra one adds to every one's damage.
 */
function bashPass(z: ZoneState, dt: number): void {
  // A wired fence: anything climbing it or pushing on it gets the current through it
  if (z.def.base?.shock) {
    for (const zb of [...z.zombies]) {
      const on = z.tiles[idx(z, Math.floor(zb.x), Math.floor(zb.y))] === 'f' || (zb.bash >= 0 && z.tiles[zb.bash] === 'f');
      if (!on) continue;
      zb.hp -= POWER.SHOCK * dt;
      if (!z.told.has('shock')) {
        z.told.add('shock');
        z.log.push('One of them grabs the wired fence and jerks like a puppet. The lights dim with every jolt.');
        sfx(z, 'burst', zb);
      }
      if (zb.hp <= 0) hurt(z, zb, 0, zb);
    }
  }
  const at = new Map<number, Shambler[]>();
  for (const zb of z.zombies) if (zb.bash >= 0) at.set(zb.bash, [...(at.get(zb.bash) ?? []), zb]);
  for (const [i, list] of at) {
    const n = list.length;
    const dmg = list.reduce((a, zb) => a + UNDEAD[zb.kind].bash, 0) * (1 + Z.PUSH_BONUS * (n - 1)) * dt;
    const left = (z.hp.get(i) ?? 0) - dmg;
    z.hp.set(i, left);
    const what = z.tiles[i] === 'B' ? 'barricade' : z.tiles[i] === 'f' ? 'fence' : 'door';
    if (n >= 3 && !z.pushWarned.has(i)) {
      z.pushWarned.add(i);
      z.log.push(`${n} of them are pushing on the ${what}. It won't hold long!`);
    } else if (list.some((zb) => zb.kind === 'brute') && !z.pushWarned.has(-i - 1)) {
      z.pushWarned.add(-i - 1);
      z.log.push(`A brute is smashing the ${what}!`);
    }
    if (left <= 0) {
      const was = z.tiles[i];
      z.tiles[i] = was === '+' ? '-' : was === 'f' ? ',' : z.under[i];
      z.hp.delete(i);
      z.log.push(was === '+' ? 'The undead broke a door down!' : was === 'f' ? 'They\'ve pushed a stretch of the fence down!' : 'A barricade gave way!');
      sfx(z, 'break', { x: i % z.w, y: Math.floor(i / z.w) });
      z.shake = Math.max(z.shake, 0.5);
      z.fx.push({ kind: 'splinters', x: (i % z.w) + 0.5, y: Math.floor(i / z.w) + 0.5, x2: 0, y2: 0, r: 0, t: 0, life: 0.7 });
    }
  }
}

// ---------- The newer kinds ----------

/** Crawlers stay hidden until someone gets close enough to see them. Scouts spot them sooner. */
function spotPass(z: ZoneState): void {
  for (const zb of z.zombies) {
    if (!zb.hidden) continue;
    if (z.dog && z.squad.some((f) => dist(f.x, f.y, zb.x, zb.y) <= 9)) {
      zb.hidden = false;
      if (!z.told.has('crawler-dog')) {
        z.told.add('crawler-dog');
        z.told.add('crawler');
        z.log.push(`${z.dog} goes rigid and barks at a patch of dark: a crawler, low on the ground, right where it's pointing.`);
      }
      continue;
    }
    for (const f of z.squad) {
      const r = Z.CRAWLER_SPOT + (f.skill === 'scout' ? 1.5 : 0);
      // Someone who hears the Hum hears what the Hollows hear: a crawler further off, through walls
      if (f.hears && dist(f.x, f.y, zb.x, zb.y) <= r + Z.CRAWLER_HEAR) {
        zb.hidden = false;
        if (!z.told.has('crawler-hum')) {
          z.told.add('crawler-hum');
          z.told.add('crawler');
          z.log.push(`${f.name} goes still. "There's one down low, over there. I can hear it." A crawler, right where they said.`);
        }
        break;
      }
      if (dist(f.x, f.y, zb.x, zb.y) > r || !canSee(z, f.x, f.y, zb.x, zb.y)) continue;
      zb.hidden = false;
      if (!z.told.has('crawler')) {
        z.told.add('crawler');
        z.log.push(`${f.name} spots something low in the rubble: a crawler! You only see them up close. Scouts spot them sooner.`);
      }
      break;
    }
  }
}

/** Who is near an alpha (they move faster and see further), and the first time you see one. */
function leadPass(z: ZoneState): void {
  const alphas = z.zombies.filter((zb) => zb.kind === 'alpha');
  for (const zb of z.zombies) zb.led = zb.kind !== 'alpha' && alphas.some((a) => dist(a.x, a.y, zb.x, zb.y) <= Z.ALPHA_RADIUS);
  if (!alphas.length || z.told.has('alpha')) return;
  if (alphas.some((a) => z.squad.some((f) => dist(f.x, f.y, a.x, a.y) <= 7 && canSee(z, f.x, f.y, a.x, a.y)))) {
    z.told.add('alpha');
    z.log.push('An alpha leads the Hollows here. Near it they are faster, sharper and hunt together. Kill it and they fall apart.');
  }
}

/** The alpha is dead: the ones it led stand lost for a while. */
function alphaDown(z: ZoneState, a: Shambler): void {
  for (const o of z.zombies) {
    if (dist(o.x, o.y, a.x, a.y) > Z.ALPHA_RADIUS + 2) continue;
    o.falter = Z.FALTER_TIME;
    o.state = 'idle';
    o.target = null;
    o.path = [];
    o.windup = -1;
  }
  z.log.push('The alpha is down! The Hollows it led stagger about, lost.');
  sfx(z, 'scream', a);
  z.shake = Math.max(z.shake, 0.5);
}

/** A bloater dies: it bursts, and the gas hangs there a while. */
function burst(z: ZoneState, zb: Shambler): void {
  z.gas.push({ x: zb.x, y: zb.y, t: Z.GAS_TIME });
  sfx(z, 'burst', zb);
  z.shake = Math.max(z.shake, 0.45);
  z.fx.push({ kind: 'pop', x: zb.x, y: zb.y, x2: 0, y2: 0, r: Z.GAS_RADIUS, t: 0, life: 0.5 });
  if (z.told.has('gas')) z.log.push('A bloater bursts!');
  else {
    z.told.add('gas');
    z.log.push('The bloater bursts into a cloud of gas! Stay out of it. Better to shoot bloaters from a distance.');
  }
}

// ---------- Fire (step 12d) ----------

/** Rain or a storm: no fire catches, and the ones burning go out sooner. */
const wet = (z: ZoneState) => z.weather.kind === 'rain' || z.weather.kind === 'storm';

/** Can fire catch this tile? Barricades, fences, trees, a nest, and the wooden buildings at your base. */
function flammable(z: ZoneState, i: number): boolean {
  const t = z.tiles[i];
  return t === 'B' || t === 'f' || t === 'T' || t === 'N' || (t === 'H' && z.wooden.has(i));
}

/** How long a tile burns once it catches. */
function burnTime(z: ZoneState, i: number): number {
  const t = z.tiles[i];
  return t === 'N' ? Z.FIRE_NEST : t === 'B' ? Z.FIRE_BARRICADE : t === 'f' || t === 'T' ? Z.FIRE_WOOD : t === 'H' ? Z.FIRE_HOUSE : Z.FIRE_GROUND;
}

/** Sets a tile burning (open ground, or something that burns). */
export function ignite(z: ZoneState, i: number, secs = burnTime(z, i)): void {
  if (i < 0 || i >= z.tiles.length) return;
  const t = z.tiles[i];
  if (!GROUND.has(t) && !flammable(z, i)) return;
  z.fires.set(i, Math.max(z.fires.get(i) ?? 0, secs));
  if (t === 'H' && !z.told.has('house-fire')) {
    z.told.add('house-fire');
    z.log.push('One of the wooden buildings has caught fire! It will burn to the ground.');
  }
}

/** Someone with a torch sets a fire. A nest going up is heard by every Hollow in the place. */
function light(z: ZoneState, i: number, by: Fighter): void {
  const t = z.tiles[i];
  const x = (i % z.w) + 0.5;
  const y = Math.floor(i / z.w) + 0.5;
  ignite(z, i);
  sfx(z, 'burst', { x, y });
  z.fx.push({ kind: 'flare', x, y, x2: 0, y2: 0, r: 1, t: 0, life: 0.6 });
  if (t === 'N') {
    z.nestBurned = true;
    z.shake = Math.max(z.shake, 0.5);
    z.log.push(`${by.name} sets the nest alight! It goes up with a roar, and every Hollow in here heard it.`);
    noise(z, x, y, Z.NEST_NOISE);
  } else if (t === 'B') z.log.push('The barricade is burning. Anything pushing on it burns too.');
  else if (!z.told.has('fire')) {
    z.told.add('fire');
    z.log.push('A fire is burning. The Hollows go round it if they can; any that walk into it burn. So do your people.');
  }
}

/** A tile has burned out: what was there is gone. */
function burnOut(z: ZoneState, i: number): void {
  const t = z.tiles[i];
  if (!flammable(z, i)) return;
  z.burnt.set(i, t);
  if (t === 'B') {
    z.tiles[i] = z.under[i] === 'B' ? ',' : z.under[i];
    z.hp.delete(i);
  } else if (t === 'f') z.tiles[i] = z.under[i] = ',';
  else if (t === 'T') z.tiles[i] = z.under[i] = '"';
  else if (t === 'N') z.tiles[i] = GROUND.has(z.under[i]) ? z.under[i] : ',';
  // a wooden building ('H') stays standing as a burnt-out shell until the fight is over
}

/** Charges burn down their fuses and go off: everything close is caught, walls are blown open. */
function bombPass(z: ZoneState, dt: number): void {
  for (const b of [...z.bombs]) {
    b.t -= dt;
    if (b.t > 0) continue;
    z.bombs.splice(z.bombs.indexOf(b), 1);
    z.shake = Math.max(z.shake, 1.2);
    sfx(z, 'burst', b);
    z.fx.push({ kind: 'flare', x: b.x, y: b.y, x2: 0, y2: 0, r: Z.CHARGE_R, t: 0, life: 0.9 });
    noise(z, b.x, b.y, Z.CHARGE_NOISE);
    const near = (u: { x: number; y: number }) => Math.hypot(u.x - b.x, u.y - b.y);
    const dmg = (d: number) => Math.round(Z.CHARGE_DMG * (1 - (d / Z.CHARGE_R) * 0.7));
    let killed = 0;
    for (const zb of [...z.zombies]) {
      const d = near(zb);
      if (d > Z.CHARGE_R) continue;
      hurt(z, zb, dmg(d), z.squad[0] ?? zb);
      if (!z.zombies.includes(zb)) killed++;
    }
    for (const p of [...z.people]) {
      const d = near(p);
      if (d <= Z.CHARGE_R && z.squad[0]) hurt(z, p, dmg(d), z.squad[0]);
    }
    for (const f of [...z.squad]) {
      const d = near(f);
      if (d <= Z.CHARGE_R) damageFighter(z, f, Math.round(dmg(d) * 0.6));
    }
    // Walls blown open (not at your own base: you'd only blow your own walls in)
    let walls = 0;
    if (!z.base) {
      for (let y = Math.floor(b.y - Z.CHARGE_WALL); y <= b.y + Z.CHARGE_WALL; y++)
        for (let x = Math.floor(b.x - Z.CHARGE_WALL); x <= b.x + Z.CHARGE_WALL; x++) {
          if (!inside(z, x, y) || Math.hypot(x + 0.5 - b.x, y + 0.5 - b.y) > Z.CHARGE_WALL) continue;
          const i = idx(z, x, y);
          if (z.tiles[i] !== '#' || x === 0 || y === 0 || x === z.w - 1 || y === z.h - 1) continue;
          z.tiles[i] = z.under[i] = '_';
          walls++;
        }
    }
    z.log.push(`💥 The charge goes off${killed ? `: ${killed} Hollow${killed > 1 ? 's' : ''} torn apart` : ''}${walls ? ', and the wall is blown open' : ''}. Everything for streets around heard that.`);
  }
}

/** The fires burn down, spread to the wooden things touching them, and burn whoever is in them. */
function firePass(z: ZoneState, dt: number): void {
  const rain = wet(z);
  for (const [i, left] of [...z.fires]) {
    const rest = left - dt * (rain ? Z.FIRE_RAIN : 1);
    if (rest <= 0) {
      z.fires.delete(i);
      burnOut(z, i);
      continue;
    }
    z.fires.set(i, rest);
    const x = i % z.w;
    const y = Math.floor(i / z.w);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!inside(z, x + dx, y + dy)) continue;
      const j = idx(z, x + dx, y + dy);
      if (z.fires.has(j) || !flammable(z, j) || z.burnt.has(j)) continue;
      if (Math.random() < Z.FIRE_SPREAD * dt * (rain ? 0.5 : 1)) ignite(z, j);
    }
  }
  const hot = (u: { x: number; y: number }) => z.fires.has(idx(z, Math.floor(u.x), Math.floor(u.y)));
  for (const zb of [...z.zombies]) {
    if (hot(zb) || (zb.bash >= 0 && z.fires.has(zb.bash))) {
      if (zb.burn <= 0 && !z.told.has('burning')) {
        z.told.add('burning');
        z.log.push(zb.kind === 'brute' ? 'A brute is burning! Fire is the thing for brutes.' : 'One of them walks into the flames and catches fire.');
      }
      zb.burn = Z.FIRE_AFTER;
    }
    if (zb.burn <= 0) continue;
    zb.burn -= dt;
    zb.hp -= Z.FIRE_DPS * (zb.kind === 'brute' ? Z.FIRE_BRUTE : 1) * dt;
    zb.hidden = false;
    if (zb.hp <= 0) hurt(z, zb, 0, zb);
  }
  for (const f of [...z.squad]) {
    if (!hot(f)) continue;
    f.hp -= Z.FIRE_DPS * dt;
    if (Math.random() < dt * 2) f.hit = 0.1;
    if (!z.told.has(`burn${f.id}`)) {
      z.told.add(`burn${f.id}`);
      z.log.push(`${f.name} is in the fire!`);
    }
    // Unless you told them to run somewhere, they get out of it first
    if (f.order?.kind !== 'move' && f.panic <= 0) {
      const here = tileOf(f);
      const p = findPath(z, here, (x, y) => isGround(z, x, y) && !z.fires.has(idx(z, x, y)), here, 'survivor', 300);
      if (p?.length) {
        f.path = p;
        f.order = { kind: 'move', x: p[p.length - 1].x, y: p[p.length - 1].y };
      }
    }
    hurtCheck(z, f);
  }
  for (const r of [...z.people]) if (z.people.includes(r) && hot(r)) hurtRaider(z, r, Z.FIRE_DPS * dt);
}

/** The gas hurts anyone breathing it. Your people step out of it on their own if they have no orders. */
function gasPass(z: ZoneState, dt: number): void {
  for (const g of z.gas) g.t -= dt;
  z.gas = z.gas.filter((g) => g.t > 0);
  if (!z.gas.length) return;
  const gassed = (x: number, y: number, pad = 0) => z.gas.some((g) => dist(x, y, g.x, g.y) <= Z.GAS_RADIUS + pad);
  for (const f of [...z.squad]) {
    if (!gassed(f.x, f.y) || f.st.gas <= 0) continue;
    f.hp -= Z.GAS_DPS * f.st.gas * dt;
    if (Math.random() < dt * 2) f.hit = 0.1;
    // Unless you told them to run somewhere, they get out of it first
    if (f.order?.kind !== 'move' && f.panic <= 0) {
      const here = tileOf(f);
      const p = findPath(z, here, (x, y) => isGround(z, x, y) && !gassed(x + 0.5, y + 0.5, 0.4), here, 'survivor', 400);
      if (p?.length) {
        f.path = p;
        f.order = { kind: 'move', x: p[p.length - 1].x, y: p[p.length - 1].y };
      }
    }
    if (!z.told.has(`gas${f.id}`)) {
      z.told.add(`gas${f.id}`);
      z.log.push(`${f.name} is choking in the gas!`);
    }
    hurtCheck(z, f);
  }
  for (const r of [...z.people]) if (z.people.includes(r) && gassed(r.x, r.y)) hurtRaider(z, r, Z.GAS_DPS * dt);
}

/** Idle undead drift toward the others close by, so they gather in clumps. */
function flockStep(z: ZoneState, zb: Shambler): P | null {
  if (Math.random() < 0.4) return null;
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const o of z.zombies) {
    if (o === zb || o.state === 'chase') continue;
    const d = dist(o.x, o.y, zb.x, zb.y);
    if (d > Z.FLOCK_RADIUS || d < 1.3) continue;
    sx += o.x;
    sy += o.y;
    n++;
  }
  if (!n) return null;
  const here = tileOf(zb);
  const step = { x: here.x + Math.sign(Math.round(sx / n - zb.x)), y: here.y + Math.sign(Math.round(sy / n - zb.y)) };
  if (step.x === here.x && step.y === here.y) return null;
  return isGround(z, step.x, step.y) && isGround(z, step.x, here.y) && isGround(z, here.x, step.y) ? step : null;
}

/** A screamer has seen someone: it shrieks, and every undead in earshot comes for them. */
function scream(z: ZoneState, zb: Shambler, f: Unit): void {
  zb.screamT = Z.SCREAM_COOLDOWN;
  z.fx.push({ kind: 'scream', x: zb.x, y: zb.y, x2: zb.x, y2: zb.y, r: Z.SCREAM_RADIUS, t: 0, life: 1.4 });
  sfx(z, 'scream', zb);
  const goal = tileOf(f);
  for (const o of z.zombies) {
    if (o === zb || o.state === 'chase' || dist(o.x, o.y, zb.x, zb.y) > Z.SCREAM_RADIUS) continue;
    o.state = 'search';
    o.goal = goal;
    o.searchLeft = Z.SEARCH_TIME * 1.5;
    o.path = [];
    o.repath = Math.random() * 0.4;
  }
  for (const p of z.people) if (p.state === 'guard' && dist(p.x, p.y, zb.x, zb.y) <= Z.SCREAM_RADIUS * 0.6) alertPeople(z, p);
  z.log.push('A screamer shrieks! Every Hollow nearby is coming. Kill screamers first, and quietly.');
}

function randomGroundNear(z: ZoneState, c: P, r: number): P | null {
  for (let k = 0; k < 8; k++) {
    const x = c.x + Math.round((Math.random() * 2 - 1) * r);
    const y = c.y + Math.round((Math.random() * 2 - 1) * r);
    if ((x !== c.x || y !== c.y) && isGround(z, x, y)) return { x, y };
  }
  return null;
}

// ---------- Survivors ----------

const adjacent = (a: P, b: P) => Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1 && (a.x !== b.x || a.y !== b.y);

function updateFighter(z: ZoneState, f: Fighter, dt: number): void {
  f.cool -= dt;
  f.hit -= dt;
  f.repath -= dt;
  // Panicking: running for the way out, deaf to orders
  if (f.panic > 0) {
    f.panic -= dt;
    f.order = null;
    follow(z, f, Z.SURVIVOR_SPEED * f.st.speed * 1.15, dt, 'survivor');
    if (f.panic <= 0) {
      f.path = [];
      z.log.push(`${f.name} gets a grip again.`);
    }
    return;
  }
  if (f.st.heals) patchUp(z, f, dt);
  const o = f.order;

  // A move order is a run: no stopping to fight (that's how you fall back), but they still
  // swing at anything that gets in reach on the way
  if (o?.kind === 'move') {
    if (f.cool <= 0) {
      const zb = nearest(z, f, (q) => canMelee(z, f, q));
      if (zb) strike(z, f, zb);
    }
    follow(z, f, Z.SURVIVOR_SPEED * f.st.speed, dt, 'survivor');
    if (!f.path.length) f.order = null;
    return;
  }

  // Fight whatever is in reach: the chosen target first
  const target = o?.kind === 'attack' ? foeById(z, o.id) : undefined;
  if (o?.kind === 'attack' && !target) f.order = null;
  const inReach = target && canMelee(z, f, target) ? target : nearest(z, f, (zb) => canMelee(z, f, zb));
  if (inReach) {
    f.path = [];
    if (f.cool <= 0) strike(z, f, inReach);
    return;
  }
  const shotAt = target && canShoot(z, f, target) ? target : !f.order ? nearest(z, f, (zb) => canShoot(z, f, zb)) : undefined;
  if (shotAt) {
    f.path = [];
    if (f.cool <= 0) shoot(z, f, shotAt);
    return;
  }
  if (!f.order) return;

  if (f.order.kind === 'attack' && target) {
    if (dist(f.x, f.y, target.x, target.y) < 1.8 && canSee(z, f.x, f.y, target.x, target.y)) {
      f.path = [];
      stepToward(z, f, target.x, target.y, Z.SURVIVOR_SPEED * f.st.speed, dt, Z.MELEE_REACH * 0.8);
      return;
    }
    if (f.repath <= 0 || !f.path.length) {
      f.repath = 0.4;
      const goal = tileOf(target);
      f.path = findPath(z, tileOf(f), (x, y) => adjacent({ x, y }, goal) || (x === goal.x && y === goal.y), goal, 'survivor') ?? [];
    }
    follow(z, f, Z.SURVIVOR_SPEED * f.st.speed, dt, 'survivor');
    return;
  }

  // Using something: walk next to it, then do it
  const spot = { x: f.order.x, y: f.order.y };
  const here = tileOf(f);
  if (!adjacent(here, spot) || f.path.length) {
    if (!f.path.length) {
      const p = findPath(z, here, (x, y) => adjacent({ x, y }, spot) && isGround(z, x, y), spot, 'survivor');
      if (!p) {
        z.log.push(`${f.name} can't get there.`);
        f.order = null;
        return;
      }
      f.path = p;
      if (!p.length) return;
    }
    follow(z, f, Z.SURVIVOR_SPEED * f.st.speed, dt, 'survivor');
    return;
  }
  f.fx = spot.x + 0.5 - f.x;
  f.fy = spot.y + 0.5 - f.y;
  useThing(z, f, f.order, dt);
}

/**
 * A medic patches up the most hurt squad mate within reach (or themselves), a point of
 * health every few seconds, as long as nothing is in their face.
 */
function patchUp(z: ZoneState, f: Fighter, dt: number): void {
  f.healT -= dt;
  if (f.healT > 0) return;
  if (nearest(z, f, (q) => dist(f.x, f.y, q.x, q.y) < 2.2)) {
    f.healT = 0.5;
    return;
  }
  const hurt = z.squad
    .filter((m) => m.hp < m.maxHp && dist(f.x, f.y, m.x, m.y) <= Z.HEAL_REACH)
    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  if (!hurt) {
    f.healT = 0.5;
    return;
  }
  f.healT = Z.HEAL_EVERY / f.st.healRate;
  hurt.hp = Math.min(hurt.maxHp, hurt.hp + 1);
  z.fx.push({ kind: 'heal', x: hurt.x, y: hurt.y, x2: 0, y2: 0, r: 0, t: 0, life: 0.8 });
  sfx(z, 'heal', hurt);
}

function useThing(z: ZoneState, f: Fighter, o: Order, dt: number): void {
  const i = idx(z, o.x, o.y);
  const t = z.tiles[i];
  if (o.kind === 'door') {
    sfx(z, 'door', o);
    if (t === '+') z.tiles[i] = '/';
    else if (t === '/') {
      if (occupied(z, o.x, o.y)) {
        z.log.push('Something is in the doorway.');
      } else z.tiles[i] = '+';
    } else if (t === '-') z.log.push('That door is broken. It won\'t close.');
    f.order = null;
  } else if (o.kind === 'alarm') {
    z.alarm = { x: o.x + 0.5, y: o.y + 0.5, t: Z.ALARM_TIME, pulse: 0 };
    z.log.push('Car alarm! Every shambler nearby is heading for it.');
    f.order = null;
  } else if (o.kind === 'search') {
    const loot = z.loot.get(i);
    if (loot === null || loot === undefined) {
      f.order = null;
      return;
    }
    const gear = z.gearAt.get(i) ?? [];
    f.work += dt;
    if (f.work < Z.LOOT_TIME * f.st.searchTime) return;
    const got = Object.entries(loot).filter(([, n]) => n).map(([r, n]) => [r, Math.round(n! * f.st.loot)] as const);
    for (const [r, n] of got) z.found[r as ResourceId] += n!;
    z.loot.set(i, null);
    z.gearAt.delete(i);
    z.foundGear.push(...gear);
    const things = [...got.map(([r, n]) => `${n} ${r}`), ...gear.map((g) => `${GEAR[g].icon} a ${GEAR[g].name.toLowerCase()}`)];
    z.log.push(things.length ? `${f.name} found ${things.join(' and ')}.` : `${f.name} found nothing. Picked clean.`);
    sfx(z, 'search', f);
    if (i === z.dropBox) {
      z.leftover = [];
      z.dropBox = -1;
      z.log.push('That was what the fallen left behind.');
    }
    // Sometimes there's a note in there too. The last full container always has one left here.
    const full = [...z.loot.values()].filter((v) => v !== null).length;
    if (z.notesLeft.length && (Math.random() < 0.35 || full < z.notesLeft.length + 1)) {
      const id = z.notesLeft.shift()!;
      z.notesFound.push(id);
      z.log.push(`${f.name} found a note: "${noteById(id)?.title ?? 'a note'}". Read it in the Journal once you're home.`);
    }
    f.order = null;
    f.work = 0;
  } else if (o.kind === 'barricade') {
    if (!GROUND.has(t) || t === 'E') {
      f.order = null;
      return;
    }
    if (occupied(z, o.x, o.y)) return; // wait for it to clear
    if (!o.started) {
      if (z.materials < Z.BARRICADE_COST) {
        z.log.push('Not enough materials for a barricade.');
        f.order = null;
        return;
      }
      z.materials -= Z.BARRICADE_COST;
      o.started = true;
    }
    f.work += dt * (f.skill === 'builder' ? 2 : 1);
    if (f.work < Z.BARRICADE_TIME) return;
    z.tiles[i] = 'B';
    z.hp.set(i, Z.BARRICADE_HP);
    sfx(z, 'bash', o);
    f.order = null;
    f.work = 0;
  } else if (o.kind === 'charge') {
    if (z.charges <= 0) {
      f.order = null;
      return;
    }
    f.work += dt;
    if (f.work < Z.CHARGE_SET) return;
    z.charges--;
    z.bombs.push({ x: o.x + 0.5, y: o.y + 0.5, t: Z.CHARGE_FUSE });
    z.log.push(`${f.name} sets a charge and lights the fuse. Get clear!`);
    f.order = null;
    f.work = 0;
} else if (o.kind === 'fire') {
    if (wet(z)) {
      z.log.push('Everything is soaked. A fire won\'t catch in this rain.');
      f.order = null;
      return;
    }
    if (z.fires.has(i) || !(GROUND.has(t) || flammable(z, i)) || t === 'E') {
      f.order = null;
      return;
    }
    if (!o.started) {
      if (z.wood < (z.fireCost ?? Z.FIRE_COST)) {
        z.log.push('Not enough wood to light a fire.');
        f.order = null;
        return;
      }
      z.wood -= z.fireCost ?? Z.FIRE_COST;
      o.started = true;
    }
    f.work += dt;
    if (f.work < Z.FIRE_LIGHT) return;
    light(z, i, f);
    f.order = null;
    f.work = 0;
  }
}

const foeById = (z: ZoneState, id: number | undefined): Foe | undefined =>
  z.zombies.find((x) => x.id === id) ?? z.people.find((x) => x.id === id);

function nearest(z: ZoneState, f: Fighter, ok: (zb: Foe) => boolean): Foe | undefined {
  let best: Foe | undefined;
  let bd = Infinity;
  for (const zb of [...z.zombies, ...z.people]) {
    if (!isRaider(zb) && zb.hidden) continue;
    const d = dist(f.x, f.y, zb.x, zb.y);
    if (d < bd && ok(zb)) [best, bd] = [zb, d];
  }
  return best;
}

// ---------- Faction people ----------

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Things solid enough to hide behind. */
const COVER = new Set(['#', 'f', 'T', 'b', 'c', 'a', 'L', 'S', 'B', '+', 'H', 'h', 'R']);

/** True when u stands next to something solid on the side facing `from`: shots at them often miss. */
export function inCover(z: ZoneState, u: { x: number; y: number }, from: { x: number; y: number }): boolean {
  const tx = Math.floor(u.x);
  const ty = Math.floor(u.y);
  const len = dist(u.x, u.y, from.x, from.y) || 1;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || !COVER.has(tileAt(z, tx + dx, ty + dy))) continue;
      if ((dx * (from.x - u.x) + dy * (from.y - u.y)) / len > 0.5) return true;
    }
  }
  return false;
}

/** A free tile close by, next to something solid, from which they can still shoot the enemy. */
function findCover(z: ZoneState, r: Raider, enemy: Unit): P | null {
  let best: P | null = null;
  let bd = Infinity;
  const c = tileOf(r);
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const x = c.x + dx;
      const y = c.y + dy;
      if (!isGround(z, x, y) || tileAt(z, x, y) === 'E') continue;
      const p = { x: x + 0.5, y: y + 0.5 };
      const de = dist(p.x, p.y, enemy.x, enemy.y);
      if (de < 2.5 || de > Z.RAIDER_SHOT_RANGE) continue;
      if (!inCover(z, p, enemy) || !canSee(z, p.x, p.y, enemy.x, enemy.y)) continue;
      if (z.people.some((o) => o !== r && o.cover?.x === x && o.cover?.y === y)) continue;
      const d = dist(r.x, r.y, p.x, p.y);
      if (d < bd) [best, bd] = [{ x, y }, d];
    }
  }
  return best;
}

/** One of them saw or heard you: everyone in the group within earshot joins the fight. */
function alertPeople(z: ZoneState, r: Raider): void {
  for (const o of z.people) {
    if (o.state === 'guard' && dist(o.x, o.y, r.x, r.y) <= Z.ALERT_RADIUS) {
      o.state = 'fight';
      o.repath = Math.random() * 0.6;
    }
  }
  if (r.state === 'guard') r.state = 'fight';
  if (!z.peopleAlerted) {
    z.peopleAlerted = true;
    z.log.push(`${cap(z.factionName)} know you're here! Stay behind cover.`);
  }
}

/** In a zone people hold, gunfire draws Hollows in from the road. */
function gunfire(z: ZoneState): void {
  z.gunfire++;
  const { every, size } = z.horde;
  if (!every || z.gunfire % every) return;
  const edge: P[] = [];
  for (let y = 0; y < z.h; y++) for (const x of [z.w - 1, z.w - 2]) if (isGround(z, x, y) && !occupied(z, x, y)) edge.push({ x, y });
  const loud = [...z.squad, ...z.people].reduce<Unit | null>((a, u) => (!a || u.x > a.x ? u : a), null);
  for (let i = 0; i < size && edge.length && z.drawn < z.street; i++) {
    z.drawn++;
    const p = edge.splice(Math.floor(Math.random() * edge.length), 1)[0];
    const zb = makeShambler(z, p, rollKind(z.mix));
    zb.state = 'search';
    zb.goal = loud ? tileOf(loud) : { x: Math.floor(z.w / 2), y: p.y };
    zb.searchLeft = Z.SEARCH_TIME;
    z.zombies.push(zb);
  }
  if (z.gunfire === every) z.log.push(z.faction ? 'The gunfire is drawing Hollows in from the road.' : 'Your gunfire is drawing more Hollows in from the streets.');
}

function hurtRaider(z: ZoneState, r: Raider, dmg: number): void {
  r.hp -= dmg;
  r.hit = 0.15;
  if (r.state === 'guard') alertPeople(z, r);
  if (r.hp > 0) {
    if (r.hp <= Z.RAIDER_FLEE_HP) flee(z, r);
    else r.cover = null; // hit where they stand: find somewhere better
    return;
  }
  z.people = z.people.filter((x) => x !== r);
  z.peopleAmmoLost += Math.max(0, r.ammo);
  z.corpses.push({ x: r.x, y: r.y, zombie: false, skill: 'scout', look: r.look, flip: r.fx < 0 });
  z.fx.push({ kind: 'blood', x: r.x, y: r.y, x2: 0, y2: 0, r: 0, t: 0, life: 0.5 });
  z.peopleKilled++;
  // Half of them down: the rest break and run
  if (z.peopleKilled * 2 >= z.peopleStart) for (const o of [...z.people]) flee(z, o);
}

/** Runs for the far side of the map, away from the squad. Cornered, they fight on. */
function flee(z: ZoneState, r: Raider): void {
  if (r.state === 'flee') return;
  const here = tileOf(r);
  const path = findPath(z, here, (x, y) => x >= z.w - 1 && isGround(z, x, y), { x: z.w - 1, y: here.y }, 'survivor', 3000);
  if (!path) return;
  r.state = 'flee';
  r.path = path;
  r.cover = null;
  z.log.push(`One of ${z.factionName} runs for it.`);
}

/** A hit on a survivor or a Hollow from one of them. */
function hitUnit(z: ZoneState, t: Unit, dmg: number, by: Raider, bullet = false): void {
  if (isFighter(t)) damageFighter(z, t, dmg, bullet);
  else if (!isRaider(t)) hurt(z, t as Shambler, dmg, by);
}

function personShoot(z: ZoneState, r: Raider, t: Unit): void {
  r.cool = Z.RAIDER_SHOT_COOLDOWN * (0.8 + Math.random() * 0.4);
  r.ammo--;
  z.peopleShots++;
  r.act = 0;
  r.actKind = 'shot';
  const hit = Math.random() < (inCover(z, t, r) ? Z.COVER_HIT : Z.RAIDER_HIT);
  const miss = hit ? 0 : 0.6;
  z.fx.push({ kind: 'shot', x: r.x, y: r.y, x2: t.x + miss, y2: t.y - miss, r: 0, t: 0, life: 0.12 });
  z.fx.push({ kind: 'smoke', x: r.x + Math.sign(t.x - r.x) * 0.4, y: r.y, x2: 0, y2: 0, r: 0, t: 0, life: 0.9 });
  sfx(z, 'shot', r);
  noise(z, r.x, r.y, Z.NOISE_SHOT);
  gunfire(z);
  if (hit) hitUnit(z, t, Z.RAIDER_SHOT_DMG, r, true);
}

function personStrike(z: ZoneState, r: Raider, t: Unit): void {
  r.cool = 1;
  r.act = 0;
  r.actKind = 'melee';
  z.fx.push({ kind: 'slash', x: t.x, y: t.y, x2: r.x, y2: r.y, r: 0, t: 0, life: 0.25 });
  noise(z, r.x, r.y, Z.NOISE_MELEE);
  hitUnit(z, t, Z.RAIDER_MELEE_DMG, r);
}

function updatePerson(z: ZoneState, r: Raider, dt: number): void {
  r.cool -= dt;
  r.hit -= dt;
  r.repath -= dt;
  r.act += dt;
  if (r.state === 'flee') {
    follow(z, r, Z.RAIDER_SPEED * 1.15, dt, 'survivor');
    if (r.path.length) return;
    if (Math.floor(r.x) >= z.w - 1) {
      z.people = z.people.filter((x) => x !== r);
      z.peopleFled++;
    } else r.state = 'fight'; // couldn't get away
    return;
  }
  // What they can see: survivors, and Hollows coming for them
  let enemy: Fighter | null = null;
  let ed = Math.max(2, (z.night ? Z.NIGHT_PEOPLE_SIGHT : Z.RAIDER_SIGHT) + z.weather.sight);
  for (const f of z.squad) {
    const d = dist(r.x, r.y, f.x, f.y);
    if (d <= ed && canSee(z, r.x, r.y, f.x, f.y)) [enemy, ed] = [f, d];
  }
  let hollow: Shambler | null = null;
  let hd = 4;
  for (const zb of z.zombies) {
    const d = dist(r.x, r.y, zb.x, zb.y);
    if (d <= hd && (zb.target === r.id || d < 2) && canSee(z, r.x, r.y, zb.x, zb.y)) [hollow, hd] = [zb, d];
  }
  if (enemy && r.state === 'guard') alertPeople(z, r);
  if (r.state === 'guard' && !hollow) {
    // Standing watch, looking around now and then
    r.idleT -= dt;
    if (r.idleT <= 0) {
      r.idleT = 2 + Math.random() * 3;
      r.fx = Math.random() - 0.5;
      r.fy = Math.random() - 0.5;
    }
    return;
  }
  // The closest danger first: a Hollow at arm's length beats a survivor across the room
  const threat: Unit | null = hollow && (!enemy || hd < 2 || hd < ed) ? hollow : enemy;
  if (!threat) {
    // Lost sight of them: creep toward the nearest survivor a few steps at a time
    const f = z.squad.reduce<Fighter | null>((a, b) => (!a || dist(r.x, r.y, b.x, b.y) < dist(r.x, r.y, a.x, a.y) ? b : a), null);
    if (!f) return;
    r.cover = null;
    if (r.repath <= 0 || !r.path.length) {
      r.repath = 1 + Math.random();
      const g = tileOf(f);
      r.path = (findPath(z, tileOf(r), (x, y) => adjacent({ x, y }, g), g, 'survivor') ?? []).slice(0, 4);
    }
    follow(z, r, Z.RAIDER_SPEED * 0.8, dt, 'survivor');
    return;
  }
  r.fx = threat.x - r.x;
  r.fy = threat.y - r.y;
  const d = dist(r.x, r.y, threat.x, threat.y);
  if (d <= Z.MELEE_REACH) {
    r.path = [];
    if (r.cool <= 0) personStrike(z, r, threat);
    return;
  }
  if (r.ammo > 0 && d <= Z.RAIDER_SHOT_RANGE) {
    // Shoot whenever ready, and get behind something between shots
    if (r.cool <= 0 && canSee(z, r.x, r.y, threat.x, threat.y)) {
      personShoot(z, r, threat);
      return;
    }
    if (threat === enemy && !inCover(z, r, threat)) {
      if (!r.cover && r.repath <= 0) {
        r.repath = 1.5;
        const c = findCover(z, r, threat);
        r.path = c ? findPath(z, tileOf(r), (x, y) => x === c.x && y === c.y, c, 'survivor', 400) ?? [] : [];
        r.cover = r.path.length ? c : null;
      }
      if (r.cover && r.path.length) {
        follow(z, r, Z.RAIDER_SPEED, dt, 'survivor');
        return;
      }
    }
    r.path = [];
    return;
  }
  // No ammo, or too far: close in
  if (r.repath <= 0 || !r.path.length) {
    r.repath = 0.5;
    const g = tileOf(threat);
    r.path = findPath(z, tileOf(r), (x, y) => adjacent({ x, y }, g), g, 'survivor') ?? [];
  }
  follow(z, r, Z.RAIDER_SPEED, dt, 'survivor');
}

// ---------- The tick ----------

export function tickZone(z: ZoneState, dt: number): void {
  if (z.result) return;
  for (const u of [...z.squad, ...z.zombies]) u.moving = false;
  for (const f of z.squad) f.act += dt;
  for (const f of [...z.squad]) updateFighter(z, f, dt);
  for (const p of [...z.people]) if (z.people.includes(p)) updatePerson(z, p, dt);
  if (z.peopleStart && !z.people.length && !z.peopleGone) {
    z.peopleGone = true;
    z.log.push(`${cap(z.factionName)} are gone. Nobody holds this place now.`);
  }
  leadPass(z);
  // Thunder: a crack somewhere out there, and every Hollow that hears it turns toward it
  if (z.weather.thunder) {
    z.thunderIn -= dt;
    if (z.thunderIn <= 0) {
      z.thunderIn = 20 + Math.random() * 25;
      const x = Math.random() * z.w;
      const y = Math.random() * z.h;
      noise(z, x, y, Z.NOISE_SHOT * 2, true);
      z.sfx.push({ name: 'thunder', x, y });
      z.shake = Math.max(z.shake, 0.3);
    }
  }
  for (const zb of [...z.zombies]) if (z.zombies.includes(zb)) updateShambler(z, zb, dt);
  bashPass(z, dt);
  if (z.base) basePass(z, dt);
  spotPass(z);
  gasPass(z, dt);
  firePass(z, dt);
  bombPass(z, dt);
  separate(z);
  if (z.alarm) {
    z.alarm.t -= dt;
    z.alarm.pulse -= dt;
    if (z.alarm.pulse <= 0) {
      z.alarm.pulse = 2;
      sfx(z, 'alarm', z.alarm);
      noise(z, z.alarm.x, z.alarm.y, Z.NOISE_ALARM);
    }
    if (z.alarm.t <= 0) z.alarm = null;
  }
  if (z.ring) {
    // The bell goes where its ringer goes: the Hollows turn toward it like sleepers to a voice
    const f = z.squad.find((x) => x.id === z.ring!.id);
    z.ring.t -= dt;
    z.ring.pulse -= dt;
    if (!f || z.ring.t <= 0) z.ring = null;
    else if (z.ring.pulse <= 0) {
      z.ring.pulse = 2;
      sfx(z, 'bell', f);
      noise(z, f.x, f.y, Z.NOISE_BELL);
    }
  }
  for (const e of z.fx) e.t += dt;
  z.shake = Math.max(0, z.shake - dt * 2.5);
  z.fx = z.fx.filter((e) => e.t < e.life);
}

/** The middle of the side of the base nearest it, out past the fence: where a big crowd gathers. */
function musterPoint(z: ZoneState, p: { x: number; y: number }): P {
  const spots = [{ x: z.w >> 1, y: 1 }, { x: z.w >> 1, y: z.h - 2 }, { x: 1, y: z.h >> 1 }, { x: z.w - 2, y: z.h >> 1 }];
  return spots.reduce((a, b) => (dist(p.x, p.y, b.x, b.y) < dist(p.x, p.y, a.x, a.y) ? b : a));
}

/** The crowd has gathered: every one of them comes on at once, at the same place. */
function charge(z: ZoneState): void {
  z.muster = 0;
  const who = z.squad.length ? z.squad[Math.floor(Math.random() * z.squad.length)] : null;
  const s = z.def.base!.sprites[0];
  z.rushAt = tileOf(who ?? (s ? { x: s.x + s.w / 2, y: s.y + s.h } : { x: z.w / 2, y: z.h / 2 }));
  for (const zb of z.zombies) {
    if (zb.state === 'chase') continue;
    zb.state = 'search';
    zb.goal = z.rushAt;
    zb.searchLeft = Z.SEARCH_TIME * 3;
    zb.path = [];
    zb.repath = Math.random() * 0.5;
  }
  z.log.push(z.zombies.some((zb) => zb.kind === 'alpha') ? 'A howl goes up out in the dark, and they all come on at once!' : 'They all come on at once!');
}

/** The last spike pit each Hollow fell into, so it doesn't fall into the same one twice. */
const pitOf = new WeakMap<Shambler, number>();

/**
 * At your base: the Hollows outside keep catching the scent of the living and come on; the ones
 * with nobody to go for claw at the buildings; the last of them leave when the sky greys.
 */
function basePass(z: ZoneState, dt: number): void {
  const lay = z.def.base!;
  // A big crowd gathers, then comes on all together at the one place
  if (z.muster > 0) {
    z.muster -= dt;
    if (z.muster <= 0) charge(z);
  }
  z.smellIn -= dt;
  if (z.smellIn <= 0 && z.muster <= 0) {
    z.smellIn = 5;
    const who = z.squad.length ? z.squad[Math.floor(Math.random() * z.squad.length)] : null;
    // Nobody home: it's the smell of the place itself, the beds and the food
    const at = who ?? (lay.sprites[0] ? { x: lay.sprites[0].x + lay.sprites[0].w / 2, y: lay.sprites[0].y + lay.sprites[0].h } : { x: z.w / 2, y: z.h / 2 });
    noise(z, at.x, at.y, 16, true);
    z.fx.pop(); // nothing to see: it's a smell on the wind, not a sound
  }
  // Out of rounds and standing at the Armory or the HQ: fill up again from the stores
  if (z.store && z.store.left > 0) {
    for (const f of z.squad) {
      if (f.ammo > 2 || !lay.sprites.some((b) => (b.type === 'armory' || b.type === 'hq') && f.x > b.x - 1.2 && f.x < b.x + b.w + 1.2 && f.y > b.y - 1.2 && f.y < b.y + b.h + 1.2)) continue;
      const n = Math.min(z.store.each - f.ammo, z.store.left);
      if (n <= 0) continue;
      f.ammo += n;
      z.store.left -= n;
      z.store.taken += n;
      sfx(z, 'door', f);
      z.log.push(`${f.name} grabs more rounds from the stores.${z.store.left ? '' : ' That was the last of them.'}`);
    }
  }
  // The rest of a big crowd comes up behind, as room clears outside the fence
  if (z.more && z.more.n > 0) {
    z.more.t -= dt;
    if (z.more.t <= 0) {
      z.more.t = Z.WAVE_EVERY;
      const free = z.more.at.filter((p) => !z.zombies.some((zb) => Math.abs(zb.x - p.x - 0.5) < 1 && Math.abs(zb.y - p.y - 0.5) < 1));
      for (let k = 0; k < Z.WAVE_SIZE && z.more.n > 0 && free.length; k++) {
        const p = free.splice(Math.floor(Math.random() * free.length), 1)[0];
        const zb = makeShambler(z, p, rollKind(z.mix));
        z.zombies.push(zb);
        z.more.n--;
        // They know the way: after the ones in front
        zb.state = 'search';
        zb.goal = z.rushAt ?? musterPoint(z, zb);
        zb.searchLeft = Z.SEARCH_TIME * 3;
      }
      if (!z.told.has('more')) {
        z.told.add('more');
        z.log.push('More of them are coming up out of the dark behind the first.');
      }
    }
  }
  // Spike pits: the first one to walk over each pit drops in, hurt and stuck for a while
  for (const zb of [...z.zombies]) {
    const i = idx(z, Math.floor(zb.x), Math.floor(zb.y));
    if (z.tiles[i] !== 'p' || zb.stuck > 0 || pitOf.get(zb) === i) continue;
    pitOf.set(zb, i);
    zb.stuck = Z.PIT_STUCK;
    zb.x = (i % z.w) + 0.5;
    zb.y = Math.floor(i / z.w) + 0.5;
    sfx(z, 'hit', zb);
    if (!z.told.has('pit')) {
      z.told.add('pit');
      z.log.push('One of them drops into a spike pit! It\'s stuck there: finish it off.');
    }
    hurt(z, zb, Z.PIT_DAMAGE, zb);
  }
  // Fire traps: the first Hollow onto one sets it off, and everything round it burns
  for (const [i, id] of lay.traps ?? []) {
    if (z.tiles[i] !== 'q' || !z.zombies.some((zb) => idx(z, Math.floor(zb.x), Math.floor(zb.y)) === i)) continue;
    z.tiles[i] = z.under[i] === 'q' ? ',' : z.under[i];
    z.sprung.push(id);
    const x = i % z.w;
    const y = Math.floor(i / z.w);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inside(z, x + dx, y + dy)) {
      const j = idx(z, x + dx, y + dy);
      ignite(z, j, flammable(z, j) ? undefined : Z.FIRE_TRAP);
    }
    sfx(z, 'burst', { x: x + 0.5, y: y + 0.5 });
    z.shake = Math.max(z.shake, 0.4);
    z.fx.push({ kind: 'flare', x: x + 0.5, y: y + 0.5, x2: 0, y2: 0, r: 1.8, t: 0, life: 0.8 });
    if (!z.told.has('trap')) {
      z.told.add('trap');
      z.log.push('A fire trap goes up under them! The ground round it is burning.');
    }
  }
  const house = new Map(lay.houses);
  for (const zb of z.zombies) {
    if (zb.state === 'chase' || zb.hidden) continue;
    const tx = Math.floor(zb.x);
    const ty = Math.floor(zb.y);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const id = house.get(idx(z, tx + dx, ty + dy));
      if (id === undefined) continue;
      z.clawed.set(id, (z.clawed.get(id) ?? 0) + dt * (zb.kind === 'brute' ? 4 : 1));
      if (!z.told.has(`claw${id}`)) {
        z.told.add(`claw${id}`);
        z.log.push('They\'re clawing at a building! Drive them off before they wreck it.');
      }
      break;
    }
  }
  // The ones in bed: up when they're up, sooner if the Hollows are clawing at their walls
  for (const sl of [...z.sleepers]) {
    sl.wake -= dt;
    if ((z.clawed.get(sl.house) ?? 0) > 0) sl.wake = Math.min(sl.wake, 1.5);
    if (lay.houses.some(([i, id]) => id === sl.house && z.fires.has(i))) sl.wake = Math.min(sl.wake, 0.5); // the roof is on fire
    if (sl.wake > 0) continue;
    z.sleepers = z.sleepers.filter((o) => o !== sl);
    z.squad.push(sl.f);
    sfx(z, 'door', sl.f);
    if (!z.told.has('up')) {
      z.told.add('up');
      z.log.push('People are tumbling out of their quarters, half dressed, grabbing whatever is to hand.');
    }
  }
  if (z.result) return;
  if (!z.zombies.length && !z.more?.n) z.result = 'held';
  else {
    z.dawnIn -= dt;
    if (z.dawnIn <= 0) z.result = 'dawn';
  }
}

// ---------- Orders from the player ----------

export function fighterAt(z: ZoneState, x: number, y: number): Fighter | undefined {
  let best: Fighter | undefined;
  let bd = 0.7;
  for (const f of z.squad) {
    const d = dist(f.x, f.y - 0.3, x, y); // sprites stand up from their feet
    if (d < bd) [best, bd] = [f, d];
  }
  return best;
}

function shamblerAt(z: ZoneState, x: number, y: number): Foe | undefined {
  let best: Foe | undefined;
  let bd = 0.7;
  for (const zb of [...z.zombies, ...z.people]) {
    if (!isRaider(zb) && zb.hidden) continue;
    const d = dist(zb.x, zb.y - 0.3, x, y);
    if (d < bd) [best, bd] = [zb, d];
  }
  return best;
}

const chosen = (z: ZoneState) => z.squad.filter((f) => z.selected.has(f.id));

function give(f: Fighter, o: Order): void {
  f.order = o;
  f.path = [];
  f.work = 0;
  f.repath = 0;
}

/** The player tapped the map at x,y (in tiles). Returns a message to show, if any. */
export function tapZone(z: ZoneState, x: number, y: number, barricade: boolean, fire = false, charge = false): string | null {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  const picked = chosen(z);

  if (fire) {
    if (!picked.length) return 'Select a survivor first.';
    if (wet(z)) return 'Everything is soaked. A fire won\'t catch in this rain.';
    if (!inside(z, tx, ty)) return null;
    const i = idx(z, tx, ty);
    const t = tileAt(z, tx, ty);
    if (t === 'E' || (!GROUND.has(t) && !flammable(z, i))) return 'Fire goes on open ground, a barricade, a fence, a tree or a nest.';
    if (z.fires.has(i)) return 'That is already burning.';
    if (z.wood < (z.fireCost ?? Z.FIRE_COST)) return `A fire needs ${z.fireCost ?? Z.FIRE_COST} wood. You have ${z.wood}.`;
    give(closest(picked, tx + 0.5, ty + 0.5), { kind: 'fire', x: tx, y: ty });
    return null;
  }

  if (charge) {
    if (!picked.length) return 'Select a survivor first.';
    if (z.charges <= 0) return 'You have no charges left.';
    if (!inside(z, tx, ty) || !GROUND.has(tileAt(z, tx, ty)) || tileAt(z, tx, ty) === 'E') return 'A charge goes on open ground, against a wall or among the Hollows.';
    give(closest(picked, tx + 0.5, ty + 0.5), { kind: 'charge', x: tx, y: ty });
    return null;
  }

  if (barricade) {
    if (!picked.length) return 'Select a survivor first.';
    const t = tileAt(z, tx, ty);
    if (!GROUND.has(t) || t === 'E') return 'Barricades go on open ground or in a doorway.';
    if (z.materials < Z.BARRICADE_COST) return `A barricade needs ${Z.BARRICADE_COST} materials. You have ${z.materials}.`;
    const f = closest(picked, tx + 0.5, ty + 0.5);
    give(f, { kind: 'barricade', x: tx, y: ty });
    return null;
  }

  const f = fighterAt(z, x, y);
  if (f) {
    z.selected = new Set([f.id]);
    return null;
  }
  if (!picked.length) return 'Tap a survivor, or All, to give orders.';

  const zb = shamblerAt(z, x, y);
  if (zb) {
    for (const p of picked) give(p, { kind: 'attack', x: tx, y: ty, id: zb.id });
    return null;
  }
  const t = tileAt(z, tx, ty);
  const one = (kind: Order['kind']) => give(closest(picked, tx + 0.5, ty + 0.5), { kind, x: tx, y: ty });
  if (t === '+' || t === '/' || t === '-') {
    one('door');
    return null;
  }
  if (t === 'L' || t === 'S') {
    if (z.loot.get(idx(z, tx, ty)) === null) return 'Already searched.';
    one('search');
    return null;
  }
  if (t === 'a') {
    one('alarm');
    return null;
  }
  if (!GROUND.has(t)) return null;
  moveGroup(z, picked, tx, ty);
  return null;
}

function closest(list: Fighter[], x: number, y: number): Fighter {
  return list.reduce((a, b) => (dist(a.x, a.y, x, y) <= dist(b.x, b.y, x, y) ? a : b));
}

/** Sends the group to the spot, each to their own free tile next to it. */
function moveGroup(z: ZoneState, group: Fighter[], tx: number, ty: number, only?: (x: number, y: number) => boolean): void {
  const spots: P[] = [];
  const seen = new Set([idx(z, tx, ty)]);
  const queue: P[] = [{ x: tx, y: ty }];
  while (queue.length && spots.length < group.length) {
    const p = queue.shift()!;
    if (isGround(z, p.x, p.y) && (!only || only(p.x, p.y))) spots.push(p);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: p.x + dx, y: p.y + dy };
      const i = idx(z, n.x, n.y);
      if (!inside(z, n.x, n.y) || seen.has(i) || (!isGround(z, n.x, n.y) && tileAt(z, n.x, n.y) !== '+')) continue;
      seen.add(i);
      queue.push(n);
    }
  }
  const left = [...group];
  for (const s of spots) {
    if (!left.length) break;
    const f = closest(left, s.x + 0.5, s.y + 0.5);
    left.splice(left.indexOf(f), 1);
    const path = findPath(z, tileOf(f), (x, y) => x === s.x && y === s.y, s, 'survivor');
    give(f, { kind: 'move', x: s.x, y: s.y });
    f.path = path ?? [];
    if (!path) f.order = null;
  }
}

/** The one selected (or the first of the squad) rings the Choir's bell where they stand. */
export function ringBell(z: ZoneState): string | null {
  if (!z.bell || z.ring) return null;
  const f = z.squad.find((x) => z.selected.has(x.id)) ?? z.squad[0];
  if (!f) return null;
  z.ring = { id: f.id, t: Z.BELL_TIME, pulse: 0 };
  z.log.push(`${f.name} rings the Choir's bell. Every Hollow that hears it turns toward them.`);
  return f.name;
}

/** Everyone selected runs for the way out. */
export function fallBack(z: ZoneState): void {
  const picked = chosen(z);
  const exits: P[] = [];
  for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) if (tileAt(z, x, y) === 'E') exits.push({ x, y });
  if (!picked.length || !exits.length) return;
  const mid = exits[Math.floor(exits.length / 2)];
  moveGroup(z, picked, mid.x, mid.y, (x, y) => tileAt(z, x, y) === 'E');
}

export function canLeave(z: ZoneState): boolean {
  return z.squad.length > 0 && z.squad.every((f) => tileAt(z, Math.floor(f.x), Math.floor(f.y)) === 'E');
}
