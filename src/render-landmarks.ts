// The town on the city map, drawn small (render-city.ts): streets with pavements, house lots with
// yards and trees, the shops downtown, wrecked cars, and every place you can go drawn as itself:
// the mall and its car park, the school and its field, the church and its graves, the plant's
// cooling towers. All of it is painted once into the map's picture and kept.

import { CITY, type CityZone } from './city';
import type { Look } from './uses';
import { HARLAN, H_STREETS, V_STREETS, districtAt } from './territory';
import { MAP_X0, MAP_X1, MAP_Y1, TOWN_SOUTH } from './geo';

/** What the map's painter can do: a box of colour in art pixels, map cells to art pixels, a seeded random,
 *  and a memory of what is already on the ground, so nothing gets built across a road. */
export interface Painter {
  px(a: number, b: number, w: number, h: number, col: string): void;
  AX(cx: number): number;
  AY(cy: number): number;
  rnd(): number;
  /** Remember what is on the ground in a box (one of GROUND). */
  mark(a: number, b: number, w: number, h: number, v: number): void;
  /** Is a box all open ground, inside the map? */
  free(a: number, b: number, w: number, h: number): boolean;
  /** What is on the ground at one pixel (off the map counts as water: nothing goes there). */
  at(x: number, y: number): number;
}

/** What can be on the ground. */
export const GROUND = { open: 0, road: 1, water: 2, built: 3, drive: 4, pavement: 5 } as const;

/** Where each place's drawing ended up, in art pixels from its spot on the map: render-city.ts puts
 *  its marker there. Set when the map's picture is painted. */
export const placed = new Map<string, { dx: number; dy: number }>();
/** Places that found no clear plot near their spot (for checking; should stay empty). */
export const crowded: string[] = [];

/** A colour lighter or darker by a factor. */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

const SHADOW = 'rgba(8,10,6,0.55)';
const ROOFS = ['#5a3e34', '#4e4a44', '#3e4650', '#5e5446', '#46382e', '#4a3a3e', '#53483a'];
const SHOPS = ['#4c4a44', '#54504a', '#4a4842', '#56524a'];
const CARS = ['#6a3a32', '#3e4a5a', '#5a5a52', '#7a7060', '#2e3a2e', '#8a8a80', '#6a5a3a'];

/** The pieces everything is built from. */
function kit(p: Painter) {
  const { px, rnd } = p;
  /** A flat roof: lit along the top edge, in shade along the bottom, its shadow to the south-east. */
  const flat = (a: number, b: number, w: number, h: number, col: string) => {
    px(a + 1, b + 1, w, h, SHADOW);
    px(a, b, w, h, col);
    px(a, b, w, 1, shade(col, 1.28));
    px(a, b + h - 1, w, 1, shade(col, 0.75));
  };
  /** A pitched roof, ridge east to west: the north slope catches the light. */
  const pitched = (a: number, b: number, w: number, h: number, col: string) => {
    px(a + 1, b + 1, w, h, SHADOW);
    const top = Math.max(1, Math.floor(h / 2));
    px(a, b, w, top, shade(col, 1.22));
    px(a, b + top, w, h - top, shade(col, 0.82));
    px(a, b + top, w, 1, shade(col, 0.62)); // the ridge's shadow
  };
  /** A pitched roof, ridge north to south: the west slope catches the light. */
  const pitchedNS = (a: number, b: number, w: number, h: number, col: string) => {
    px(a + 1, b + 1, w, h, SHADOW);
    const left = Math.max(1, Math.floor(w / 2));
    px(a, b, left, h, shade(col, 1.22));
    px(a + left, b, w - left, h, shade(col, 0.82));
  };
  /** A tree from above: a dark crown, lit at the top left. */
  const tree = (a: number, b: number, big = false) => {
    const r = big ? 4 : 3;
    px(a + 1, b + 1, r, r, SHADOW);
    px(a, b, r, r, '#243020');
    px(a, b, r - 1, 1, '#34442c');
    px(a, b + 1, 1, r - 2, '#2e3c28');
    px(a + r - 1, b + r - 1, 1, 1, '#161e12');
  };
  /** A maple from above, turned red. */
  const maple = (a: number, b: number) => {
    px(a + 1, b + 1, 4, 4, SHADOW);
    px(a, b, 4, 4, '#7a3a20');
    px(a, b, 3, 1, '#a85a2a');
    px(a, b + 1, 1, 2, '#94482a');
    px(a + 3, b + 3, 1, 1, '#4a2014');
  };
  /** A car, left where it stopped. */
  const car = (a: number, b: number, upright = false, col = CARS[Math.floor(rnd() * CARS.length)]) => {
    const w = upright ? 2 : 3;
    const h = upright ? 3 : 2;
    px(a + 1, b + 1, w, h, SHADOW);
    px(a, b, w, h, col);
    px(a, b, w, 1, shade(col, 1.35));
  };
  /** A car park: lines, and the cars nobody came back for. */
  const parking = (a: number, b: number, w: number, h: number, full = 0.3) => {
    px(a, b, w, h, '#3c3c38');
    for (let i = a + 1; i < a + w - 1; i += 3) px(i, b, 1, 1, '#5e5c52');
    for (let i = a + 1; i < a + w - 1; i += 3) if (rnd() < full) car(i, b + 1, true);
    for (let i = 0; i < w * h * 0.03; i++) px(a + rnd() * w, b + rnd() * h, 1, 1, '#34342f'); // cracks
  };
  /** A fence round a yard. */
  const fence = (a: number, b: number, w: number, h: number, col = '#4a4438') => {
    px(a, b, w, 1, col);
    px(a, b + h - 1, w, 1, col);
    px(a, b, 1, h, col);
    px(a + w - 1, b, 1, h, col);
  };
  /** A round thing from above (a tank, a cooling tower, a silo). */
  const round = (cx: number, cy: number, r: number, col: string, inner?: string) => {
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.round(Math.sqrt(r * r - dy * dy));
      px(cx - w + 1, cy + dy + 1, 2 * w, 1, SHADOW);
    }
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.round(Math.sqrt(r * r - dy * dy));
      px(cx - w, cy + dy, 2 * w, 1, dy < 0 ? shade(col, 1.15) : shade(col, 0.88));
    }
    if (inner) {
      const q = Math.max(1, r - 2);
      for (let dy = -q; dy <= q; dy++) {
        const w = Math.round(Math.sqrt(q * q - dy * dy));
        px(cx - w, cy + dy, 2 * w, 1, inner);
      }
    }
  };
  /** Black where it burned, a little ash blown round it. */
  const burnt = (a: number, b: number, w: number, h: number) => {
    px(a + 1, b + 1, w, h, SHADOW);
    px(a, b, w, h, '#1e1a16');
    for (let i = 0; i < w * h * 0.3; i++) px(a + rnd() * w, b + rnd() * h, 1, 1, rnd() < 0.5 ? '#2e2620' : '#121010');
    for (let i = 0; i < 4; i++) px(a - 1 + rnd() * (w + 2), b - 1 + rnd() * (h + 2), 1, 1, '#2a2620');
  };
  return { flat, pitched, pitchedNS, tree, maple, car, parking, fence, round, burnt };
}

// ---------- Streets ----------

const TOWN = { x0: 2.4, x1: 9.7, y0: 4.2, y1: 11.4 };

/** Pavements along the town's streets: drawn first, so the roads lie over them where they cross. */
export function curbs(p: Painter): void {
  const { px, AX, AY } = p;
  const kerb = '#57554c';
  const box = (a: number, b: number, w: number, hh: number) => {
    px(a, b, w, hh, kerb);
    p.mark(a, b, w, hh, GROUND.pavement);
  };
  const h = (y: number, w: number, x0 = TOWN.x0, x1 = TOWN.x1) => box(AX(x0), AY(y) - 1, AX(x1) - AX(x0), w + 2);
  const v = (x: number, w: number, y0 = TOWN.y0, y1 = TOWN.y1) => box(AX(x) - 1, AY(y0), w + 2, AY(y1) - AY(y0));
  h(7.5, 4);
  h(11.1, 3);
  h(7.5, 4, HARLAN.x0, HARLAN.x1); // Harlan's stretch of the state road (14.16b)
  h(11.1, 3, HARLAN.x0, HARLAN.x1);
  for (const [y, w, a, b] of H_STREETS) h(y, w, a, b);
  for (const x of [2.7, 6.1, 8.9]) v(x, 3);
  for (const [x, w, a, b] of V_STREETS) v(x, w, a, b);
}

/** The back streets, on top of the pavements. */
export function streets(p: Painter): void {
  const { px, AX, AY } = p;
  for (const [y, w, a, b] of H_STREETS) {
    px(AX(a), AY(y), AX(b) - AX(a), w, '#46463f');
    p.mark(AX(a), AY(y), AX(b) - AX(a), w, GROUND.road);
  }
  for (const [x, w, a, b] of V_STREETS) {
    px(AX(x), AY(a), w, AY(b) - AY(a), '#46463f');
    p.mark(AX(x), AY(a), w, AY(b) - AY(a), GROUND.road);
  }
}

/** Wrecks on the roads: dumped in a hurry, some burned out, a pile-up on the highway. */
export function wrecks(p: Painter): void {
  const { px, AX, AY, rnd } = p;
  const k = kit(p);
  const along: { x0: number; x1: number; y: number; w: number }[] = [
    { x0: 0, x1: 13.5, y: 7.5, w: 4 }, { x0: 0, x1: 13.5, y: 11.1, w: 3 }, ...H_STREETS.map(([y, w, x0, x1]) => ({ x0, x1, y, w })),
  ];
  for (let i = 0; i < 26; i++) {
    const r = along[Math.floor(rnd() * along.length)];
    const x = AX(r.x0 + rnd() * (r.x1 - r.x0));
    const y = AY(r.y) + Math.floor(rnd() * (r.w - 1));
    if (rnd() < 0.2) k.burnt(x, y, 3, 2);
    else k.car(x, y);
  }
  for (const x of [2.7, 4.5, 6.1, 8.9]) for (let i = 0; i < 2; i++) k.car(AX(x) + Math.floor(rnd() * 2), AY(4.6 + rnd() * 6.2), true);
  // The highway: cars nose to tail where everyone tried to leave at once
  for (let i = 0; i < 14; i++) {
    const y = AY(4.6 + rnd() * 2.2) + i;
    if (rnd() < 0.25) k.burnt(AX(11.0) + Math.floor(rnd() * 3), y, 2, 3);
    else k.car(AX(11.0) + Math.floor(rnd() * 3), y, true);
  }
  for (let i = 0; i < 10; i++) k.car(AX(11.0) + Math.floor(rnd() * 3), AY(-6 + rnd() * 18), true);
  // Out in the country: a car run off the road here and there, the highway's long tail south
  for (let i = 0; i < 12; i++) {
    const west = rnd() < 0.5;
    k.car(AX(west ? -9.5 + rnd() * 7 : 14.2 + rnd() * 7.5), AY(rnd() < 0.5 ? 7.5 : 11.1) + Math.floor(rnd() * 2));
  }
  for (let i = 0; i < 8; i++) k.car(AX(11.0) + Math.floor(rnd() * 3), AY(rnd() < 0.5 ? -10.5 + rnd() * 4 : 13.5 + rnd() * 7), true);
  px(AX(11.0) - 2, AY(5.4), 1, 6, '#2a2620'); // a scorch where one went up
}

// ---------- The town's blocks ----------

/** Houses on their lots along the streets; shops with flat roofs downtown; a few burned, a few fallen in. */
export function town(p: Painter): void {
  const { px, AX, AY, rnd } = p;
  const k = kit(p);
  const free = (x: number, y: number, w: number, h: number) => p.free(x, y, w + 1, h + 1); // room for the shadow
  const xs = [2.7, 4.5, 6.1, 7.3, 8.9, 9.7];
  const ys = [4.3, 5.3, 7.5, 9.2, 11.1];
  const streetW = (y: number) => (y === 7.5 ? 4 : y === 4.3 ? 0 : 3);
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ys.length - 1; j++) {
      const left = AX(xs[i]) + (xs[i] === 7.3 ? 2 : 4);
      const right = AX(xs[i + 1]) - (xs[i + 1] === 7.3 ? 2 : xs[i + 1] === 9.7 ? 0 : 2);
      const top = AY(ys[j]) + streetW(ys[j]) + 2;
      const bottom = AY(ys[j + 1]) - 2;
      const downtown = (ys[j] === 5.3 || ys[j] === 7.5) && xs[i] >= 4.5 && xs[i + 1] <= 8.9;
      const depth = Math.floor((bottom - top) / 2);
      for (const row of [0, 1]) {
        const ly = row ? top + depth : top;
        const front = row ? 'south' : 'north'; // which street the lot faces
        for (let lx = left; lx < right - 5; ) {
          const lw = Math.min(right - lx, (downtown ? 9 : 7) + Math.floor(rnd() * 3));
          if (lw >= 5 && free(lx, ly, lw, depth)) {
            if (downtown) shop(p, k, lx, ly, lw, depth, front);
            else house(p, k, lx, ly, lw, depth, front);
            p.mark(lx, ly, lw, depth, GROUND.built);
          }
          lx += lw;
        }
      }
    }
  }
  // Out past the county road the houses thin out, with bigger yards
  for (let i = 0; i < 26; i++) {
    const bx = AX(0.2) + rnd() * 10 * 16;
    const by = AY(11.5) + rnd() * 16;
    if ([2.7, 4.5, 6.1, 7.3, 8.9].some((rx) => bx + 8 > AX(rx) - 2 && bx < AX(rx) + 5) || !free(bx, by, 8, 7)) continue;
    house(p, k, Math.round(bx), Math.round(by), 8, 7, 'north');
    p.mark(bx, by, 8, 7, GROUND.built);
  }
  // A few trees along the pavements
  for (let i = 0; i < 40; i++) {
    const x = AX(TOWN.x0 + rnd() * (TOWN.x1 - TOWN.x0));
    const y = AY(TOWN.y0 + rnd() * (TOWN.y1 - TOWN.y0));
    if (free(x, y, 2, 2) && rnd() < 0.5) {
      px(x, y, 2, 2, '#2a3824');
      p.mark(x, y, 2, 2, GROUND.built);
    }
  }
}

type Kit = ReturnType<typeof kit>;

function house(p: Painter, k: Kit, x: number, y: number, w: number, d: number, front: 'north' | 'south'): void {
  const { px, rnd } = p;
  px(x, y, w, d, rnd() < 0.5 ? '#2c3624' : '#303a27'); // the yard, gone to seed
  if (rnd() < 0.35) px(x, front === 'north' ? y + d - 1 : y, w, 1, '#3e3a30'); // a back fence
  const hw = Math.min(w - 2, 4 + Math.floor(rnd() * 3));
  const hh = Math.min(d - 2, 3 + Math.floor(rnd() * 2));
  const hx = x + 1;
  const hy = front === 'north' ? y + 1 : y + d - hh - 1;
  const roll = rnd();
  if (roll < 0.12) k.burnt(hx, hy, hw, hh);
  else if (roll < 0.18) for (let i = 0; i < hw * hh * 0.7; i++) px(hx + rnd() * hw, hy + rnd() * hh, 1, 1, rnd() < 0.5 ? '#4a4038' : '#2e2822'); // fallen in
  else k.pitched(hx, hy, hw, hh, ROOFS[Math.floor(rnd() * ROOFS.length)]);
  // The drive, down the side to the street, sometimes with the car still on it
  const dx = x + w - 1;
  if (hx + hw < dx) {
    px(dx, y, 1, d, '#44423c');
    if (rnd() < 0.2) k.car(dx - 1, front === 'north' ? y : y + d - 3, true);
  }
  if (rnd() < 0.45) k.tree(x + Math.floor(rnd() * Math.max(1, w - 3)), front === 'north' ? y + d - 3 : y, rnd() < 0.3);
}

function shop(p: Painter, k: Kit, x: number, y: number, w: number, d: number, front: 'north' | 'south'): void {
  const { px, rnd } = p;
  if (rnd() < 0.2) {
    k.parking(x, y, w, d, 0.35);
    return;
  }
  const h = d - 1;
  const col = SHOPS[Math.floor(rnd() * SHOPS.length)];
  if (rnd() < 0.1) k.burnt(x, y, w - 1, h);
  else {
    k.flat(x, y, w - 1, h, col);
    // On the roof: air units, vents, a skylight
    for (let i = 0; i < 2; i++) px(x + 1 + rnd() * (w - 4), y + 1 + rnd() * (h - 3), 2, 1, '#6e6e66');
    if (rnd() < 0.4) px(x + 1 + rnd() * (w - 4), y + 1 + rnd() * (h - 3), 1, 1, '#4a5658');
    // An awning over the pavement
    if (rnd() < 0.5) px(x, front === 'north' ? y : y + h - 1, w - 1, 1, rnd() < 0.5 ? '#7a3a30' : '#3a5a4a');
  }
}

// ---------- The places, drawn as themselves ----------

/** Places drawn exactly on their spot: the bridge's barrier is meant to stand on the road, the
 *  quarry's office on the lip of its pit. */
const FIXED = new Set(['bridge', 'quarry']);
/** How far a place's drawing may shift from its spot to find a clear plot, in art pixels. */
const REACH = 26;

/** How much ground a drawing covers, round its spot: drawn once with a painter that only measures. */
function footprint(draw: Landmark, z: CityZone): { x0: number; y0: number; x1: number; y1: number } {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const r of [0, 0.999]) {
    const m: Painter = {
      px: (a, c, w, h) => {
        b.x0 = Math.min(b.x0, Math.round(a));
        b.y0 = Math.min(b.y0, Math.round(c));
        b.x1 = Math.max(b.x1, Math.round(a) + Math.round(w));
        b.y1 = Math.max(b.y1, Math.round(c) + Math.round(h));
      },
      AX: (c) => c,
      AY: (c) => c,
      rnd: () => r,
      mark: () => {},
      free: () => true,
      at: () => 0,
    };
    draw(m, kit(m), 0, 0, z);
  }
  return b;
}

/** Every place you can go, drawn as itself on a clear plot by its spot, never across a road or the
 *  river, with a drive out to the nearest road. The biggest are given their plots first. */
export function landmarks(p: Painter): void {
  const { px, AX, AY } = p;
  const k = kit(p);
  placed.clear();
  crowded.length = 0;
  const drawOf = (z: CityZone) => LANDMARKS[z.id] ?? (z.look ? LOOKS[z.look] : undefined);
  const todo = CITY.filter(drawOf).map((z) => ({ z, draw: drawOf(z)!, box: footprint(drawOf(z)!, z) }));
  todo.sort((a, b) => (b.box.x1 - b.box.x0) * (b.box.y1 - b.box.y0) - (a.box.x1 - a.box.x0) * (a.box.y1 - a.box.y0));
  const offsets: [number, number][] = [];
  for (let dy = -REACH; dy <= REACH; dy++) for (let dx = -REACH; dx <= REACH; dx++) if (Math.hypot(dx, dy) <= REACH) offsets.push([dx, dy]);
  offsets.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  for (const { z, draw, box } of todo) {
    const cx = Math.round(AX(z.x));
    const cy = Math.round(AY(z.y));
    let at: [number, number] | null = FIXED.has(z.id) ? [0, 0] : null;
    // A clear plot in its own district, with a pixel of open ground all round it
    const fits = ([dx, dy]: [number, number]) => p.free(cx + dx + box.x0 - 1, cy + dy + box.y0 - 1, box.x1 - box.x0 + 2, box.y1 - box.y0 + 2);
    const home = ([dx, dy]: [number, number]) => districtAt(cx + dx + (box.x0 + box.x1) / 2, cy + dy + (box.y0 + box.y1) / 2) === z.id;
    if (!at) at = offsets.find((o) => fits(o) && home(o)) ?? offsets.find(fits) ?? null;
    if (!at) {
      crowded.push(z.id);
      at = [0, 0];
    }
    const [dx, dy] = at;
    const x = cx + dx;
    const y = cy + dy;
    placed.set(z.id, { dx, dy });
    if (!FIXED.has(z.id)) {
      // Cleared ground for the plot: the woods and the weeds cut back from it
      px(x + box.x0 - 1, y + box.y0 - 1, box.x1 - box.x0 + 2, box.y1 - box.y0 + 2, '#2e3229');
      drive(p, x + box.x0 - 1, y + box.y0 - 1, x + box.x1 + 1, y + box.y1 + 1);
    }
    draw(p, k, x, y, z);
    p.mark(x + box.x0, y + box.y0, box.x1 - box.x0, box.y1 - box.y0, GROUND.built);
  }
}

/** A drive from a plot (its edges, in art pixels) out to the nearest road or pavement, if one is close:
 *  never across the river, the railway or anything built. */
function drive(p: Painter, x0: number, y0: number, x1: number, y1: number, look = false): boolean {
  const mx = Math.round((x0 + x1) / 2);
  const my = Math.round((y0 + y1) / 2);
  let best: { x: number; y: number; ux: number; uy: number; n: number } | null = null;
  for (const [x, y, ux, uy] of [[mx, y0 - 1, 0, -1], [mx, y1, 0, 1], [x0 - 1, my, -1, 0], [x1, my, 1, 0]]) {
    for (let n = 0; n < 30; n++) {
      const g = p.at(x + ux * n, y + uy * n);
      if (g === GROUND.road || g === GROUND.pavement) {
        if (n > 0 && (!best || n < best.n)) best = { x, y, ux, uy, n };
        break;
      }
      if (g !== GROUND.open && g !== GROUND.drive) break;
    }
  }
  if (!best || look) return !!best;
  const { x, y, ux, uy, n } = best;
  const a = ux < 0 ? x - n + 1 : x;
  const b = uy < 0 ? y - n + 1 : y;
  const w = ux ? n : 2;
  const h = uy ? n : 2;
  p.px(a, b, w, h, '#44423c');
  p.mark(a, b, w, h, GROUND.drive);
  return true;
}

type Landmark = (p: Painter, k: Kit, cx: number, cy: number, z: CityZone) => void;

/** The small places (14.16c), drawn by what they are. Small plots, so they fit in a town block or a
 *  corner of a field. */
const LOOK_ROOFS = ['#6a5a4e', '#5a4e48', '#7a5a44', '#4e5458', '#6a4a40'];
const LOOKS: Record<Look, Landmark> = {
  row: ({ px, rnd }, k, cx, cy) => {
    // Three houses side by side, each with its yard and a drive
    const n = 3;
    for (let i = 0; i < n; i++) {
      const x = cx - n * 3 + i * 6;
      px(x, cy - 3, 5, 7, '#3a4230'); // the yard
      if (rnd() < 0.15) k.burnt(x, cy - 4, 5, 4);
      else k.pitched(x, cy - 4, 5, 4, LOOK_ROOFS[Math.floor(rnd() * LOOK_ROOFS.length)]);
      px(x + 3, cy, 1, 4, '#5a5850'); // the drive
      if (rnd() < 0.35) k.car(x + 2, cy + 2, true);
    }
  },
  shop: ({ px, rnd }, k, cx, cy) => {
    k.flat(cx - 6, cy - 5, 12, 5, rnd() < 0.5 ? '#6a6458' : '#5e5a52'); // a long flat roof
    px(cx - 6, cy, 12, 1, '#2a2a26'); // the shopfronts
    for (let i = 0; i < 3; i++) px(cx - 5 + i * 4, cy, 2, 1, i === 1 ? '#c8a050' : '#7a8a94'); // a sign, the glass
    k.parking(cx - 6, cy + 2, 12, 4, 0.25);
  },
  garage: ({ px, rnd }, k, cx, cy) => {
    k.flat(cx - 6, cy - 5, 9, 6, '#5a5a56'); // the shop and its bays
    for (let i = 0; i < 3; i++) px(cx - 5 + i * 3, cy + 1, 2, 1, '#2a2a28');
    px(cx - 6, cy + 2, 13, 5, '#3c3c38'); // the yard
    for (let i = 0; i < 3; i++) k.car(cx - 5 + Math.floor(rnd() * 10), cy + 3 + Math.floor(rnd() * 2), false, ['#5a3a2a', '#4a4a46', '#6a5a32'][i]);
    k.fence(cx + 3, cy - 5, 4, 6, '#4a4438');
  },
  tank: ({ px }, k, cx, cy) => {
    k.round(cx - 3, cy - 1, 4, '#7a7e7a', '#6a6e6a'); // the round tank
    k.flat(cx + 2, cy - 3, 5, 4, '#6a5a4a'); // the pump house
    px(cx + 1, cy - 1, 2, 1, '#4a4e50'); // the pipe between
    k.fence(cx - 8, cy - 6, 16, 12, '#4a4438');
  },
  cabin: ({ px, rnd }, k, cx, cy) => {
    px(cx - 5, cy - 3, 10, 7, '#34382a'); // a clearing
    k.pitchedNS(cx - 3, cy - 3, 5, 4, rnd() < 0.5 ? '#5a4232' : '#4e3e30'); // logs and a tin roof
    px(cx + 3, cy - 2, 2, 3, '#6a4a2a'); // the woodpile
    px(cx + 3, cy - 2, 2, 1, '#8a6a3a');
    if (rnd() < 0.5) k.pitchedNS(cx - 3, cy + 2, 3, 2, '#4a4a44'); // a shed
    k.tree(cx - 7, cy - 4);
    k.tree(cx + 5, cy + 1);
  },
  pit: ({ px }, _k, cx, cy) => {
    // Stepped benches down into the hill, grey and bare
    px(cx - 8, cy - 6, 16, 12, '#5e5a50');
    px(cx - 6, cy - 4, 12, 8, '#4e4a42');
    px(cx - 4, cy - 2, 8, 4, '#3e3a34');
    px(cx - 8, cy - 6, 16, 1, '#7a766a');
    px(cx + 2, cy - 1, 2, 1, '#c8a030'); // a dump truck at the bottom
    px(cx - 7, cy + 2, 3, 2, '#7a7468'); // a heap of gravel
  },
  range: ({ px }, k, cx, cy) => {
    px(cx - 8, cy - 5, 16, 10, '#3c4030'); // the cut grass
    for (let i = 0; i < 4; i++) px(cx - 7 + i * 4, cy - 5, 2, 1, '#c8c0a0'); // target frames
    px(cx - 8, cy - 6, 16, 1, '#5a4a36'); // the earth bank behind
    px(cx - 8, cy + 3, 16, 1, '#6a6a5a'); // the firing line
    k.flat(cx + 4, cy + 4, 4, 3, '#4a5038'); // the bunker
  },
  logs: ({ px }, k, cx, cy) => {
    px(cx - 7, cy - 4, 14, 9, '#3e3a2c'); // churned ground
    for (let i = 0; i < 3; i++) {
      px(cx - 6, cy - 3 + i * 2, 8, 1, '#7a5a34'); // log decks
      px(cx - 6, cy - 3 + i * 2, 1, 1, '#b08a58');
    }
    k.flat(cx + 3, cy - 3, 4, 2, '#8a8a80'); // the trailer office
    px(cx + 3, cy + 1, 3, 2, '#c8a030'); // the skidder
    k.tree(cx - 9, cy + 3);
  },
  farm: ({ px, rnd }, k, cx, cy) => {
    k.pitched(cx - 6, cy - 4, 5, 4, LOOK_ROOFS[Math.floor(rnd() * LOOK_ROOFS.length)]); // the farmhouse
    k.pitched(cx + 1, cy - 5, 6, 5, rnd() < 0.6 ? '#6a2e26' : '#5a5a54'); // the barn
    if (rnd() < 0.5) k.round(cx + 8, cy - 3, 1, '#8a8a80'); // a silo
    px(cx - 6, cy + 1, 13, 1, '#5a5040'); // the yard
    k.fence(cx - 6, cy + 2, 13, 4, '#4a4030');
    px(cx - 5, cy + 3, 11, 2, rnd() < 0.5 ? '#3a4422' : '#4a4026'); // a paddock
    k.tree(cx - 9, cy - 4);
  },
  greenhouse: ({ px }, k, cx, cy) => {
    for (let i = 0; i < 3; i++) {
      px(cx - 7, cy - 5 + i * 4, 14, 3, '#8a9a94'); // the glass
      px(cx - 7, cy - 5 + i * 4, 14, 1, '#b0c0b8');
      for (let j = 0; j < 4; j++) px(cx - 6 + j * 4, cy - 4 + i * 4, 1, 1, '#2a3a2a'); // broken panes, green inside
    }
    k.pitched(cx + 8, cy - 4, 4, 3, '#5a4e48'); // the house
  },
  schoolhouse: ({ px }, k, cx, cy) => {
    k.pitched(cx - 4, cy - 3, 8, 5, '#7a3a2e'); // red, with a little bell tower
    px(cx - 1, cy - 5, 2, 2, '#c8c0a8');
    px(cx - 6, cy + 3, 12, 3, '#3e4632'); // the yard
    k.fence(cx - 6, cy + 2, 12, 4, '#6a5a44');
    k.tree(cx + 6, cy - 3);
  },
};

const LANDMARKS: Record<string, Landmark> = {
  'corner-store': ({ px }, k, cx, cy) => {
    px(cx - 7, cy + 2, 14, 5, '#3c3c38'); // its bit of forecourt
    k.flat(cx - 6, cy - 6, 10, 8, '#5e4434'); // brick, a flat roof
    for (let i = 0; i < 10; i++) px(cx - 6 + i, cy + 1, 1, 1, i % 2 ? '#b8b0a0' : '#8a3a2e'); // the striped awning
    px(cx - 4, cy - 4, 2, 1, '#6e6e66');
    px(cx + 5, cy - 5, 2, 2, '#c8c8c0'); // the ice chest
    px(cx + 5, cy - 2, 2, 3, '#6a7a8a'); // the phone booth
    px(cx + 1, cy + 3, 1, 2, '#c8a050'); // one old pump
    k.car(cx - 5, cy + 3);
  },
  'maple-row': ({ px }, k, cx, cy) => {
    // Four big old houses with porches, and the maples the street is named for, gone red
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const x = cx - 9 + c * 9;
        const y = cy - 10 + r * 11;
        px(x, y, 9, 10, (r + c) % 2 ? '#2c3624' : '#303a27');
        px(x + 8, y, 1, 10, '#3e3a30'); // the fence between the gardens
        k.pitched(x + 1, y + 1, 6, 4, ROOFS[((r * 2 + c) * 3) % ROOFS.length]);
        px(x + 2, y + 5, 4, 1, '#7a7264'); // the porch
        k.maple(x + 4, y + 6);
      }
    }
  },
  diner: ({ px }, k, cx, cy) => {
    k.flat(cx - 6, cy - 4, 12, 4, '#8a8a82'); // the chrome car
    px(cx - 6, cy - 2, 12, 1, '#a04a3a');
    k.parking(cx - 6, cy + 1, 12, 4, 0.4);
    px(cx + 7, cy - 6, 1, 5, '#5a5a52'); // the sign on its pole
    px(cx + 6, cy - 7, 3, 2, '#c8a050');
  },
  hardware: ({ px }, k, cx, cy) => {
    k.flat(cx - 7, cy - 4, 9, 7, '#5a4e3e');
    k.fence(cx + 2, cy - 4, 6, 7);
    for (let i = 0; i < 3; i++) px(cx + 3, cy - 3 + i * 2, 4, 1, '#7a5a3a'); // stacks of lumber
    px(cx + 6, cy - 3, 1, 5, '#8a6a46');
  },
  school: ({ px }, k, cx, cy) => {
    k.flat(cx - 10, cy - 6, 11, 4, '#6a5446');
    k.flat(cx - 10, cy - 2, 4, 6, '#6a5446');
    px(cx - 4, cy - 1, 13, 8, '#34502c'); // the field
    k.fence(cx - 4, cy - 1, 13, 8, '#7a5a48'); // the running track round it
    px(cx + 2, cy - 1, 1, 8, '#8a8a7a');
    px(cx - 3, cy + 2, 1, 2, '#9a9a8a');
    px(cx + 7, cy + 2, 1, 2, '#9a9a8a');
  },
  police: ({ px }, k, cx, cy) => {
    k.flat(cx - 5, cy - 5, 10, 6, '#3e4450');
    px(cx - 1, cy - 4, 2, 1, '#4a6ab0'); // the light on the roof
    px(cx + 2, cy - 4, 2, 2, '#5a5a56'); // the radio mast
    k.parking(cx - 5, cy + 2, 10, 4, 0);
    k.car(cx - 4, cy + 3, true, '#d8d8d0');
    k.car(cx - 1, cy + 3, true, '#1a1a1c');
  },
  supermarket: ({ px, rnd }, k, cx, cy) => {
    k.flat(cx - 9, cy - 7, 18, 7, '#58564e');
    for (let i = 0; i < 4; i++) px(cx - 7 + i * 4, cy - 5, 2, 1, '#6e6e66');
    px(cx - 4, cy - 1, 8, 1, '#a04a3a'); // the sign along the front
    k.parking(cx - 9, cy + 1, 18, 6, 0.3);
    for (let i = 0; i < 5; i++) px(cx - 8 + rnd() * 16, cy + 1 + rnd() * 5, 1, 1, '#9a9a90'); // trolleys
  },
  motel: ({ px }, k, cx, cy) => {
    k.pitched(cx - 9, cy - 5, 15, 3, '#5e4a3a');
    k.pitched(cx - 9, cy - 2, 3, 7, '#5e4a3a');
    px(cx - 4, cy, 7, 5, '#3c3c38');
    px(cx - 3, cy + 1, 5, 3, '#8a8678');
    px(cx - 2, cy + 2, 3, 1, '#2a3e3a'); // the pool: green, and low
    px(cx + 8, cy - 7, 1, 8, '#5a5a52');
    px(cx + 7, cy - 8, 3, 2, '#b04a3a');
  },
  pharmacy: ({ px }, k, cx, cy) => {
    k.flat(cx - 4, cy - 7, 8, 9, '#8a8a80'); // a pale roof
    px(cx - 2, cy - 4, 4, 2, '#4ab04a'); // the green cross, big enough to see from the road
    px(cx - 1, cy - 5, 2, 4, '#4ab04a');
    px(cx - 4, cy + 3, 8, 4, '#3c3c38'); // the drive-through lane
    k.flat(cx - 4, cy + 3, 8, 2, '#3a6a4a'); // and its green canopy
  },
  outdoor: ({ px }, k, cx, cy) => {
    k.flat(cx - 6, cy - 4, 9, 6, '#4a4436');
    for (const [i, col] of [[0, '#8a5a3a'], [2, '#3a6a5a'], [4, '#8a7a3a']] as const) px(cx + 4, cy - 4 + i, 4, 1, col); // canoes on the rack
    k.pitched(cx - 6, cy + 3, 5, 3, '#4a3a2a'); // the boat shed
  },
  mall: ({ px }, k, cx, cy) => {
    k.flat(cx - 12, cy - 8, 24, 9, '#55534c');
    k.flat(cx - 3, cy - 10, 6, 3, '#5e5c54');
    for (let i = 0; i < 5; i++) px(cx - 10 + i * 5, cy - 5, 2, 1, '#4a5a60'); // skylights
    px(cx - 1, cy, 3, 1, '#1e1e1a'); // the doors
    k.parking(cx - 12, cy + 2, 24, 6, 0.25);
  },
  sawmill: ({ px }, k, cx, cy) => {
    k.pitched(cx - 8, cy - 4, 10, 4, '#5a4a3a');
    px(cx - 7, cy + 1, 8, 3, '#6a5a40'); // sawdust
    for (let r = 0; r < 4; r++) {
      px(cx + 4, cy - 4 + r * 2, 6, 1, '#6a4a2e'); // log piles
      px(cx + 9, cy - 4 + r * 2, 1, 1, '#9a7a52');
    }
  },
  'lake-cabins': ({ px }, k, cx, cy) => {
    for (const [dx, dy] of [[-6, -3], [0, -5], [4, 1]]) k.pitched(cx + dx, cy + dy, 4, 3, '#4a3a2a');
    for (const [dx, dy] of [[-3, 2], [5, -4], [-8, 1], [1, 4]]) k.tree(cx + dx, cy + dy, dx < 0);
    px(cx - 13, cy - 1, 6, 1, '#6a5a42'); // the dock, out into the lake
  },
  'truck-stop': ({ px }, k, cx, cy) => {
    px(cx - 8, cy - 6, 17, 12, '#45453e'); // the lot
    k.flat(cx - 6, cy - 4, 8, 3, '#7a786e'); // the canopy over the diesel pumps
    for (let i = 0; i < 3; i++) px(cx - 5 + i * 3, cy, 1, 1, '#8a3a2e');
    for (const dx of [4, 7]) {
      px(cx + dx + 1, cy - 4, 2, 9, SHADOW);
      px(cx + dx, cy - 5, 2, 8, '#7a7a72'); // trailers
      px(cx + dx, cy + 3, 2, 2, dx === 4 ? '#8a3a2e' : '#3e4a5a'); // cabs
    }
  },
  'hollins-farm': ({ px }, k, cx, cy) => {
    k.pitched(cx - 4, cy - 5, 7, 5, '#6a2e26'); // the barn
    k.round(cx + 6, cy - 3, 2, '#8a8a80'); // the silo
    k.pitched(cx - 10, cy + 1, 5, 3, '#4e4a44');
    k.fence(cx - 4, cy + 1, 10, 5, '#4a4030');
    px(cx - 3, cy + 2, 8, 3, '#3a3a22');
  },
  'trailer-park': ({ px, rnd }, k, cx, cy) => {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const x = cx - 10 + c * 5;
        const y = cy - 6 + r * 4;
        if (rnd() < 0.12) k.burnt(x, y, 4, 2);
        else k.flat(x, y, 4, 2, ['#7a7a70', '#6a6a60', '#8a8478', '#6a7070'][(r + c) % 4]);
      }
    }
    px(cx - 11, cy - 7, 1, 13, '#4a4438');
  },
  scrapyard: ({ px, rnd }, k, cx, cy) => {
    k.fence(cx - 9, cy - 6, 18, 12, '#5a5040');
    for (let i = 0; i < 30; i++) k.car(cx - 8 + Math.floor(rnd() * 14), cy - 5 + Math.floor(rnd() * 9), rnd() < 0.5, ['#5a3a2a', '#4a4a46', '#6a4a32', '#3a3a36'][i % 4]);
    px(cx + 5, cy - 8, 1, 8, '#a08a3a'); // the crane
    px(cx + 1, cy - 8, 6, 1, '#a08a3a');
    px(cx + 1, cy - 7, 1, 2, '#5a5a52');
  },
  'feed-store': ({ px }, k, cx, cy) => {
    k.pitched(cx - 6, cy - 4, 8, 5, '#5a3a2a');
    k.round(cx + 5, cy - 3, 2, '#8a8a80');
    k.round(cx + 5, cy + 2, 2, '#7a7a72');
    px(cx - 6, cy + 2, 6, 2, '#6a5a3a'); // sacks on pallets
  },
  quarry: ({ px }, k, cx, cy) => {
    k.pitched(cx + 12, cy - 8, 5, 3, '#4e4a44'); // the site office
    for (let i = 0; i < 8; i++) px(cx + 6 + i, cy - 6 + i * 0.6, 1, 1, '#6a6458'); // the conveyor down into the pit
  },
  'sleep-clinic': ({ px }, k, cx, cy) => {
    k.flat(cx - 7, cy - 5, 14, 4, '#7a7a74');
    k.flat(cx - 7, cy - 1, 4, 5, '#7a7a74');
    px(cx - 2, cy, 8, 4, '#2e3a28'); // the garden, overgrown
    for (let i = 0; i < 3; i++) k.tree(cx - 1 + i * 3, cy + 1);
  },
  bridge: ({ px }, _k, cx, cy) => {
    px(cx + 4, cy - 3, 2, 2, '#5a4a3a'); // the toll booth
    for (let i = 0; i < 5; i++) px(cx - 2 + i * 2, cy + 6, 1, 1, '#8a6a3a'); // the barrier across it
  },
  church: ({ px }, k, cx, cy) => {
    k.pitchedNS(cx - 3, cy - 6, 6, 10, '#4a4448');
    k.flat(cx - 2, cy + 4, 4, 3, '#5a5458'); // the tower
    px(cx - 1, cy + 5, 2, 1, '#b8b0a0'); // its cross
    px(cx, cy + 4, 1, 3, '#b8b0a0');
    px(cx + 5, cy - 6, 8, 10, '#2e3826'); // the churchyard
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) px(cx + 6 + i * 2 + (j % 2), cy - 5 + j * 2, 1, 1, '#7a7a72');
    k.tree(cx + 9, cy + 1, true);
  },
  hospital: ({ px }, k, cx, cy) => {
    k.flat(cx - 8, cy - 11, 16, 9, '#8a8a84'); // the main block
    px(cx - 2, cy - 7, 5, 1, '#b03a32'); // the red cross on the roof
    px(cx, cy - 9, 1, 5, '#b03a32');
    k.flat(cx - 8, cy - 2, 6, 9, '#82827c'); // the emergency wing
    px(cx - 1, cy - 1, 9, 8, '#4a4a46'); // the helipad
    px(cx + 1, cy + 1, 1, 4, '#c8c8c0');
    px(cx + 5, cy + 1, 1, 4, '#c8c8c0');
    px(cx + 2, cy + 3, 3, 1, '#c8c8c0');
    k.car(cx - 1, cy + 5, false, '#d8d8d0'); // an ambulance, doors open
    px(cx + 1, cy + 5, 1, 1, '#b03a32');
  },
  plant: ({ px }, k, cx, cy) => {
    px(cx - 10, cy - 9, 20, 18, '#33332e');
    k.fence(cx - 10, cy - 9, 20, 18, '#5a5a50');
    k.round(cx - 5, cy - 3, 4, '#8a8a82', '#2a2a26'); // the cooling tower
    for (const dx of [3, 6]) {
      px(cx + dx + 1, cy - 7, 2, 7, SHADOW);
      px(cx + dx, cy - 8, 2, 7, '#6a5a50'); // the stacks
      px(cx + dx, cy - 8, 2, 1, '#a04a3a');
    }
    k.flat(cx + 1, cy, 7, 4, '#5a5a54'); // the turbine hall
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) px(cx - 8 + i * 2, cy + 4 + j * 2, 1, 1, '#7a7a6a'); // the switchyard
  },
  'town-square': ({ px }, k, cx, cy) => {
    px(cx - 9, cy - 6, 18, 12, '#56544c'); // paving
    for (let i = cx - 9; i < cx + 9; i += 3) px(i, cy - 6, 1, 12, '#4e4c46');
    k.flat(cx - 7, cy - 9, 14, 4, '#6a6458'); // the town hall
    for (let i = 0; i < 5; i++) px(cx - 5 + i * 3, cy - 5, 1, 1, '#9a9488'); // its columns
    k.round(cx, cy + 1, 2, '#7a7a72', '#3e555c'); // the fountain, dry and black
    for (const [dx, dy] of [[-8, -4], [6, -4], [-8, 3], [6, 3]]) k.tree(cx + dx, cy + dy);
  },
  farmstead: ({ px }, k, cx, cy) => {
    k.pitched(cx - 7, cy - 5, 6, 4, '#4e4a44'); // the farmhouse
    k.pitched(cx + 1, cy - 6, 7, 6, '#6a2e26'); // the barn
    k.fence(cx - 9, cy - 7, 19, 14, '#4a4030');
    for (let i = 0; i < 4; i++) px(cx - 8, cy + 1 + i, 9, 1, i % 2 ? '#3a3822' : '#4a4626'); // the kitchen garden
  },
  warehouse: ({ px }, k, cx, cy) => {
    k.flat(cx - 10, cy - 6, 20, 8, '#4e4e48');
    for (let i = cx - 9; i < cx + 10; i += 3) px(i, cy - 5, 1, 6, '#45453f'); // the roof's ribs
    for (let i = 0; i < 4; i++) px(cx - 8 + i * 5, cy + 1, 3, 1, '#1e1e1a'); // the loading bays
    k.parking(cx - 10, cy + 3, 20, 4, 0.1);
    px(cx + 2, cy + 3, 2, 4, '#7a7a72'); // a trailer left at the bay
  },
  gasstation: ({ px }, k, cx, cy) => {
    px(cx - 8, cy - 5, 17, 11, '#3e3e3a'); // the forecourt
    k.flat(cx - 7, cy - 4, 9, 4, '#8a8478'); // the canopy
    px(cx - 7, cy - 2, 9, 1, '#a04a3a');
    for (let i = 0; i < 3; i++) px(cx - 6 + i * 3, cy + 1, 1, 1, '#c8a050'); // the pumps
    k.flat(cx + 3, cy - 4, 5, 5, '#4e4840'); // the shop
    px(cx + 8, cy - 7, 1, 5, '#5a5a52');
    px(cx + 7, cy - 8, 3, 2, '#c8a050');
  },
  // ---------- The country (14.16b) ----------
  grange: ({ px, rnd }, k, cx, cy) => {
    px(cx - 15, cy - 11, 31, 1, '#1a2016'); // the ditch they dug round it all
    px(cx - 15, cy + 10, 31, 1, '#1a2016');
    px(cx - 15, cy - 11, 1, 22, '#1a2016');
    px(cx + 15, cy - 11, 1, 22, '#1a2016');
    for (let i = 0; i < 7; i++) px(cx - 13, cy + 3 + i, 12, 1, i % 2 ? '#3e4a24' : '#4a5a2a'); // planted, in rows: kept, not gone wild
    k.pitched(cx - 6, cy - 9, 12, 6, '#6a5040'); // the Grange hall
    px(cx - 2, cy - 3, 4, 1, '#c8c0a0'); // its sign
    k.pitched(cx + 7, cy - 9, 7, 5, '#6a2e26'); // a barn
    k.pitched(cx + 7, cy - 2, 7, 5, '#5e2a22');
    for (let i = 0; i < 3; i++) k.round(cx - 11 + i * 4, cy - 6, 1, '#9a968a'); // grain bins
    px(cx - 9, cy - 8, 1, 1, '#d8b070'); // someone up on a bin with a rifle
    px(cx + 2, cy + 4, 3, 2, '#7a3a2a'); // a tractor
    px(cx + 2, cy + 6, 1, 1, '#1e1c1a');
    px(cx + 4, cy + 6, 1, 1, '#1e1c1a');
    for (let i = 0; i < 6; i++) px(cx + 1 + rnd() * 12, cy + 8 + rnd() * 1, 1, 1, '#d8d4c8'); // hens
  },
  prison: ({ px }, k, cx, cy) => {
    px(cx - 15, cy - 13, 31, 27, '#3a3a34'); // the ground between the walls, kept bare
    k.fence(cx - 15, cy - 13, 31, 27, '#8a8678'); // the outer wall
    k.fence(cx - 12, cy - 10, 25, 21, '#9a968a'); // the inner wall
    for (const [dx, dy] of [[-16, -14], [14, -14], [-16, 12], [14, 12]]) {
      px(cx + dx + 1, cy + dy + 1, 3, 3, SHADOW);
      px(cx + dx, cy + dy, 3, 3, '#6a665c'); // the towers
    }
    k.flat(cx - 9, cy - 8, 18, 4, '#6e6a60'); // cell blocks, in an H
    k.flat(cx - 9, cy + 4, 18, 4, '#6e6a60');
    k.flat(cx - 2, cy - 4, 4, 8, '#66625a');
    px(cx + 4, cy - 3, 5, 6, '#4a4a40'); // the yard, a ball court painted on it
    px(cx + 6, cy - 3, 1, 6, '#8a8678');
    px(cx - 1, cy + 12, 3, 2, '#2a2a26'); // the gate
    for (let i = 0; i < 5; i++) px(cx - 14 + i * 3, cy + 15, 2, 3, i % 2 ? '#3e4a24' : '#4a5a2a'); // their field outside the wall
  },
  'harlan-main': ({ px }, k, cx, cy) => {
    px(cx - 9, cy - 4, 18, 9, '#4e4c44'); // the little square
    k.flat(cx - 6, cy - 3, 12, 6, '#6a4a3a'); // the town hall, brick
    k.flat(cx - 1, cy - 4, 3, 3, '#c8c0a0'); // its bell tower
    px(cx, cy - 7, 1, 4, '#5a5a52'); // the flag, still up
    px(cx + 1, cy - 7, 3, 2, '#a83a3a');
    for (const dx of [-8, 7]) k.tree(cx + dx, cy + 1);
    px(cx - 8, cy + 4, 16, 1, '#6a5a42'); // sandbags along the front
  },
  dairy: ({ px, rnd }, k, cx, cy) => {
    k.pitched(cx - 10, cy - 6, 6, 4, '#4e4a44'); // the farmhouse
    k.flat(cx - 2, cy - 7, 10, 4, '#6a6a62'); // the long milking shed
    for (let i = 0; i < 4; i++) px(cx - 1 + i * 2, cy - 6, 1, 2, '#58584f');
    k.round(cx + 11, cy - 6, 2, '#8a8a80'); // the silos
    k.round(cx + 11, cy - 1, 2, '#7e7e76');
    k.fence(cx - 10, cy - 1, 18, 8, '#4a4030'); // the paddock
    px(cx - 9, cy, 16, 6, '#34401f');
    for (let i = 0; i < 4; i++) {
      const x = cx - 8 + Math.floor(rnd() * 13);
      const y = cy + 1 + Math.floor(rnd() * 4);
      px(x, y, 2, 1, '#d8d4c8'); // a cow nobody milks now
      px(x + (rnd() < 0.5 ? 0 : 1), y, 1, 1, '#1e1c1a');
    }
    px(cx - 13, cy + 3, 3, 3, '#5a5a52'); // the well
    px(cx - 12, cy + 4, 1, 1, '#1e2a30');
  },
  'grain-elevator': ({ px }, k, cx, cy) => {
    px(cx - 11, cy + 3, 23, 4, '#3e3c36'); // the yard where the trucks queued
    for (let i = 0; i < 4; i++) k.round(cx - 8 + i * 5, cy - 1, 2, '#b8b2a2'); // the silos, two rows
    for (let i = 0; i < 3; i++) k.round(cx - 5 + i * 5, cy - 5, 2, '#aaa496');
    for (let i = 0; i < 6; i++) px(cx + 12 + i, cy - 7 + i, 4, 9, 'rgba(8,10,6,0.35)'); // the headhouse's long shadow
    k.flat(cx + 11, cy - 9, 4, 11, '#a09a8a'); // the headhouse, tallest thing for miles
    px(cx + 4, cy - 9, 7, 1, '#6a6458'); // the spout over to the silos
    k.car(cx - 9, cy + 4);
    px(cx - 6, cy + 4, 5, 2, '#7a6a42'); // a grain trailer, still half full
  },
  'summer-camp': ({ px }, k, cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) {
      const w = Math.round(Math.sqrt(16 - dy * dy) * 1.8);
      px(cx - 14 - w, cy + dy, 2 * w, 1, '#28393f'); // the pond
    }
    px(cx - 12, cy - 1, 5, 1, '#6a5a42'); // the jetty
    px(cx - 17, cy + 1, 3, 1, '#8a4a2a'); // canoes, one drifted off
    px(cx - 15, cy - 3, 3, 1, '#3a6a5a');
    k.pitched(cx - 4, cy - 8, 8, 4, '#4a3a2a'); // the mess hall
    for (const [dx, dy] of [[-5, 0], [0, 1], [5, 0], [7, -6]]) k.pitchedNS(cx + dx, cy + dy, 3, 4, '#5a4632'); // bunk cabins
    px(cx + 1, cy - 2, 2, 2, '#3a2a20'); // the fire circle
    px(cx + 1, cy - 2, 1, 1, '#6a3a20');
    for (const [dx, dy] of [[-8, -7], [9, 3], [-3, 5], [11, -8]]) k.tree(cx + dx, cy + dy, true);
  },
  lookout: ({ px }, k, cx, cy) => {
    px(cx - 6, cy - 6, 13, 13, '#3a3a2c'); // bare rock on top of the hill
    for (let i = 0; i < 9; i++) px(cx + 1 + i, cy + 1 + i, 3, 2, SHADOW); // the tower's long shadow
    px(cx - 3, cy - 3, 7, 7, '#5a4a36'); // the walkway round the cabin
    k.pitchedNS(cx - 2, cy - 2, 5, 5, '#6a3a2a'); // the cabin up on its stilts
    px(cx - 4, cy + 4, 2, 1, '#6a5a42'); // the stairs
    px(cx - 5, cy + 5, 2, 1, '#6a5a42');
    px(cx + 2, cy - 6, 1, 3, '#8a8a80'); // its aerial
  },
  depot: ({ px, rnd }, k, cx, cy) => {
    k.fence(cx - 14, cy - 10, 29, 20, '#5a5a50'); // two fences, wire between
    k.fence(cx - 12, cy - 8, 25, 16, '#4a4a42');
    for (let i = 0; i < 3; i++) k.flat(cx - 10, cy - 6 + i * 4, 9, 3, '#4e5440'); // barracks
    px(cx + 1, cy - 6, 10, 7, '#3e3e38'); // the motor pool
    for (let i = 0; i < 4; i++) {
      const x = cx + 2 + i * 2;
      if (rnd() < 0.25) k.burnt(x, cy - 5, 2, 3);
      else {
        px(x + 1, cy - 4, 2, 4, SHADOW);
        px(x, cy - 5, 2, 4, '#4a5038'); // army trucks
        px(x, cy - 5, 2, 1, '#5e6648');
      }
    }
    k.flat(cx + 3, cy + 2, 6, 4, '#6a6a5e'); // the armoury, its door shut
    px(cx + 5, cy + 5, 2, 1, '#1e1e1a');
    px(cx - 15, cy - 11, 2, 2, '#6a5a42'); // a watchtower on the corner
    k.burnt(cx - 2, cy + 3, 4, 3);
  },
  orchard: ({ px }, k, cx, cy) => {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        const x = cx - 14 + c * 4 + (r % 2) * 2;
        const y = cy - 7 + r * 4;
        px(x + 1, y + 1, 3, 3, SHADOW);
        px(x, y, 3, 3, '#2e4426'); // apple trees, in rows
        px(x, y, 2, 1, '#44602e');
        px(x + 2, y + 2, 1, 1, '#a83a2a');
      }
    }
    k.pitched(cx + 10, cy - 6, 6, 5, '#6a3a2a'); // the cider barn
    k.pitched(cx + 10, cy + 1, 5, 3, '#4e4a44'); // the pickers' bunkhouse
    for (let i = 0; i < 3; i++) px(cx + 9 + i * 2, cy + 6, 1, 1, '#7a6a42'); // crates
  },
  'rail-yard': ({ px, rnd }, k, cx, cy) => {
    px(cx - 9, cy - 10, 18, 20, '#34322c'); // ballast
    for (let t = 0; t < 4; t++) {
      const x = cx - 8 + t * 4;
      px(x, cy - 10, 1, 20, '#4e463a'); // the sidings
      px(x + 2, cy - 10, 1, 20, '#4e463a');
      for (let y = cy - 9; y < cy + 6; y += 5 + Math.floor(rnd() * 3)) {
        if (rnd() < 0.3) continue;
        const col = ['#6a3a2a', '#3e4a5a', '#5a5a52', '#7a6a3a'][Math.floor(rnd() * 4)];
        px(x + 1, y + 1, 3, 4, SHADOW);
        px(x, y, 3, 4, col); // box cars that never left
        px(x, y, 3, 1, shade(col, 1.3));
      }
    }
    k.flat(cx + 10, cy - 4, 5, 8, '#4e4a44'); // the switching shed
  },
  distribution: ({ px }, k, cx, cy) => {
    k.flat(cx - 14, cy - 9, 28, 12, '#5a5a54'); // the big grey box
    for (let i = cx - 13; i < cx + 14; i += 4) px(i, cy - 8, 1, 10, '#50504a');
    for (let i = 0; i < 3; i++) px(cx - 10 + i * 8, cy - 6, 3, 2, '#6e6e66');
    for (let i = 0; i < 7; i++) px(cx - 13 + i * 4, cy + 3, 2, 1, '#1e1e1a'); // loading docks
    k.parking(cx - 14, cy + 4, 28, 6, 0.05);
    for (let i = 0; i < 4; i++) {
      px(cx - 10 + i * 6, cy + 5, 2, 6, SHADOW);
      px(cx - 11 + i * 6, cy + 4, 2, 5, '#7a7a72'); // trailers at the docks
    }
  },
  'oak-hollow': ({ px, rnd }, k, cx, cy) => {
    px(cx - 2, cy - 2, 5, 5, '#44423c'); // the cul-de-sac
    px(cx - 1, cy - 9, 3, 7, '#44423c');
    for (const [dx, dy] of [[-10, -7], [5, -7], [-11, -1], [6, -1], [-8, 5], [4, 5]]) {
      if (rnd() < 0.45) {
        // a bare frame, never finished
        px(cx + dx, cy + dy, 5, 4, '#3a3428');
        for (let i = 0; i < 5; i += 2) px(cx + dx + i, cy + dy, 1, 4, '#8a7a5a');
        px(cx + dx, cy + dy, 5, 1, '#8a7a5a');
        px(cx + dx, cy + dy + 3, 5, 1, '#8a7a5a');
      } else k.pitched(cx + dx, cy + dy, 5, 4, ROOFS[Math.floor(rnd() * ROOFS.length)]);
    }
    for (let i = 0; i < 3; i++) px(cx + 11, cy - 4 + i * 3, 3, 2, '#9a8458'); // stacks of timber
    px(cx - 4, cy - 9, 2, 1, '#c8c0a0'); // the show home's sign
  },
  airstrip: ({ px }, k, cx, cy) => {
    px(cx - 22, cy + 2, 44, 5, '#3a4426'); // the grass strip, mown one last time
    for (let i = -20; i < 22; i += 6) px(cx + i, cy + 4, 2, 1, '#c8c0a0');
    k.flat(cx - 6, cy - 7, 9, 7, '#6a6a62'); // the hangar
    px(cx - 5, cy - 1, 7, 1, '#2a2a26');
    k.round(cx + 7, cy - 4, 2, '#a8a8a0'); // the fuel tank
    px(cx + 12, cy - 6, 1, 4, '#5a5a52'); // the windsock
    px(cx + 13, cy - 6, 2, 1, '#e07a3a');
    px(cx + 15, cy + 3, 5, 1, '#c8b040'); // a crop-duster, nosed over at the end of the strip
    px(cx + 17, cy + 1, 1, 5, '#c8b040');
  },
};

// ---------- The country (14.16b) ----------

/** Harlan, the next town east: houses on its back streets, shops along its stretch of the state
 *  road, and its water tower. */
export function harlan(p: Painter): void {
  const { px, AX, AY, rnd } = p;
  const k = kit(p);
  const free = (x: number, y: number, w: number, h: number) => p.free(x, y, w + 1, h + 1);
  const xs = [HARLAN.x0, 16.8, 18.65, 20.5, HARLAN.x1];
  const ys = [HARLAN.y0, 7.5, 9.4, HARLAN.y1];
  const streetW = (y: number) => (y === 7.5 ? 4 : 3);
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ys.length - 1; j++) {
      const left = AX(xs[i]) + 4;
      const right = AX(xs[i + 1]) - 2;
      const top = AY(ys[j]) + streetW(ys[j]) + 2;
      const bottom = AY(ys[j + 1]) - 2;
      const depth = Math.floor((bottom - top) / 2);
      for (const row of [0, 1]) {
        const ly = row ? top + depth : top;
        const front = row ? 'south' : 'north';
        const main = (j === 0 && row === 1) || (j === 1 && row === 0); // facing the state road
        for (let lx = left; lx < right - 5; ) {
          const lw = Math.min(right - lx, (main ? 8 : 7) + Math.floor(rnd() * 3));
          if (lw >= 5 && depth >= 4 && free(lx, ly, lw, depth)) {
            if (main) shop(p, k, lx, ly, lw, depth, front);
            else house(p, k, lx, ly, lw, depth, front);
            p.mark(lx, ly, lw, depth, GROUND.built);
          }
          lx += lw;
        }
      }
    }
  }
  // The barricade: school buses across the state road at both ends of town, and across the road north
  const bus = (x: number, y: number, w: number, h: number) => {
    px(x + 1, y + 1, w, h, SHADOW);
    px(x, y, w, h, '#c8a030');
    px(x, y, w, 1, '#e0c050');
  };
  bus(Math.round(AX(HARLAN.x0)) + 1, Math.round(AY(7.5)) - 3, 3, 9);
  bus(Math.round(AX(HARLAN.x1)) - 4, Math.round(AY(7.5)) - 3, 3, 9);
  bus(Math.round(AX(18.65)) - 3, Math.round(AY(5.4)), 9, 3);
  // The water tower, on its legs: you can see it from Kestrel Falls
  const tx = Math.round(AX(19.7));
  const ty = Math.round(AY(10.4));
  if (free(tx - 4, ty - 4, 8, 8)) {
    for (let i = 0; i < 7; i++) px(tx + 2 + i, ty + 2 + i, 4, 3, SHADOW);
    k.round(tx, ty, 3, '#8a9a9a', '#9aaaaa');
    px(tx - 2, ty, 4, 1, '#5a6a6a'); // HARLAN, painted round it
    p.mark(tx - 4, ty - 4, 8, 8, GROUND.built);
  }
}

/** Farms out in the country, each a house, a barn and maybe a silo, with a track out to the
 *  nearest road. Only on open ground, and only within reach of a road. */
export function farms(p: Painter): void {
  const { px, AX, AY, rnd } = p;
  const k = kit(p);
  for (let i = 0, n = 0; i < 400 && n < 16; i++) {
    const cx = MAP_X0 + 0.5 + rnd() * (MAP_X1 - MAP_X0 - 1);
    const cy = 4.2 + rnd() * (MAP_Y1 - 4.8);
    const inHarlan = cx > HARLAN.x0 - 0.6 && cx < HARLAN.x1 + 0.6 && cy < HARLAN.y1 + 0.6;
    if (!(cx < -2.4 || cy > TOWN_SOUTH + 0.5 || (cx > 14.4 && !inHarlan))) continue;
    const x = Math.round(AX(cx));
    const y = Math.round(AY(cy));
    if (!p.free(x - 1, y - 1, 18, 12) || !drive(p, x - 1, y - 1, x + 17, y + 11, true)) continue;
    px(x, y, 16, 10, '#2e3229'); // the farmyard
    k.pitched(x + 1, y + 1, 5, 4, ROOFS[Math.floor(rnd() * ROOFS.length)]); // the farmhouse
    if (rnd() < 0.15) k.burnt(x + 8, y + 1, 7, 5);
    else k.pitched(x + 8, y + 1, 7, 5, rnd() < 0.6 ? '#6a2e26' : '#5a5a52'); // the barn
    if (rnd() < 0.6) k.round(x + 4, y + 8, 1, '#8a8a80'); // a silo
    if (rnd() < 0.4) k.tree(x + 12, y + 7);
    p.mark(x, y, 16, 10, GROUND.built);
    drive(p, x - 1, y - 1, x + 17, y + 11);
    n++;
  }
}

