// Loads the pixel art (when it's set up on this computer) and prepares every sprite the
// game draws: the gritty color grade, survivor shirts by skill, the base's buildings (drawn in
// art-houses.ts), each site's main building and the small things (art-main.ts), and rubble piles.

import { BuildingId, SKILLS, SiteId, SkillId } from './data';
import { HOUSE_SPOTS, makeHouse } from './art-houses';
import { FenceArt, makeFence, makeGrave, makeSign } from './art-fence';
import { makeBarn, makeBarrel, makeBells, makeBench, makeCellar, makeCrates, makeFireBarrel, makeFireTrap, makeFlowers, makeMemorial, makeMural, makePit, makeStation, makeWarehouse, makeWell } from './art-main';

export { HOUSE_SPOTS } from './art-houses';
export type { HouseSpots } from './art-houses';

const ART = '/art-local/zat/';

export type Img = HTMLImageElement | HTMLCanvasElement;
export type SmallId = 'barrel' | 'well' | 'firebarrel' | 'pit' | 'bells' | 'firetrap' | 'memorial' | 'flowers' | 'bench' | 'mural' | 'crates' | 'cellar'; // small things on the ground, not houses
export type HouseId = Exclude<BuildingId, 'hq' | 'farm' | SmallId>;

/** Where each site's main building glows at night and smokes, in its own pixels. */
export interface HqSpots { glows: { x: number; y: number; r: number }[]; chimney?: { x: number; y: number }; lamp?: { x: number; y: number } }

export const HQ_SPOTS: Record<SiteId, HqSpots> = {
  farmstead: { glows: [{ x: 40, y: 58, r: 34 }, { x: 40, y: 80, r: 46 }], chimney: { x: 69, y: 4 } },
  warehouse: { glows: [{ x: 64, y: 72, r: 44 }, { x: 104, y: 72, r: 24 }, { x: 24, y: 60, r: 18 }], chimney: { x: 24, y: 0 } },
  gasstation: { glows: [{ x: 47, y: 84, r: 30 }, { x: 72, y: 82, r: 26 }, { x: 50, y: 116, r: 30 }], chimney: { x: 21, y: 15 }, lamp: { x: 96, y: 23 } },
};

export interface Art {
  A: Record<string, Img[]>; // graded tileset sprites by name, as listed in manifest.json
  barnBrown: Img; // the abandoned barn out past the fence
  hqs: Record<SiteId, HTMLCanvasElement>; // each site's main building, drawn in our own code (art-main.ts)
  concrete: Img[]; // 16x16 concrete ground tiles
  houses: Record<HouseId, Img>; // drawn in our own code (art-houses.ts), as wide as their tiles: roofs, masts and pipes stick up
  housesBare: Record<HouseId, Img>; // the same, just built: no junk round them yet
  signs: Partial<Record<HouseId, Img>>; // name boards, leaned by the door once a building's been lived in
  fences: Record<SiteId, FenceArt>; // each site's own fence (art-fence.ts)
  graves: Img[]; // 4 old, then 4 fresh
  smalls: Record<SmallId, Img>; // drawn standing on their tile
  survivors: Record<SkillId, Img[]>; // 9 walking frames each
  rubble: Img[];
  trees: Img[]; // trees at the base, 32 wide, standing on their tile
}

// ---------- Small helpers ----------

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** A seeded random number source, so generated things look the same every time. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  return [c, x];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error(`Could not load ${src}`));
    im.src = src;
  });
}

export type Rgb = [number, number, number];

/** Copy an image, changing each visible pixel with fn. */
export function recolor(src: Img, fn: (r: number, g: number, b: number) => Rgb): HTMLCanvasElement {
  const [c, x] = canvasOf(src.width, src.height);
  x.drawImage(src, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) {
    if (d.data[i + 3] === 0) continue;
    const [r, g, b] = fn(d.data[i], d.data[i + 1], d.data[i + 2]);
    d.data[i] = r;
    d.data[i + 1] = g;
    d.data[i + 2] = b;
  }
  x.putImageData(d, 0, 0);
  return c;
}

/**
 * The gritty color grade: drain about 40% of the color, darken a little, and push toward
 * a sickly cold green. Every sprite goes through this once when the game loads, so this
 * one function sets the mood of the whole game.
 */
export function grade(r: number, g: number, b: number, k = 0.4, dim = 1): Rgb {
  const lum = 0.3 * r + 0.59 * g + 0.11 * b;
  const dr = lerp(r, lum, k) * 0.84 * dim;
  const dg = lerp(g, lum, k) * 0.88 * dim;
  const db = lerp(b, lum, k) * 0.82 * dim;
  return [Math.round(Math.min(255, dr)), Math.round(Math.min(255, dg)), Math.round(Math.min(255, db))];
}

/** Survivors get a lighter grade so they stay easy to spot against the dirt and the undead. */
export const gradeSurvivor = (r: number, g: number, b: number) => grade(r, g, b, 0.12, 1.12);

function hexRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** A pure white copy, for the flash when something gets hit. */
export function whiteOf(im: Img): HTMLCanvasElement {
  return recolor(im, () => [255, 255, 255]);
}

// ---------- Loading ----------

/** Loads everything, or returns null when the art isn't set up (the game then uses simple graphics). */
export async function loadArt(): Promise<Art | null> {
  try {
    const res = await fetch(`${ART}manifest.json`);
    // A missing file can come back as a web page instead of an error, so check it's JSON.
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return null;
    const manifest = (await res.json()) as Record<string, number>;
    const raw: Record<string, Img[]> = {};
    await Promise.all(
      Object.entries(manifest).map(async ([key, n]) => {
        raw[key] = await Promise.all(Array.from({ length: n }, (_, i) => loadImage(`${ART}${key}_${i}.png`)));
      }),
    );
    if (!raw.bighouse || !raw.player || !raw.crop) return null; // made by an older version of the setup script
    const A: Record<string, Img[]> = {};
    for (const key of Object.keys(raw)) if (key !== 'player' && key !== 'bighouse') A[key] = raw[key].map((f) => recolor(f, grade));

    const survivors = {} as Record<SkillId, Img[]>;
    for (const id of Object.keys(SKILLS) as SkillId[]) survivors[id] = survivorFrames(raw.player, SKILLS[id].color);

    const houses = {} as Record<HouseId, Img>;
    const housesBare = {} as Record<HouseId, Img>;
    const signs: Partial<Record<HouseId, Img>> = {};
    for (const id of Object.keys(HOUSE_SPOTS) as HouseId[]) {
      houses[id] = recolor(makeHouse(id), grade);
      housesBare[id] = recolor(makeHouse(id, true), grade);
      const sign = makeSign(id);
      if (sign) signs[id] = recolor(sign, grade);
    }
    const fences = {} as Record<SiteId, FenceArt>;
    for (const id of ['farmstead', 'warehouse', 'gasstation'] as SiteId[]) {
      const f = makeFence(id);
      const g = (c: HTMLCanvasElement) => recolor(c, grade);
      fences[id] = { h: f.h.map(g), v: f.v.map(g), post: g(f.post), gapH: g(f.gapH), gapV: g(f.gapV), patchH: f.patchH.map(g), patchV: f.patchV.map(g), gate: g(f.gate) };
    }

    const rubble: Img[] = [];
    for (let i = 0; i < 8; i++) rubble.push(makeRubble(i, A));

    const hqs: Record<SiteId, HTMLCanvasElement> = {
      farmstead: recolor(makeBarn(), grade),
      warehouse: recolor(makeWarehouse(), grade),
      gasstation: recolor(makeStation(), grade),
    };
    const concrete: Img[] = [];
    for (let i = 0; i < CONCRETE_KINDS; i++) concrete.push(makeConcrete(i));

    return {
      A,
      barnBrown: recolor(makeBarn(true), grade),
      hqs,
      concrete,
      houses,
      housesBare,
      signs,
      fences,
      graves: [false, true].flatMap((fresh) => [0, 1, 2, 3].map((n) => recolor(makeGrave(n, fresh), grade))),
      smalls: { barrel: recolor(makeBarrel(), grade), well: recolor(makeWell(), grade), firebarrel: recolor(makeFireBarrel(), grade), pit: recolor(makePit(), grade), bells: recolor(makeBells(), grade), firetrap: recolor(makeFireTrap(), grade), memorial: recolor(makeMemorial(), grade), flowers: recolor(makeFlowers(), grade), bench: recolor(makeBench(), grade), mural: recolor(makeMural(), grade), crates: recolor(makeCrates(), grade), cellar: recolor(makeCellar(), grade) },
      trees: [0, 1, 2, 3].map((i) => recolor(makeTree(i), grade)),
      survivors,
      rubble,
    };
  } catch (err) {
    console.warn('Pixel art not loaded, using simple graphics.', err);
    return null;
  }
}

/** The walking character with the shirt recolored (its shirt is the white part). */
function survivorFrames(frames: Img[], shirt: string): Img[] {
  const [r, g, b] = hexRgb(shirt);
  return frames.map((f) =>
    recolor(f, (pr, pg, pb) => {
      if (pr > 225 && pg > 225 && pb > 225) return gradeSurvivor(r * 0.86, g * 0.86, b * 0.86);
      if (pr > 170 && pg > 170 && pb > 170) return gradeSurvivor(r * 0.62, g * 0.62, b * 0.62);
      return gradeSurvivor(pr, pg, pb);
    }),
  );
}

// ---------- Trees ----------

/** A scruffy broadleaf tree: an outlined canopy of lumps in three greens, on a short trunk. */
function makeTree(seed: number): HTMLCanvasElement {
  const W = 32, H = 44;
  const [c, x] = canvasOf(W, H);
  const rnd = seeded(seed * 7919 + 13);
  const img = x.createImageData(W, H);
  const put = (px: number, py: number, [r, g, b]: number[], a = 255) => {
    if (px < 0 || py < 0 || px >= W || py >= H) return;
    const i = (py * W + px) * 4;
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = a;
  };
  // Shadow and trunk
  for (let yy = 40; yy < 43; yy++) for (let xx = 7; xx < 26; xx++) if (((xx - 16) / 9.5) ** 2 + ((yy - 41.5) / 1.8) ** 2 < 1) put(xx, yy, [0, 0, 0], 90);
  for (let yy = 26; yy < 42; yy++) for (let xx = 13; xx < 19; xx++) {
    const edge = xx === 13 || xx === 18;
    put(xx, yy, edge ? [24, 18, 14] : xx < 15 ? [104, 78, 56] : xx < 17 ? [82, 60, 42] : [58, 42, 30]);
  }
  // Canopy: overlapping lumps, lit from the top left
  const lumps: [number, number, number][] = [[16, 15, 10]];
  const n = 5 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    lumps.push([16 + Math.cos(a) * (5 + rnd() * 3), 15 + Math.sin(a) * (4 + rnd() * 3), 5 + rnd() * 3]);
  }
  const inside = (px: number, py: number) => lumps.some(([lx, ly, lr]) => (px - lx) ** 2 + (py - ly) ** 2 < lr * lr);
  const lit = (px: number, py: number) => lumps.reduce((best, [lx, ly, lr]) => {
    const d = ((px - lx + lr * 0.35) ** 2 + (py - ly + lr * 0.4) ** 2) / (lr * lr);
    return Math.min(best, d);
  }, 9);
  const greens = seed % 2 ? [[96, 112, 58], [64, 84, 44], [40, 56, 32]] : [[88, 110, 62], [58, 80, 46], [36, 52, 34]];
  for (let py = 0; py < 30; py++) for (let px = 0; px < W; px++) {
    if (!inside(px, py)) {
      if (inside(px + 1, py) || inside(px - 1, py) || inside(px, py + 1) || inside(px, py - 1)) put(px, py, [18, 22, 14]);
      continue;
    }
    const l = lit(px, py) + (rnd() - 0.5) * 0.35; // speckle for leaves
    put(px, py, l < 0.35 ? greens[0] : l < 0.8 ? greens[1] : greens[2]);
  }
  x.putImageData(img, 0, 0);
  return c;
}

// ---------- Concrete ground ----------

/**
 * Concrete tiles. 0-2 are plain, 3-4 cracked, 5 has weeds, 6 an oil stain. The world
 * picks plain ones most of the time, so cracks and stains stay rare and irregular.
 */
export const CONCRETE_KINDS = 7;

function makeConcrete(n: number): HTMLCanvasElement {
  const rnd = seeded(4242 + n * 31);
  const [c, x] = canvasOf(16, 16);
  const d = x.createImageData(16, 16);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = 92 + Math.floor(rnd() * 9) + (rnd() < 0.04 ? -14 : 0); // grain, with a few dark pits
    d.data[i] = v;
    d.data[i + 1] = v - 2;
    d.data[i + 2] = v - 7;
    d.data[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  if (n === 3 || n === 4) {
    // A crack wandering across
    let cx = Math.floor(rnd() * 16);
    let cy = n === 3 ? 0 : Math.floor(rnd() * 6);
    const len = n === 3 ? 16 : 7 + Math.floor(rnd() * 6);
    x.fillStyle = '#3e3b36';
    for (let i = 0; i < len && cy < 16; i++) {
      x.fillRect(cx, cy, 1, 1);
      cx = Math.max(0, Math.min(15, cx + Math.floor(rnd() * 3) - 1));
      cy++;
    }
  } else if (n === 5) {
    // Weeds pushing through
    x.fillStyle = '#4a5a32';
    x.fillRect(9, 10, 1, 2);
    x.fillRect(10, 9, 1, 3);
    x.fillRect(11, 11, 1, 1);
    x.fillRect(4, 4, 1, 2);
  } else if (n === 6) {
    // An oil stain: an irregular blot
    x.fillStyle = 'rgba(24,20,16,0.4)';
    let sx0 = 6;
    let sy0 = 6;
    for (let i = 0; i < 26; i++) {
      x.fillRect(sx0, sy0, 2, 2);
      sx0 = Math.max(1, Math.min(13, sx0 + Math.floor(rnd() * 3) - 1));
      sy0 = Math.max(1, Math.min(13, sy0 + Math.floor(rnd() * 3) - 1));
    }
  }
  return recolor(c, grade);
}

// ---------- Rubble ----------

function makeRubble(n: number, A: Record<string, Img[]>): HTMLCanvasElement {
  const rnd = seeded(9001 + n * 77);
  const [c, x] = canvasOf(32, 32);
  const junk: Img[] = [A.car[13], A.car[14], A.box[5], A.box[5], A.urban[2]];
  // A piece of junk half buried at the back
  const j = junk[Math.floor(rnd() * junk.length)];
  if (j.width <= 30) x.drawImage(j, Math.floor(4 + rnd() * (26 - j.width)), Math.floor(6 + rnd() * 6));
  // Rocks and broken concrete, back to front
  const rocks = 6 + Math.floor(rnd() * 4);
  const list: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < rocks; i++) list.push({ x: 5 + rnd() * 22, y: 11 + rnd() * 16, r: 2 + rnd() * 3.5 });
  list.sort((a, b) => a.y - b.y);
  for (const k of list) {
    const shade = rnd();
    const fill = shade < 0.33 ? '#6a6258' : shade < 0.66 ? '#7c7266' : '#5a5148';
    x.fillStyle = '#1e1b18';
    blob(x, k.x, k.y, k.r + 1, k.r * 0.75 + 1);
    x.fillStyle = fill;
    blob(x, k.x, k.y, k.r, k.r * 0.75);
    x.fillStyle = '#9a9184';
    x.fillRect(Math.round(k.x - k.r * 0.4), Math.round(k.y - k.r * 0.5), Math.max(1, Math.round(k.r * 0.6)), 1);
  }
  // A plank sticking out
  if (rnd() < 0.6) {
    const px0 = Math.floor(6 + rnd() * 16);
    const py0 = Math.floor(14 + rnd() * 8);
    for (let i = 0; i < 9; i++) {
      x.fillStyle = '#2a1f16';
      x.fillRect(px0 + i, py0 - Math.floor(i / 2), 1, 3);
      x.fillStyle = '#8a6644';
      x.fillRect(px0 + i, py0 - Math.floor(i / 2) + 1, 1, 1);
    }
  }
  return recolor(c, grade);
}

/** A filled pixel ellipse with no soft edges. */
function blob(x: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const k = 1 - ((y + 0.5 - cy) / ry) ** 2;
    if (k <= 0) continue;
    const half = rx * Math.sqrt(k);
    x.fillRect(Math.round(cx - half), y, Math.max(1, Math.round(half * 2)), 1);
  }
}
