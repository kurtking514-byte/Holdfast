// Loads the pixel art (when it's set up on this computer) and prepares every sprite the
// game draws: the gritty color grade, survivor shirts by skill, small buildings put
// together from the tileset's house pieces, and rubble piles.

import { BuildingId, SKILLS, SiteId, SkillId } from './data';

const ART = '/art-local/zat/';

export type Img = HTMLImageElement | HTMLCanvasElement;
export type SmallId = 'barrel' | 'well' | 'firebarrel' | 'pit' | 'bells' | 'firetrap'; // small things on the ground, not houses
export type HouseId = Exclude<BuildingId, 'hq' | 'farm' | SmallId>;

/** Points on a house sprite (in its own pixels) where the game adds smoke and light. */
export interface HouseSpots {
  door: { x: number; y: number };
  chimney?: { x: number; y: number };
  beacon?: { x: number; y: number };
}

/** Where each site's main building glows at night and smokes, in its own pixels. */
export interface HqSpots { glows: { x: number; y: number; r: number }[]; chimney?: { x: number; y: number }; lamp?: { x: number; y: number } }

export const HQ_SPOTS: Record<SiteId, HqSpots> = {
  farmstead: { glows: [{ x: 40, y: 58, r: 34 }, { x: 40, y: 80, r: 46 }], chimney: { x: 69, y: 4 } },
  warehouse: { glows: [{ x: 64, y: 72, r: 44 }, { x: 104, y: 72, r: 24 }, { x: 24, y: 60, r: 18 }] },
  gasstation: { glows: [{ x: 47, y: 84, r: 30 }, { x: 72, y: 82, r: 26 }, { x: 50, y: 116, r: 30 }], lamp: { x: 96, y: 23 } },
};

export interface Art {
  A: Record<string, Img[]>; // graded tileset sprites by name, as listed in manifest.json
  barnBrown: Img;
  hqs: Record<SiteId, HTMLCanvasElement>; // each site's main building
  concrete: Img[]; // 16x16 concrete ground tiles
  houses: Record<HouseId, Img>; // HOUSE_CANVAS big: the house fills the bottom, chimneys and masts stick up
  smalls: Record<SmallId, Img>; // drawn standing on their tile
  survivors: Record<SkillId, Img[]>; // 9 walking frames each
  rubble: Img[];
  trees: Img[]; // trees at the base, 32 wide, standing on their tile
}

export const HOUSE_SPOTS: Record<HouseId, HouseSpots> = {
  shelter: { door: { x: 16, y: 49 } },
  kitchen: { door: { x: 16, y: 49 }, chimney: { x: 24, y: 2 } },
  workshop: { door: { x: 16, y: 49 } },
  armory: { door: { x: 16, y: 49 } },
  radio: { door: { x: 16, y: 49 }, beacon: { x: 25, y: 1 } },
  clinic: { door: { x: 16, y: 49 } },
  commons: { door: { x: 16, y: 49 } },
  training: { door: { x: 16, y: 49 } },
  tower: { door: { x: 16, y: 49 } },
  gunsmith: { door: { x: 16, y: 49 } },
  woodshed: { door: { x: 16, y: 49 } },
};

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
    const [barnRaw, barnBrownRaw] = await Promise.all(['barn_red', 'barn_brown'].map((n) => loadImage(`${ART}${n}.png`)));

    const A: Record<string, Img[]> = {};
    for (const key of Object.keys(raw)) if (key !== 'player' && key !== 'bighouse') A[key] = raw[key].map((f) => recolor(f, grade));

    const survivors = {} as Record<SkillId, Img[]>;
    for (const id of Object.keys(SKILLS) as SkillId[]) survivors[id] = survivorFrames(raw.player, SKILLS[id].color);

    const houses = {} as Record<HouseId, Img>;
    for (const id of Object.keys(HOUSE_SPOTS) as HouseId[]) houses[id] = makeHouse(id, raw.bighouse, A);

    const rubble: Img[] = [];
    for (let i = 0; i < 8; i++) rubble.push(makeRubble(i, A));

    const hqs: Record<SiteId, HTMLCanvasElement> = {
      farmstead: recolor(cleanBarn(barnRaw), grade),
      warehouse: makeWarehouse(raw.bighouse, A),
      gasstation: makeStation(A),
    };
    const concrete: Img[] = [];
    for (let i = 0; i < CONCRETE_KINDS; i++) concrete.push(makeConcrete(i));

    return {
      A,
      barnBrown: recolor(cleanBarn(barnBrownRaw), grade),
      hqs,
      concrete,
      houses,
      smalls: { barrel: recolor(makeBarrel(), grade), well: recolor(makeWell(), grade), firebarrel: recolor(makeFireBarrel(), grade), pit: recolor(makePit(), grade), bells: recolor(makeBells(), grade), firetrap: recolor(makeFireTrap(), grade) },
      trees: [0, 1, 2, 3].map((i) => recolor(makeTree(i), grade)),
      survivors,
      rubble,
    };
  } catch (err) {
    console.warn('Pixel art not loaded, using simple graphics.', err);
    return null;
  }
}

/** The rebuilt barns carry a stray tile in their top-left corner: clear it. */
function cleanBarn(im: Img): HTMLCanvasElement {
  const [c, x] = canvasOf(im.width, im.height);
  x.drawImage(im, 0, 0);
  x.clearRect(0, 0, 16, 16);
  return c;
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

// ---------- Small things: a rain barrel, a well ----------

/** A blue plastic drum with a funnel of sheet metal on top, and a tap near the bottom. */
function makeBarrel(): HTMLCanvasElement {
  const [c, x] = canvasOf(14, 20);
  const px = (color: string, x0: number, y0: number, w: number, h: number) => {
    x.fillStyle = color;
    x.fillRect(x0, y0, w, h);
  };
  px('rgba(0,0,0,0.35)', 1, 18, 12, 2); // shadow
  px('#141a20', 1, 5, 12, 14); // outline
  px('#2f5878', 2, 6, 10, 12); // drum
  px('#3f6f94', 3, 6, 3, 12); // light side
  px('#22405a', 10, 6, 1, 12);
  for (const yy of [8, 12, 16]) px('#1e3a52', 2, yy, 10, 1); // ribs
  px('#141a20', 0, 2, 14, 4); // funnel
  px('#7a7a74', 1, 3, 12, 2);
  px('#9a9a90', 2, 3, 5, 1);
  px('#2a2e30', 4, 4, 6, 1); // the hole
  px('#141a20', 11, 14, 3, 2); // tap
  px('#a0a090', 12, 14, 1, 1);
  return c;
}

/** A rusty oil drum with holes punched round it, black with soot at the top. The flames are drawn live. */
function makeFireBarrel(): HTMLCanvasElement {
  const [c, x] = canvasOf(14, 22);
  const px = (color: string, x0: number, y0: number, w: number, h: number) => {
    x.fillStyle = color;
    x.fillRect(x0, y0, w, h);
  };
  px('rgba(0,0,0,0.35)', 1, 20, 12, 2); // shadow
  px('#141210', 1, 6, 12, 15); // outline
  px('#6a3a22', 2, 7, 10, 13); // rust
  px('#8a4e2c', 3, 7, 3, 13); // light side
  px('#4a2818', 10, 7, 1, 13);
  px('#1e1612', 2, 7, 10, 3); // soot
  for (const yy of [11, 16]) px('#3a2014', 2, yy, 10, 1); // ribs
  for (const [hx, hy] of [[4, 13], [8, 13], [6, 18]]) px('#2a1a10', hx, hy, 2, 2); // punched holes
  px('#141210', 0, 5, 14, 2); // rim
  px('#5a4a40', 1, 5, 12, 1);
  px('#0e0a08', 2, 6, 10, 1); // the dark inside
  return c;
}

/** A covered spike pit: a dark hole, loose branches over it, stake tips poking through. */
function makePit(): HTMLCanvasElement {
  const [c, x] = canvasOf(26, 16);
  const px = (color: string, x0: number, y0: number, w: number, h: number) => {
    x.fillStyle = color;
    x.fillRect(x0, y0, w, h);
  };
  px('#5a4630', 1, 3, 24, 12); // loose dirt round it
  px('#141010', 4, 5, 18, 8); // the hole
  for (const [bx, by, bw] of [[3, 5, 9], [12, 7, 11], [6, 10, 12], [15, 4, 7]]) px('#4a3a24', bx, by, bw, 1); // branches across it
  for (let k = 0; k < 5; k++) {
    px('#7a6040', 6 + k * 3, 8 + (k % 2) * 2, 1, 3); // stakes
    px('#d0bc90', 6 + k * 3, 8 + (k % 2) * 2, 1, 1);
  }
  return c;
}

/** A fire trap: a shallow trench of brush and split wood, dark and glistening with oil. */
function makeFireTrap(): HTMLCanvasElement {
  const [c, x] = canvasOf(26, 16);
  const px = (color: string, x0: number, y0: number, w: number, h: number) => {
    x.fillStyle = color;
    x.fillRect(x0, y0, w, h);
  };
  px('#5a4630', 1, 4, 24, 11); // turned earth
  px('#20160e', 3, 6, 20, 7); // the trench
  for (const [bx, by, bw, col] of [[4, 6, 8, '#6a4a2a'], [11, 8, 10, '#5a3a1e'], [5, 10, 9, '#7a5634'], [14, 5, 7, '#4a3018'], [16, 11, 6, '#6a4a2a']] as const) px(col, bx, by, bw, 2); // split wood
  for (const [tx, ty] of [[7, 4], [12, 3], [18, 4], [9, 12]]) px('#3a4a22', tx, ty, 2, 3); // brush
  px('rgba(140,120,80,0.6)', 8, 9, 3, 1); // a glint of oil
  px('rgba(140,120,80,0.6)', 15, 7, 2, 1);
  return c;
}

/** A post with a wire running off it, tin cans and a bell hanging from the wire. */
function makeBells(): HTMLCanvasElement {
  const [c, x] = canvasOf(20, 24);
  const px = (color: string, x0: number, y0: number, w: number, h: number) => {
    x.fillStyle = color;
    x.fillRect(x0, y0, w, h);
  };
  px('rgba(0,0,0,0.35)', 2, 22, 8, 2); // shadow
  px('#1c1612', 4, 3, 4, 20); // post
  px('#5a4430', 5, 4, 2, 18);
  px('#2a2420', 0, 5, 20, 1); // the wire, off both ways
  for (const [cx, cy] of [[1, 6], [10, 6], [15, 6]]) {
    px('#2a2420', cx + 1, cy, 1, 2); // string
    px('#7a7a78', cx, cy + 2, 3, 4); // a tin can
    px('#a8a8a0', cx, cy + 2, 1, 4);
  }
  px('#8a6a2a', 9, 12, 5, 4); // a bell, rusted brass
  px('#c09a3a', 10, 12, 2, 3);
  px('#2a2420', 11, 6, 1, 6);
  return c;
}

/** A stone ring with a little wooden roof, a crank and a bucket. */
function makeWell(): HTMLCanvasElement {
  const [c, x] = canvasOf(20, 28);
  const px = (color: string, x0: number, y0: number, w: number, h: number) => {
    x.fillStyle = color;
    x.fillRect(x0, y0, w, h);
  };
  px('rgba(0,0,0,0.35)', 1, 25, 18, 3); // shadow
  // Roof on two posts
  px('#1c1612', 3, 6, 2, 13);
  px('#1c1612', 15, 6, 2, 13);
  px('#6a5038', 3, 7, 1, 11);
  px('#6a5038', 15, 7, 1, 11);
  px('#1c1612', 0, 1, 20, 6);
  px('#7a4a30', 1, 2, 18, 4);
  px('#9a6040', 1, 2, 18, 1);
  for (let i = 2; i < 19; i += 3) px('#5a3422', i, 3, 1, 3);
  // Crank, rope and bucket
  px('#1c1612', 4, 9, 12, 2);
  px('#8a6a48', 5, 9, 10, 1);
  px('#c8b48a', 10, 11, 1, 4);
  px('#1c1612', 8, 14, 5, 4);
  px('#6a5a44', 9, 15, 3, 2);
  // Stone ring
  px('#14120f', 1, 17, 18, 9);
  px('#6e6a62', 2, 18, 16, 7);
  px('#121418', 4, 18, 12, 2); // dark water inside
  for (const [sx0, sy0] of [[2, 20], [7, 20], [12, 20], [4, 22], [10, 22], [15, 22]]) {
    px('#4e4a44', sx0, sy0, 4, 1);
    px('#8a857a', sx0, sy0 + 1, 3, 1);
  }
  return c;
}

// ---------- Small houses ----------

const WALL_TINT: Record<HouseId, string> = {
  shelter: '#b4bccb', // pale blue-grey
  kitchen: '#eadbb4', // cream
  workshop: '#c48d66', // rust
  armory: '#94a079', // olive
  radio: '#b0b0b0', // plain grey
  clinic: '#ecebe4', // whitewashed
  commons: '#dcbc8e', // warm sand
  training: '#a7b49c', // army green-grey
  tower: '#a8977a', // weathered wood
  gunsmith: '#8e98a2', // steel grey
  woodshed: '#a07a54', // raw planks
};

/** House sprites are this big; the house itself fills the bottom HOUSE_H rows. */
export const HOUSE_CANVAS = { w: 32, h: 56 };
const HOUSE_H = 45;

// Which tileset piece goes where, from the big building set. Each row is [left, middle,
// right] plus which rows of the pieces to use. The left and right pieces are cut in half so
// the house is 32 wide: half a left piece, a whole middle piece, half a right piece.
const HOUSE_ROWS: { ids: number[]; from: number; to: number }[] = [
  { ids: [0, 5, 24], from: 0, to: 7 }, // the curved top of the roof
  { ids: [1, 6, 25], from: 0, to: 6 }, // corrugated roof
  { ids: [2, 7, 26], from: 0, to: 16 }, // roof edge, then the top of the wall
  { ids: [3, 13, 27], from: 9, to: 16 }, // wall, with the top of the door
  { ids: [4, 14, 28], from: 0, to: 9 }, // bottom of the wall, with the bottom of the door
];

function makeHouse(id: HouseId, pieces: Img[], A: Record<string, Img[]>): HTMLCanvasElement {
  const { w: W, h: H } = HOUSE_CANVAS;
  const [c, x] = canvasOf(W, H);
  let y = H - HOUSE_H;
  for (const row of HOUSE_ROWS) {
    const h = row.to - row.from;
    const [l, m, r] = row.ids.map((i) => pieces[i]);
    x.drawImage(l, 0, row.from, 8, h, 0, y, 8, h);
    x.drawImage(m, 0, row.from, 16, h, 8, y, 16, h);
    x.drawImage(r, 8, row.from, 8, h, 24, y, 8, h);
    y += h;
  }

  // Tint the light wall color, leaving outlines, bricks, the roof and the door alone.
  const [tr, tg, tb] = hexRgb(WALL_TINT[id]);
  const d = x.getImageData(0, 0, W, H);
  for (let i = 0; i < d.data.length; i += 4) {
    const r = d.data[i], g = d.data[i + 1], b = d.data[i + 2];
    if (d.data[i + 3] && r > 120 && Math.abs(r - g) < 24 && Math.abs(g - b) < 24) {
      d.data[i] = (r * tr) / 255;
      d.data[i + 1] = (g * tg) / 255;
      d.data[i + 2] = (b * tb) / 255;
    }
  }
  x.putImageData(d, 0, 0);

  // Details that say what the building is
  const px = (color: string, x0: number, y0: number, w: number, h: number) => {
    x.fillStyle = color;
    x.fillRect(x0, y0, w, h);
  };
  const roofY = H - HOUSE_H; // top of the roof
  if (id === 'kitchen') {
    // A stove pipe through the roof
    px('#1c1a18', 21, roofY - 6, 6, 15);
    px('#5a524a', 22, roofY - 5, 4, 13);
    px('#7a7068', 22, roofY - 5, 1, 13);
    px('#1c1a18', 20, roofY - 7, 8, 2);
  } else if (id === 'radio') {
    // A lattice mast on the roof with a light on top
    px('#1c1a18', 23, 2, 1, roofY + 6);
    px('#1c1a18', 27, 2, 1, roofY + 6);
    for (let yy = 4; yy < roofY + 6; yy += 4) {
      px('#3a3632', 24, yy, 3, 1);
      px('#3a3632', 25, yy + 2, 1, 1);
    }
    px('#1c1a18', 24, 0, 3, 3);
    px('#7a1a14', 25, 1, 1, 1);
  } else if (id === 'workshop') {
    // A stack of planks and a tire by the wall
    for (let i = 0; i < 3; i++) {
      px('#2a1f16', 21, H - 7 + i * 2, 10, 2);
      px(i % 2 ? '#8a6644' : '#9c7550', 22, H - 7 + i * 2, 8, 1);
    }
    x.drawImage(A.car[13], 2, H - 8);
  } else if (id === 'armory') {
    // Ammo crates by the wall and sandbags along the roof
    x.drawImage(A.box[4], 19, H - 13);
    for (let i = 0; i < 6; i++) {
      px('#2a2620', 2 + i * 5, roofY + 9, 6, 4);
      px('#8f8466', 3 + i * 5, roofY + 10, 4, 2);
    }
  } else if (id === 'clinic') {
    // A red cross painted over the door, and a stretcher by the wall
    px('#1c1a18', 12, roofY + 15, 8, 8);
    px('#e8e6de', 13, roofY + 16, 6, 6);
    px('#a8241c', 15, roofY + 16, 2, 6);
    px('#a8241c', 13, roofY + 18, 6, 2);
    px('#1c1a18', 21, H - 5, 10, 3);
    px('#6a7a6a', 22, H - 5, 8, 1);
    px('#3a3a34', 22, H - 3, 1, 2);
    px('#3a3a34', 29, H - 3, 1, 2);
  } else if (id === 'commons') {
    // A string of lights along the roof edge, and a bench by the wall
    for (let i = 0; i < 7; i++) {
      px('#1c1a18', 2 + i * 4, roofY + 13 + (i % 2), 1, 1);
      px(i % 3 ? '#f2d16a' : '#e88a4a', 3 + i * 4, roofY + 14 + (i % 2), 2, 2);
    }
    px('#1c1a18', 20, H - 6, 11, 4);
    px('#8a6644', 21, H - 6, 9, 1);
    px('#5e4630', 21, H - 4, 1, 2);
    px('#5e4630', 29, H - 4, 1, 2);
  } else if (id === 'training') {
    // A target painted on the wall, and a punching bag hanging from a beam
    px('#1c1a18', 2, roofY + 17, 9, 9);
    px('#e8e4d8', 3, roofY + 18, 7, 7);
    px('#a8241c', 4, roofY + 19, 5, 5);
    px('#e8e4d8', 5, roofY + 20, 3, 3);
    px('#a8241c', 6, roofY + 21, 1, 1);
    px('#1c1a18', 22, H - 13, 9, 1);
    px('#3a3632', 26, H - 12, 1, 2);
    px('#1c1a18', 24, H - 10, 5, 9);
    px('#6a2a22', 25, H - 9, 3, 7);
    px('#8a3a2e', 25, H - 9, 1, 7);
  } else if (id === 'tower') {
    // A lookout platform on stilts above the roof, with a lantern
    for (const sx of [4, 13]) px('#1c1a18', sx, 3, 2, roofY + 8);
    for (const sx of [4, 13]) px('#6a5a44', sx, 4, 1, roofY + 6);
    px('#1c1a18', 2, 1, 15, 4);
    px('#7a6a50', 3, 2, 13, 2);
    px('#1c1a18', 2, 0, 1, 2);
    px('#1c1a18', 16, 0, 1, 2);
    px('#1c1a18', 8, 0, 3, 2);
    px('#f2c45a', 9, 0, 1, 1);
    for (let yy = 7; yy < roofY + 6; yy += 4) px('#4a3e2e', 5, yy, 8, 1); // cross braces
  } else if (id === 'gunsmith') {
    // A rack of long guns by the wall, and a crate
    px('#1c1a18', 20, H - 14, 11, 13);
    px('#4a4440', 21, H - 13, 9, 11);
    for (let i = 0; i < 3; i++) {
      px('#1a1a1a', 22 + i * 3, H - 12, 1, 6);
      px('#7a5230', 22 + i * 3, H - 6, 1, 3);
    }
    x.drawImage(A.box[4], 2, H - 13);
  } else if (id === 'woodshed') {
    // A stack of logs against the wall, and an axe in a chopping block
    px('#1c1a18', 1, H - 13, 12, 12);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - (row === 2 ? 1 : 0); i++) {
      const lx = 2 + i * 3.5 + (row === 2 ? 1.75 : 0), ly = H - 5 - row * 3.5;
      px('#6a4a30', Math.round(lx), Math.round(ly), 3, 3);
      px('#c8a070', Math.round(lx) + 1, Math.round(ly) + 1, 1, 1); // the cut end
    }
    px('#1c1a18', 23, H - 7, 8, 6);
    px('#7a5a3a', 24, H - 6, 6, 4);
    px('#a07850', 24, H - 6, 6, 1);
    px('#4a3020', 27, H - 13, 1, 7); // handle
    px('#1c1a18', 25, H - 9, 4, 3);
    px('#9aa0a4', 26, H - 8, 2, 1); // blade
  } else if (id === 'shelter') {
    // Two rolled-up sleeping bags by the door, and a patched tarp on the roof
    for (const bx of [2, 22]) {
      px('#1e2018', bx, H - 5, 8, 4);
      px('#5c6a46', bx + 1, H - 4, 6, 2);
      px('#3c452e', bx + 1, H - 4, 1, 2);
      px('#3c452e', bx + 6, H - 4, 1, 2);
    }
    px('#1c1a18', 5, roofY + 7, 12, 6);
    px('#4a5a70', 6, roofY + 8, 10, 4);
    px('#5c6e86', 6, roofY + 8, 10, 1);
  }
  return recolor(c, grade);
}

// ---------- The main buildings of the other sites ----------

/** A long concrete warehouse with a half-open loading door, 128 x 80. */
function makeWarehouse(pieces: Img[], A: Record<string, Img[]>): HTMLCanvasElement {
  const W = 128;
  const H = 80;
  const [c, x] = canvasOf(W, H);
  const rows: { ids: number[]; h: number }[] = [
    { ids: [0, 5, 24], h: 7 }, // curved top of the roof
    { ids: [1, 6, 25], h: 16 }, // corrugated roof
    { ids: [1, 6, 25], h: 16 },
    { ids: [2, 7, 26], h: 16 }, // roof edge, top of the wall
    { ids: [3, 8, 27], h: 16 }, // wall
    { ids: [4, 9, 28], h: 9 }, // bottom of the wall
  ];
  let y = 0;
  for (const row of rows) {
    x.drawImage(pieces[row.ids[0]], 0, 0, 16, row.h, 0, y, 16, row.h);
    for (let i = 1; i < 7; i++) x.drawImage(pieces[row.ids[1]], 0, 0, 16, row.h, i * 16, y, 16, row.h);
    x.drawImage(pieces[row.ids[2]], 0, 0, 16, row.h, 112, y, 16, row.h);
    y += row.h;
  }
  // A small side door
  x.drawImage(pieces[13], 96, 55);
  x.drawImage(pieces[14], 96, 71);
  // Tint the walls a cold concrete grey
  const d = x.getImageData(0, 0, W, H);
  for (let i = 0; i < d.data.length; i += 4) {
    const r = d.data[i], g = d.data[i + 1], b = d.data[i + 2];
    if (d.data[i + 3] && r > 120 && Math.abs(r - g) < 24 && Math.abs(g - b) < 24) {
      d.data[i] = r * 0.78;
      d.data[i + 1] = g * 0.8;
      d.data[i + 2] = b * 0.8;
    }
  }
  x.putImageData(d, 0, 0);
  const px = (color: string, x0: number, y0: number, w: number, h: number) => {
    x.fillStyle = color;
    x.fillRect(x0, y0, w, h);
  };
  // The loading door: a roller shutter jammed half open, dark inside
  px('#141210', 42, 46, 44, 34);
  for (let yy = 48; yy < 64; yy += 2) {
    px('#8c8f88', 44, yy, 40, 1);
    px('#6a6d66', 44, yy + 1, 40, 1);
  }
  px('#3a3c38', 44, 64, 40, 2);
  px('#060505', 44, 66, 40, 14);
  // Rust streaks, a warning poster and crates by the wall
  for (const sx0 of [20, 30, 90]) px('#6a4a32', sx0, 46, 1, 6 + (sx0 % 7));
  x.drawImage(A.urban[13], 18, 56);
  const out = recolor(c, grade);
  const ox = out.getContext('2d')!;
  ox.drawImage(A.box[4], 2, 66);
  ox.drawImage(A.box[4], 112, 66);
  ox.drawImage(A.box[4], 5, 53);
  return out;
}

/** The roadside gas station with a pump island in front, 99 x 128. */
function makeStation(A: Record<string, Img[]>): HTMLCanvasElement {
  const [c, x] = canvasOf(99, 128);
  x.drawImage(A.gas[2], 0, 4); // the station with its lamp post, already graded
  // The pump island: a concrete curb with two pumps and a cooler
  x.fillStyle = '#1c1b19';
  x.fillRect(8, 112, 82, 8);
  x.fillStyle = '#6e6c66';
  x.fillRect(9, 113, 80, 5);
  x.fillStyle = '#8a8880';
  x.fillRect(9, 113, 80, 1);
  x.drawImage(A.gas[0], 14, 100);
  x.drawImage(A.gas[0], 66, 100);
  x.drawImage(A.gas[1], 41, 103);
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
