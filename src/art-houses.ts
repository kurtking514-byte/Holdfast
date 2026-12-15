// The base's buildings, each drawn in our own code with its own look (step 15a): a patched
// bunkhouse, an open cook shack, a stained army tent and so on. Nothing comes from the
// tileset, so they look the same on every computer. Every picture follows the gritty rules:
// muted, dirty colours, grime from the ground up, rust under every nail, nothing matching,
// hard outlines and junk round the walls.

import type { HouseId } from './art';
import { canvasOf, seeded } from './art';

/** Points on a house picture (in its own pixels) where the game adds smoke, light and sparks. */
export interface HouseSpots {
  door: { x: number; y: number }; // where light spills out at night while it's in use
  chimney?: { x: number; y: number }; // smoke while someone works there
  beacon?: { x: number; y: number }; // the radio's blinking light
  fire?: { x: number; y: number }; // a cooking fire that glows at night
  spark?: { x: number; y: number }; // sparks fly here while someone works
  lamps?: { x: number; y: number }[]; // small lights that glow all night
}

export const HOUSE_SPOTS: Record<HouseId, HouseSpots> = {
  shelter: { door: { x: 32, y: 70 } },
  kitchen: { door: { x: 32, y: 58 }, chimney: { x: 14, y: 1 }, fire: { x: 15, y: 74 } },
  workshop: { door: { x: 32, y: 56 }, spark: { x: 22, y: 50 } },
  clinic: { door: { x: 32, y: 66 } },
  commons: { door: { x: 48, y: 68 }, lamps: [10, 22, 34, 46, 58, 70, 82].map((x, i) => ({ x, y: 38 + (i % 2) })) },
  training: { door: { x: 32, y: 56 } },
  armory: { door: { x: 54, y: 40 } },
  gunsmith: { door: { x: 32, y: 36 } },
  woodshed: { door: { x: 32, y: 38 } },
  radio: { door: { x: 11, y: 74 }, beacon: { x: 20, y: 2 } },
  tower: { door: { x: 16, y: 26 }, lamps: [{ x: 27, y: 22 }] },
  generator: { door: { x: 26, y: 50 }, chimney: { x: 10, y: 6 }, lamps: [{ x: 56, y: 6 }] },
  freezer: { door: { x: 16, y: 46 } },
};

/** Picture sizes, in pixels. The bottom of each picture is the bottom of its tiles. */
const SIZES: Record<HouseId, { w: number; h: number }> = {
  shelter: { w: 64, h: 84 },
  kitchen: { w: 64, h: 84 },
  workshop: { w: 64, h: 84 },
  clinic: { w: 64, h: 84 },
  commons: { w: 96, h: 84 },
  training: { w: 64, h: 76 },
  armory: { w: 64, h: 56 },
  gunsmith: { w: 64, h: 56 },
  woodshed: { w: 64, h: 56 },
  radio: { w: 32, h: 88 },
  tower: { w: 32, h: 88 },
  generator: { w: 64, h: 60 },
  freezer: { w: 32, h: 60 },
};

// ---------- Colours: muted and dirty, bright only where it means something ----------

export const OUT = '#16120e'; // hard outlines
export const DARK = '#1e1a15'; // inside, in the shade
export const WOOD = ['#6b5440', '#5a4632', '#7a6248', '#4e3e2e', '#665a4a'];
export const GREYWOOD = ['#6e665a', '#5e584e', '#7a7264', '#545048'];
export const METAL = { base: '#5e625e', light: '#767a72', dark: '#444844' };
export const RUST = { base: '#7a4a2e', light: '#8e5a36', dark: '#5a3420' };
export const TARP = { base: '#3e5560', light: '#4e6670', dark: '#2e4048' };
export const OLIVE = { base: '#4e5638', light: '#5e6644', dark: '#3a4028' };
export const CANVAS = { base: '#aaa692', light: '#bab6a2', dark: '#8a8674' };
export const RED = '#8e2a20';

export type Sheet = { base: string; light: string; dark: string };

/** A small drawing kit over a new canvas of W by H, with its own seeded randomness. */
export function kit(W: number, H: number, name: string, bare = false) {
  const [c, x] = canvasOf(W, H);
  const r = seeded([...name].reduce((n, ch) => n * 31 + ch.charCodeAt(0), 7));
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const px = (col: string, x0: number, y0: number, w: number, h: number) => {
    x.fillStyle = col;
    x.fillRect(x0, y0, w, h);
  };
  const pick = <T>(list: T[]) => list[Math.floor(r() * list.length)];

  /** A filled box with a one-pixel outline round it. */
  const box = (x0: number, y0: number, w: number, h: number, fill: string, line = OUT) => {
    px(line, x0, y0, w, h);
    px(fill, x0 + 1, y0 + 1, w - 2, h - 2);
  };

  /** A rust streak running down from a nail or bolt. */
  const rust = (x0: number, y0: number, len = ri(2, 5)) => {
    px('#2a1a10', x0, y0, 1, 1);
    for (let i = 1; i <= len; i++) px(`rgba(110,58,28,${(0.7 - i / (len + 2) * 0.6).toFixed(2)})`, x0, y0 + i, 1, 1);
  };

  /** Boards side by side, each cut from something different, with dark seams and rusty nails. */
  const planks = (x0: number, y0: number, w: number, h: number, cols = WOOD, vertical = false, size = 3) => {
    const along = vertical ? w : h;
    for (let k = 0; k < along; k += size) {
      const band = Math.min(size, along - k);
      let p = 0;
      const len = vertical ? h : w;
      while (p < len) {
        const seg = Math.min(len - p, ri(8, 22));
        const col = pick(cols);
        if (vertical) px(col, x0 + k, y0 + p, band, seg);
        else px(col, x0 + p, y0 + k, seg, band);
        // A lighter top edge on each board, and the odd knot
        if (vertical) px('rgba(255,240,210,0.07)', x0 + k, y0 + p, 1, seg);
        else px('rgba(255,240,210,0.07)', x0 + p, y0 + k, seg, 1);
        if (r() < 0.3) px('rgba(20,14,8,0.35)', vertical ? x0 + k + 1 : x0 + p + ri(1, seg - 1), vertical ? y0 + p + ri(1, seg - 1) : y0 + k + 1, 1, 1);
        p += seg;
        if (p < len) {
          // The joint between two boards, nailed
          if (vertical) px('rgba(16,12,8,0.6)', x0 + k, y0 + p - 1, band, 1);
          else px('rgba(16,12,8,0.6)', x0 + p - 1, y0 + k, 1, band);
          if (r() < 0.5) {
            if (vertical) rust(x0 + k + Math.floor(band / 2), y0 + p, ri(1, 3));
            else rust(x0 + p, y0 + k + Math.floor(band / 2), ri(1, 3));
          }
        }
      }
      if (k + band < along) {
        if (vertical) px('rgba(16,12,8,0.7)', x0 + k + band - 1, y0, 1, h);
        else px('rgba(16,12,8,0.7)', x0, y0 + k + band - 1, w, 1);
      }
    }
  };

  /** Corrugated sheet metal: ribs running down, with rust eating at it. */
  const sheet = (x0: number, y0: number, w: number, h: number, s: Sheet, rustiness = 0.3) => {
    px(s.base, x0, y0, w, h);
    for (let i = 0; i < w; i += 3) {
      px(s.light, x0 + i, y0, 1, h);
      if (i + 2 < w) px(s.dark, x0 + i + 2, y0, 1, h);
    }
    const spots = Math.round(w * h * rustiness / 40);
    for (let k = 0; k < spots; k++) {
      const sx0 = x0 + ri(0, w - 2);
      const sy0 = y0 + ri(0, h - 2);
      px(r() < 0.5 ? 'rgba(122,62,28,0.55)' : 'rgba(90,48,24,0.5)', sx0, sy0, ri(1, 3), ri(1, 3));
    }
    // Bolts along the top and bottom, each weeping rust
    for (let i = 2; i < w - 1; i += ri(6, 10)) {
      rust(x0 + i, y0 + 1, ri(1, 4));
      if (h > 6) px('#2a1a10', x0 + i, y0 + h - 2, 1, 1);
    }
  };

  /** Dirt and damp creeping up from the ground, and specks of mud. */
  const grime = (x0: number, y0: number, w: number, h: number) => {
    for (let i = 0; i < h; i++) px(`rgba(28,22,14,${(((i + 1) / h) * 0.5).toFixed(2)})`, x0, y0 + i, w, 1);
    for (let k = 0; k < w / 3; k++) px('rgba(40,30,18,0.5)', x0 + ri(0, w - 1), y0 + ri(Math.floor(h / 2), h - 1), 1, 1);
  };

  /** Water stains spreading down a wall from under the roof. */
  const stains = (x0: number, y0: number, w: number, n: number) => {
    for (let k = 0; k < n; k++) {
      const sx0 = x0 + ri(1, w - 4);
      const len = ri(4, 10);
      for (let i = 0; i < len; i++) px(`rgba(30,26,18,${(0.32 * (1 - i / len)).toFixed(2)})`, sx0 + (i > len / 2 ? 1 : 0), y0 + i, ri(2, 3), 1);
    }
  };

  /** A soft dark shadow on the ground. */
  const shadow = (x0: number, y0: number, w: number, h = 3) => {
    px('rgba(0,0,0,0.3)', x0 + 1, y0, w - 2, h);
    px('rgba(0,0,0,0.18)', x0, y0 + 1, w, h - 1);
  };

  // ----- Junk round the walls -----
  const crate = (x0: number, y0: number, col = '#6a5236') => {
    if (bare) return; // just built: nothing has piled up round it yet
    box(x0, y0, 8, 7, col);
    px('rgba(255,240,210,0.12)', x0 + 1, y0 + 1, 6, 1);
    px('rgba(16,12,8,0.5)', x0 + 1, y0 + 3, 6, 1);
    px('rgba(16,12,8,0.4)', x0 + 4, y0 + 1, 1, 5);
  };
  const bucket = (x0: number, y0: number) => {
    if (bare) return; // just built: nothing has piled up round it yet
    px(OUT, x0, y0, 5, 5);
    px('#5e625e', x0 + 1, y0 + 1, 3, 3);
    px('#2a2a28', x0 + 1, y0 + 1, 3, 1);
    px('rgba(122,62,28,0.6)', x0 + 1, y0 + 3, 1, 1);
  };
  const tyre = (x0: number, y0: number) => {
    if (bare) return; // just built: nothing has piled up round it yet
    px(OUT, x0, y0 + 1, 9, 4);
    px('#2a2826', x0 + 1, y0 + 2, 7, 2);
    px('#3a3835', x0 + 1, y0, 7, 1);
    px('#121110', x0 + 3, y0 + 2, 3, 1);
  };
  const sack = (x0: number, y0: number, col = '#7a6a4a') => {
    if (bare) return; // just built: nothing has piled up round it yet
    px(OUT, x0, y0 + 1, 7, 5);
    px(col, x0 + 1, y0 + 2, 5, 3);
    px(col, x0 + 2, y0, 3, 2);
    px('rgba(16,12,8,0.4)', x0 + 1, y0 + 4, 5, 1);
  };
  const cans = (x0: number, y0: number) => {
    if (bare) return; // just built: nothing has piled up round it yet
    for (let i = 0; i < 3; i++) {
      px(OUT, x0 + i * 3, y0 + (i % 2), 2, 3);
      px(i === 1 ? '#7a5a3a' : '#8a8a80', x0 + i * 3, y0 + (i % 2), 1, 2);
    }
  };
  const chair = (x0: number, y0: number) => {
    if (bare) return; // just built: nothing has piled up round it yet
    // A broken chair on its side
    px(OUT, x0, y0 + 2, 8, 2);
    px('#5a4632', x0 + 1, y0 + 2, 6, 1);
    px(OUT, x0 + 1, y0 + 4, 1, 2);
    px(OUT, x0 + 6, y0, 1, 2);
    px(OUT, x0 + 5, y0 + 4, 1, 2);
  };
  /** A post standing on the ground. */
  const post = (x0: number, y0: number, h: number, col = '#5a4632') => {
    px(OUT, x0, y0, 3, h);
    px(col, x0 + 1, y0, 1, h - 1);
  };

  return { c, x, W, H, r, ri, px, pick, box, rust, planks, sheet, grime, stains, shadow, crate, bucket, tyre, sack, cans, chair, post, bare };
}

export type Kit = ReturnType<typeof kit>;

// ---------- The buildings ----------

/** A bunkhouse patched together from pallets and sheets, tarps over the holes, washing on a line. */
function shelter(k: Kit): void {
  const { px, box, planks, sheet, grime, stains, shadow, rust } = k;
  shadow(1, 80, 62, 4);
  // The walls: pallet boards, a sheet of tin where a wall gave out
  box(2, 38, 60, 45, WOOD[1]);
  planks(3, 39, 58, 43, WOOD);
  box(5, 50, 13, 18, METAL.base);
  sheet(6, 51, 11, 16, METAL, 0.6);
  // A door from somewhere else, painted once
  box(26, 56, 12, 27, '#3e4a44');
  planks(27, 57, 10, 25, ['#3e4a44', '#46524a', '#38423c'], true, 2);
  px('#8a8a7a', 35, 69, 1, 2);
  rust(35, 71, 3);
  // A window, boarded with a road sign
  box(44, 52, 13, 10, '#141210');
  box(43, 54, 15, 5, '#6a6436');
  px('#3a3820', 45, 56, 11, 1);
  rust(44, 55, 4);
  grime(3, 70, 58, 12);
  stains(3, 39, 58, 6);
  // The roof: tin of three kinds, and a tarp roped over a hole
  box(0, 4, 64, 36, OUT);
  sheet(1, 5, 22, 34, RUST, 0.5);
  sheet(23, 5, 21, 34, METAL, 0.4);
  box(42, 8, 20, 22, TARP.base);
  px(TARP.light, 43, 9, 18, 2);
  for (const fy of [14, 20, 25]) px(TARP.dark, 43, fy, 18, 1);
  for (const [rx0, ry0, rx1] of [[40, 12, 63], [40, 27, 63]]) px('#8a7a5a', rx0, ry0, rx1 - rx0, 1); // ropes
  // A post propping the sagging eave
  px('rgba(0,0,0,0.45)', 2, 39, 60, 3);
  k.post(20, 36, 20, '#4e3e2e');
  // Washing on a line under the eave
  px('#2a2420', 3, 44, 20, 1);
  ([[4, '#7a7560'], [9, '#5a6070'], [14, '#7a5a4a'], [18, '#8a8676']] as const).forEach(([wx, col]) => {
    px(OUT, wx, 45, 4, 6);
    px(col, wx, 45, 3, 5);
  });
  // Junk
  k.bucket(2, 78);
  k.crate(54, 74);
  k.cans(46, 80);
}

/** An open-sided cook shack: a smoking stovepipe, pots on a fire, a table and stools outside. */
function kitchen(k: Kit): void {
  const { px, box, planks, sheet, grime, stains, shadow, post } = k;
  shadow(1, 80, 62, 4);
  // The back wall, in the shade under the roof
  box(3, 28, 58, 32, DARK);
  planks(4, 29, 56, 30, GREYWOOD, true, 4);
  px('rgba(0,0,0,0.45)', 4, 29, 56, 30);
  // Shelves of tins and jars on the back wall
  px(OUT, 30, 38, 26, 2);
  px('#5a4632', 30, 38, 26, 1);
  for (let i = 0; i < 8; i++) px(i % 3 ? '#8a8a80' : '#7a5a3a', 31 + i * 3, 35, 2, 3);
  // The stove, its pipe up through the roof
  box(6, 42, 16, 18, '#2a2826');
  px('#3a3835', 7, 43, 14, 2);
  px('#121110', 9, 50, 10, 6);
  px('#a8401a', 10, 53, 8, 2); // coals through the grate
  px(OUT, 11, 0, 7, 44);
  px('#4a4642', 12, 1, 5, 42);
  px('#5e5a54', 12, 1, 1, 42);
  px(OUT, 10, 0, 9, 2);
  // The roof: tin on four posts, patched
  box(0, 8, 64, 22, OUT);
  sheet(1, 9, 30, 20, METAL, 0.5);
  sheet(31, 9, 32, 20, RUST, 0.6);
  box(10, 6, 9, 5, OUT); // the collar round the pipe
  px('#5e5a54', 11, 7, 7, 3);
  px('rgba(0,0,0,0.4)', 3, 29, 58, 3);
  stains(4, 31, 56, 4);
  for (const pxx of [1, 60]) post(pxx, 28, 50, WOOD[0]);
  // Pots on a fire in front
  px('#3a3028', 8, 76, 15, 5);
  px('#a8401a', 10, 76, 11, 2);
  px('#d86a2a', 12, 76, 6, 1);
  box(9, 68, 7, 8, '#3a3a38');
  px('#5a5a56', 10, 69, 5, 1);
  box(16, 70, 7, 6, '#4a4038');
  px(OUT, 7, 66, 1, 12); // the spit
  px(OUT, 23, 66, 1, 12);
  px(OUT, 7, 66, 17, 1);
  // A table and stools outside
  box(32, 64, 24, 5, WOOD[2]);
  px('rgba(255,240,210,0.1)', 33, 65, 22, 1);
  for (const lx of [33, 53]) px(OUT, lx, 69, 2, 9);
  px('#8a8a80', 37, 62, 3, 2); // a mug
  px('#6a6a60', 46, 62, 4, 2); // a plate
  for (const [sx0, sy0] of [[30, 74], [44, 76], [57, 72]]) {
    box(sx0, sy0, 6, 3, WOOD[3]);
    px(OUT, sx0 + 1, sy0 + 3, 1, 3);
    px(OUT, sx0 + 4, sy0 + 3, 1, 3);
  }
  grime(4, 52, 56, 8);
  k.sack(56, 56, '#7a6a4a');
  k.bucket(25, 77);
}

/** An open shed: a workbench and vice, sawhorses, scrap piles. Sparks fly while someone works. */
function workshop(k: Kit): void {
  const { px, box, planks, sheet, grime, shadow, post, r, ri } = k;
  shadow(1, 80, 62, 4);
  // The back wall under a lean-to, tools hung on it
  box(3, 24, 58, 34, DARK);
  planks(4, 25, 56, 32, WOOD, false, 4);
  px('rgba(0,0,0,0.4)', 4, 25, 56, 32);
  for (const [tx, th, col] of [[30, 8, '#8a8a80'], [34, 6, '#6a4a30'], [38, 9, '#8a8a80'], [43, 5, '#7a3a2a'], [47, 8, '#6a4a30']] as const) {
    px(OUT, tx, 30, 2, th + 1);
    px(col, tx, 30, 1, th);
  }
  // The roof slopes back, held up on posts
  box(0, 4, 64, 22, OUT);
  sheet(1, 5, 62, 20, RUST, 0.7);
  sheet(36, 5, 14, 20, METAL, 0.3); // a newer sheet
  px('rgba(0,0,0,0.45)', 3, 25, 58, 3);
  for (const pxx of [1, 60]) post(pxx, 24, 52, WOOD[1]);
  // The workbench and its vice
  box(8, 50, 34, 5, WOOD[0]);
  px('rgba(255,240,210,0.12)', 9, 51, 32, 1);
  for (const lx of [9, 39]) px(OUT, lx, 55, 2, 9);
  box(18, 46, 7, 5, '#3e4448');
  px('#5e666a', 19, 47, 5, 1);
  px(OUT, 25, 47, 3, 1); // the handle
  px('#8a8a80', 28, 48, 5, 2); // something in the vice
  // Sawhorses with a plank across
  for (const sx0 of [12, 30]) {
    px(OUT, sx0, 68, 1, 8);
    px(OUT, sx0 + 5, 68, 1, 8);
    px(OUT, sx0, 68, 6, 2);
  }
  box(8, 65, 30, 4, WOOD[2]);
  // Scrap piles: bent metal, pipes, a wheel
  for (let i = 0; i < 14; i++) {
    const sx0 = 44 + ri(0, 14);
    const sy0 = 62 + ri(0, 14);
    px(OUT, sx0, sy0, ri(3, 6), ri(2, 3));
    px(r() < 0.5 ? METAL.light : RUST.base, sx0, sy0, ri(2, 4), 1);
  }
  k.tyre(46, 76);
  grime(4, 50, 56, 7);
  k.crate(2, 72, '#5a4a36');
}

/** A stained white army tent with a red cross, a cot and a bloody basin outside. */
function clinic(k: Kit): void {
  const { px, box, grime, shadow, ri } = k;
  shadow(1, 80, 62, 4);
  // The tent: a ridge across, canvas sloping down both sides to low walls
  const top = 8;
  for (let y = top; y < 48; y++) {
    const inset = Math.round(((48 - y) / 40) * 8);
    px(OUT, 2 + inset, y, 60 - inset * 2, 1);
    px(y < top + 2 ? CANVAS.light : (y % 6 === 0 ? CANVAS.dark : CANVAS.base), 3 + inset, y, 58 - inset * 2, 1);
  }
  px(OUT, 9, top - 1, 46, 2); // the ridge pole
  // Walls, canvas hanging straight, sagging between the poles
  box(2, 46, 60, 36, CANVAS.base);
  for (const sx0 of [3, 20, 44, 60]) px(CANVAS.dark, sx0, 47, 1, 34);
  px('rgba(0,0,0,0.25)', 3, 47, 58, 2);
  // The red cross on the roof
  box(24, 18, 16, 16, CANVAS.light);
  px(RED, 30, 20, 4, 12);
  px(RED, 26, 24, 12, 4);
  // Stains: rain from the ridge, mud from the ground, a brown smear
  for (let i = 0; i < 10; i++) {
    const sx0 = ri(5, 56);
    const len = ri(4, 14);
    px('rgba(90,80,50,0.3)', sx0, ri(12, 40), 2, len);
  }
  px('rgba(90,40,30,0.35)', 46, 58, 5, 4);
  grime(3, 64, 58, 17);
  // The flap, tied back, dark inside
  box(25, 54, 14, 28, DARK);
  px(CANVAS.dark, 24, 54, 3, 28);
  px(CANVAS.dark, 37, 54, 3, 28);
  px('#6a5a3a', 26, 64, 1, 2);
  px('#6a5a3a', 37, 64, 1, 2);
  // Guy ropes to pegs in the ground
  for (const [x0, x1] of [[4, 0], [60, 63]]) {
    for (let i = 0; i < 10; i++) px('#8a7a5a', Math.round(x0 + ((x1 - x0) * i) / 10), 46 + i * 3, 1, 1);
    px(OUT, x1, 76, 1, 3);
  }
  // A cot outside, and a basin with blood in it
  box(4, 70, 18, 5, '#4e5638');
  px('#5e6644', 5, 71, 16, 1);
  px(OUT, 5, 75, 1, 3);
  px(OUT, 20, 75, 1, 3);
  box(46, 72, 9, 5, '#7a7a72');
  px('#5a1a14', 47, 73, 7, 2);
  px(RED, 48, 73, 3, 1);
  px('rgba(90,26,20,0.6)', 52, 78, 4, 1); // a drip on the ground
  k.crate(56, 74, '#5e5a48');
}

/** A long hall with string lights, a bench and a fire barrel by the door. */
function commons(k: Kit): void {
  const { px, box, planks, sheet, grime, stains, shadow, rust } = k;
  shadow(1, 80, 94, 4);
  // Long plank walls, one stretch rebuilt in tin
  box(2, 38, 92, 45, WOOD[1]);
  planks(3, 39, 90, 43, WOOD);
  box(64, 44, 20, 26, METAL.base);
  k.sheet(65, 45, 18, 24, METAL, 0.5);
  // Windows lit warm from inside, one cracked and taped
  for (const wx of [10, 26, 70]) {
    box(wx, 50, 11, 9, '#5a4a26');
    px('#6e5c30', wx + 1, 51, 9, 3);
    px(OUT, wx + 5, 50, 1, 9);
  }
  px('#a89a70', 72, 51, 6, 1); // tape
  px('#a89a70', 74, 50, 1, 7);
  // The door, double, one leaf off its hinge
  box(41, 54, 15, 29, '#4a3a2a');
  k.planks(42, 55, 13, 27, ['#4a3a2a', '#56442e', '#3e3024'], true, 3);
  px(OUT, 48, 55, 1, 27);
  rust(46, 66, 3);
  grime(3, 70, 90, 12);
  stains(3, 39, 90, 8);
  // The roof: one long run of tin, two colours where it was patched
  box(0, 6, 96, 34, OUT);
  sheet(1, 7, 40, 32, RUST, 0.5);
  sheet(41, 7, 30, 32, METAL, 0.4);
  sheet(71, 7, 24, 32, RUST, 0.7);
  px('rgba(0,0,0,0.45)', 3, 39, 90, 3);
  // String lights hanging along the eave
  for (let x0 = 4; x0 < 92; x0++) px('#2a2420', x0, 38 + (Math.abs(((x0 - 4) % 12) - 6) > 4 ? 0 : 1), 1, 1);
  for (const sp of HOUSE_SPOTS.commons.lamps!) {
    px(OUT, sp.x - 1, sp.y, 3, 3);
    px(sp.x % 3 ? '#d8b860' : '#c8784a', sp.x, sp.y + 1, 1, 1);
  }
  // A bench by the door, and a fire barrel
  box(18, 72, 18, 3, WOOD[2]);
  px(OUT, 19, 75, 1, 4);
  px(OUT, 34, 75, 1, 4);
  box(60, 68, 8, 12, RUST.dark);
  px(RUST.base, 61, 69, 6, 10);
  px('#1a1210', 61, 69, 6, 2);
  px('#a8401a', 62, 69, 4, 1);
  // Junk
  k.chair(84, 76);
  k.cans(4, 78);
  k.tyre(76, 78);
}

/** A fenced yard: a target painted on boards, a punching bag on a frame, a weight bench. */
function training(k: Kit): void {
  const { px, box, planks, shadow, post } = k;
  // The yard itself stays open: the people training in it are drawn on the ground
  // The target, painted on boards propped at the back
  shadow(4, 40, 20, 3);
  box(5, 14, 18, 28, WOOD[1]);
  planks(6, 15, 16, 26, GREYWOOD, true, 4);
  px(OUT, 9, 20, 10, 10);
  px('#b0a890', 10, 21, 8, 8);
  px(RED, 11, 22, 6, 6);
  px('#b0a890', 12, 23, 4, 4);
  px(RED, 13, 24, 2, 2);
  for (const [hx, hy] of [[12, 21], [16, 26], [10, 27], [17, 22]]) px(OUT, hx, hy, 1, 1); // bullet holes
  post(6, 38, 8);
  post(19, 38, 8);
  // The punching bag, hanging from a frame
  shadow(34, 46, 22, 3);
  post(34, 10, 38, WOOD[0]);
  post(52, 10, 38, WOOD[0]);
  px(OUT, 34, 9, 21, 3);
  px(WOOD[2], 35, 10, 19, 1);
  px(OUT, 43, 12, 1, 6);
  box(40, 18, 8, 20, '#5a2a22');
  px('#6e3a2e', 41, 19, 2, 18);
  px('#a89a70', 40, 24, 8, 1); // tape round it
  px('#a89a70', 40, 32, 8, 1);
  // The weight bench and a bar on the rack
  shadow(10, 66, 26, 3);
  box(12, 58, 20, 4, '#3a3a38');
  px('#5a2a22', 13, 59, 18, 2);
  px(OUT, 14, 62, 1, 5);
  px(OUT, 29, 62, 1, 5);
  px(OUT, 26, 52, 1, 8);
  px(OUT, 8, 53, 30, 1); // the bar
  for (const wx of [6, 36]) box(wx, 50, 4, 7, '#4a4c4a');
  // A crate of junk weights and a tyre for flipping
  k.crate(46, 58, '#4e4a40');
  k.tyre(44, 68);
  // The low fence round the yard: rails on posts along the front, back and sides
  for (const fy of [24, 72]) {
    for (const fx of [0, 15, 31, 47, 61]) post(fx, fy - 4, 8, WOOD[3]);
    px(OUT, 0, fy - 2, 64, 2);
    px(GREYWOOD[0], 0, fy - 2, 64, 1);
  }
  for (const fx of [0, 62]) {
    px(OUT, fx, 22, 2, 52);
    px(GREYWOOD[1], fx, 22, 1, 52);
  }
}

/** A rusted shipping container behind sandbags, ammo crates, a padlocked door. */
function armory(k: Kit): void {
  const { px, box, sheet, grime, shadow, rust } = k;
  shadow(1, 52, 62, 4);
  // The container's roof, then its long side
  box(1, 4, 62, 10, OUT);
  px('#5a4a3a', 2, 5, 60, 8);
  for (let i = 0; i < 6; i++) px('rgba(122,62,28,0.5)', 4 + i * 10, 6 + (i % 3), 6, 2);
  box(1, 13, 62, 37, OUT);
  sheet(2, 14, 48, 35, { base: '#5e4a34', light: '#6e5a40', dark: '#4a3826' }, 1.2);
  // The doors at the end, with lock bars and a padlock
  box(49, 14, 14, 35, '#5a4632');
  sheet(50, 15, 12, 33, RUST, 0.8);
  for (const lx of [52, 58]) {
    px(OUT, lx, 15, 2, 33);
    px('#7a7a72', lx, 15, 1, 33);
  }
  px(OUT, 55, 30, 4, 4);
  px('#8a7a3a', 56, 31, 2, 2);
  px('#c8a840', 56, 31, 1, 1);
  // Faded stencil on the side
  px('rgba(200,190,160,0.25)', 10, 22, 16, 2);
  px('rgba(200,190,160,0.25)', 10, 26, 10, 2);
  grime(2, 38, 60, 11);
  rust(20, 14, 8);
  rust(36, 14, 6);
  // Sandbags stacked along the front
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6 - row; i++) {
      const bx = 3 + i * 8 + row * 4;
      const by = 46 - row * 5;
      box(bx, by, 9, 6, '#7a6e50');
      px('#8e8260', bx + 1, by + 1, 7, 1);
      px('#5a5038', bx + 1, by + 4, 7, 1);
    }
  }
  // Ammo crates by the door
  box(52, 44, 10, 8, OLIVE.base);
  px(OLIVE.light, 53, 45, 8, 1);
  px('#b0a070', 55, 47, 4, 1);
  box(54, 38, 8, 6, OLIVE.dark);
  px(OLIVE.base, 55, 39, 6, 1);
}

/** A tin awning over a bench, and a rack of long guns. */
function gunsmith(k: Kit): void {
  const { px, box, planks, sheet, grime, shadow, post } = k;
  shadow(1, 52, 62, 4);
  // The back wall
  box(2, 16, 60, 26, DARK);
  planks(3, 17, 58, 24, GREYWOOD, false, 3);
  px('rgba(0,0,0,0.4)', 3, 17, 58, 24);
  // The rack of long guns against it
  box(34, 18, 24, 22, '#3a3026');
  px(OUT, 34, 24, 24, 1);
  for (let i = 0; i < 6; i++) {
    const gx = 36 + i * 4;
    px('#1a1a1a', gx, 19, 1, 14);
    px('#2e2e2c', gx + 1, 21, 1, 6);
    px('#6a4a2a', gx, 33, 2, 6); // the stock
  }
  // The awning
  box(0, 2, 64, 16, OUT);
  sheet(1, 3, 62, 14, METAL, 0.8);
  px('rgba(0,0,0,0.45)', 2, 17, 60, 3);
  for (const pxx of [0, 61]) post(pxx, 16, 36, WOOD[0]);
  // The bench, a gun in pieces on it, a vice
  box(6, 36, 26, 5, WOOD[2]);
  px('rgba(255,240,210,0.12)', 7, 37, 24, 1);
  px('#1a1a1a', 9, 35, 12, 1);
  px('#6a4a2a', 21, 35, 4, 1);
  px('#7a7a72', 12, 34, 2, 1);
  box(26, 32, 5, 4, '#3e4448');
  for (const lx of [7, 29]) px(OUT, lx, 41, 2, 9);
  grime(3, 36, 58, 6);
  // Junk: an empty ammo can, a stool
  box(42, 44, 8, 6, OLIVE.base);
  px(OLIVE.light, 43, 45, 6, 1);
  box(18, 46, 6, 3, WOOD[3]);
  px(OUT, 19, 49, 1, 3);
  px(OUT, 22, 49, 1, 3);
  k.cans(52, 48);
}

/** An open lean-to stacked with logs, a chopping block and an axe. */
function woodshed(k: Kit): void {
  const { px, box, planks, grime, shadow, post } = k;
  shadow(1, 52, 62, 4);
  // The back and the roof: rough planks
  box(2, 18, 46, 26, DARK);
  px('rgba(0,0,0,0.35)', 3, 19, 44, 24);
  box(0, 4, 50, 16, OUT);
  planks(1, 5, 48, 14, WOOD, true, 4);
  px('rgba(0,0,0,0.45)', 2, 19, 46, 3);
  post(0, 18, 32, WOOD[1]);
  post(46, 18, 32, WOOD[1]);
  // Logs stacked under it, cut ends out
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 9 - (row % 2); i++) {
      const lx = 4 + i * 5 + (row % 2 ? 2 : 0);
      const ly = 44 - row * 5;
      px(OUT, lx, ly, 5, 5);
      px(k.pick(['#7a5a3a', '#6a4a30', '#806040']), lx + 1, ly + 1, 3, 3);
      px('#b08a5a', lx + 2, ly + 2, 1, 1); // the rings
    }
  }
  // Out front: the chopping block, the axe in it, split wood about
  box(52, 40, 9, 9, '#6a4a30');
  px('#a07a50', 53, 41, 7, 2);
  px('#3a2818', 56, 28, 1, 13); // handle
  box(53, 38, 5, 4, '#2a2826');
  px('#9aa0a4', 53, 39, 1, 2); // blade edge
  for (const [cx, cy] of [[50, 50], [56, 51], [60, 48]]) {
    px(OUT, cx, cy, 4, 2);
    px('#a07a50', cx, cy, 3, 1);
  }
  grime(3, 44, 44, 6);
  // Wood chips on the ground
  for (let i = 0; i < 12; i++) px('#8a6a48', 48 + k.ri(0, 14), 46 + k.ri(0, 8), 1, 1);
}

/** A diesel generator on a pallet under a tin roof, its exhaust black with soot, and a floodlight on a pole. */
function generator(k: Kit): void {
  const { px, box, planks, sheet, grime, shadow, post, rust } = k;
  shadow(1, 56, 62, 4);
  // The floodlight pole at the back right, cable looping down to the set
  post(54, 6, 52, '#4a4844');
  box(50, 2, 12, 7, '#2e302e');
  px('#d8d4c0', 51, 3, 10, 4); // the lamp face
  px('rgba(0,0,0,0.25)', 51, 6, 10, 1);
  for (let i = 0; i < 14; i++) px('#141210', 55 - Math.round(i * 0.4), 9 + i * 3 + (i % 2), 1, 2);
  // The exhaust stack, sooted, with a rain cap
  px(OUT, 8, 8, 5, 30);
  px('#3a3a38', 9, 8, 3, 30);
  px('#1a1816', 9, 8, 3, 9); // soot round the top
  box(6, 5, 9, 3, '#2a2a28');
  // A tin roof on four posts over the set
  for (const x0 of [2, 44]) post(x0, 22, 30, WOOD[3]);
  box(0, 16, 48, 8, OUT);
  sheet(1, 17, 46, 6, RUST, 0.9);
  px('rgba(0,0,0,0.4)', 2, 23, 44, 2);
  // The pallet
  box(3, 50, 42, 5, WOOD[1]);
  planks(4, 51, 40, 3, WOOD, true, 5);
  // The set itself: an olive army box, a grille, a panel and a fuel cap
  box(5, 30, 38, 21, '#4e5638');
  px('#5e6644', 6, 31, 36, 2);
  px('#3a4028', 6, 48, 36, 2);
  for (let y = 34; y < 46; y += 2) px('#2a2e20', 8, y, 12, 1); // the grille
  box(24, 34, 12, 9, '#2a2c28');
  px('#c8a040', 26, 36, 2, 2); // a warning lamp
  px('#7a7a72', 30, 36, 4, 1);
  px('#7a7a72', 30, 39, 4, 1);
  box(38, 31, 4, 3, '#8a2a20'); // the fuel cap, painted red
  rust(12, 46, 3);
  rust(38, 44, 4);
  px('rgba(16,12,8,0.45)', 5, 50, 38, 1);
  // Diesel stains on the pallet, jerrycans and a coil of cable
  if (!k.bare) {
    px('rgba(10,8,6,0.5)', 14, 51, 9, 2);
    for (const [cx, cy] of [[46, 46], [52, 47]]) {
      box(cx, cy, 6, 9, '#7a2a1e');
      px('#9a3a28', cx + 1, cy + 1, 4, 1);
      px('#3a1a10', cx + 1, cy + 4, 4, 1);
      px(OUT, cx + 2, cy - 1, 2, 1);
    }
    for (let i = 0; i < 6; i++) px('#141210', 46 + ((i * 3) % 12), 56 + (i % 2), 2, 1);
  }
  grime(3, 46, 58, 10);
}

/** A walk-in cooler pulled out of a diner: a dented white box, a compressor on the roof, a big latch. */
function freezer(k: Kit): void {
  const { px, box, sheet, grime, shadow, rust } = k;
  shadow(0, 56, 32, 4);
  // The compressor on top, with its fan grille, and the cable running off toward the Generator
  box(6, 8, 20, 12, '#4a4e4c');
  px('#5e625e', 7, 9, 18, 2);
  box(9, 11, 10, 8, '#2a2c2a');
  for (let y = 12; y < 18; y += 2) px('#4a4e4c', 10, y, 8, 1);
  px('#141210', 24, 18, 1, 4);
  // The box: dented white panels gone yellow, rust round the seams
  box(1, 19, 30, 38, '#b8b4a4');
  px('#c8c4b4', 2, 20, 28, 2);
  for (const sx0 of [11, 21]) px('rgba(60,56,48,0.5)', sx0, 20, 1, 36);
  px('rgba(120,110,80,0.25)', 2, 30, 28, 10);
  sheet(1, 52, 30, 5, METAL, 1.2); // the kick plate
  // The door and its big chrome latch
  box(5, 24, 22, 30, '#a8a494');
  px('#c0bcac', 6, 25, 20, 1);
  box(21, 36, 5, 4, '#7a7a72');
  px('#d0d0c8', 22, 37, 3, 1);
  // A little green light: on when it's running (drawn dark; the game lights it)
  px(OUT, 25, 23, 3, 3);
  px('#2a3a2a', 26, 24, 1, 1);
  rust(4, 21, 5);
  rust(28, 30, 4);
  rust(9, 50, 3);
  // Stencilled letters, half rubbed off
  for (const [lx, w] of [[8, 3], [12, 2], [15, 3]]) px('rgba(40,60,90,0.5)', lx, 28, w, 2);
  grime(1, 46, 30, 11);
}

/** A tiny shack with a tall wire mast, guy wires and a blinking light. */
function radio(k: Kit): void {
  const { px, box, planks, sheet, grime, shadow, rust } = k;
  // Guy wires from the mast down to stakes, behind everything
  const mastX = 19;
  for (const [ex, ey] of [[1, 84], [31, 82]]) {
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      px('rgba(30,28,26,0.8)', Math.round(mastX + (ex - mastX) * t), Math.round(16 + (ey - 16) * t), 1, 1);
    }
    px(OUT, ex, ey - 1, 1, 3);
  }
  // The mast: a lattice of two rails and cross bars
  px(OUT, mastX - 2, 3, 1, 56);
  px(OUT, mastX + 2, 3, 1, 56);
  for (let y = 5; y < 58; y += 4) {
    px('#4a4a46', mastX - 1, y, 3, 1);
    px('#4a4a46', mastX, y + 2, 1, 1);
  }
  px(OUT, mastX - 2, 0, 5, 4); // the light housing
  px('#5a1a14', mastX, 1, 1, 2);
  // A dish wired to the side, and an aerial
  box(4, 26, 7, 9, '#7a7a72');
  px('#5a5a54', 5, 27, 5, 7);
  px(OUT, 10, 30, mastX - 12, 1);
  // The shack
  shadow(1, 80, 30, 4);
  box(2, 52, 28, 30, WOOD[1]);
  planks(3, 53, 26, 28, GREYWOOD, true, 3);
  box(0, 46, 32, 10, OUT);
  sheet(1, 47, 30, 8, RUST, 0.8);
  px('rgba(0,0,0,0.45)', 3, 55, 26, 2);
  box(6, 62, 10, 20, '#3a3028');
  px('#7a7a72', 14, 71, 1, 2);
  box(19, 60, 8, 6, '#2a3030');
  px('#4a5a5a', 20, 61, 3, 2); // a dim screen glow through the window
  rust(23, 66, 4);
  grime(3, 72, 26, 9);
  k.bucket(24, 77);
}

/** A platform on stilts with a ladder, a sheet-metal shield and a lantern. */
function tower(k: Kit): void {
  const { px, box, planks, sheet, shadow, post } = k;
  shadow(0, 82, 32, 5);
  // Back stilts, then braces, then front stilts
  post(5, 30, 54, '#4a3a2a');
  post(24, 30, 54, '#4a3a2a');
  for (let y = 40; y < 80; y += 12) {
    for (let i = 0; i < 18; i++) px('#3a2e22', 7 + i, y + Math.round((i / 18) * 10), 1, 1);
  }
  post(2, 32, 55, WOOD[0]);
  post(27, 32, 55, WOOD[0]);
  // The ladder up the front
  px(OUT, 12, 32, 1, 55);
  px(OUT, 18, 32, 1, 55);
  for (let y = 36; y < 86; y += 4) px('#6a5440', 13, y, 5, 1);
  // The platform and its shield of sheet metal
  box(0, 28, 32, 5, WOOD[1]);
  planks(1, 29, 30, 3, WOOD, true, 3);
  box(0, 10, 32, 19, OUT);
  sheet(1, 11, 30, 17, METAL, 1.0);
  sheet(1, 11, 10, 17, RUST, 0.8); // a rusty patch
  px(OUT, 9, 15, 14, 3); // the slit to look through
  px('#2a2622', 10, 16, 12, 1);
  // A little roof of tin over the lookout
  box(0, 2, 32, 9, OUT);
  sheet(1, 3, 30, 7, RUST, 0.6);
  // The lantern hanging off the corner
  px(OUT, 27, 18, 1, 3);
  box(25, 20, 5, 5, '#3a3028');
  px('#c8a040', 26, 21, 3, 3);
  px(OUT, 26, 23, 3, 1);
}

const DRAW: Record<HouseId, (k: Kit) => void> = {
  shelter, kitchen, workshop, clinic, commons, training, armory, gunsmith, woodshed, radio, tower, generator, freezer,
};

/** Draws one of the base's buildings, in its own look; bare: just built, before any junk piles up round it. */
export function makeHouse(id: HouseId, bare = false): HTMLCanvasElement {
  const k = kit(SIZES[id].w, SIZES[id].h, id, bare);
  DRAW[id](k);
  return k.c;
}
