// What the base remembers, for the look of it only (step 15d): paths worn where people really
// walk, litter that builds up until someone tidies, blood and drag marks where Hollows died,
// scorch marks after a fire, graves for the fallen, and what each mended stretch of fence was
// patched with. None of it changes the rules.

import { MAP_SIZE } from './data';
import { type GameState, type Survivor, rectOf } from './state';
import { TILE } from './view';
import { lastWords } from './kin';

/** A mark on the ground that fades: old blood, a body dragged off, a scorch. */
export interface Mark { x: number; y: number; k: 'blood' | 'drag' | 'scorch'; day: number; a?: number } // a: drag direction, radians
/** A piece of litter: k picks what it is (a can, paper, a bottle...). */
export interface Junk { x: number; y: number; k: number }
/** A grave outside the fence. */
export interface Grave { name: string; day: number; at?: number; how?: string; rest?: boolean } // at: the game time they died (missing: before step 15e); how: how they died (step 25); rest: met again as a Hollow and put down
/** A stretch of fence the Hollows pushed down, stood back up with whatever was to hand (k: what). */
export interface Mend { x: number; y: number; k: number }

export const MEND_KINDS = 6; // planks, a pallet, a car door, a road sign, a mattress, a sheet of tin
export const JUNK_KINDS = 8;
export const MARK_DAYS: Record<Mark['k'], number> = { blood: 6, drag: 4, scorch: 14 }; // days to fade away

const WEAR_PER_HOUR = 14; // a tile walked over for an hour
const WEAR_MAX = 100;
const WEAR_KEEP = 0.9; // what's left of a path each day nobody walks it
const LITTER_PER = 6; // one bit of litter a day for every this many people
const LITTER_MAX = 40;
const TIDY = 0.03; // chance an hour, for each idle person, that something gets picked up

const dayOf = (s: GameState) => Math.floor(s.time / 24);
const inBase = (x: number, y: number) => x >= 1 && y >= 1 && x < MAP_SIZE - 1 && y < MAP_SIZE - 1;

/** Someone walked over this tile for dt hours: the path there gets a little more worn. */
export function wear(s: GameState, v: Survivor, dt: number): void {
  const x = Math.floor(v.x);
  const y = Math.floor(v.y + 0.5); // their feet
  if (!inBase(x, y)) return;
  if (s.wear?.length !== MAP_SIZE * MAP_SIZE) s.wear = new Array(MAP_SIZE * MAP_SIZE).fill(0);
  const i = y * MAP_SIZE + x;
  s.wear[i] = Math.min(WEAR_MAX, Math.round(((s.wear[i] ?? 0) + dt * WEAR_PER_HOUR) * 10) / 10);
}

/** Each dawn: paths nobody walks fade, yesterday's litter is dropped, and old marks are gone. */
export function newDay(s: GameState): void {
  if (s.wear) s.wear = s.wear.map((w) => (w ? Math.round(w * WEAR_KEEP * 10) / 10 : 0));
  const people = s.survivors.filter((v) => !v.away).length;
  s.junk ??= [];
  for (let n = Math.ceil(people / LITTER_PER); n > 0 && s.junk.length < LITTER_MAX; n--) {
    // Dropped where people are: next to a building, or on a path
    const b = s.buildings[Math.floor(Math.random() * s.buildings.length)];
    if (!b) break;
    const x = b.x - 1 + Math.floor(Math.random() * ((b.w ?? 1) + 3));
    const y = b.y + Math.floor(Math.random() * ((b.h ?? 1) + 2));
    if (inBase(x, y)) s.junk.push({ x: x + Math.random() * 0.8, y: y + Math.random() * 0.8, k: Math.floor(Math.random() * JUNK_KINDS) });
  }
  const today = dayOf(s);
  if (s.marks) s.marks = s.marks.filter((m) => today - m.day < MARK_DAYS[m.k]);
}

/** Idle hands pick up the litter, now and then. */
export function tidy(s: GameState, idle: number, dt: number): void {
  if (!s.junk?.length || idle <= 0) return;
  if (Math.random() < Math.min(1, idle * TIDY * dt)) s.junk.splice(Math.floor(Math.random() * s.junk.length), 1);
}

/** Someone died: they get a grave outside the fence. */
export function bury(s: GameState, name: string, how?: string): void {
  (s.graves ??= []).push({ name, day: dayOf(s) + 1, at: s.time, ...(how ? { how } : {}) });
  lastWords(s, name);
}

/** The gate's tile: in the south fence, below the middle of the main building. */
export function gateTile(s: GameState): { x: number; y: number } {
  const hq = s.buildings.find((b) => b.type === 'hq');
  const r = hq ? rectOf(hq) : { x: MAP_SIZE / 2, w: 0 };
  return { x: Math.min(MAP_SIZE - 4, Math.max(3, Math.floor(r.x + r.w / 2))), y: MAP_SIZE - 1 };
}

export const GRAVE_W = 16;
export const GRAVE_H = 22;

/** Where grave number i stands, outside the south fence east of the gate: its top-left, in world pixels. */
export function gravePos(s: GameState, i: number): { x: number; y: number } {
  const g = gateTile(s);
  const row = Math.floor(i / 12);
  return { x: (g.x + 2) * TILE + (i % 12) * 24 + (row % 2) * 12, y: MAP_SIZE * TILE + 2 + row * 26 };
}

/** A pushed-down stretch of fence stood back up: remember what it was patched with. */
export function mend(s: GameState, x: number, y: number): void {
  s.mends = (s.mends ?? []).filter((m) => m.x !== x || m.y !== y);
  s.mends.push({ x, y, k: Math.floor(Math.random() * MEND_KINDS) });
}

/** After a fight at the fence: blood where they fell, drag marks where the bodies were hauled off, scorch where it burned. */
export function fightMarks(s: GameState, dead: { x: number; y: number }[], burnt: { x: number; y: number }[]): void {
  const day = dayOf(s);
  const out = (s.marks ?? []).slice(-120);
  for (const d of dead) {
    if (d.x < -1 || d.y < -1 || d.x > MAP_SIZE + 1 || d.y > MAP_SIZE + 1) continue;
    out.push({ x: d.x, y: d.y, k: 'blood', day });
    // Come morning the bodies are dragged out past the fence, toward the nearest side
    const cx = d.x - MAP_SIZE / 2;
    const cy = d.y - MAP_SIZE / 2;
    const a = Math.abs(cx) > Math.abs(cy) ? (cx > 0 ? 0 : Math.PI) : cy > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (Math.random() < 0.6) out.push({ x: d.x, y: d.y, k: 'drag', day, a: a + (Math.random() - 0.5) * 0.6 });
  }
  for (const b of burnt) out.push({ x: b.x, y: b.y, k: 'scorch', day });
  s.marks = out;
}

/** Where people line up to go through the gate (tiles): its middle, a step inside, and a step outside. */
export function gatePoint(s: GameState): { x: number; in: number; out: number } {
  const g = gateTile(s);
  return { x: g.x + 0.5, in: MAP_SIZE - 1.5, out: MAP_SIZE + 0.35 };
}
