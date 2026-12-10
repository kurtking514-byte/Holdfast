// The fight in a zone: survivors on orders, shamblers that hear, see and chase, doors and barricades.
// Positions are in tiles (a unit at the middle of tile 3,4 is at 3.5,4.5). Time is in seconds.

import { ResourceId, SkillId } from './data';
import { Z, ZoneDef, rollLoot } from './zones';
import { Look } from './people';
import { noteById } from './story';

export type Stance = 'quiet' | 'loud';
type P = { x: number; y: number };
type Who = 'survivor' | 'zombie';

export interface Order {
  kind: 'move' | 'attack' | 'door' | 'search' | 'alarm' | 'barricade';
  x: number; // the tile it's about
  y: number;
  id?: number; // the shambler, for 'attack'
  started?: boolean; // barricade: materials already used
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
  skill: SkillId;
  look: Look;
  ammo: number;
  act: number; // seconds since the last swing or shot (for drawing)
  actKind: 'melee' | 'shot' | null;
  order: Order | null;
  work: number; // seconds spent on the current search or barricade
  repath: number;
}

export interface Shambler extends Unit {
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
}

export interface Fx {
  kind: 'slash' | 'shot' | 'noise' | 'blood';
  x: number;
  y: number;
  x2: number;
  y2: number;
  r: number;
  t: number; // age
  life: number;
}

export interface Corpse { x: number; y: number; zombie: boolean; skill?: SkillId; look?: Look; flip: boolean }

export interface ZoneState {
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
  kills: number;
  shots: number; // guns fired (the factions hear about it)
  stance: Stance;
  selected: Set<number>;
  alarm: { x: number; y: number; t: number; pulse: number } | null;
  result: null | 'left' | 'wiped';
  log: string[]; // messages for the player, picked up by the main loop
  nextId: number;
  notesLeft: string[]; // story notes still hidden in this zone's crates and shelves
  notesFound: string[]; // picked up this trip
}

// ---------- The map ----------

const GROUND = new Set(['"', ',', '.', 'E', '_', '/', '-']);
const SIGHT_BLOCK = new Set(['#', '+']);

export const idx = (z: ZoneState, x: number, y: number) => y * z.w + x;
export const inside = (z: ZoneState, x: number, y: number) => x >= 0 && y >= 0 && x < z.w && y < z.h;
export const tileAt = (z: ZoneState, x: number, y: number) => (inside(z, x, y) ? z.tiles[idx(z, x, y)] : '#');
const isGround = (z: ZoneState, x: number, y: number) => GROUND.has(tileAt(z, x, y));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
const tileOf = (u: { x: number; y: number }): P => ({ x: Math.floor(u.x), y: Math.floor(u.y) });

/** What it costs to step onto a tile when planning a route (Infinity = never). */
function stepCost(t: string, who: Who): number {
  if (GROUND.has(t)) return 1;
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
        const c = stepCost(tileAt(z, nx, ny), who);
        if (c === Infinity) continue;
        const ni = idx(z, nx, ny);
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
  return z.squad.some(near) || z.zombies.some(near);
}

// ---------- Setting up ----------

export interface Member { sid: number; name: string; skill: SkillId; look: Look; ammo: number }

/** What the zone remembers from earlier trips. */
export interface ZoneMemory {
  undead?: number; // how many shamblers are in it now (default: every one on the map)
  searched?: number[]; // crates and shelves already emptied
  notes?: string[]; // story notes still hidden here
}

export function makeZone(def: ZoneDef, members: Member[], materials: number, mem: ZoneMemory = {}): ZoneState {
  const h = def.map.length;
  const w = def.map[0].length;
  const z: ZoneState = {
    def, w, h,
    tiles: [], under: [],
    hp: new Map(), loot: new Map(),
    squad: [], fallen: [], zombies: [], corpses: [], fx: [],
    found: { food: 0, materials: 0, ammo: 0 },
    materials, kills: 0, shots: 0, stance: 'quiet', selected: new Set(), alarm: null, result: null, log: [], nextId: 1,
    notesLeft: [...(mem.notes ?? [])], notesFound: [],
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
    if (t === 'L' || t === 'S') z.loot.set(i, rollLoot(t, Math.random, def.loot));
  }
  for (const i of mem.searched ?? []) if (z.loot.has(i)) z.loot.set(i, null);
  // The squad arrives on the way-in tiles, spread out
  const entry: P[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (z.tiles[idx(z, x, y)] === 'E') entry.push({ x, y });
  entry.sort((a, b) => b.x - a.x || Math.abs(a.y - h / 2) - Math.abs(b.y - h / 2));
  members.forEach((m, k) => {
    const p = entry[k % entry.length];
    z.squad.push({
      id: z.nextId++, sid: m.sid, name: m.name, skill: m.skill, look: m.look, ammo: m.ammo,
      x: p.x + 0.5, y: p.y + 0.5, hp: Z.SURVIVOR_HP, path: [], cool: 0, hit: 0, moving: false, fx: 1, fy: 0,
      order: null, work: 0, repath: 0, act: 9, actKind: null,
    });
  });
  // Only as many shamblers as the zone holds now: the ones killed on earlier trips stay dead,
  // and newcomers wander in on open ground away from the way in.
  if (mem.undead !== undefined) {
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
  for (const p of spawns) {
    z.zombies.push({
      id: z.nextId++, x: p.x + 0.5, y: p.y + 0.5, hp: Z.ZOMBIE_HP, path: [], cool: 0, hit: 0, moving: false,
      fx: Math.random() < 0.5 ? -1 : 1, fy: 0,
      state: 'idle', goal: null, lastSeen: null, seenAgo: 0, searchLeft: 0, target: null, repath: 0,
      idleT: Math.random() * 5, bash: -1, noiseT: 0,
    });
  }
  for (const f of z.squad) z.selected.add(f.id);
  return z;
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
  const goal = { x: Math.floor(x), y: Math.floor(y) };
  for (const zb of z.zombies) {
    if (zb.state === 'chase' || (byUndead && zb.state !== 'idle')) continue;
    let d = dist(zb.x, zb.y, x, y);
    if (!canSee(z, zb.x, zb.y, x, y)) d *= 1.5; // walls muffle sound
    if (d > r) continue;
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

function walkable(z: ZoneState, x: number, y: number): boolean {
  return isGround(z, Math.floor(x), Math.floor(y));
}

/** Walks along the path. Survivors open closed doors on the way; shamblers stop and bash them. */
function follow(z: ZoneState, u: Unit, speed: number, dt: number, who: Who): void {
  let left = speed * dt;
  while (left > 0 && u.path.length) {
    const next = u.path[0];
    const i = idx(z, next.x, next.y);
    const t = z.tiles[i];
    if (t === '+') {
      if (who === 'survivor') z.tiles[i] = '/';
      else {
        (u as Shambler).bash = i;
        return;
      }
    } else if (t === 'B') {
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
    if (d <= left) {
      u.x = tx;
      u.y = ty;
      left -= d;
      u.path.shift();
    } else {
      u.x += ((tx - u.x) / d) * left;
      u.y += ((ty - u.y) / d) * left;
      left = 0;
    }
    u.fx = tx - u.x || u.fx;
    u.fy = ty - u.y;
    u.moving = true;
  }
}

/** Steps straight at a point (used up close, where a route isn't needed), sliding along walls. */
function stepToward(z: ZoneState, u: Unit, tx: number, ty: number, speed: number, dt: number, stopAt: number): void {
  const d = dist(u.x, u.y, tx, ty);
  if (d <= stopAt) return;
  const s = Math.min(speed * dt, d - stopAt);
  const nx = u.x + ((tx - u.x) / d) * s;
  const ny = u.y + ((ty - u.y) / d) * s;
  if (walkable(z, nx, ny)) [u.x, u.y] = [nx, ny];
  else if (walkable(z, nx, u.y)) u.x = nx;
  else if (walkable(z, u.x, ny)) u.y = ny;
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
  const all: Unit[] = [...z.squad, ...z.zombies];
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
      const shove = a < nf && b >= nf;
      const pu = shove ? 0 : (want - d) / 2;
      let pv = shove ? want - d : (want - d) / 2;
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

function canMelee(z: ZoneState, f: Fighter, zb: Shambler): boolean {
  if (dist(f.x, f.y, zb.x, zb.y) <= Z.MELEE_REACH && canSee(z, f.x, f.y, zb.x, zb.y)) return true;
  // Across a barricade: hit the ones bashing at it from the other side
  if (zb.bash >= 0 && z.tiles[zb.bash] === 'B') {
    const bx = zb.bash % z.w;
    const by = Math.floor(zb.bash / z.w);
    const t = tileOf(f);
    return Math.abs(t.x - bx) <= 1 && Math.abs(t.y - by) <= 1;
  }
  return false;
}

function canShoot(z: ZoneState, f: Fighter, zb: Shambler): boolean {
  return z.stance === 'loud' && f.ammo > 0 && dist(f.x, f.y, zb.x, zb.y) <= Z.SHOT_RANGE && canSee(z, f.x, f.y, zb.x, zb.y);
}

function strike(z: ZoneState, f: Fighter, zb: Shambler): void {
  f.cool = Z.MELEE_COOLDOWN;
  f.act = 0;
  f.actKind = 'melee';
  f.fx = zb.x - f.x;
  f.fy = zb.y - f.y;
  z.fx.push({ kind: 'slash', x: zb.x, y: zb.y, x2: f.x, y2: f.y, r: 0, t: 0, life: 0.25 });
  noise(z, f.x, f.y, Z.NOISE_MELEE);
  hurt(z, zb, Z.MELEE_DMG, f);
}

function shoot(z: ZoneState, f: Fighter, zb: Shambler): void {
  f.cool = Z.SHOT_COOLDOWN;
  f.act = 0;
  f.actKind = 'shot';
  z.shots++;
  f.ammo--;
  f.fx = zb.x - f.x;
  f.fy = zb.y - f.y;
  const hit = Math.random() < 0.85;
  const miss = hit ? 0 : 0.6;
  z.fx.push({ kind: 'shot', x: f.x, y: f.y, x2: zb.x + miss, y2: zb.y - miss, r: 0, t: 0, life: 0.12 });
  noise(z, f.x, f.y, Z.NOISE_SHOT);
  if (hit) hurt(z, zb, Z.SHOT_DMG, f);
  if (f.ammo === 0) z.log.push(`${f.name} is out of ammo.`);
}

function hurt(z: ZoneState, zb: Shambler, dmg: number, by: Fighter): void {
  zb.hp -= dmg;
  zb.hit = 0.15;
  // It knows where the hit came from
  if (zb.state !== 'chase') startChase(z, zb, by);
  if (zb.hp > 0) return;
  z.zombies = z.zombies.filter((x) => x !== zb);
  z.corpses.push({ x: zb.x, y: zb.y, zombie: true, flip: zb.fx < 0 });
  z.fx.push({ kind: 'blood', x: zb.x, y: zb.y, x2: 0, y2: 0, r: 0, t: 0, life: 0.5 });
  z.kills++;
}

function bite(z: ZoneState, zb: Shambler, f: Fighter): void {
  zb.cool = Z.BITE_COOLDOWN;
  zb.fx = f.x - zb.x;
  zb.fy = f.y - zb.y;
  f.hp -= Z.BITE_DMG;
  f.hit = 0.15;
  z.fx.push({ kind: 'blood', x: f.x, y: f.y, x2: 0, y2: 0, r: 0, t: 0, life: 0.4 });
  if (f.hp > 0) return;
  z.squad = z.squad.filter((x) => x !== f);
  z.selected.delete(f.id);
  z.fallen.push({ name: f.name, skill: f.skill, sid: f.sid });
  z.corpses.push({ x: f.x, y: f.y, zombie: false, skill: f.skill, look: f.look, flip: f.fx < 0 });
  z.log.push(`${f.name} has fallen.`);
  if (!z.squad.length) z.result = 'wiped';
}

function startChase(z: ZoneState, zb: Shambler, f: Fighter): void {
  const was = zb.state;
  zb.state = 'chase';
  zb.target = f.id;
  zb.lastSeen = tileOf(f);
  zb.seenAgo = 0;
  zb.repath = 0;
  if (was === 'chase') return;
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
  zb.bash = -1;

  // Look for survivors
  let seen: Fighter | null = null;
  let best = Z.SIGHT;
  for (const f of z.squad) {
    const d = dist(zb.x, zb.y, f.x, f.y);
    if (d <= best && canSee(z, zb.x, zb.y, f.x, f.y)) {
      best = d;
      seen = f;
    }
  }
  if (seen) startChase(z, zb, seen);
  else if (zb.state === 'chase') {
    zb.seenAgo += dt;
    if (zb.seenAgo > Z.FORGET_AFTER) {
      zb.state = 'search';
      zb.goal = zb.lastSeen;
      zb.searchLeft = Z.SEARCH_TIME;
      zb.path = [];
    }
  }

  if (zb.state === 'chase') {
    const f = z.squad.find((x) => x.id === zb.target);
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
      stepToward(z, zb, f.x, f.y, Z.ZOMBIE_SPEED, dt, Z.BITE_REACH * 0.9);
      return;
    }
    if (zb.repath <= 0 || !zb.path.length) {
      zb.repath = 0.5 + Math.random() * 0.3;
      const goal = seen === f ? tileOf(f) : zb.lastSeen!;
      zb.path = findPath(z, tileOf(zb), (x, y) => x === goal.x && y === goal.y, goal, 'zombie') ?? [];
    }
    follow(z, zb, Z.ZOMBIE_SPEED, dt, 'zombie');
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
        if (p) zb.path = findPath(z, here, (x, y) => x === p.x && y === p.y, p, 'zombie', 200) ?? [];
      }
      if (zb.searchLeft <= 0) {
        zb.state = 'idle';
        zb.idleT = 2 + Math.random() * 4;
      }
    } else if (!zb.path.length && zb.repath <= 0) {
      zb.repath = 1;
      zb.path = findPath(z, here, (x, y) => x === goal.x && y === goal.y, goal, 'zombie') ?? [];
      if (!zb.path.length) zb.goal = here; // can't get there: search where it stands
    }
    follow(z, zb, Z.ZOMBIE_SEARCH_SPEED, dt, 'zombie');
    if (!zb.path.length && (here.x !== goal.x || here.y !== goal.y)) zb.searchLeft -= dt;
  } else {
    zb.idleT -= dt;
    if (zb.idleT <= 0) {
      zb.idleT = 3 + Math.random() * 5;
      const p = randomGroundNear(z, tileOf(zb), 1);
      if (p) zb.path = [p];
    }
    follow(z, zb, Z.ZOMBIE_IDLE_SPEED, dt, 'zombie');
  }

  // Bashing a door or barricade in the way
  if (zb.bash >= 0) {
    const left = (z.hp.get(zb.bash) ?? 0) - Z.BASH_DPS * dt;
    z.hp.set(zb.bash, left);
    zb.noiseT -= dt;
    if (zb.noiseT <= 0) {
      zb.noiseT = 2;
      noise(z, zb.x, zb.y, Z.NOISE_BASH, true);
    }
    if (left <= 0) {
      const was = z.tiles[zb.bash];
      z.tiles[zb.bash] = was === '+' ? '-' : z.under[zb.bash];
      z.hp.delete(zb.bash);
      z.log.push(was === '+' ? 'The undead broke a door down!' : 'A barricade gave way!');
    }
  }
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
  const o = f.order;

  // A move order is a run: no stopping to fight (that's how you fall back), but they still
  // swing at anything that gets in reach on the way
  if (o?.kind === 'move') {
    if (f.cool <= 0) {
      const zb = nearest(z, f, (q) => canMelee(z, f, q));
      if (zb) strike(z, f, zb);
    }
    follow(z, f, Z.SURVIVOR_SPEED, dt, 'survivor');
    if (!f.path.length) f.order = null;
    return;
  }

  // Fight whatever is in reach: the chosen target first
  const target = o?.kind === 'attack' ? z.zombies.find((x) => x.id === o.id) : undefined;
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
      stepToward(z, f, target.x, target.y, Z.SURVIVOR_SPEED, dt, Z.MELEE_REACH * 0.8);
      return;
    }
    if (f.repath <= 0 || !f.path.length) {
      f.repath = 0.4;
      const goal = tileOf(target);
      f.path = findPath(z, tileOf(f), (x, y) => adjacent({ x, y }, goal) || (x === goal.x && y === goal.y), goal, 'survivor') ?? [];
    }
    follow(z, f, Z.SURVIVOR_SPEED, dt, 'survivor');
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
    follow(z, f, Z.SURVIVOR_SPEED, dt, 'survivor');
    return;
  }
  f.fx = spot.x + 0.5 - f.x;
  f.fy = spot.y + 0.5 - f.y;
  useThing(z, f, f.order, dt);
}

function useThing(z: ZoneState, f: Fighter, o: Order, dt: number): void {
  const i = idx(z, o.x, o.y);
  const t = z.tiles[i];
  if (o.kind === 'door') {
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
    f.work += dt;
    if (f.work < Z.LOOT_TIME) return;
    const got = Object.entries(loot).filter(([, n]) => n);
    for (const [r, n] of got) z.found[r as ResourceId] += n!;
    z.loot.set(i, null);
    z.log.push(got.length ? `${f.name} found ${got.map(([r, n]) => `${n} ${r}`).join(' and ')}.` : `${f.name} found nothing. Picked clean.`);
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
    f.order = null;
    f.work = 0;
  }
}

function nearest(z: ZoneState, f: Fighter, ok: (zb: Shambler) => boolean): Shambler | undefined {
  let best: Shambler | undefined;
  let bd = Infinity;
  for (const zb of z.zombies) {
    const d = dist(f.x, f.y, zb.x, zb.y);
    if (d < bd && ok(zb)) [best, bd] = [zb, d];
  }
  return best;
}

// ---------- The tick ----------

export function tickZone(z: ZoneState, dt: number): void {
  if (z.result) return;
  for (const u of [...z.squad, ...z.zombies]) u.moving = false;
  for (const f of z.squad) f.act += dt;
  for (const f of [...z.squad]) updateFighter(z, f, dt);
  for (const zb of [...z.zombies]) if (z.zombies.includes(zb)) updateShambler(z, zb, dt);
  separate(z);
  if (z.alarm) {
    z.alarm.t -= dt;
    z.alarm.pulse -= dt;
    if (z.alarm.pulse <= 0) {
      z.alarm.pulse = 2;
      noise(z, z.alarm.x, z.alarm.y, Z.NOISE_ALARM);
    }
    if (z.alarm.t <= 0) z.alarm = null;
  }
  for (const e of z.fx) e.t += dt;
  z.fx = z.fx.filter((e) => e.t < e.life);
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

function shamblerAt(z: ZoneState, x: number, y: number): Shambler | undefined {
  let best: Shambler | undefined;
  let bd = 0.7;
  for (const zb of z.zombies) {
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
export function tapZone(z: ZoneState, x: number, y: number, barricade: boolean): string | null {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  const picked = chosen(z);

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
