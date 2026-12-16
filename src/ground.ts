// The ground's own look (improvements list, visual 1): the tileset's dirt is two or three colours,
// laid the same everywhere, so on top of it go big soft patches of grass and mud, dirt that's paler
// in some places and darker in others, pebbles, and old junk lying out past the fence. Everything is
// drawn in hard pixels: the edges of a patch break up in a dither, never in a smooth fade.
import { Season } from './weather';
import { canvasOf, seeded } from './art';

type Rgb = [number, number, number];

/** Grass by the time of year: green in spring and summer, gone to straw in autumn, dead and grey in winter. */
const GRASS: Record<Season, Rgb[]> = {
  spring: [[50, 58, 34], [60, 68, 39], [72, 80, 46], [88, 96, 54]],
  summer: [[54, 58, 34], [64, 68, 40], [76, 80, 47], [92, 94, 56]],
  autumn: [[66, 56, 34], [78, 66, 40], [92, 78, 47], [110, 94, 56]],
  winter: [[66, 61, 49], [76, 71, 57], [86, 81, 65], [100, 96, 78]],
};
const MUD: Rgb[] = [[61, 46, 36], [55, 41, 32], [48, 36, 28]];
const WATER: Rgb[] = [[38, 44, 46], [66, 74, 76]];
const PEBBLE: Rgb[] = [[104, 98, 90], [30, 24, 20]];

/** 4 by 4 ordered dither, -0.5 to 0.5: where a patch's edge breaks up into pixels. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5);

/** Smooth random hills and hollows, `cell` pixels apart, 0 to 1. */
function field(rnd: () => number, cell: number, size: number): (x: number, y: number) => number {
  const n = Math.ceil(size / cell) + 2;
  const v = Float32Array.from({ length: n * n }, () => rnd());
  return (x, y) => {
    const fx = x / cell;
    const fy = y / cell;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    let tx = fx - ix;
    let ty = fy - iy;
    tx = tx * tx * (3 - 2 * tx);
    ty = ty * ty * (3 - 2 * ty);
    const a = v[iy * n + ix] + (v[iy * n + ix + 1] - v[iy * n + ix]) * tx;
    const b = v[(iy + 1) * n + ix] + (v[(iy + 1) * n + ix + 1] - v[(iy + 1) * n + ix]) * tx;
    return a + (b - a) * ty;
  };
}

/** A pixel's own dice roll, the same every time it's drawn. */
const hash = (x: number, y: number, k = 0) => ((((x * 73856093) ^ (y * 19349663) ^ (k * 83492791)) >>> 0) % 10007) / 10007;

/**
 * The patches over the whole ground picture, `size` square, with the walled base `world` wide
 * starting `margin` in, and apart from them the rain lying in the deepest hollows, to lay on top
 * while it's wet. Made again only when the season changes (it takes a moment).
 */
export interface Patches { ground: HTMLCanvasElement; water: HTMLCanvasElement }
let patchesFor = '';
let patchesCache: Patches | null = null;
export function groundPatches(seed: number, season: Season, size: number, margin: number, world: number): Patches {
  const key = `${seed}:${season}:${size}`;
  if (key === patchesFor && patchesCache) return patchesCache;
  const rnd = seeded(seed * 7 + 3);
  const grassBig = field(rnd, 120, size);
  const grassSmall = field(rnd, 34, size);
  const mudBig = field(rnd, 86, size);
  const mudSmall = field(rnd, 22, size);
  const tone = field(rnd, 150, size);
  const fine = field(rnd, 6, size);
  const grass = GRASS[season];

  const [c, g] = canvasOf(size, size);
  const img = g.createImageData(size, size);
  const [wc, wg] = canvasOf(size, size);
  const wimg = wg.createImageData(size, size);
  const put = (i: number, col: Rgb, a = 255, px = img.data) => {
    px[i] = col[0];
    px[i + 1] = col[1];
    px[i + 2] = col[2];
    px[i + 3] = a;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const wx = x - margin;
      const wy = y - margin;
      const d = BAYER[(y & 3) * 4 + (x & 3)] * 0.1;
      // How far outside the fence: inside it's negative. The dead tread the strip just outside to mud.
      const out = Math.max(-wx, -wy, wx - world, wy - world);
      const inside = out < 0;
      const trampled = !inside && out < 44 ? 1 - out / 44 : 0;

      let m = mudBig(x, y) * 0.7 + mudSmall(x, y) * 0.3 - 0.645 + trampled * 0.09;
      if (inside) m -= 0.02;
      if (m + d > 0) {
        if (m > 0.14) put(i, hash(x, y, 1) < 0.08 ? WATER[1] : WATER[0], 255, wimg.data); // rain lying in the hollow
        if (m > 0.1) put(i, MUD[2]);
        else put(i, fine(x, y) < 0.5 ? MUD[0] : MUD[1], m < 0.03 ? 200 : 255);
        continue;
      }

      let gr = grassBig(x, y) * 0.7 + grassSmall(x, y) * 0.3 - 0.5 - trampled * 0.14;
      if (inside) gr -= 0.13; // people walk it bare
      if (gr + d > 0) {
        // Thin at the edge, thicker and darker in the middle, with lighter blades standing up
        if (gr < 0.05 && hash(x, y, 2) < 0.45) continue;
        if (hash(x, y, 3) < (inside ? 0.025 : 0.05)) {
          put(i, grass[3]);
          continue;
        }
        const k = gr > 0.12 ? 0 : fine(x, y) < 0.45 ? 1 : 2;
        put(i, grass[k]);
        continue;
      }
      // A blade or two where the grass lies above (drawn here, it stands one pixel up)
      if (y + 1 < size && gr > -0.05 && hash(x, y + 1, 3) < 0.05 && !inside) {
        put(i, grass[2], 200);
        continue;
      }

      // Bare dirt: paler where it's dry and high, darker in the low ground, and a pebble now and then
      const h = hash(x, y, 4);
      if (h < 0.0035) {
        put(i, PEBBLE[0]);
        continue;
      }
      if (hash(x, y - 1, 4) < 0.0035) {
        put(i, PEBBLE[1], 160); // the pebble's shadow
        continue;
      }
      const t = tone(x, y) - 0.5 + d * 1.6;
      if (t > 0.14) put(i, [255, 236, 200], 16);
      else if (t < -0.14) put(i, [0, 0, 0], 28);
    }
  }
  g.putImageData(img, 0, 0);
  wg.putImageData(wimg, 0, 0);
  patchesFor = key;
  patchesCache = { ground: c, water: wc };
  return patchesCache;
}

/** Old things lying out past the fence: what fell off the road, what was dropped running. Ground pixels in. */
export function outsideJunk(
  dot: (x: number, y: number, w: number, h: number, col: string) => void,
  litter: (x: number, y: number, k: number) => void,
  free: (x: number, y: number) => boolean,
  near: { x: number; y: number; r: number; n: number }[],
): void {
  const rnd = seeded(5150);
  for (const spot of near) {
    for (let placed = 0, tries = 0; placed < spot.n && tries < spot.n * 12; tries++) {
      const a = rnd() * Math.PI * 2;
      const dist = Math.sqrt(rnd()) * spot.r;
      const x = Math.round(spot.x + Math.cos(a) * dist);
      const y = Math.round(spot.y + Math.sin(a) * dist * 0.8);
      if (!free(x, y)) continue;
      placed++;
      const k = rnd();
      if (k < 0.16) {
        // A tyre lying flat
        dot(x, y, 7, 5, '#141210');
        dot(x + 1, y + 1, 5, 3, '#2a2724');
        dot(x + 2, y + 2, 3, 1, '#3a342c');
        dot(x + 1, y, 5, 1, '#36322e');
      } else if (k < 0.3) {
        // A plank, gone grey
        const long = 9 + Math.floor(rnd() * 6);
        if (rnd() < 0.5) {
          dot(x, y + 1, long, 2, '#1e1a16');
          dot(x, y, long, 2, '#6a5e4c');
          dot(x + 2, y, long - 5, 1, '#7c705a');
        } else {
          dot(x + 1, y, 2, long, '#1e1a16');
          dot(x, y, 2, long, '#6a5e4c');
        }
      } else if (k < 0.4) {
        // A rusted sheet of tin
        dot(x, y + 1, 10, 6, '#1a1410');
        dot(x, y, 10, 6, '#5a3a26');
        dot(x + 1, y + 1, 4, 2, '#74502e');
        for (let n = 0; n < 4; n++) dot(x + 1 + n * 2, y, 1, 6, '#4a3020');
      } else if (k < 0.47) {
        // A suitcase burst open
        dot(x, y, 8, 5, '#1c1612');
        dot(x, y, 8, 4, '#4a3a2c');
        dot(x + 2, y + 1, 3, 2, '#8a8070');
        dot(x + 6, y - 1, 2, 2, '#9a5048');
      } else {
        litter(x, y, Math.floor(rnd() * 8));
      }
    }
  }
}
