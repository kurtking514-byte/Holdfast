// Territory: the land you hold, and the land the factions hold. The map is cut into districts
// along its roads, the railway and the river: every town block, and the country round each place
// out in the woods and fields, belongs to the place in it (a block with no place of its own goes
// with the nearest one). Whoever holds a place holds its district, and the map shows it in their
// colour.
//
// It matters because land has to join up to be any use. Your districts count as your land only
// if they link back to your base, block to block across a street, or over a crossing of the
// river. A place that's cut off still sends supplies, but half of them get lost on the way,
// carried through streets that aren't yours. Inside your joined-up land your people know every
// alley, so gangs can't lie in wait for a squad coming home. And factions that don't trust you
// get uneasy as your borders push up against theirs.

import type { GameState } from './state';
import { CITY, type CityZone } from './city';
import { CROSSINGS, LAKE, MAP_X0, MAP_X1, MAP_Y0, MAP_Y1, OLD_BOUNDS, type P, RIVER, TOWN_SOUTH, riverYAt } from './geo';
import { FACTIONS, FACTION_IDS, type FactionId, type Log, moodChange, moodOf } from './factions';

export const TERRITORY = {
  CUT_OFF_SHARE: 0.5, // what a place that's cut off from your land still gets home
  BORDER_RUB: 0.5, // a day's unease, for a faction that doesn't trust you, while your borders touch
  REACH: 2.2, // how far a place's district runs out into open country, in map cells
  FAR_REACH: 3.6, // out in the country round town (14.16b), where farms and fields are bigger
  NEIGHBOUR: 6, // districts this close (in territory cells, 2 art pixels each) touch, across a street
};

// ---------- The roads and lines that cut the land (render-city.ts draws them from these) ----------

/** Art pixels per map cell (render-city.ts's CELL). */
const PX = 16;
/** Art pixels per territory cell. */
export const G = 2;
const MW = (MAP_X1 - MAP_X0) * PX;
const MH = (MAP_Y1 - MAP_Y0) * PX;
export const TW = MW / G;
export const TH = MH / G;
const AX = (cx: number) => (cx - MAP_X0) * PX;
const AY = (cy: number) => (cy - MAP_Y0) * PX;

/** Harlan, the next town east (14.16b): a few streets round its stretch of the state road. */
export const HARLAN = { x0: 16.6, x1: 20.9, y0: 5.8, y1: 11.1 };
/** The back streets, in map cells: [where, width in art pixels, from, to]. Kestrel Falls's, then Harlan's. */
export const H_STREETS: [number, number, number, number][] = [[5.3, 3, 2.7, 9.0], [9.2, 3, 2.7, 9.0], [5.8, 3, 16.6, 20.9], [9.4, 3, 16.6, 20.9]];
export const V_STREETS: [number, number, number, number][] = [[4.5, 3, 4.2, 11.2], [16.8, 3, 5.8, 11.1], [20.5, 3, 5.8, 11.1]];
/** The side streets, south from the river. */
export const SIDE_STREETS = [2.7, 6.1, 8.9];
/** The back road north, up past the sawmill to the mast. */
export const BACK_ROAD: P[] = [{ x: 2.75, y: riverYAt(2.7) - 0.45 }, { x: 2.75, y: 1.5 }, { x: 3.4, y: -0.5 }, { x: 4.6, y: -2.4 }, { x: 5.6, y: -4.2 }, { x: 6.8, y: -5.5 }];
/** The lanes and tracks out in the country (14.16b), with their width in art pixels. */
export const COUNTRY_ROADS: { pts: P[]; w: number }[] = [
  { pts: [{ x: 6.15, y: TOWN_SOUTH }, { x: 6.15, y: 16.7 }], w: 3 }, // the prison road
  { pts: [{ x: 1.2, y: 11.3 }, { x: 1.2, y: 13.4 }, { x: 0.8, y: 14.3 }], w: 2 }, // into Oak Hollow
  { pts: [{ x: -4.6, y: 11.3 }, { x: -4.6, y: 15.4 }, { x: -5.2, y: 16.4 }], w: 2 }, // to the airstrip
  { pts: [{ x: 11.3, y: 15.8 }, { x: 13.3, y: 15.8 }], w: 3 }, // the distribution center's drive
  { pts: [{ x: 11.0, y: 14.6 }, { x: 10.0, y: 14.6 }], w: 2 }, // into the rail yard
  { pts: [{ x: -6.4, y: 7.4 }, { x: -6.4, y: 5.5 }], w: 2 }, // up to the dairy
  { pts: [{ x: -6.4, y: 6.6 }, { x: -8.0, y: 6.2 }, { x: -8.0, y: 1.2 }, { x: -6.6, y: -1.2 }, { x: -5.8, y: -2.3 }], w: 2 }, // the camp track, into the woods
  { pts: [{ x: 6.8, y: -5.5 }, { x: 5.2, y: -7.4 }, { x: 3.5, y: -8.8 }], w: 2 }, // up the hill to the lookout
  { pts: [{ x: 11.3, y: -8.6 }, { x: 14.4, y: -8.6 }], w: 3 }, // the depot road
  { pts: [{ x: 18.65, y: 7.5 }, { x: 18.65, y: 0.3 }], w: 3 }, // Harlan's road north, over its bridge to the orchard
];
/** The road off the highway to the clinic. */
export const CLINIC_ROAD: P[] = [{ x: 11.05, y: -5.1 }, { x: 12.2, y: -5.1 }];
/** The railway: up from the south, over the river, and round to the quarry it was built for. */
export const RAIL: P[] = [{ x: 7.3, y: MAP_Y1 }, { x: 7.3, y: 2.7 }, { x: 6.2, y: 0.6 }, { x: 4.4, y: -1.0 }, { x: 2.9, y: -1.9 }];
/** The lake above the dam: a few overlapping ovals, [dx, dy, r] from LAKE. */
export const LAKE_PARTS: [number, number, number][] = [[0, 0, 1.1], [-0.5, -0.7, 1.0], [0.4, -0.9, 0.9], [-0.8, 0.3, 0.7]];

/** What can't be anyone's land: roads with their pavements, the railway, the river and the lake. */
export function barriers(): Uint8Array {
  const b = new Uint8Array(TW * TH);
  const rect = (a: number, c: number, w: number, h: number) => {
    const x0 = Math.max(0, Math.floor(a / G));
    const y0 = Math.max(0, Math.floor(c / G));
    const x1 = Math.min(TW, Math.ceil((a + w) / G));
    const y1 = Math.min(TH, Math.ceil((c + h) / G));
    for (let j = y0; j < y1; j++) b.fill(1, j * TW + x0, j * TW + Math.max(x0, x1));
  };
  const line = (pts: P[], w: (ax: number, ay: number) => number) => {
    for (let i = 1; i < pts.length; i++) {
      const len = Math.hypot(AX(pts[i].x) - AX(pts[i - 1].x), AY(pts[i].y) - AY(pts[i - 1].y));
      for (let d = 0; d <= len; d += 0.5) {
        const ax = AX(pts[i - 1].x) + ((AX(pts[i].x) - AX(pts[i - 1].x)) * d) / len;
        const ay = AY(pts[i - 1].y) + ((AY(pts[i].y) - AY(pts[i - 1].y)) * d) / len;
        const ww = w(ax, ay);
        rect(ax - ww / 2, ay - ww / 2, ww, ww);
      }
    }
  };
  rect(0, AY(7.5) - 1, MW, 6); // main street and its pavements
  rect(0, AY(11.1) - 1, MW, 5); // the county road
  for (const x of SIDE_STREETS) rect(AX(x) - 1, AY(riverYAt(x) + 0.45), 5, AY(TOWN_SOUTH) - AY(riverYAt(x) + 0.45));
  for (const [y, w, a, c] of H_STREETS) rect(AX(a), AY(y) - 1, AX(c) - AX(a), w + 2);
  for (const [x, w, a, c] of V_STREETS) rect(AX(x) - 1, AY(a), w + 2, AY(c) - AY(a));
  rect(AX(11.0), 0, 5, MH); // the highway
  line(BACK_ROAD, () => 3);
  line(CLINIC_ROAD, () => 2);
  for (const r of COUNTRY_ROADS) line(r.pts, () => r.w);
  line(RAIL, () => 4);
  line(RIVER, (_ax, ay) => (ay / PX + MAP_Y0 < 3 ? 7 : 10) + 3); // the water and its muddy banks
  for (const [dx, dy, r] of LAKE_PARTS) {
    const cx = AX(LAKE.x + dx);
    const cy = AY(LAKE.y + dy);
    for (let j = 0; j < TH; j++) {
      for (let i = 0; i < TW; i++) {
        const ex = (i * G + G / 2 - cx) / (r * PX);
        const ey = (j * G + G / 2 - cy) / (r * 0.8 * PX);
        if (ex * ex + ey * ey <= 1) b[j * TW + i] = 1;
      }
    }
  }
  return b;
}

// ---------- The districts ----------

interface Districts {
  /** For every territory cell: the index in CITY of the place whose district it's in, or -1. */
  of: Int16Array;
  /** Which districts touch: across a street, or over a crossing of the river. */
  near: Set<number>[];
}

let built: Districts | null = null;

/** Cut the map into districts (once: the roads never move). */
export function districts(): Districts {
  if (built) return built;
  const bar = barriers();
  // The pieces of land the roads and the river cut the map into
  const region = new Int32Array(TW * TH).fill(-1);
  const sizes: number[] = [];
  for (let start = 0; start < TW * TH; start++) {
    if (bar[start] || region[start] >= 0) continue;
    const id = sizes.length;
    const stack = [start];
    region[start] = id;
    let n = 0;
    while (stack.length) {
      const c = stack.pop()!;
      n++;
      const i = c % TW;
      for (const d of [c - TW, c + TW, i > 0 ? c - 1 : -1, i < TW - 1 ? c + 1 : -1]) {
        if (d < 0 || d >= TW * TH || bar[d] || region[d] >= 0) continue;
        region[d] = id;
        stack.push(d);
      }
    }
    sizes.push(n);
  }
  // Each place stands on a piece of land: the nearest one, if its spot is on a road
  const home = CITY.map((z) => {
    const px = AX(z.x);
    const py = AY(z.y);
    let best = -1;
    let bd = Infinity;
    for (let j = Math.max(0, Math.floor(py / G) - 6); j < Math.min(TH, Math.floor(py / G) + 7); j++) {
      for (let i = Math.max(0, Math.floor(px / G) - 6); i < Math.min(TW, Math.floor(px / G) + 7); i++) {
        if (bar[j * TW + i]) continue;
        const d = Math.hypot(i * G + G / 2 - px, j * G + G / 2 - py);
        if (d < bd) {
          bd = d;
          best = j * TW + i;
        }
      }
    }
    return best >= 0 ? region[best] : -1;
  });
  const of = new Int16Array(TW * TH).fill(-1);
  const o = OLD_BOUNDS;
  const reach = CITY.map((z) => (z.x < o.x0 || z.x > o.x1 || z.y < o.y0 || z.y > o.y1 ? TERRITORY.FAR_REACH : TERRITORY.REACH) * PX);
  // Every piece of land goes to the nearest place on it, out as far as a place's reach
  const zonesOn = new Map<number, number[]>();
  home.forEach((r, i) => {
    if (r >= 0) zonesOn.set(r, [...(zonesOn.get(r) ?? []), i]);
  });
  for (let c = 0; c < TW * TH; c++) {
    const r = region[c];
    const here = r >= 0 ? zonesOn.get(r) : undefined;
    if (!here) continue;
    const x = (c % TW) * G + G / 2;
    const y = Math.floor(c / TW) * G + G / 2;
    let best = -1;
    let bd = Infinity;
    for (const i of here) {
      const d = Math.hypot(x - AX(CITY[i].x), y - AY(CITY[i].y));
      if (d <= reach[i] && d < bd) {
        bd = d;
        best = i;
      }
    }
    of[c] = best;
  }
  // A block with no place of its own goes with the nearest place (a small piece of land: a town block,
  // not a stretch of empty country)
  const SMALL = 700;
  const sum = new Map<number, { x: number; y: number; n: number }>();
  for (let c = 0; c < TW * TH; c++) {
    const r = region[c];
    if (r < 0 || zonesOn.has(r) || sizes[r] > SMALL) continue;
    const t = sum.get(r) ?? { x: 0, y: 0, n: 0 };
    t.x += (c % TW) * G;
    t.y += Math.floor(c / TW) * G;
    t.n++;
    sum.set(r, t);
  }
  const adopt = new Map<number, number>();
  for (const [r, t] of sum) {
    const x = t.x / t.n;
    const y = t.y / t.n;
    let best = -1;
    let bd = TERRITORY.REACH * PX * 1.2;
    CITY.forEach((z, i) => {
      const d = Math.hypot(x - AX(z.x), y - AY(z.y));
      if (d < bd && !CROSSES_RIVER(z, { x: x / PX + MAP_X0, y: y / PX + MAP_Y0 })) {
        bd = d;
        best = i;
      }
    });
    if (best >= 0) adopt.set(r, best);
  }
  for (let c = 0; c < TW * TH; c++) if (region[c] >= 0 && adopt.has(region[c])) of[c] = adopt.get(region[c])!;
  // Which districts touch
  const near = CITY.map(() => new Set<number>());
  const R = TERRITORY.NEIGHBOUR;
  const ring: [number, number][] = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if ((dx || dy) && dx * dx + dy * dy <= R * R) ring.push([dx, dy]);
  const north = new Uint8Array(TW * TH); // which bank of the river each cell is on
  for (let c = 0; c < TW * TH; c++) north[c] = (Math.floor(c / TW) * G) / PX + MAP_Y0 < riverYAt(((c % TW) * G) / PX + MAP_X0) ? 1 : 0;
  for (let c = 0; c < TW * TH; c++) {
    const a = of[c];
    if (a < 0) continue;
    const i = c % TW;
    const j = Math.floor(c / TW);
    for (const [dx, dy] of ring) {
      const ii = i + dx;
      const jj = j + dy;
      if (ii < 0 || jj < 0 || ii >= TW || jj >= TH) continue;
      const b = of[jj * TW + ii];
      if (b >= 0 && b !== a && north[jj * TW + ii] === north[c]) { // never straight over the river
        near[a].add(b);
        near[b].add(a);
      }
    }
  }
  // Over the river, where there's a way across
  for (const x of CROSSINGS) {
    const sides: number[][] = [[], []];
    for (let c = 0; c < TW * TH; c++) {
      const z = of[c];
      if (z < 0) continue;
      const px = (c % TW) * G;
      const py = Math.floor(c / TW) * G;
      if (Math.hypot(px - AX(x.x), py - AY(x.y)) > 1.1 * PX) continue;
      const side = py / PX + MAP_Y0 < riverYAt(px / PX + MAP_X0) ? 0 : 1;
      if (!sides[side].includes(z)) sides[side].push(z);
    }
    for (const a of sides[0]) {
      for (const b of sides[1]) {
        near[a].add(b);
        near[b].add(a);
      }
    }
  }
  built = { of, near };
  return built;
}

/** Is the river between a place and a point? */
const CROSSES_RIVER = (z: CityZone, p: P) => Math.sign(z.y - riverYAt(z.x)) !== Math.sign(p.y - riverYAt(p.x));

/** The place whose district a point is in (art pixels on the map), if any. */
export function districtAt(ax: number, ay: number): string | null {
  const i = Math.floor(ax / G);
  const j = Math.floor(ay / G);
  if (i < 0 || j < 0 || i >= TW || j >= TH) return null;
  const z = districts().of[j * TW + i];
  return z >= 0 ? CITY[z].id : null;
}

// ---------- Who holds what ----------

export type Holder = 'you' | FactionId | null;

/** Who holds a place: you (your base, a place you claimed, an outpost), a faction (its home, or a
 *  place its people are posted in), or nobody. */
export function holderOf(s: GameState, z: CityZone): Holder {
  if (z.site === s.site) return 'you';
  const r = s.city[z.id];
  if (r?.claimed || s.outposts?.[z.id]) return 'you';
  if (r?.holder) return r.holder as FactionId;
  for (const id of FACTION_IDS) if (FACTIONS[id].home === z.id && s.factions[id] && !s.factions[id].gone) return id;
  return null;
}

let land: { key: string; held: Holder[]; linked: Set<number> } | null = null;

/** Who holds every district, and which of yours join up with your base. */
export function landOf(s: GameState): { held: Holder[]; linked: Set<number> } {
  const held = CITY.map((z) => holderOf(s, z));
  const key = `${s.site}|${held.join(',')}`;
  if (land?.key === key) return land;
  const { near } = districts();
  const linked = new Set<number>();
  const start = CITY.findIndex((z) => z.site === s.site);
  const queue = start >= 0 ? [start] : [];
  if (start >= 0) linked.add(start);
  while (queue.length) {
    const a = queue.shift()!;
    for (const b of near[a]) {
      if (held[b] !== 'you' || linked.has(b)) continue;
      linked.add(b);
      queue.push(b);
    }
  }
  land = { key, held, linked };
  return land;
}

const indexOf = (zone: string) => CITY.findIndex((z) => z.id === zone);

/** Yours, but not joined up to your base. */
export function cutOff(s: GameState, zone: string): boolean {
  const i = indexOf(zone);
  const l = landOf(s);
  return i >= 0 && l.held[i] === 'you' && !l.linked.has(i);
}

/** How much of what a place of yours sends gets home. */
export const supplyShare = (s: GameState, zone: string) => (cutOff(s, zone) ? TERRITORY.CUT_OFF_SHARE : 1);

/** A trip to a place inside your joined-up land: your people know every alley on the way. */
export function safeTrip(s: GameState, zone: string): boolean {
  const i = indexOf(zone);
  return i >= 0 && landOf(s).linked.has(i);
}

/** The factions whose land touches the land you've taken (your base alone was always their neighbour). */
export function bordering(s: GameState): FactionId[] {
  const { held } = landOf(s);
  const { near } = districts();
  const out = new Set<FactionId>();
  held.forEach((h, i) => {
    if (h !== 'you' || CITY[i].site === s.site) return;
    for (const b of near[i]) {
      const o = held[b];
      if (o && o !== 'you') out.add(o);
    }
  });
  return [...out];
}

/** Each day: factions that don't trust you watch your borders, and say so the first time they touch. */
export function territoryDay(s: GameState, log: Log): void {
  const now = bordering(s);
  const before = new Set(s.borders ?? []);
  for (const id of now) {
    const f = s.factions[id];
    const mood = moodOf(f.score);
    if (!before.has(id) && f.met) {
      log(mood === 'Friendly' || mood === 'Allied'
        ? `🗺 Your land now runs up against ${FACTIONS[id].name}'s. They don't seem to mind: good neighbours.`
        : `🗺 Your land now runs up against ${FACTIONS[id].name}'s. They've noticed, and they don't like it. Every day the borders touch, they'll trust you a little less.`);
    }
    if (mood !== 'Friendly' && mood !== 'Allied') moodChange(s, id, -TERRITORY.BORDER_RUB, null, false);
  }
  s.borders = now;
}
