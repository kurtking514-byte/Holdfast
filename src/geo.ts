// The shape of the land (section 14.9, step 17a): how big the map is, where the river runs and
// where the ways across it are. Plain numbers with no imports, so any file can use them as it loads.

export type P = { x: number; y: number };

/** The whole map, in map cells. The old town keeps its place; the north and the outskirts were
 * added round it (step 17a), then the country round all of it (14.16b). */
export const MAP_X0 = -10;
export const MAP_Y0 = -11;
export const MAP_X1 = 22;
export const MAP_Y1 = 21;
/** The map before the country was added: old saves' fog was this size. */
export const OLD_BOUNDS = { x0: -2, y0: -7, x1: 14, y1: 13 };
/** Where the town's streets give out to country lanes, to the south. */
export const TOWN_SOUTH = 13;

/** Where the river runs on its long east-west stretch through town. */
export const riverYAt = (x: number) => 3.55 + (Math.sin((x * 16) / 23) * 5 + Math.sin((x * 16) / 9) * 1.5) / 16;

/** The river as a line, from the top edge (above the lake and the dam) down past the quarry,
 * round the bend west of town, and east along the old stretch to the far edge. */
export const DAM: P = { x: -0.7, y: -4.6 };
export const LAKE: P = { x: -1.0, y: -5.9 };
export const RIVER: P[] = (() => {
  const pts: P[] = [
    { x: -3.4, y: MAP_Y0 - 0.5 }, { x: -2.9, y: -10.2 }, { x: -2.2, y: -9.0 }, { x: -1.4, y: -8.2 }, { x: -0.9, y: -7.5 }, // down out of the hills
    { x: -0.8, y: -5.6 }, DAM, { x: -0.3, y: -3.0 }, { x: 0.2, y: -1.4 },
    { x: 0.1, y: 0.2 }, { x: 0.5, y: 1.6 }, { x: 1.0, y: 2.8 }, { x: 1.5, y: 3.5 },
  ];
  for (let x = 1.8; x <= MAP_X1 + 0.5; x += 0.25) pts.push({ x, y: riverYAt(x) });
  return pts;
})();

export type CrossingId = 'highway' | 'girders' | 'weir' | 'harlan';

export interface Crossing {
  id: CrossingId;
  x: number;
  y: number;
  name: string; // in a sentence
  extra: number; // hours it adds: scrambling over girders, wading the weir
  foot: boolean; // on foot only: no carts or vehicles
}

export const CROSSINGS: Crossing[] = [
  { id: 'highway', x: 11.0, y: riverYAt(11.0), name: 'the highway bridge', extra: 0, foot: false },
  { id: 'girders', x: 7.3, y: riverYAt(7.3), name: 'the girders of the old rail bridge', extra: 1.5, foot: true },
  { id: 'weir', x: 4.9, y: riverYAt(4.9), name: 'the weir', extra: 1, foot: true },
  { id: 'harlan', x: 18.6, y: riverYAt(18.6), name: 'the Harlan road bridge', extra: 0, foot: false }, // Harlan's own (14.16b)
];
export const crossing = (id: CrossingId | undefined) => CROSSINGS.find((c) => c.id === id);

/** The bridges the Tollmen blew: stumps on both banks, for the map. */
export const BLOWN = [2.7, 6.1].map((x) => ({ x, y: riverYAt(x) }));

/** Does the segment a-b cross the segment c-d? */
function cross(a: P, b: P, c: P, d: P): boolean {
  const o = (p: P, q: P, r: P) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = o(c, d, a);
  const d2 = o(c, d, b);
  const d3 = o(a, b, c);
  const d4 = o(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** On the same bank? The river runs edge to edge, so an even number of crossings means yes. */
export function sameBank(a: P, b: P): boolean {
  let n = 0;
  for (let i = 1; i < RIVER.length; i++) if (cross(a, b, RIVER[i - 1], RIVER[i])) n++;
  return n % 2 === 0;
}

/** North of the river (or west of it, up past the bend)? */
export const northBank = (p: P) => !sameBank(p, { x: 6, y: 8 });
