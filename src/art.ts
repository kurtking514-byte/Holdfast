// Loads the pixel art (when it's set up on this computer) and prepares every sprite the
// game draws: the gritty color grade, survivor shirts by skill, small buildings put
// together from the tileset's house pieces, and rubble piles.

import { BuildingId, SKILLS, SkillId } from './data';

const ART = '/art-local/zat/';

export type Img = HTMLImageElement | HTMLCanvasElement;
export type HouseId = Exclude<BuildingId, 'hq' | 'farm'>;

/** Points on a house sprite (in its own pixels) where the game adds smoke and light. */
export interface HouseSpots {
  door: { x: number; y: number };
  chimney?: { x: number; y: number };
  beacon?: { x: number; y: number };
}

export interface Art {
  A: Record<string, Img[]>; // graded tileset sprites by name, as listed in manifest.json
  barn: Img; // the Command Post
  barnBrown: Img;
  gasStation: Img;
  houses: Record<HouseId, Img>; // HOUSE_CANVAS big: the house fills the bottom, chimneys and masts stick up
  survivors: Record<SkillId, Img[]>; // 9 walking frames each
  rubble: Img[];
}

export const HOUSE_SPOTS: Record<HouseId, HouseSpots> = {
  shelter: { door: { x: 16, y: 49 } },
  kitchen: { door: { x: 16, y: 49 }, chimney: { x: 24, y: 2 } },
  workshop: { door: { x: 16, y: 49 } },
  armory: { door: { x: 16, y: 49 } },
  radio: { door: { x: 16, y: 49 }, beacon: { x: 25, y: 1 } },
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

type Rgb = [number, number, number];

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
const gradeSurvivor = (r: number, g: number, b: number) => grade(r, g, b, 0.12, 1.12);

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
    const [barnRaw, barnBrownRaw, gasRaw] = await Promise.all(
      ['barn_red', 'barn_brown', 'gas_station'].map((n) => loadImage(`${ART}${n}.png`)),
    );

    const A: Record<string, Img[]> = {};
    for (const key of Object.keys(raw)) if (key !== 'player' && key !== 'bighouse') A[key] = raw[key].map((f) => recolor(f, grade));

    const survivors = {} as Record<SkillId, Img[]>;
    for (const id of Object.keys(SKILLS) as SkillId[]) survivors[id] = survivorFrames(raw.player, SKILLS[id].color);

    const houses = {} as Record<HouseId, Img>;
    for (const id of Object.keys(HOUSE_SPOTS) as HouseId[]) houses[id] = makeHouse(id, raw.bighouse, A);

    const rubble: Img[] = [];
    for (let i = 0; i < 8; i++) rubble.push(makeRubble(i, A));

    return {
      A,
      barn: recolor(cleanBarn(barnRaw), grade),
      barnBrown: recolor(cleanBarn(barnBrownRaw), grade),
      gasStation: recolor(gasRaw, grade),
      houses,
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

// ---------- Small houses ----------

const WALL_TINT: Record<HouseId, string> = {
  shelter: '#b4bccb', // pale blue-grey
  kitchen: '#eadbb4', // cream
  workshop: '#c48d66', // rust
  armory: '#94a079', // olive
  radio: '#b0b0b0', // plain grey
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
