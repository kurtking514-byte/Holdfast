// Fog of war on the city map (section 14.9, step 17b). At the start you only know what you can
// see from your fence, and what stands out on the skyline. The rest fills in as you go: trips
// light up the roads they take, scouts see further, the Watchtower sees round the base, notes
// with sketched maps, strangers who tell you where they came from, and factions who trust you.
// What you've seen stays on the map, but it can be out of date: a zone looked at a week ago
// shows what was there a week ago.

import type { GameState, Trip } from './state';
import { trips } from './state';
import { CITY, CityZone, HOMES, RADIO_STATION, SITE_POS, cityZone, the, zonesFor } from './city';
import { MAP_X0, MAP_X1, MAP_Y0, MAP_Y1, OLD_BOUNDS, P, crossing } from './geo';
import { BUILDINGS } from './data';
import { outpostSees } from './outposts';
import { FACTION_IDS, FACTIONS, FactionId, moodOf } from './factions';

type Log = (msg: string) => void;

/** Fog squares per map cell, each way. */
export const FOG_RES = 2;
export const FOG_W = (MAP_X1 - MAP_X0) * FOG_RES;
export const FOG_H = (MAP_Y1 - MAP_Y0) * FOG_RES;

export const BASE_SEE = 3.2; // cells you can see from your fence
export const TOWER_SEE = 4.6; // from the Watchtower
export const SQUAD_SEE = 1.1; // either side of the road a squad walks
export const SCOUT_SEE = 1.7; // a scout looks harder
export const ARRIVE_SEE = 1.4; // round the place they went to
export const FRIEND_SEE = 1.8; // a faction that trusts you shows you its part of town
export const SKETCH_SEE = 1.6; // a sketched map in a note
export const TOLD_SEE = 1.3; // a stranger tells you the way they came
export const LOOKOUT_SEE = 6; // from the top of the fire lookout (14.16b)

/** What stands out on the skyline from anywhere in town: always on the map, fog or not. */
export const SKYLINE: { id: string; name: string; x: number; y: number; what: string }[] = [
  { id: 'plant', name: 'Power Plant', x: 8.6, y: 11.2, what: 'the cooling tower' },
  { id: 'church', name: 'Old Church', x: 1.0, y: 5.5, what: 'the steeple' },
  { id: 'hospital', name: 'Hospital', x: 5.8, y: 5.9, what: 'the hospital block' },
  { id: 'radio', name: 'Radio station', x: RADIO_STATION.x, y: RADIO_STATION.y, what: 'the mast' },
  { id: 'grain-elevator', name: 'Grain Elevator', x: -3.0, y: 12.4, what: 'the grain silos' },
  { id: 'harlan-main', name: 'Harlan', x: 19.7, y: 10.4, what: "Harlan's water tower" },
];
export const onSkyline = (id: string) => SKYLINE.some((k) => k.id === id);

/** What you last saw of a zone: kept when you look, shown until you look again. */
export interface Sighting {
  day: number; // the day you last saw it
  undead: number; // how many you counted (if it was scouted)
  holder: string | null; // who held it
  nest: boolean;
}

const idx = (gx: number, gy: number) => gy * FOG_W + gx;
const gxOf = (x: number) => Math.floor((x - MAP_X0) * FOG_RES);
const gyOf = (y: number) => Math.floor((y - MAP_Y0) * FOG_RES);

/** The fog for a new game: only what you see from your fence. */
export function newFog(s: GameState): void {
  s.fog = '0'.repeat(FOG_W * FOG_H);
  seeFromBase(s);
}

/** A save from before the fog: they've seen the old town (the 12 × 12 map they had), not the north. */
export function fogForOldSave(s: GameState): void {
  const a = '0'.repeat(FOG_W * FOG_H).split('');
  for (let gy = 0; gy < FOG_H; gy++) {
    for (let gx = 0; gx < FOG_W; gx++) {
      const x = MAP_X0 + (gx + 0.5) / FOG_RES;
      const y = MAP_Y0 + (gy + 0.5) / FOG_RES;
      if (x >= 0 && x <= 12 && y >= 0 && y <= 12) a[idx(gx, gy)] = '1';
    }
  }
  s.fog = a.join('');
  seeFromBase(s);
  // Everything they'd already seen is as it was when the save was made
  for (const z of zonesFor(s.site)) if (known(s, z)) snap(s, z.id);
}

/** A save from before the country was added (14.16b): what they'd seen keeps its place on the
 *  bigger map, and the country round it starts in the fog. */
export function growFog(s: GameState): void {
  const o = OLD_BOUNDS;
  const ow = (o.x1 - o.x0) * FOG_RES;
  const oh = (o.y1 - o.y0) * FOG_RES;
  if (!s.fog || s.fog.length === FOG_W * FOG_H || s.fog.length !== ow * oh) return;
  const a = '0'.repeat(FOG_W * FOG_H).split('');
  const dx = (o.x0 - MAP_X0) * FOG_RES;
  const dy = (o.y0 - MAP_Y0) * FOG_RES;
  for (let gy = 0; gy < oh; gy++) for (let gx = 0; gx < ow; gx++) a[idx(gx + dx, gy + dy)] = s.fog[gy * ow + gx];
  s.fog = a.join('');
}

/** Is this spot on the map known? (No fog yet: everything is.) */
export function known(s: GameState, p: P): boolean {
  if (!s.fog) return true;
  const gx = gxOf(p.x);
  const gy = gyOf(p.y);
  if (gx < 0 || gy < 0 || gx >= FOG_W || gy >= FOG_H) return false;
  return s.fog[idx(gx, gy)] === '1';
}

/** Can you see this place on the map? Known ground, or on the skyline. */
export const placeKnown = (s: GameState, z: CityZone) => onSkyline(z.id) || known(s, z);

/** Light up a circle of the map. Zones inside it are looked at now. Returns how many squares were new. */
export function reveal(s: GameState, p: P, r: number): number {
  if (!s.fog) return 0;
  const a = s.fog.split('');
  let n = 0;
  for (let gy = Math.max(0, gyOf(p.y - r)); gy <= Math.min(FOG_H - 1, gyOf(p.y + r)); gy++) {
    for (let gx = Math.max(0, gxOf(p.x - r)); gx <= Math.min(FOG_W - 1, gxOf(p.x + r)); gx++) {
      const x = MAP_X0 + (gx + 0.5) / FOG_RES;
      const y = MAP_Y0 + (gy + 0.5) / FOG_RES;
      if (Math.hypot(x - p.x, y - p.y) > r) continue;
      if (a[idx(gx, gy)] !== '1') {
        a[idx(gx, gy)] = '1';
        n++;
      }
    }
  }
  if (n) s.fog = a.join('');
  for (const z of zonesFor(s.site)) if (Math.hypot(z.x - p.x, z.y - p.y) <= r) snap(s, z.id);
  return n;
}

/** Take a fresh look at a zone: what's there now is what the map shows until the next look. */
export function snap(s: GameState, id: string): void {
  const r = s.city[id];
  if (!r) return;
  const day = Math.floor(s.time / 24) + 1;
  r.seen = { day, undead: r.scouted ? r.undead : r.seen?.undead ?? r.undead, holder: r.holder ?? null, nest: !!r.nest?.known };
}

/** How far you see from the base: further with someone up the Watchtower. */
export function baseSee(s: GameState): number {
  const tower = s.buildings.some((b) => b.built && BUILDINGS[b.type].watches && b.workers.length);
  return tower ? TOWER_SEE : BASE_SEE;
}

/** What you can see from the base right now (called every hour). */
export function seeFromBase(s: GameState): void {
  reveal(s, SITE_POS[s.site], baseSee(s));
}

/** Is a zone in sight right now (so the map shows it as it is, not as it was)? */
export function inSight(s: GameState, z: P): boolean {
  if (!s.fog) return true;
  const b = SITE_POS[s.site];
  if (Math.hypot(z.x - b.x, z.y - b.y) <= baseSee(s)) return true;
  for (const t of trips(s)) {
    const p = tripPos(s, t);
    if (p && Math.hypot(z.x - p.x, z.y - p.y) <= (t.kind === 'scout' ? SCOUT_SEE : SQUAD_SEE)) return true;
  }
  return outpostSees(s, z); // your outposts see round them (outposts.ts)
}

/** What the map shows of a zone: as it is if it's in sight (or you hold it), as you last saw it if not. */
export function shown(s: GameState, z: CityZone): { undead: number; holder: string | null; nest: boolean; day: number; live: boolean } {
  const r = s.city[z.id];
  const day = Math.floor(s.time / 24) + 1;
  if (!s.fog || r.claimed || !r.seen || inSight(s, z)) return { undead: r.undead, holder: r.holder ?? null, nest: !!r.nest?.known, day, live: true };
  return { undead: r.seen.undead, holder: r.seen.holder, nest: r.seen.nest, day: r.seen.day, live: false };
}

/** "seen 4 days ago", for a zone not in sight; '' when it's fresh. */
export function seenAgo(s: GameState, z: CityZone): string {
  const v = shown(s, z);
  const ago = Math.floor(s.time / 24) + 1 - v.day;
  if (v.live || ago < 1) return '';
  return ago === 1 ? 'seen yesterday' : `seen ${ago} days ago`;
}

/** The point a share p of the way along a path. */
export function along(path: P[], p: number): P {
  const lens = path.slice(1).map((q, i) => Math.hypot(q.x - path[i].x, q.y - path[i].y));
  let left = p * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lens.length; i++) {
    if (left <= lens[i] || i === lens.length - 1) {
      const f = lens[i] > 0 ? Math.min(1, left / lens[i]) : 1;
      return { x: path[i].x + (path[i + 1].x - path[i].x) * f, y: path[i].y + (path[i + 1].y - path[i].y) * f };
    }
    left -= lens[i];
  }
  return path[path.length - 1];
}

/** The road a trip takes, in map cells: home, the way across if there is one, the zone. */
export function tripPath(s: GameState, t: Trip): P[] | null {
  const z = cityZone(t.zone);
  if (!z) return null;
  const via = crossing(t.via);
  return [SITE_POS[s.site], ...(via ? [{ x: via.x, y: via.y }] : []), { x: z.x, y: z.y }];
}

/** How far along the road a trip is, 0 at home and 1 at the zone. */
export function tripShare(t: Trip): number {
  let p: number;
  if (t.kind === 'scout') {
    const done = 1 - t.hours / (t.leg * 2);
    p = done < 0.5 ? done * 2 : (1 - done) * 2;
  } else p = t.phase === 'out' ? 1 - t.hours / t.leg : t.hours / t.leg;
  return Math.max(0, Math.min(1, p));
}

/** Where a trip is on the map now. */
export function tripPos(s: GameState, t: Trip): P | null {
  const path = tripPath(s, t);
  return path ? along(path, tripShare(t)) : null;
}

/** Every hour: the base looks out, and whoever is on the road sees round them. */
export function fogTick(s: GameState): void {
  if (!s.fog) return;
  seeFromBase(s);
  for (const t of trips(s)) seeFromTrip(s, t);
}

/** Whoever is on the road sees round them, and round the place once they get there. */
function seeFromTrip(s: GameState, t: Trip): void {
  const p = tripPos(s, t);
  if (p) reveal(s, p, t.kind === 'scout' ? SCOUT_SEE : SQUAD_SEE);
  const arrived = t.kind === 'scout' ? t.hours <= t.leg : t.phase === 'back' || t.hours <= 0;
  if (arrived) {
    const z = cityZone(t.zone);
    if (z) reveal(s, z, z.id === 'lookout' ? LOOKOUT_SEE : t.kind === 'scout' ? SCOUT_SEE + 0.3 : ARRIVE_SEE);
  }
}

/** The zones still in the fog, nearest the base first. */
function unknownZones(s: GameState): CityZone[] {
  const b = SITE_POS[s.site];
  return [...zonesFor(s.site), ...HOMES]
    .filter((z) => !known(s, z) && !onSkyline(z.id))
    .sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y));
}

/** Notes with a sketched map in them: which place they show. */
export const SKETCHES: Record<string, string> = {
  'gas-sign': 'truck-stop', // gone north by the back roads: a map of the way, to the truck stop
  'scrap-chalk': 'motel', // the ways across: the weir, the rail bridge, the far bank
  'trailer-letter': 'sawmill',
  'feed-slip': 'sleep-clinic', // the delivery route north
  'cabins-book': 'dam',
  'outdoor-tag': 'lake-cabins', // the hunters' map of the north
  'hollins-door': 'helicopter', // the cattle faced the hill: and the wreck is up there
  'truck-log': 'checkpoint',
  'heli-log': 'radio-station',
  'checkpoint-orders': 'sleep-clinic',
  'dam-log': 'radio-station',
  'sawmill-chalk': 'radio-station',
};

/** A note that came home with a sketched map on it. */
export function sketchFrom(s: GameState, noteId: string, log: Log): void {
  const id = SKETCHES[noteId];
  const z = id ? cityZone(id) : undefined;
  if (!z || !s.fog || known(s, z)) return;
  reveal(s, z, SKETCH_SEE);
  log(`🗺 There's a sketched map on the back of it: ${the(z.name)} is on your map now.`);
}

/** A newcomer tells you the way they came: the nearest place you haven't seen, sometimes. */
export function toldTheWay(s: GameState, name: string, log: Log): void {
  if (!s.fog || Math.random() > 0.6) return;
  const far = unknownZones(s).slice(0, 4);
  const z = far[Math.floor(Math.random() * far.length)];
  if (!z) return;
  reveal(s, z, TOLD_SEE);
  log(`🗺 ${name} came by way of ${the(z.name)} and tells you what's there. It's on your map now.`);
}

/** Factions that trust you show you their part of town, once (called every day). */
export function friendsShow(s: GameState, log: Log): void {
  if (!s.fog) return;
  s.shown ??= [];
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    const mood = moodOf(f.score);
    if (!f.met || f.gone || s.shown.includes(id) || (mood !== 'Friendly' && mood !== 'Allied')) continue;
    s.shown.push(id);
    const home = cityZone(FACTIONS[id].home);
    let n = home ? reveal(s, home, FRIEND_SEE) : 0;
    for (const z of CITY) if (s.city[z.id]?.holder === id) n += reveal(s, z, FRIEND_SEE * 0.8);
    if (n) log(`🗺 ${FACTIONS[id].name} trust you enough to show you their part of town. It's on your map now.`);
  }
}

/** For the sandbox and old saves: the whole map known. */
export function clearFog(s: GameState): void {
  s.fog = '1'.repeat(FOG_W * FOG_H);
  for (const z of zonesFor(s.site)) snap(s, z.id);
}

/** Is the unknown faction home id one of the skyline ones (you know where it is, not who's there)? */
export const skylineFaction = (id: FactionId) => onSkyline(FACTIONS[id].home);
