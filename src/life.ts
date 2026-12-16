// Life at the base (step 15e): where people go and what they do when nobody gave them a job,
// and the moments that happen on their own. Up at dawn, small habits through the day, supper
// together at the Kitchen, the fire after dark; a funeral at a new grave, a birthday, a fist
// fight when tempers are short, someone crying alone, people walking over to meet the squad at
// the gate, and everyone stopping to look when gunfire carries from somewhere close.
// It's for the look only: nothing here changes who works, eats, sleeps or fights. It's kept in
// memory and never saved: after a reload everyone simply picks again.

import { MAP_SIZE, WALK_SPEED } from './data';
import { GameState, Survivor, buildingAt, debrisAt, hq, rectOf } from './state';
import { burning } from './fire';
import { SITE_POS, cityZone } from './city';
import { GRAVE_H, GRAVE_W, gatePoint, gravePos } from './history';
import { TILE } from './view';
import { fellOut } from './kin';

type Log = (msg: string) => void;

export type Doing =
  | 'wander' | 'meal' | 'fire' | 'smoke' | 'read' | 'gun' | 'sweep' | 'whittle' | 'cards' | 'cry'
  | 'funeral' | 'greet' | 'brawl' | 'ring';

/** What one person is doing, and where. */
export interface Plan {
  doing: Doing;
  key: string; // what it was picked for: when that changes, they pick again
  until: number; // game time
  x: number; // where, in tiles
  y: number;
  r?: number; // wanders within this far of x, y (missing: stands or sits right there)
  sit?: boolean;
  look?: { x: number; y: number }; // faces this way, standing still
  with?: number; // the other one, at cards or in a fight
}

const N = MAP_SIZE;
const plans = new Map<number, Plan>();

/** A funeral at a new grave: everyone at home walks out to it by day. */
let funeral: { x: number; y: number; from: number; until: number } | null = null;
/** Two people at each other's throats, and the rest round them. */
let brawl: { a: number; b: number; x: number; y: number; until: number } | null = null;
/** The squad's home: people walk over to the gate to meet them. */
let greet: { until: number } | null = null;
/** Whose birthday it is tonight, at supper. */
let birthday: { id: number; until: number } | null = null;
/** A noise from somewhere close: gunfire, a racket, a car alarm. Everyone stops and looks that way. */
let heard: { x: number; y: number; until: number } | null = null;
let graveCount = -1; // graves the last time we looked: a new one means a funeral
let noiseSeen: Record<string, number> | null = null; // the city's noise the last time we looked
let lastBrawlDay = -9;
let gameSeen = -1; // the game all this is about (its seed)

/** Far-off sounds for the base screen to play: a shot, or a car alarm or racket. */
export interface FarSound { kind: 'shot' | 'alarm'; pan: number }
const sounds: FarSound[] = [];
export const takeSounds = (): FarSound[] => sounds.splice(0);

/** For the base screen: what someone is doing now, if anything special. */
export function lifeOf(v: Survivor): Plan | null {
  return plans.get(v.id) ?? null;
}
/** For the base screen: where everyone is looking, if a noise made them turn. */
export const heardFrom = (s: GameState): { x: number; y: number } | null => (heard && s.time < heard.until ? heard : null);
/** For the base screen: the birthday can with its candle, at the middle of supper. */
/** Whose birthday it is tonight, if anyone's. */
export const birthdayWho = (s: GameState): Survivor | null =>
  (birthday && s.time < birthday.until ? s.survivors.find((v) => v.id === birthday!.id) ?? null : null);
export function cakeAt(s: GameState): { x: number; y: number } | null {
  if (!birthday || s.time >= birthday.until) return null;
  const h = s.time % 24;
  return h >= SUPPER && h < FIRE_TO ? supperSpot(s) : null;
}

/** When the Hollows for tonight's attack start gathering in the trees: a while after dusk. */
export function gatherFrom(s: GameState): number | null {
  const a = s.attack;
  if (!a) return null;
  const day = Math.floor((a.at - 21) / 24);
  return day * 24 + 18.4 + ((a.at * 7.919) % 1) * 0.8;
}

/** Hollows close: a crowd gathering for tonight, or a horde passing near. Crows and the cat know. */
export function hollowsNear(s: GameState): boolean {
  const g = gatherFrom(s);
  if (g !== null && s.time >= g) return true;
  const me = SITE_POS[s.site];
  return s.hordes.some((h) => Math.hypot(h.x - me.x, h.y - me.y) < 1.5);
}

// ---------- The day ----------

const DAWN = 6;
const DAY = 8; // after a slow start: habits and chores
const SUPPER = 18;
const FIRE = 19.5; // after supper: the fire
const FIRE_TO = 22; // bed (state.ts BED_FROM)

const hourOf = (t: number) => ((t % 24) + 24) % 24;
const dayOf = (t: number) => Math.floor(t / 24);
/** Did the clock pass hour h of the day between before and now? */
const crossed = (before: number, now: number, h: number) => Math.floor((now - h) / 24) !== Math.floor((before - h) / 24);
/** A number from 0 to 1 that's always the same for the same inputs. */
const hash = (...n: number[]) => {
  let x = 2166136261;
  for (const v of n) x = Math.imul(x ^ Math.floor(v * 1000), 16777619);
  return ((x >>> 0) % 100000) / 100000;
};

/** A birthday for everyone: a day of the 60-day year, the same every time. */
const birthdayOf = (s: GameState, v: Survivor) => Math.floor(hash(s.seed, v.id, 7) * 60);

function blocked(s: GameState, x: number, y: number): boolean {
  return x < 1 || y < 1 || x >= N - 1 || y >= N - 1 || !!buildingAt(s, x, y) || !!debrisAt(s, x, y);
}

/** The nearest open tile to a point, searching outward a little. Returns the middle of it. */
function openNear(s: GameState, x: number, y: number): { x: number; y: number } {
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  for (let r = 0; r < 6; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (!blocked(s, fx + dx, fy + dy)) return { x: fx + dx + 0.5, y: fy + dy + 0.5 };
      }
    }
  }
  return { x, y };
}

/** Just outside a building's door (they face south). */
function doorOf(s: GameState, type: string): { x: number; y: number } | null {
  const b = s.buildings.find((o) => o.built && o.type === type);
  if (!b) return null;
  const r = rectOf(b);
  return openNear(s, r.x + r.w / 2, r.y + r.h + 0.55);
}
const hqDoor = (s: GameState) => {
  const r = rectOf(hq(s));
  return openNear(s, r.x + r.w / 2, r.y + r.h + 0.55);
};
const supperSpot = (s: GameState) => doorOf(s, 'kitchen') ?? hqDoor(s);

/** The fire people sit round after supper: the burning one nearest the main building, or none. */
function fireSpot(s: GameState): { x: number; y: number } | null {
  const h = rectOf(hq(s));
  let best: { x: number; y: number; d: number } | null = null;
  for (const b of s.buildings) {
    if (!burning(s, b)) continue;
    const d = Math.hypot(b.x - h.x, b.y - h.y);
    if (!best || d < best.d) best = { x: b.x + 0.5, y: b.y + 0.62, d };
  }
  return best;
}

/** A place in a ring round a middle point, for the i-th of n people, on open ground. */
function ringSpot(s: GameState, c: { x: number; y: number }, i: number, n: number, r: number, from = 0, to = Math.PI * 2): { x: number; y: number } {
  const span = to - from;
  const full = span >= Math.PI * 2 - 0.01;
  for (let tries = 0; tries < 6; tries++) {
    const a = from + (span * (i + (full ? 0 : 0.5))) / Math.max(1, full ? n : n) + tries * 0.4;
    const rr = r + Math.floor(tries / 2) * 0.5;
    const x = c.x + Math.cos(a) * rr;
    const y = c.y + Math.sin(a) * rr * 0.8;
    const inside = c.y < N - 1;
    if (!inside || !blocked(s, Math.floor(x), Math.floor(y))) return { x, y };
  }
  return openNear(s, c.x, c.y + r);
}

/** A spot one tile in from the fence, on a side picked by k (0 to 1). */
function byFence(s: GameState, k: number, k2: number): { x: number; y: number; out: { x: number; y: number } } {
  const side = Math.floor(k * 4);
  const along = 2 + Math.floor(k2 * (N - 4));
  const [x, y, ox, oy] = side === 0 ? [along, 1, along, -3] : side === 1 ? [N - 2, along, N + 3, along] : side === 2 ? [along, N - 2, along, N + 3] : [1, along, -3, along];
  const p = openNear(s, x + 0.5, y + 0.5);
  return { ...p, out: { x: ox + 0.5, y: oy + 0.5 } };
}

/** Is someone free for all this (no job, no building site, at home, awake)? */
const idleNow = (v: Survivor) => v.job === null && !v.site && !v.away;

// ---------- Moments ----------

/** Called every tick, before anyone walks: notices new graves, noises, birthdays and short tempers. */
export function lifeTick(s: GameState, dt: number, log: Log): void {
  if (s.seed !== gameSeen) {
    // Another game (a new one, or a save loaded): nothing carries over
    gameSeen = s.seed;
    plans.clear();
    funeral = brawl = null;
    greet = birthday = heard = null;
    graveCount = -1;
    noiseSeen = null;
  }
  const now = s.time;
  const before = now - dt;
  const h = hourOf(now);

  // A new grave: the funeral, the next daylight morning or afternoon
  const graves = s.graves?.length ?? 0;
  if (graveCount >= 0 && graves > graveCount) holdFuneral(s, h >= 7 && h < 15 ? now + 1 : dayOf(now + (h >= 15 ? 24 : 0)) * 24 + 8.5);
  graveCount = graves;
  if (funeral && now >= funeral.until) funeral = null;

  // Gunfire or a racket somewhere close: everyone stops and turns that way. (Your own squad's fight too.)
  if (noiseSeen) {
    const me = SITE_POS[s.site];
    for (const [zone, n] of Object.entries(s.noise ?? {})) {
      const was = noiseSeen[zone] ?? 0;
      if (zone === 'base' || n < was + 2) continue;
      const z = cityZone(zone);
      if (!z) continue;
      const dx = z.x - me.x;
      const dy = z.y - me.y;
      const d = Math.hypot(dx, dy);
      if (d > 6 || d < 0.01) continue; // too far to carry
      heard = { x: N / 2 + (dx / d) * 40, y: N / 2 + (dy / d) * 40, until: now + 0.7 };
      sounds.push({ kind: n - was >= 10 ? 'alarm' : 'shot', pan: Math.max(-1, Math.min(1, dx / d)) });
      if (sounds.length > 3) sounds.shift(); // nobody's listening (the test bot): don't pile them up
    }
  }
  noiseSeen = { ...(s.noise ?? {}) };

  // A birthday, at supper
  if (crossed(before, now, SUPPER)) {
    const today = dayOf(now) % 60;
    const who = s.survivors.find((v) => !v.away && birthdayOf(s, v) === today);
    if (who) {
      birthday = { id: who.id, until: dayOf(now) * 24 + FIRE_TO };
      log(`🎂 It's ${who.name}'s birthday. Someone found a candle and stuck it in a can of peaches.`);
    }
  }
  if (birthday && now >= birthday.until) birthday = null;

  // Short tempers: when people are miserable, hungry or thirsty, two of the idle ones may come to blows
  if (crossed(before, now, 13) && dayOf(now) - lastBrawlDay >= 3) {
    const home = s.survivors.filter((v) => !v.away);
    const low = home.reduce((n, v) => n + v.morale, 0) / Math.max(1, home.length) < 40;
    const idle = home.filter(idleNow).sort((a, b) => a.morale - b.morale);
    if ((low || s.hungerHours > 6 || s.thirstHours > 3) && idle.length >= 2 && Math.random() < 0.35) startBrawl(s, idle[0], idle[1], log);
  }
  if (brawl && now >= brawl.until) brawl = null;
  if (greet && now >= greet.until) greet = null;
  if (heard && now >= heard.until) heard = null;
  if (h < DAWN && plans.size) plans.clear(); // the small hours: everyone's in bed or on watch
}

/** A funeral at the newest grave, starting at `from`: four hours to walk out, stand there and come back. */
function holdFuneral(s: GameState, from: number): void {
  const p = gravePos(s, (s.graves?.length ?? 1) - 1);
  funeral = { x: (p.x + GRAVE_W / 2) / TILE, y: (p.y + GRAVE_H - 2) / TILE, from, until: from + 4 };
}

const BRAWL_OVER = [
  'the last tin of peaches', 'whose turn it was on watch', 'a borrowed knife that came back blunt', 'who left the gate open',
  'nothing anyone could remember an hour later', 'a pair of dry socks', 'who ate the sugar',
];

function startBrawl(s: GameState, a: Survivor, b: Survivor, log: Log): void {
  const p = openNear(s, (a.x + b.x) / 2, (a.y + b.y) / 2);
  brawl = { a: a.id, b: b.id, x: p.x, y: p.y, until: s.time + 1.2 };
  lastBrawlDay = dayOf(s.time);
  const over = BRAWL_OVER[Math.floor(Math.random() * BRAWL_OVER.length)];
  log(`👊 ${a.name} and ${b.name} came to blows over ${over}. The others pulled them apart.`);
  fellOut(s, a, b); // rivals now (kin.ts)
}

/** The squad (or a scout) is home: they come in through the gate, and people walk over to meet them. */
export function homecoming(s: GameState, ids: number[]): void {
  const g = gatePoint(s);
  ids.forEach((id, i) => {
    const v = s.survivors.find((o) => o.id === id);
    if (!v) return;
    v.x = v.tx = g.x + (i % 3) * 0.35 - 0.35;
    v.y = v.ty = g.out + 0.3 + Math.floor(i / 3) * 0.4;
    plans.delete(id);
  });
  greet = { until: s.time + 1.2 };
}

// ---------- Picking what to do ----------

/** The habits, with how likely each is: some people lean one way. */
function habit(v: Survivor, r: number): Doing {
  const w: [Doing, number][] = [
    ['wander', 2], ['smoke', 1.5], ['read', 1.5], ['gun', v.skill === 'shooter' ? 3 : 1], ['sweep', v.trait === 'hardworker' ? 2.5 : 1],
    ['whittle', v.skill === 'builder' || v.skill === 'mechanic' ? 2 : 1], ['cards', 2],
  ];
  let k = r * w.reduce((n, [, x]) => n + x, 0);
  for (const [d, x] of w) if ((k -= x) <= 0) return d;
  return 'wander';
}

/** Picks what someone does, for this part of the day. */
function pick(s: GameState, v: Survivor, key: string, crowd: Survivor[]): Plan {
  const now = s.time;
  const h = hourOf(now);
  const i = crowd.indexOf(v);
  const n = crowd.length;
  if (key.startsWith('funeral')) {
    const c = funeral!;
    const p = ringSpot(s, c, i, n, 0.9 + n * 0.06, 0.15 * Math.PI, 0.85 * Math.PI);
    return { doing: 'funeral', key, until: c.until, x: p.x, y: p.y, look: c };
  }
  if (key.startsWith('brawl')) {
    const c = brawl!;
    if (v.id === c.a || v.id === c.b) {
      const side = v.id === c.a ? -1 : 1;
      return { doing: 'brawl', key, until: c.until, x: c.x + side * 0.28, y: c.y, look: { x: c.x - side, y: c.y }, with: v.id === c.a ? c.b : c.a };
    }
    const p = ringSpot(s, c, i, n, 1.3);
    return { doing: 'ring', key, until: c.until, x: p.x, y: p.y, look: c };
  }
  if (key.startsWith('greet')) {
    const g = gatePoint(s);
    const p = ringSpot(s, { x: g.x, y: g.in - 0.4 }, i, n, 0.9, -0.95 * Math.PI, -0.05 * Math.PI);
    return { doing: 'greet', key, until: greet!.until, x: p.x, y: p.y, look: { x: g.x, y: g.out } };
  }
  if (h >= SUPPER && h < FIRE) {
    const c = supperSpot(s);
    const p = ringSpot(s, c, i, n, 0.8 + n * 0.05);
    return { doing: 'meal', key, until: dayOf(now) * 24 + FIRE, x: p.x, y: p.y, sit: true, look: c };
  }
  if (h >= FIRE) {
    const f = fireSpot(s);
    const c = f ?? hqDoor(s);
    const p = ringSpot(s, c, i, n, f ? 1.1 : 0.9 + n * 0.05);
    return { doing: 'fire', key, until: dayOf(now) * 24 + FIRE_TO, x: p.x, y: p.y, sit: i % 3 !== 2, look: c };
  }
  const r = hash(v.id, dayOf(now), Math.floor(h / 2.5));
  const until = Math.min(dayOf(now) * 24 + SUPPER, now + 1.5 + r * 1.5);
  if (h < DAY) {
    // Up at dawn: a slow start by the door, stretching, looking at the sky
    const c = hqDoor(s);
    return { doing: 'wander', key, until, x: c.x, y: c.y + 0.6, r: 1.4 };
  }
  // Someone miserable goes off alone and cries where nobody can see
  if (v.morale < 30 && r < 0.6) {
    const f = byFence(s, hash(v.id, 3), hash(v.id, dayOf(now)));
    return { doing: 'cry', key, until, x: f.x, y: f.y, sit: true, look: f.out };
  }
  const d = habit(v, r);
  if (d === 'cards') {
    // Cards takes two: the next free person sits down opposite
    const other = crowd.find((o) => o !== v && (!plans.get(o.id) || plans.get(o.id)!.doing === 'wander' || plans.get(o.id)!.key !== key));
    if (other) {
      const c = openNear(s, (doorOf(s, 'commons') ?? hqDoor(s)).x + (hash(v.id, 9) - 0.5) * 3, (doorOf(s, 'commons') ?? hqDoor(s)).y + 1 + hash(v.id, 11) * 1.5);
      const mine: Plan = { doing: 'cards', key, until, x: c.x - 0.32, y: c.y, sit: true, look: { x: c.x + 1, y: c.y }, with: other.id };
      plans.set(other.id, { doing: 'cards', key, until, x: c.x + 0.32, y: c.y, sit: true, look: { x: c.x - 1, y: c.y }, with: v.id });
      return mine;
    }
    return { doing: 'wander', key, until, ...hqDoor(s), r: 2 };
  }
  if (d === 'smoke') {
    const f = byFence(s, hash(v.id, 5, dayOf(now)), r);
    return { doing: 'smoke', key, until, x: f.x, y: f.y, look: f.out };
  }
  if (d === 'sweep') {
    const c = hqDoor(s);
    return { doing: 'sweep', key, until, x: c.x, y: c.y + 0.5, r: 1.3 };
  }
  if (d === 'read' || d === 'gun' || d === 'whittle') {
    // Sat by a door: their own bed's, or the main building's
    const near = d === 'gun' ? doorOf(s, 'armory') ?? hqDoor(s) : hqDoor(s);
    const c = openNear(s, near.x + (hash(v.id, 13) - 0.5) * 4, near.y + hash(v.id, 17) * 2);
    return { doing: d, key, until, x: c.x + (hash(v.id, 19) - 0.5) * 0.4, y: c.y, sit: true };
  }
  const c = hqDoor(s);
  return { doing: 'wander', key, until, x: c.x, y: c.y - 0.2, r: 2.2 };
}

/** What part of the day it is for someone, or what moment they're caught up in. */
function keyOf(s: GameState, working: boolean): string | null {
  const now = s.time;
  const h = hourOf(now);
  if (funeral && now >= funeral.from && now < funeral.until) return `funeral${funeral.from}`;
  if (working) return null;
  if (brawl && now < brawl.until) return `brawl${brawl.until}`;
  if (greet && now < greet.until && h >= DAWN) return `greet${greet.until}`;
  if (h < DAWN || h >= FIRE_TO) return null;
  const d = dayOf(now);
  if (h >= FIRE) return `fire${d}`;
  if (h >= SUPPER) return `meal${d}`;
  if (h < DAY) return `dawn${d}`;
  return `day${d}`;
}

/**
 * Moves one person the way their life takes them, if it does, and returns true. `busy` is what
 * the rules already have them doing: 'idle' (free), 'work' (a job or a building site), or 'bed' or
 * 'watch' at night. Only free people follow habits; a funeral takes everyone who's up.
 */
export function lifeStep(s: GameState, v: Survivor, busy: 'idle' | 'work' | 'bed' | 'watch', dt: number, crowds: Map<string, Survivor[]>): boolean {
  // A noise from somewhere: they stop where they are and look
  if (heard && s.time < heard.until && busy !== 'bed') return true;
  if (busy === 'bed' || busy === 'watch') {
    plans.delete(v.id);
    return false;
  }
  const key = keyOf(s, busy === 'work');
  if (!key) {
    plans.delete(v.id);
    return false;
  }
  let p = plans.get(v.id);
  if (!p || p.key !== key || s.time >= p.until) {
    const crowd = crowds.get(key) ?? [v];
    p = pick(s, v, key, crowd);
    plans.set(v.id, p);
  }
  if (p.r) {
    // Wandering round a spot: a new place to stand every so often
    if (Math.hypot(v.tx - p.x, v.ty - p.y) > p.r + 0.05 || (v.x === v.tx && v.y === v.ty && (v.wait -= dt) <= 0)) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * p.r;
      const t = openNear(s, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.7);
      v.tx = t.x + (Math.random() - 0.5) * 0.5;
      v.ty = t.y + (Math.random() - 0.5) * 0.4;
      v.wait = p.doing === 'sweep' ? 0.3 + Math.random() * 0.5 : 1 + Math.random() * 2;
    }
  } else {
    v.tx = p.x;
    v.ty = p.y;
  }
  stepTo(s, v, v.tx, v.ty, dt * (p.doing === 'sweep' ? 0.4 : 1));
  return true;
}

/** Who's caught up in each moment or part of the day right now, so they can stand in a ring. */
export function lifeCrowds(s: GameState, busyOf: (v: Survivor) => 'idle' | 'work' | 'bed' | 'watch'): Map<string, Survivor[]> {
  const out = new Map<string, Survivor[]>();
  for (const v of s.survivors) {
    if (v.away) continue;
    const b = busyOf(v);
    if (b === 'bed' || b === 'watch') continue;
    const k = keyOf(s, b === 'work');
    if (!k) continue;
    if (!out.has(k)) out.set(k, []);
    out.get(k)!.push(v);
  }
  return out;
}

/**
 * Walks toward a point. Going out past the fence or coming back in, they line up with the gate
 * and go through it, instead of walking through the fence.
 */
export function stepTo(s: GameState, v: Survivor, x: number, y: number, dt: number): void {
  const g = gatePoint(s);
  const out = (yy: number) => yy > N - 0.9;
  let tx = x;
  let ty = y;
  if (out(v.y) !== out(y)) {
    tx = g.x;
    ty = Math.abs(v.x - g.x) > 0.25 ? (out(v.y) ? g.out : g.in) : out(v.y) ? g.in : g.out;
  }
  const dx = tx - v.x;
  const dy = ty - v.y;
  const d = Math.hypot(dx, dy);
  const step = WALK_SPEED * dt;
  if (d > step) {
    v.x += (dx / d) * step;
    v.y += (dy / d) * step;
  } else {
    v.x = tx;
    v.y = ty;
  }
}

// ---------- For the sandbox ----------

/** Sets a moment off now, to look at it in the sandbox. */
export const lifeForce = {
  birthday(s: GameState): void {
    const v = s.survivors.find((o) => !o.away);
    if (v) birthday = { id: v.id, until: dayOf(s.time) * 24 + FIRE_TO };
  },
  brawl(s: GameState): void {
    const idle = s.survivors.filter(idleNow);
    if (idle.length >= 2) startBrawl(s, idle[0], idle[1], () => {});
  },
  funeral(s: GameState): void {
    graveCount = s.graves?.length ?? 0;
    if (graveCount) holdFuneral(s, s.time);
  },
  noise(s: GameState): void {
    heard = { x: -20, y: N / 2, until: s.time + 0.7 };
    sounds.push({ kind: 'shot', pan: -1 });
  },
};
