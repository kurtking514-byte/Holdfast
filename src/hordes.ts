// Hordes on the city map (step 12c, section 14.4). Every few days a big group of Hollows walks
// into Kestrel Falls from the towns around it: real Hollows, new to the city, that join the
// streets wherever they break up. A horde doesn't know the city (12h): it moves at night,
// drifting along the roads more or less at random, and only turns toward what it can hear, see
// or smell from where it is: gunfire from far off, firelight from a few blocks, voices and the
// smell of the living close up. A big, bright base still gets found more, by chance. Where it
// ends up, it's the night's attack: on your base, on a faction's home or zone, or it fills an
// empty zone.
// A staffed Radio Tower tells you where each one is and which way it's heading. You can go
// quiet (no fires, no trips), or lure one somewhere else with a loud trip.

import { listening } from './spies';
import { BUILDINGS } from './data';
import type { GameState } from './state';
import { CITY, SITE_POS, cityZone, the } from './city';
import { MAP_X0, MAP_X1, MAP_Y0, MAP_Y1 } from './geo';
import { hordeStep, routeVia } from './river';
import { FACTIONS, FACTION_IDS, FactionId, factionAt, nameIn, newsOf } from './factions';
import { fromStreets, isCalm, siege, theDeadRise } from './hollows';
import { Side, homeAttack } from './siege';
import { isNight } from './zones';
import { HUM, hearerHome } from './hum';
import { HORDE_NEST, startNest } from './nests';
import { generatorFires } from './power';
import { waveHorde } from './endless';

type Log = (msg: string) => void;

export interface Horde {
  id: number;
  x: number; // on the city map, in map cells
  y: number;
  size: number;
  target: string | null; // 'base', a zone id or a faction's home zone id
  idle: number; // dusks in a row with nothing to draw it
  wx?: number; // where it's drifting to when nothing draws it (a place on the map)
  wy?: number;
  told: string | null; // the target the player last heard about
  seen: boolean; // the player has been told it's there at all
}

export const HORDE_FROM = 12; // the first day one can walk into town: time for a new base to find its feet
const EVERY_MIN = 5; // days between them
const EVERY_MAX = 9;
const SIZE_BASE = 16;
const SIZE_PER_DAY = 1.2; // day 30: about 50, day 60: about 90
const MAX_HORDES = 3;
export const SPEED = 0.5; // map cells an hour, at night only: about 5 a night
const DRAW_PERSON = 0.1; // each person at a place
const DRAW_FIRE = 0.5; // each fire burning there tonight
const QUIET = 0.15; // what's left of a base's pull when it goes quiet
const DIST_FALLOFF = 0.35; // a place twice as far draws less
const BREAK_UP = 6; // dusks with nothing to draw it before it breaks up into the streets
// What a horde can sense, and from how far, in map cells (the town is 12 across)
const HEAR = 0.7; // gunfire and racket: this far for every point of noise (a loud trip: most of the town)...
const HEAR_MAX = 8;
const SEE_FIRE = 1.6; // firelight and smoke at night: a few blocks...
const SEE_FIRE_PER = 0.5; // ...and further the more fires (by the square root)
const SMELL = 0.6; // voices, cooking and the smell of the living: close up...
const SMELL_PER = 0.3; // ...a bit further for a crowd (by the square root of the people)
const DRIFT_NEAR = 1.5; // where it drifts to next: a place this far off at least...
const DRIFT_FAR = 5; // ...and no further
const ROAD_PULL = 2; // a place on the highway or the main roads is twice as likely to be next
export const LURE_NOISE = 10; // a loud trip: like fifty shots
const LURE_CAUGHT = 0.35; // the chance the lure is caught, with a horde right there
const ALARM_CAUGHT = 0.08; // with the Tollmen's trick: a car alarm on a timer, and they're long gone when it goes off
const ALARM_LOUD = 1.5; // and it's louder: a car alarm carries further than pots and a horn
const GATHER = 1.5; // on the last stretch, Hollows from the streets it pulls along for each person at the place it's going
const SEE_FROM_BASE = 3; // map cells: close enough for your people to see it without a radio

/** Where they walk in from: the highway at either end, and the roads from the west. */
const ENTRIES = [
  { x: 11.1, y: MAP_Y0, from: 'down the highway from the north' },
  { x: 11.1, y: MAP_Y1, from: 'up the highway from the south' },
  { x: MAP_X0, y: 7.5, from: 'along the west road' },
  { x: MAP_X0, y: 11.1, from: 'along the county road from the southwest' },
  { x: MAP_X1, y: 7.5, from: 'along the state road from the east' },
];

/** A staffed Radio Tower: you hear where every horde is and where it's going. */
export const radioOn = (s: GameState) => s.buildings.some((b) => b.built && BUILDINGS[b.type].recruit && b.workers.length > 0);

/** How the player knows about this horde, if they do: a radio, seeing it from the fence, or
 * someone at the base who hears the Hum feeling it near, or coming their way. */
function knownBy(s: GameState, h: Horde): 'radio' | 'see' | 'hum' | null {
  if (radioOn(s)) return 'radio';
  if ((s.factions.choir.tells ?? 0) > s.time && !s.factions.choir.gone) return 'radio'; // the Choir tell you, as thanks (pasts.ts)
  if (listening(s, 'choir') || listening(s, 'tollmen')) return 'radio'; // your spy with the ones who steer them (spies.ts)
  const b = SITE_POS[s.site];
  const d = Math.hypot(h.x - b.x, h.y - b.y);
  if (d <= SEE_FROM_BASE) return 'see';
  if (hearerHome(s) && (d <= HUM.SENSE || h.target === 'base')) return 'hum';
  return null;
}

/** Does the player know about this horde? */
export const hordeKnown = (s: GameState, h: Horde) => knownBy(s, h) !== null;

/** Where a target is on the map. */
export function targetPos(s: GameState, id: string): { x: number; y: number } | null {
  if (id === 'base') return SITE_POS[s.site];
  const z = cityZone(id);
  return z ? { x: z.x, y: z.y } : null;
}

/** "your base", "the Old Church", "Maple Row". */
export function targetName(s: GameState, id: string): string {
  if (id === 'base') return 'your base';
  const z = cityZone(id);
  const fid = factionAt(id);
  if (fid && s.factions[fid].met) return `${nameIn(fid)} at ${the(z?.name ?? '')}`;
  return the(z?.name ?? 'somewhere');
}

const raining = (s: GameState) => s.weather.kind === 'rain' || s.weather.kind === 'storm';

/** How far off a horde can sense a place: its noise, its fires, or its people, whichever carries furthest. */
function reach(people: number, fires: number, noise: number): number {
  return Math.max(
    people > 0 ? SMELL + SMELL_PER * Math.sqrt(people) : 0,
    fires > 0 ? SEE_FIRE + SEE_FIRE_PER * Math.sqrt(fires) : 0,
    noise > 0 ? Math.min(HEAR_MAX, noise * HEAR) : 0,
  );
}

/** Everything that might draw a horde tonight, how strongly, and from how far it can be sensed. */
function draws(s: GameState): { id: string; draw: number; reach: number }[] {
  const out: { id: string; draw: number; reach: number }[] = [];
  // Your base: voices and cooking, and the fires, unless you've gone quiet
  const home = s.survivors.filter((v) => !v.away).length;
  if (home) {
    let fires = s.quiet || raining(s) || s.res.wood <= 0 ? 0 : s.buildings.filter((b) => b.built && BUILDINGS[b.type].fire).length;
    fires += generatorFires(s); // floodlights and an engine running all night
    const pull = home * DRAW_PERSON + fires * DRAW_FIRE;
    const noise = s.noise.base ?? 0;
    out.push({ id: 'base', draw: (s.quiet ? pull * QUIET : pull) + noise, reach: reach(s.quiet ? home * QUIET : home, fires, noise) });
  }
  // The factions' homes, by the same rules
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    if (f.gone || f.people <= 0) continue;
    const fires = f.stock.wood > 0 && !raining(s) ? Math.ceil(f.people / 8) : 0;
    const home = FACTIONS[id].home;
    const noise = s.noise[home] ?? 0;
    out.push({ id: home, draw: f.people * DRAW_PERSON + fires * DRAW_FIRE + noise, reach: reach(f.people, fires, noise) });
  }
  // Fresh noise in the zones: gunfire, a faction war, a loud trip
  for (const [zone, n] of Object.entries(s.noise)) {
    const r = s.city[zone];
    if (!r || r.claimed || factionAt(zone)) continue;
    out.push({ id: zone, draw: n, reach: reach(0, 0, n) });
  }
  return out;
}

/** Picks where a horde goes: of what it can sense from where it is, the strongest pull, weakened with distance. */
function aim(s: GameState, h: Horde): string | null {
  let best: string | null = null;
  let bestScore = 0;
  for (const d of draws(s)) {
    const p = targetPos(s, d.id);
    if (!p) continue;
    const dist = Math.hypot(p.x - h.x, p.y - h.y);
    if (dist > d.reach) continue; // too far off to hear, see or smell
    const score = d.draw / (1 + dist * DIST_FALLOFF);
    if (score > bestScore) {
      bestScore = score;
      best = d.id;
    }
  }
  return best;
}

/** On the highway or one of the main roads through town. */
const onRoad = (x: number, y: number) => Math.abs(x - 11.1) < 0.8 || Math.abs(y - 7.5) < 0.8 || Math.abs(y - 11.1) < 0.8;

/** Stops along the highway and the main roads, for a horde to drift between. */
const ROAD_STOPS = [
  ...[-5.5, -3.5, -1.5, 1.5, 5.5, 7.5, 9.5, 11.5].map((y) => ({ x: 11.1, y })),
  ...[-1.5, 1.5, 3.5, 5.5, 7.5, 9.5, 12.5].map((x) => ({ x, y: 7.5 })),
  ...[-1.5, 1.5, 3.5, 5.5, 7.5, 9.5, 12.5].map((x) => ({ x, y: 11.1 })),
];

/** Nothing draws it: it picks somewhere a few blocks off to drift to, the roads more often than not. */
function drift(s: GameState, h: Horde): void {
  const spots = [...CITY.filter((z) => z.site !== s.site), SITE_POS[s.site], ...ROAD_STOPS].map((p) => ({ x: p.x, y: p.y, d: Math.hypot(p.x - h.x, p.y - h.y) }));
  let pool = spots.filter((p) => p.d >= DRIFT_NEAR && p.d <= DRIFT_FAR);
  if (!pool.length) pool = spots.filter((p) => p.d >= DRIFT_NEAR);
  const weight = (p: { x: number; y: number }) => (onRoad(p.x, p.y) ? ROAD_PULL : 1);
  let roll = Math.random() * pool.reduce((n, p) => n + weight(p), 0);
  const pick = pool.find((p) => (roll -= weight(p)) <= 0) ?? pool[0];
  h.wx = pick?.x ?? h.x;
  h.wy = pick?.y ?? h.y;
}

/** The place nearest a horde, to say where it is. */
function nearName(h: Horde): string {
  let best = CITY[0];
  for (const z of CITY) if (Math.hypot(z.x - h.x, z.y - h.y) < Math.hypot(best.x - h.x, best.y - h.y)) best = z;
  return the(best.name);
}

/** About how long until it gets there, in words. */
function etaText(s: GameState, h: Horde): string {
  const p = h.target && targetPos(s, h.target);
  if (!p) return '';
  const nights = routeVia(s, h, p, 'horde').dist / (SPEED * 10);
  return nights <= 1 ? 'It could be there tonight.' : nights <= 2 ? 'It could be there in a night or two.' : 'It will take it a few nights to get there.';
}

/** Tells the player where a horde is going, if they can know, and if it's news. */
function tell(s: GameState, h: Horde, log: Log): void {
  const how = knownBy(s, h);
  if (!how || (h.seen && h.target === h.told)) return;
  const first = !h.seen;
  h.seen = true;
  h.told = h.target;
  if (how === 'hum') {
    // They feel it, but can't count it or say where it's going, unless it's coming here
    const who = hearerHome(s)!.name;
    if (h.target === 'base') log(`🎧 ${who} goes pale. "They're coming. A lot of them. This way." Someone who hears the Hum hears a horde coming. Go quiet, lure it off, or get ready.`);
    else if (first) log(`🎧 ${who} says there's a horde out there, a big one, not far off. They can hear it.`);
    return;
  }
  if (!h.target) {
    if (!first) return;
    if (radioOn(s)) newsOf(s, `A horde of about ${h.size} is drifting through the streets near ${nearName(h)}.`, log);
    else log(`🧟 Your people can see a horde out there, about ${h.size} of them, drifting past.`);
    return;
  }
  if (h.target === 'base') {
    log(radioOn(s)
      ? `📻 The horde of about ${h.size} has turned toward your base. ${etaText(s, h)} Go quiet, lure it off, or get ready.`
      : `🧟 Your people can see a horde out there, about ${h.size} of them, and it's coming this way.`);
  } else {
    newsOf(s, `${first ? `A horde of about ${h.size} is in town.` : `The horde of about ${h.size} has turned.`} It's heading for ${targetName(s, h.target)}.`, log, factionAt(h.target) ?? undefined);
  }
}

/** At dusk: every horde looks around and picks where to go tonight. Ones with nowhere to go break up. */
export function aimHordes(s: GameState, log: Log, dusk = true): void {
  for (const h of [...s.hordes]) {
    h.target = aim(s, h);
    if (!h.target && dusk) {
      h.idle++;
      if (h.idle >= BREAK_UP) {
        s.wild += h.size;
        s.hordes = s.hordes.filter((o) => o !== h);
        if (hordeKnown(s, h)) newsOf(s, `The horde of about ${h.size} broke up. Its Hollows wander the streets now.`, log);
        continue;
      }
    } else if (h.target) h.idle = 0;
    tell(s, h, log);
  }
}

/** Once a day, at midnight: every few days a new horde walks into town. */
export function hordesDay(s: GameState, day: number, log: Log): void {
  if (day + 1 < HORDE_FROM || day + 1 < s.nextHorde || s.hordes.length >= MAX_HORDES) return;
  if (s.ends?.silenced !== undefined && Math.random() < 0.5) return; // the Hum is silent: fewer gather (endings.ts)
  s.nextHorde = day + 1 + EVERY_MIN + Math.floor(Math.random() * (EVERY_MAX - EVERY_MIN + 1));
  const loud = s.director.habits.loud ?? 0.3; // loud with guns: bigger hordes come
  const size = Math.round((SIZE_BASE + (day + 1) * SIZE_PER_DAY) * (0.8 + Math.random() * 0.4) * (0.85 + loud * 0.5) * waveHorde(s)); // endless mode: bigger every few days
  const e = ENTRIES[Math.floor(Math.random() * ENTRIES.length)];
  const h: Horde = { id: s.nextId++, x: e.x, y: e.y, size, target: null, idle: 0, told: null, seen: false };
  s.hordes.push(h);
  h.target = aim(s, h);
  if (radioOn(s)) {
    h.seen = true;
    h.told = h.target;
    newsOf(s, `A horde of about ${size} came into town ${e.from}.${h.target ? ` It's heading for ${targetName(s, h.target)}.` : ' Nothing has drawn it yet: it drifts along the roads.'}`, log);
    if (h.target === 'base') log(`📻 It's coming your way. ${etaText(s, h)}`);
  }
}

/** A horde that didn't walk in from outside town: Hollows driven out of the woods by a wildfire. */
export function spawnHorde(s: GameState, x: number, y: number, size: number, log: Log, news: string): void {
  const h: Horde = { id: s.nextId++, x, y, size, target: null, idle: 0, told: null, seen: false };
  s.hordes.push(h);
  h.target = aim(s, h);
  h.seen = true; // everyone sees the smoke, and what comes out of it
  h.told = h.target;
  newsOf(s, `${news}${h.target ? ` They're heading for ${targetName(s, h.target)}.` : ''}`, log);
  if (h.target === 'base') log(`🧟 They're coming your way. ${etaText(s, h)}`);
}

/** Every hour of the night, the hordes walk; the ones that get where they're going strike. */
export function hordesTick(s: GameState, dt: number, log: Log): void {
  if (!s.hordes.length || !isNight(s.time) || isCalm(s)) return; // on the quiet days they stand still too
  for (const h of [...s.hordes]) {
    if (!h.target) {
      // Drifting: it may come within earshot (or sight, or smell) of something on the way
      h.target = aim(s, h);
      if (h.target) {
        h.idle = 0;
        tell(s, h, log);
        continue;
      }
      if (h.wx === undefined || h.wy === undefined || Math.hypot(h.wx - h.x, h.wy - h.y) < 0.1) drift(s, h);
      // Over the river only by the bridge, or the weir when it's low
      const w = hordeStep(s, h, { x: h.wx!, y: h.wy! });
      const d = Math.hypot(w.x - h.x, w.y - h.y);
      const step = Math.min(d, SPEED * dt);
      if (d > 0) {
        h.x += ((w.x - h.x) / d) * step;
        h.y += ((w.y - h.y) / d) * step;
      }
      if (!h.seen && hordeKnown(s, h)) tell(s, h, log);
      continue;
    }
    const p = targetPos(s, h.target);
    if (!p) {
      h.target = null;
      continue;
    }
    const step = SPEED * dt;
    const from = { x: h.x, y: h.y };
    // The way there: round by a crossing if it's over the river
    const w = hordeStep(s, h, p);
    const d = Math.hypot(w.x - h.x, w.y - h.y);
    if (w !== p || d > step) {
      const go = Math.min(d, step);
      if (d > 0) {
        h.x += ((w.x - h.x) / d) * go;
        h.y += ((w.y - h.y) / d) * go;
      }
      if (!h.seen || h.told !== h.target) tell(s, h, log); // close enough to be seen now
      continue;
    }
    if (h.target === 'base' && s.attack && s.time >= s.attack.at) continue; // a fight is on at the fence: it waits its turn
    h.x = p.x;
    h.y = p.y;
    strike(s, h, from, log);
  }
}

/** Which side of the base it comes from, judging by where it walked in from. */
function sideFrom(s: GameState, from: { x: number; y: number }): Side {
  const b = SITE_POS[s.site];
  const dx = from.x - b.x;
  const dy = from.y - b.y;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : dy > 0 ? 'south' : 'north';
}

const NEXT: Record<Side, Side[]> = { north: ['east', 'west'], south: ['east', 'west'], east: ['north', 'south'], west: ['north', 'south'] };

/** It got there. */
function strike(s: GameState, h: Horde, from: { x: number; y: number }, log: Log): void {
  const target = h.target!;
  const gone = () => (s.hordes = s.hordes.filter((o) => o !== h));
  // The last stretch to a home full of people: the voices and the smell pull in the streets round it too
  const fid = factionAt(target);
  const people = target === 'base' ? (s.quiet ? 0 : s.survivors.length) : fid ? s.factions[fid as FactionId].people : 0;
  const pulled = fromStreets(s, people * GATHER);
  if (pulled) {
    h.size += pulled;
    if (target === 'base' && hordeKnown(s, h)) log(`🧟 On its way in, the horde pulled the Hollows from the streets round you along with it: about ${h.size} of them now.`);
  }
  if (target === 'base') {
    gone();
    // Tonight's attack: much bigger than the usual, from the way it came
    const side = sideFrom(s, from);
    const sides: Side[] = [side];
    if (h.size >= 20) sides.push(NEXT[side][Math.floor(Math.random() * 2)]);
    const lookout = s.buildings.some((b) => b.built && BUILDINGS[b.type].watches && b.workers.length);
    if (s.attack) {
      s.attack.size += h.size;
      for (const x of sides) if (!s.attack.sides.includes(x)) s.attack.sides.push(x);
      s.attack.horde = true;
      s.attack.warned ||= lookout || h.seen || !!hearerHome(s);
    } else s.attack = { at: s.time + 0.25, size: h.size, sides, warned: lookout || h.seen || !!hearerHome(s), horde: true };
    return;
  }
  if (fid) {
    // A faction's home: they hold the gate with what they have
    gone();
    homeAttack(s, fid as FactionId, h.size, log, true);
    return;
  }
  const r = s.city[target];
  delete s.noise[target]; // whatever made the noise is gone, or quiet now
  if (!r) {
    gone();
    s.wild += h.size;
    return;
  }
  if (r.holder) {
    // A faction's zone: their guards against all of it
    gone();
    siege(s, target, h.size, log);
    return;
  }
  // Nobody there: it fills the place up, and the rest moves on
  const room = Math.max(0, Math.ceil(r.start * 2) + 4 - r.undead);
  const stay = Math.min(room, h.size);
  r.undead += stay;
  h.size -= stay;
  if (stay && hordeKnown(s, h)) newsOf(s, `A horde swept through ${the(cityZone(target)?.name ?? '')}. ${stay} of them stayed.`, log);
  if (stay >= 4 && Math.random() < HORDE_NEST) startNest(s, target, log, 'The horde that settled there has bedded down.');
  if (h.size < 4) {
    s.wild += h.size;
    gone();
    return;
  }
  h.target = aim(s, h);
  tell(s, h, log);
}

/** A loud trip got there: the noise goes up, the hordes turn, and the one making it may be caught. */
export function lureArrive(s: GameState, zone: string, ids: number[], log: Log): number[] {
  s.noise[zone] = (s.noise[zone] ?? 0) + LURE_NOISE * (s.alarmTrick ? ALARM_LOUD : 1);
  aimHordes(s, log, false);
  const z = targetPos(s, zone);
  const near = z && s.hordes.some((h) => Math.hypot(h.x - z.x, h.y - z.y) <= 1);
  const caught: number[] = [];
  if (near) for (const id of ids) if (Math.random() < (s.alarmTrick ? ALARM_CAUGHT : LURE_CAUGHT)) caught.push(id);
  theDeadRise(s, caught.length);
  return caught;
}

/** The hordes you know of, for the Journal. */
export function hordesText(s: GameState): string[] {
  return s.hordes.filter((h) => hordeKnown(s, h)).map((h) =>
    `A horde of about ${h.size}${h.target ? `, heading for ${targetName(s, h.target)}` : `, drifting through the streets near ${nearName(h)}`}.`);
}

/** A line for a zone's or a home's panel: a horde you know of is heading there. */
export function hordeHereText(s: GameState, zone: string): string {
  const h = s.hordes.find((o) => o.target === zone && hordeKnown(s, o));
  return h ? `A horde of about ${h.size} is heading here.` : '';
}

/** Any horde the player knows of: the lure needs one to lure. */
export const anyHordeKnown = (s: GameState) => s.hordes.some((h) => hordeKnown(s, h));
