// Each site's main building (the barn, the warehouse, the gas station) and the small things on
// the ground (barrels, the Well, traps, bells), drawn in our own code with the gritty rules
// (step 15b): grime from the ground up, rust under every nail, boarded windows, patched roofs
// and junk round the walls. They keep the shapes and sizes the tileset pictures had, so the
// night glows and chimney smoke still land in the right places (HQ_SPOTS in art.ts).

import { CANVAS, DARK, GREYWOOD, Kit, METAL, OUT, RED, RUST, Sheet, TARP, WOOD, kit } from './art-houses';

const RED_PAINT = ['#6e3a2c', '#7a4232', '#5e3226', '#664a3a', '#5a3024'];
const RED_ROOF: Sheet = { base: '#6a3428', light: '#7c4232', dark: '#4e261e' };
const OLD_ROOF: Sheet = { base: '#5e5448', light: '#6e6456', dark: '#463e34' };
const CONCRETE = ['#6a6862', '#646260', '#706c64', '#5e5c58'];
const TAR = '#3a3834';

/** A bale of hay, tied with twine. */
function bale(k: Kit, x0: number, y0: number): void {
  k.box(x0, y0, 11, 7, '#7e7044');
  k.px('#928250', x0 + 1, y0 + 1, 9, 2);
  k.px('#5e5432', x0 + 1, y0 + 5, 9, 1);
  k.px('#3a3020', x0 + 3, y0 + 1, 1, 5);
  k.px('#3a3020', x0 + 7, y0 + 1, 1, 5);
  for (let i = 0; i < 3; i++) k.px('#9a8c5a', x0 + k.ri(0, 10), y0 - 1, 1, 1); // loose straw
}

/** A jerrycan, dented. */
function jerry(k: Kit, x0: number, y0: number, col = '#4e5638'): void {
  k.box(x0, y0, 5, 7, col);
  k.px(OUT, x0 + 1, y0 - 1, 2, 1);
  k.px('rgba(255,240,210,0.12)', x0 + 1, y0 + 1, 1, 5);
  k.px('rgba(122,62,28,0.6)', x0 + 2, y0 + 4, 2, 2);
}

/** A pallet leaning on a wall. */
function pallet(k: Kit, x0: number, y0: number, h = 12): void {
  k.px(OUT, x0, y0, 10, h);
  for (let i = 0; i < 3; i++) k.px(k.pick(WOOD), x0 + 1, y0 + 1 + i * Math.floor((h - 2) / 3), 8, 2);
  k.px('#4e3e2e', x0 + 1, y0 + 1, 1, h - 2);
  k.px('#4e3e2e', x0 + 8, y0 + 1, 1, h - 2);
}

/** A black oil drum, rusting through. */
function drum(k: Kit, x0: number, y0: number): void {
  k.box(x0, y0, 8, 10, '#2e2e2c');
  k.px('#444442', x0 + 1, y0 + 1, 2, 8);
  k.px('#1e1e1c', x0 + 1, y0 + 4, 6, 1);
  k.px('rgba(122,62,28,0.7)', x0 + 4, y0 + 5, 3, 4);
}

/** A sandbag, slumped. */
function sandbag(k: Kit, x0: number, y0: number): void {
  k.px(OUT, x0, y0, 9, 4);
  k.px('#7a6e52', x0 + 1, y0 + 1, 7, 2);
  k.px('#8a7e60', x0 + 1, y0 + 1, 7, 1);
}

/** Tiny 3x5 letters for painted signs, row by row. */
const GLYPHS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '111100101101111', H: '101101111101101', I: '111010010010111', K: '101101110101101',
  L: '100100100100111', M: '101111111101101', N: '101111111111101', O: '111101101101111', P: '110101110100100',
  R: '110101110101101', S: '111100111001111', T: '111010010010010', U: '101101101101111', W: '101101111111101',
  X: '101101010101101', Y: '101101010010010',
};
/** Paints text in the tiny letters, 4 pixels a letter. */
export function letters(k: Kit, text: string, x0: number, y0: number, col: string): void {
  [...text].forEach((ch, i) => {
    const g = GLYPHS[ch];
    if (!g) return;
    for (let p = 0; p < 15; p++) if (g[p] === '1') k.px(col, x0 + i * 4 + (p % 3), y0 + Math.floor(p / 3), 1, 1);
  });
}

// ---------- The barn (the Farmstead) ----------

/**
 * A big old barn, 80 x 89: a gambrel roof patched with tin and a tarp, boards with the red paint
 * mostly gone, a hayloft and a double door, one leaf hanging open. The abandoned one out past
 * the fence is the same barn left to rot: no paint, holes in the roof, the door gone.
 */
export function makeBarn(abandoned = false): HTMLCanvasElement {
  const k = kit(80, 89, abandoned ? 'barn-old' : 'barn');
  const { px, box, planks, sheet, grime, stains, shadow, rust, ri, pick } = k;
  shadow(2, 85, 76, 4);

  // The front wall: boards standing up, the paint flaking off them
  box(2, 44, 76, 43, OUT);
  planks(3, 45, 74, 41, abandoned ? GREYWOOD : RED_PAINT, true, 4);
  for (let i = 0; i < (abandoned ? 6 : 16); i++) px(pick(GREYWOOD), ri(3, 72), ri(46, 80), ri(2, 4), ri(2, 7));
  if (abandoned) for (let i = 0; i < 4; i++) px(DARK, ri(4, 72), ri(48, 78), 2, ri(3, 6)); // boards gone
  stains(3, 45, 74, 9);

  // The hayloft, with a beam and pulley over it
  box(32, 48, 16, 13, '#141210');
  px('#6a5a30', 33, 56, 14, 4); // hay inside
  px('#7e7044', 34, 55, 9, 1);
  box(37, 45, 6, 3, '#4e3e2e');
  px('#8a7a5a', 40, 48, 1, abandoned ? 2 : 6); // the rope
  if (abandoned) px('#5a4632', 30, 55, 20, 2); // a board nailed across

  // A window boarded up, and a sheet of tin over a hole
  box(7, 54, 12, 10, '#141210');
  px('#6a5440', 6, 55, 14, 2);
  px('#5a4632', 6, 59, 14, 2);
  rust(9, 57, 3);
  box(61, 52, 13, 16, OUT);
  sheet(62, 53, 11, 14, RUST, 0.8);

  // The double door: the left leaf shut and braced, the right hanging open on one hinge
  box(23, 63, 34, 24, OUT);
  px('#0c0a08', 24, 64, 32, 22);
  if (!abandoned) {
    planks(24, 64, 15, 22, ['#5a3024', '#6e3a2c', '#4e2a20'], true, 3);
    for (let i = 0; i < 15; i++) px('#3a2018', 24 + i, 84 - Math.floor(i * 1.35), 2, 2); // the brace
    px('#3a2018', 24, 64, 15, 2);
    px('#3a2018', 24, 84, 15, 2);
    px('#6a5a30', 41, 80, 9, 6); // hay spilling out of the dark
    px('#7e7044', 42, 79, 6, 1);
    box(49, 63, 8, 24, OUT);
    planks(50, 64, 6, 22, ['#5a3024', '#4e2a20'], true, 3);
    px('#8a8a7a', 39, 73, 1, 2); // a latch
    rust(39, 75, 3);
  } else {
    px('#4e3e2e', 26, 84, 14, 2); // the fallen door, rotting in the dirt
    px('#5a4632', 30, 82, 18, 2);
  }
  grime(3, 71, 74, 15);

  // The roof: a gambrel, wide and steep at the eaves, lit from the top left
  const half = (y: number) => (y < 20 ? 14 + ((y - 3) / 17) * 22 : 36 + ((y - 20) / 25) * 3);
  const col = abandoned ? OLD_ROOF : RED_ROOF;
  for (let y = 3; y <= 45; y++) {
    const hw = Math.round(half(y));
    px(OUT, 40 - hw, y, hw * 2, 1);
    if (y === 3 || y === 45) continue;
    const course = Math.floor((y - 3) / 3);
    const lower = y >= 20;
    px((y - 3) % 3 === 2 ? col.dark : lower ? col.base : col.light, 41 - hw, y, hw * 2 - 2, 1);
    for (let sx0 = 41 - hw + (course % 2) * 4; sx0 < 39 + hw; sx0 += 8) px(col.dark, sx0, y, 1, 1); // shingle seams
  }
  px('rgba(255,240,210,0.12)', 5, 20, 70, 1); // the fold in the roof catches the light
  px('rgba(0,0,0,0.25)', 3, 36, 74, 9); // the steep part is in shade
  for (let i = 0; i < 24; i++) px(pick(['rgba(70,64,52,0.6)', 'rgba(40,46,30,0.45)', 'rgba(110,58,28,0.4)']), ri(10, 68), ri(8, 42), ri(1, 3), 1); // moss, bare wood, rot
  if (!abandoned) {
    // Tin over the worst of it, and a tarp roped down
    box(46, 22, 18, 12, OUT);
    sheet(47, 23, 16, 10, METAL, 0.7);
    box(14, 8, 18, 12, TARP.base);
    px(TARP.light, 15, 9, 16, 2);
    for (const fy of [13, 17]) px(TARP.dark, 15, fy, 16, 1);
    px('#8a7a5a', 12, 11, 22, 1);
    px('#8a7a5a', 12, 18, 22, 1);
    // A stovepipe through the roof, smoking (HQ_SPOTS: chimney at 69,4)
    box(67, 4, 5, 22, METAL.dark);
    px(METAL.light, 68, 5, 1, 20);
    rust(70, 8, 6);
    box(65, 2, 9, 3, OUT);
    px('#2a2622', 66, 3, 7, 1);
  } else {
    // Holes where the roof fell in, rafters showing
    for (const [hx, hy, hw2, hh] of [[20, 10, 12, 7], [48, 26, 14, 9], [12, 30, 8, 6]]) {
      for (let i = 0; i < hw2; i++) {
        const edge = Math.min(i, hw2 - 1 - i); // ragged, deepest in the middle
        const top = hy + Math.max(0, 3 - edge) + ri(0, 1);
        const bottom = hy + hh - Math.max(0, 2 - edge) - ri(0, 1);
        if (bottom > top) px('#0c0a08', hx + i, top, 1, bottom - top);
      }
      for (let i = 2; i < hw2 - 1; i += 4) px('#4e3e2e', hx + i, hy + 1, 1, hh - 2); // rafters showing
      px(col.light, hx - 1, hy + hh, hw2 + 2, 1); // broken shingle edges
    }
  }
  px('rgba(0,0,0,0.45)', 3, 45, 74, 3); // the eave's shadow on the wall

  // Junk round it
  if (!abandoned) {
    bale(k, 4, 78);
    bale(k, 9, 72);
    k.tyre(64, 82);
    k.bucket(58, 82);
    k.post(20, 64, 20, '#6a5440'); // a pitchfork leaning by the door
    px('#8a8a7a', 19, 62, 1, 3);
    px('#8a8a7a', 21, 62, 1, 3);
    px('#8a8a7a', 23, 62, 1, 3);
    px('#8a8a7a', 19, 62, 5, 1);
    jerry(k, 72, 80);
  } else {
    k.chair(60, 82);
    k.cans(10, 84);
  }
  return k.c;
}

// ---------- The warehouse ----------

/** A long concrete warehouse, 128 x 80: a barrel roof of patched tin, a roller door jammed half open. */
export function makeWarehouse(): HTMLCanvasElement {
  const k = kit(128, 80, 'warehouse');
  const { px, box, sheet, grime, stains, shadow, rust, ri, pick } = k;
  shadow(1, 76, 126, 4);

  // The roof, seen from above: lighter at the crown, darker at the eaves
  box(0, 0, 128, 43, OUT);
  sheet(1, 1, 126, 41, METAL, 0.5);
  for (let y = 1; y < 8; y++) px('rgba(255,250,230,0.07)', 1, y, 126, 1);
  for (let y = 30; y < 42; y++) px(`rgba(0,0,0,${(((y - 30) / 12) * 0.3).toFixed(2)})`, 1, y, 126, 1);
  // Sheets of other kinds patched in where the old ones blew off
  box(8, 6, 22, 15, OUT);
  sheet(9, 7, 20, 13, RUST, 0.9);
  box(76, 20, 18, 16, OUT);
  sheet(77, 21, 16, 14, { base: '#6a6a5e', light: '#7e7e70', dark: '#50504a' }, 0.4);
  // Skylights gone green with dirt, one smashed
  for (const sx0 of [38, 56, 100]) {
    box(sx0, 9, 10, 20, OUT);
    px('#4a564a', sx0 + 1, 10, 8, 18);
    px('#5e6a5a', sx0 + 1, 10, 3, 18);
  }
  px('#0c0a08', 57, 14, 7, 9);
  px('#4a564a', 58, 17, 2, 3);
  // A tarp over a hole, held down with sandbags
  box(108, 4, 17, 13, TARP.base);
  px(TARP.light, 109, 5, 15, 2);
  px(TARP.dark, 109, 11, 15, 1);
  sandbag(k, 106, 2);
  sandbag(k, 117, 14);
  // A stovepipe through the roof (HQ_SPOTS: chimney at 24,4)
  box(22, 2, 5, 14, METAL.dark);
  px(METAL.light, 23, 3, 1, 12);
  box(20, 0, 9, 3, OUT);
  // The gutter along the eave, one end hanging loose
  px(OUT, 0, 42, 128, 3);
  px('#5a5e5a', 1, 43, 90, 1);
  px(OUT, 90, 43, 2, 9);
  px('#5a5e5a', 92, 44, 1, 7);

  // The walls: concrete blocks, stained and streaked
  box(0, 45, 128, 34, OUT);
  for (let row = 0; row < 6; row++) {
    const y = 46 + row * 6;
    for (let bx = -((row % 2) * 6); bx < 126; bx += 12) {
      const x0 = Math.max(1, bx + 1);
      const w = Math.min(12, 127 - x0, bx + 13 - x0);
      if (w > 0) px(pick(CONCRETE), x0, y, w, Math.min(6, 78 - y));
      px('rgba(20,18,14,0.5)', Math.max(1, bx + 1), y, 1, Math.min(6, 78 - y));
    }
    px('rgba(20,18,14,0.5)', 1, y, 126, 1);
  }
  for (let i = 0; i < 20; i++) px('rgba(30,26,20,0.4)', ri(2, 124), ri(47, 76), ri(1, 3), 1); // chips and cracks
  for (let i = 0; i < 9; i++) rust(ri(2, 124), 46, ri(5, 14)); // rust running down from the gutter
  stains(1, 46, 126, 10);
  // An old search mark sprayed by the door: an X with a date and a count
  for (let i = 0; i < 7; i++) {
    px('rgba(150,70,40,0.75)', 31 + i, 48 + i, 1, 1);
    px('rgba(150,70,40,0.75)', 37 - i, 48 + i, 1, 1);
  }
  px('rgba(150,70,40,0.75)', 33, 49, 3, 1);

  // The loading door: a roller shutter jammed half open, dark inside
  box(41, 46, 46, 34, OUT);
  for (let yy = 47; yy < 64; yy += 2) {
    px('#7c7e78', 42, yy, 44, 1);
    px('#5e605a', 42, yy + 1, 44, 1);
  }
  for (let i = 0; i < 6; i++) px('rgba(110,58,28,0.6)', ri(43, 82), ri(48, 62), ri(2, 5), 1);
  px('#3a3530', 60, 52, 7, 4); // a dent
  px('#2e2c28', 42, 64, 44, 2);
  px('#060505', 42, 66, 44, 14);
  px('#2a2622', 46, 74, 10, 6); // shapes in the dark: crates, a cot
  px('#3a342c', 70, 76, 12, 4);

  // The side door: a steel door, rusting, with a hasp and padlock
  box(96, 55, 16, 25, '#4a4e4a');
  px('#565a56', 97, 56, 4, 23);
  for (let i = 0; i < 4; i++) px('rgba(110,58,28,0.55)', ri(98, 108), ri(58, 76), ri(2, 4), ri(1, 3));
  px('#8a8a7a', 108, 66, 2, 3);

  // A window boarded with planks, light showing through the cracks
  box(17, 54, 15, 11, '#141210');
  px('#3a3020', 18, 55, 13, 9);
  for (const [by, bc] of [[55, '#6a5440'], [58, '#5a4632'], [62, '#7a6248']] as const) px(bc, 16, by, 17, 2);
  rust(18, 57, 2);
  rust(30, 60, 3);

  grime(1, 64, 126, 15);

  // Junk round it: crates, pallets, a drum, sandbags at the door
  k.crate(2, 72);
  k.crate(5, 65);
  k.crate(115, 72);
  pallet(k, 34, 66);
  drum(k, 88, 69);
  sandbag(k, 44, 77);
  sandbag(k, 74, 77);
  k.tyre(116, 66);
  k.cans(12, 76);
  return k.c;
}

// ---------- The gas station ----------

/** The roadside gas station, 99 x 128: a flat-roofed shop with its sign half gone, a lamp post and the pumps out front. */
export function makeStation(): HTMLCanvasElement {
  const k = kit(99, 128, 'station');
  const { px, box, planks, sheet, grime, stains, shadow, rust, ri, pick } = k;
  shadow(2, 94, 84, 4);

  // The lamp post on the corner, its lamp hanging over the forecourt (HQ_SPOTS: lamp at 96,23)
  k.post(86, 16, 80, '#4a4e4a');
  px(OUT, 86, 15, 12, 2);
  px('#5e625e', 87, 15, 10, 1);
  box(92, 17, 7, 5, '#3a3a34');
  px('#b8b090', 93, 21, 5, 1);
  rust(88, 30, 6);

  // The flat roof, seen from above: tar patched in squares, a puddle, a rusted air conditioner
  box(2, 28, 82, 36, OUT);
  px(TAR, 3, 29, 80, 34);
  px('#4a4842', 3, 29, 80, 2); // the parapet
  for (let i = 0; i < 7; i++) px(pick(['#2e2c2a', '#44423c', '#34322e']), ri(4, 70), ri(32, 56), ri(6, 12), ri(4, 7));
  px('#262c30', 10, 46, 16, 5); // rainwater sitting on it
  px('#3a4248', 12, 47, 6, 1);
  box(52, 34, 15, 11, METAL.base);
  sheet(53, 35, 13, 9, METAL, 1.0);
  px(OUT, 56, 37, 7, 5);
  px('#2a2a28', 57, 38, 5, 3);
  // A stovepipe through the roof (HQ_SPOTS: chimney at 21,18)
  box(19, 18, 5, 18, METAL.dark);
  px(METAL.light, 20, 19, 1, 16);
  rust(22, 24, 5);
  box(17, 16, 9, 3, OUT);

  // The sign: faded paint, letters fallen off, one panel hanging
  box(4, 62, 78, 10, OUT);
  px('#7e786a', 5, 63, 76, 8);
  px('#6a3228', 5, 63, 76, 2);
  letters(k, 'GAS', 10, 65, '#2a2420');
  letters(k, 'FO', 30, 65, '#2a2420');
  letters(k, 'O', 39, 67, '#2a2420'); // the second O hangs off one nail, slipped down
  letters(k, 'D', 42, 65, '#2a2420');
  px('rgba(42,36,32,0.3)', 38, 65, 3, 2); // the clean paint where it used to sit
  for (let i = 0; i < 5; i++) px('rgba(110,58,28,0.5)', ri(6, 78), 64, 1, ri(3, 7));
  box(60, 63, 20, 10, '#6e685a'); // the hanging panel, tilted
  px('#5a5448', 61, 70, 18, 2);
  letters(k, 'N', 66, 65, '#2a2420');

  // The front: dirty stucco, a garage bay, the shop window and the door
  box(2, 72, 82, 24, OUT);
  px('#76705e', 3, 73, 80, 22);
  px('#6a6454', 3, 85, 80, 10);
  stains(3, 73, 80, 8);
  // The garage bay, its door rusted shut
  box(4, 74, 24, 22, OUT);
  sheet(5, 75, 22, 20, { base: '#5a5e58', light: '#6a6e66', dark: '#464a44' }, 1.2);
  for (let yy = 77; yy < 95; yy += 3) px('rgba(16,12,8,0.4)', 5, yy, 22, 1);
  // The shop window: cracked, taped, half boarded with plywood
  box(32, 74, 28, 16, '#1a2024');
  px('#2a3238', 33, 75, 26, 3);
  for (let i = 0; i < 9; i++) {
    px('#a49e86', 46 + i, 76 + i, 1, 1); // tape in an X
    px('#a49e86', 54 - i, 76 + i, 1, 1);
  }
  planks(33, 75, 12, 14, ['#7a6a4a', '#6e6046', '#84744e'], true, 6);
  px('#2a1a10', 34, 77, 1, 1);
  // The door: glass gone, a board over the bottom half
  box(64, 73, 14, 23, '#3e4642');
  px('#0e0c0a', 66, 75, 10, 9);
  planks(65, 84, 12, 11, WOOD, false, 3);
  px('#8a8a7a', 74, 82, 2, 1);
  grime(3, 84, 80, 11);
  jerry(k, 79, 89);
  k.bucket(59, 91);
  k.crate(1, 89, '#5a5e46');

  // The pump island: a concrete curb, two pumps and an ice chest
  shadow(8, 119, 82, 3);
  box(8, 111, 82, 9, '#6a6860');
  px('#7e7c74', 9, 112, 80, 1);
  px('#4e4c46', 9, 117, 80, 2);
  for (const [px0, paint] of [[14, '#6a2e26'], [66, '#5a5e58']] as const) {
    box(px0, 96, 12, 17, paint);
    px('rgba(255,240,210,0.1)', px0 + 1, 97, 2, 15);
    box(px0 + 2, 98, 8, 5, '#1a1e1e'); // the dead display
    px('#3a4440', px0 + 3, 99, 3, 1);
    px(OUT, px0 + 11, 101, 2, 9); // the hose, hanging
    px('#2a2826', px0 + 12, 109, 3, 2);
    rust(px0 + 2, 104, 5);
    grime(px0 + 1, 106, 10, 6);
  }
  // The ice chest, lid off, rusted through at the corners
  box(40, 101, 17, 12, CANVAS.base);
  px(CANVAS.light, 41, 102, 15, 2);
  px('#2a2622', 41, 104, 15, 2);
  letters(k, 'GS', 43, 107, RED); // what's left of the ice company's name
  rust(41, 108, 3);
  rust(55, 106, 4);
  grime(41, 106, 15, 6);
  k.tyre(88, 114);
  k.tyre(89, 111);
  k.cans(28, 120);
  return k.c;
}

// ---------- Small things ----------

/** A blue plastic drum with a funnel of sheet metal on top, a tap near the bottom; green with slime where the water runs. */
export function makeBarrel(): HTMLCanvasElement {
  const k = kit(14, 20, 'barrel');
  const { px, rust } = k;
  px('rgba(0,0,0,0.35)', 1, 18, 12, 2); // shadow
  px('#141a20', 1, 5, 12, 14); // outline
  px('#2c4658', 2, 6, 10, 12); // drum, sun-faded
  px('#38566a', 3, 6, 3, 12); // light side
  px('#1e3444', 10, 6, 1, 12);
  for (const yy of [8, 12, 16]) px('#1e3444', 2, yy, 10, 1); // ribs
  px('rgba(60,74,40,0.7)', 6, 6, 2, 9); // slime where it overflows
  px('rgba(60,74,40,0.5)', 5, 9, 1, 4);
  px('#1a2a36', 8, 13, 2, 2); // a dent
  px('rgba(28,22,14,0.55)', 2, 15, 10, 3); // mud splashed up
  px('#141a20', 0, 2, 14, 4); // funnel
  px('#6a6a64', 1, 3, 12, 2);
  px('#84847a', 2, 3, 5, 1);
  px('rgba(110,58,28,0.7)', 9, 3, 3, 2); // rusting
  px('#2a2e30', 4, 4, 6, 1); // the hole
  rust(1, 4, 2);
  px('#141a20', 11, 14, 3, 2); // tap
  px('#a0a090', 12, 14, 1, 1);
  px('rgba(60,74,40,0.6)', 12, 16, 1, 2); // a drip gone green
  return k.c;
}

/** A rusty oil drum with holes punched round it, black with soot at the top. The flames are drawn live. */
export function makeFireBarrel(): HTMLCanvasElement {
  const k = kit(14, 22, 'firebarrel');
  const { px } = k;
  px('rgba(0,0,0,0.35)', 1, 20, 12, 2); // shadow
  px('#3a3634', 0, 19, 3, 2); // ash spilled round the foot
  px('#3a3634', 11, 20, 3, 1);
  px('#141210', 1, 6, 12, 15); // outline
  px('#62361f', 2, 7, 10, 13); // rust
  px('#7e4a2a', 3, 7, 3, 13); // light side
  px('#46261a', 10, 7, 1, 13);
  px('#1e1612', 2, 7, 10, 4); // soot
  px('#1e1612', 5, 11, 3, 2);
  for (const yy of [11, 16]) px('#3a2014', 2, yy, 10, 1); // ribs
  for (const [hx, hy] of [[4, 13], [8, 13], [6, 18], [3, 17], [9, 17]]) px('#1e120a', hx, hy, 2, 2); // punched holes
  px('#8a5a32', 7, 9, 1, 1); // a scab of rust about to fall
  px('#141210', 0, 5, 14, 2); // rim, bent
  px('#4a3e36', 1, 5, 12, 1);
  px('#141210', 9, 4, 3, 1);
  px('#0e0a08', 2, 6, 10, 1); // the dark inside
  return k.c;
}

/** A covered spike pit: a dark hole, loose branches over it, stake tips poking through, a rag snagged on one. */
export function makePit(): HTMLCanvasElement {
  const k = kit(26, 16, 'pit');
  const { px } = k;
  px('#4e3c28', 1, 3, 24, 12); // loose dirt round it
  px('#5e4a32', 2, 3, 22, 2);
  for (let i = 0; i < 6; i++) px('#3a2c1e', k.ri(1, 23), k.ri(3, 13), 2, 1); // clods
  px('#100c0c', 4, 5, 18, 8); // the hole
  for (const [bx, by, bw] of [[3, 5, 9], [12, 7, 11], [6, 10, 12], [15, 4, 7]]) px('#4a3a24', bx, by, bw, 1); // branches across it
  px('#3a4a22', 9, 4, 2, 2); // a few leaves still on them
  px('#3a4a22', 18, 9, 2, 1);
  for (let i = 0; i < 5; i++) {
    px('#6a5038', 6 + i * 3, 8 + (i % 2) * 2, 1, 3); // stakes
    px('#bca880', 6 + i * 3, 8 + (i % 2) * 2, 1, 1);
  }
  px('#5a2a22', 12, 9, 2, 2); // a dark rag, or worse
  return k.c;
}

/** A fire trap: a shallow trench of brush and split wood, dark and glistening with oil, an empty can beside it. */
export function makeFireTrap(): HTMLCanvasElement {
  const k = kit(26, 16, 'firetrap');
  const { px } = k;
  px('#4e3c28', 1, 4, 24, 11); // turned earth
  px('#1a120c', 3, 6, 20, 7); // the trench
  for (const [bx, by, bw, col] of [[4, 6, 8, '#6a4a2a'], [11, 8, 10, '#5a3a1e'], [5, 10, 9, '#7a5634'], [14, 5, 7, '#4a3018'], [16, 11, 6, '#6a4a2a']] as const) px(col, bx, by, bw, 2); // split wood
  for (const [tx, ty] of [[7, 4], [12, 3], [18, 4], [9, 12]]) px('#3a4a22', tx, ty, 2, 3); // brush
  px('rgba(20,16,12,0.6)', 5, 7, 16, 5); // soaked dark with oil
  px('rgba(150,130,90,0.6)', 8, 9, 3, 1); // a glint of oil
  px('rgba(150,130,90,0.6)', 15, 7, 2, 1);
  px(OUT, 21, 10, 4, 5); // the empty can
  px('#5e5638', 22, 11, 2, 3);
  return k.c;
}

/** A post with a wire running off it, rusty tin cans and a bell hanging from the wire, a rag tied on. */
export function makeBells(): HTMLCanvasElement {
  const k = kit(20, 24, 'bells');
  const { px } = k;
  px('rgba(0,0,0,0.35)', 2, 22, 8, 2); // shadow
  px('#1c1612', 4, 3, 4, 20); // post
  px('#544030', 5, 4, 2, 18);
  px('#2a2018', 6, 8, 1, 6); // split down the grain
  px('rgba(28,22,14,0.5)', 5, 17, 2, 5); // mud
  px('#2a2420', 0, 5, 20, 1); // the wire, off both ways
  for (const [cx, cy] of [[1, 6], [10, 6], [15, 6]]) {
    px('#2a2420', cx + 1, cy, 1, 2); // string
    px('#6a6a66', cx, cy + 2, 3, 4); // a tin can
    px('#8a8a84', cx, cy + 2, 1, 4);
    px('rgba(110,58,28,0.7)', cx + 1, cy + 4, 2, 2);
  }
  px('#7a5a26', 9, 12, 5, 4); // a bell, rusted brass
  px('#a8863a', 10, 12, 2, 3);
  px('#4a5a3a', 12, 14, 2, 2); // verdigris
  px('#2a2420', 11, 6, 1, 6);
  px('#7a6a5a', 8, 2, 3, 3); // a rag tied to the top
  px('#6a5a4a', 10, 3, 2, 3);
  return k.c;
}

/** A stone ring with a little wooden roof patched with tin, a crank and a bucket; moss in the cracks. */
export function makeWell(): HTMLCanvasElement {
  const k = kit(20, 28, 'well');
  const { px, rust } = k;
  px('rgba(0,0,0,0.35)', 1, 25, 18, 3); // shadow
  // Roof on two posts
  px('#1c1612', 3, 6, 2, 13);
  px('#1c1612', 15, 6, 2, 13);
  px('#5e4a36', 3, 7, 1, 11);
  px('#5e4a36', 15, 7, 1, 11);
  px('#1c1612', 0, 1, 20, 6);
  px('#6a4430', 1, 2, 18, 4);
  px('#82563a', 1, 2, 18, 1);
  for (let i = 2; i < 19; i += 3) px('#4e3020', i, 3, 1, 3);
  px('#1c1612', 11, 1, 8, 5); // a sheet of tin over a hole
  px(METAL.base, 12, 2, 6, 3);
  px(METAL.light, 12, 2, 6, 1);
  rust(13, 3, 1);
  // Crank, rope and bucket
  px('#1c1612', 4, 9, 12, 2);
  px('#7a5e40', 5, 9, 10, 1);
  px('#a89a76', 10, 11, 1, 4); // fraying rope
  px('#1c1612', 8, 14, 5, 4);
  px('#5a5a54', 9, 15, 3, 2);
  px('rgba(110,58,28,0.7)', 9, 16, 2, 1);
  // Stone ring
  px('#14120f', 1, 17, 18, 9);
  px('#64605a', 2, 18, 16, 7);
  px('#121418', 4, 18, 12, 2); // dark water inside
  for (const [sx0, sy0] of [[2, 20], [7, 20], [12, 20], [4, 22], [10, 22], [15, 22]]) {
    px('#46423c', sx0, sy0, 4, 1);
    px('#7e796e', sx0, sy0 + 1, 3, 1);
  }
  for (const [mx, my] of [[3, 21], [11, 23], [16, 21], [6, 24]]) px('#3e4a2c', mx, my, 2, 1); // moss
  px('rgba(28,22,14,0.5)', 2, 23, 16, 2); // damp at the foot
  return k.c;
}


// ---------- Life at the base (step 25) ----------

/** A board nailed between two posts, names scratched and painted on it, stubs of candles and a jar of wildflowers at its foot. */
export function makeMemorial(): HTMLCanvasElement {
  const k = kit(22, 26, 'memorial');
  const { px, rust } = k;
  px('rgba(0,0,0,0.35)', 1, 24, 20, 2); // shadow
  px('#1c1612', 2, 6, 3, 19); // posts
  px('#1c1612', 17, 6, 3, 19);
  px('#5a4632', 3, 7, 1, 17);
  px('#5a4632', 18, 7, 1, 17);
  px('#1c1612', 0, 4, 22, 13); // the board
  for (let i = 0; i < 4; i++) px(k.pick(GREYWOOD), 1, 5 + i * 3, 20, 3);
  px('#3e3830', 1, 8, 20, 1);
  px('#3e3830', 1, 11, 20, 1);
  for (let row = 0; row < 4; row++) for (let n = 0; n < 3; n++) px(row % 2 ? '#d8d0bc' : '#c8c0aa', 3 + n * 6 + (row % 2) * 2, 6 + row * 3, k.ri(3, 4), 1); // names
  px('#2a2018', 8, 1, 6, 4); // a little roof of board
  px('#4e3e2e', 9, 2, 4, 2);
  rust(4, 6, 2);
  rust(17, 13, 3);
  for (const cx of [4, 8, 14]) { px('#d0c8a8', cx, 21, 1, 3); px('#e8a040', cx, 20, 1, 1); } // candle stubs
  px('#4a5a5a', 10, 20, 3, 4); // a jar of flowers
  px('#8a2a2a', 10, 18, 1, 2);
  px('#c8a830', 12, 18, 1, 2);
  px('#d8d8c8', 11, 17, 1, 2);
  px('rgba(28,22,14,0.5)', 0, 23, 22, 2);
  return k.c;
}

/** Flowers in an old tyre, a few in a cracked pot beside it: somebody waters them. */
export function makeFlowers(): HTMLCanvasElement {
  const k = kit(22, 18, 'flowers');
  const { px } = k;
  px('rgba(0,0,0,0.35)', 1, 16, 20, 2);
  px('#141210', 1, 9, 15, 8); // the tyre
  px('#2a2826', 2, 10, 13, 6);
  px('#3a3634', 2, 10, 13, 1);
  px('#4e3c28', 4, 11, 9, 3); // soil
  for (let i = 0; i < 9; i++) {
    const x = 3 + k.ri(0, 10);
    const y = 3 + k.ri(0, 6);
    px('#3e5a2a', x, y + 1, 1, 12 - y); // stem
    px(k.pick(['#a83a3a', '#c8a830', '#d8d0c0', '#8a4a8a', '#c86a2a']), x - 1, y, 3, 2);
    px('#e8d870', x, y, 1, 1);
  }
  px('#141210', 16, 11, 6, 6); // a cracked pot
  px('#8a4a2e', 17, 12, 4, 4);
  px('#3a2014', 19, 12, 1, 3);
  px('#3e5a2a', 18, 7, 1, 5);
  px('#c8c8d8', 17, 6, 3, 2);
  return k.c;
}

/** A bench knocked together from a pallet and two cinder blocks, a cushion gone flat on it. */
export function makeBench(): HTMLCanvasElement {
  const k = kit(26, 16, 'bench');
  const { px, rust } = k;
  px('rgba(0,0,0,0.35)', 1, 14, 24, 2);
  for (const bx of [2, 18]) { px('#14120f', bx, 8, 6, 7); px('#6a6862', bx + 1, 9, 4, 5); px('#2a2826', bx + 2, 10, 2, 2); } // blocks
  px('#1c1612', 0, 5, 26, 4); // seat
  for (let i = 0; i < 3; i++) px(k.pick(WOOD), 1 + i * 8, 6, 8, 2);
  px('#1c1612', 1, 0, 24, 5); // back
  px(k.pick(WOOD), 2, 1, 22, 1);
  px(k.pick(WOOD), 2, 3, 22, 1);
  px('#5a4a6a', 13, 4, 8, 2); // a cushion
  px('#6a5a7a', 14, 4, 5, 1);
  rust(6, 6, 2);
  rust(20, 1, 2);
  return k.c;
}

/** A sheet of plywood on a frame, painted with a sun over hills, children's hands round the edge. */
export function makeMural(): HTMLCanvasElement {
  const k = kit(24, 26, 'mural');
  const { px } = k;
  px('rgba(0,0,0,0.35)', 1, 24, 22, 2);
  px('#1c1612', 2, 14, 2, 11); // legs
  px('#1c1612', 20, 14, 2, 11);
  px('#1c1612', 0, 1, 24, 17); // the board
  px('#4a6a7a', 1, 2, 22, 9); // sky
  px('#5a7a86', 1, 2, 22, 3);
  px('#d8a838', 14, 4, 5, 4); // sun
  px('#e8c860', 15, 5, 3, 2);
  px('#4a6a3a', 1, 10, 22, 7); // hills
  px('#5a7a44', 1, 9, 9, 2);
  px('#5a7a44', 11, 10, 12, 1);
  px('#7a5a3a', 6, 11, 4, 3); // a little house
  px('#8a2a20', 5, 10, 6, 1);
  for (const [hx, hy, c] of [[2, 3, '#c8a830'], [3, 14, '#a83a3a'], [19, 13, '#d8d0c0'], [9, 15, '#8a4a8a']] as [number, number, string][]) px(c, hx, hy, 2, 2); // hand prints
  px('rgba(28,22,14,0.35)', 1, 13, 22, 4); // weathered at the bottom
  px('rgba(110,58,28,0.6)', 21, 6, 1, 4);
  return k.c;
}

/** Ammo crates and drums with their lids nailed down, tarred at the seams: the rats can't get in. */
export function makeCrates(): HTMLCanvasElement {
  const k = kit(22, 22, 'crates');
  const { px, box, rust } = k;
  px('rgba(0,0,0,0.35)', 1, 20, 20, 2);
  box(1, 10, 11, 11, '#4e5a3a'); // a green army crate
  px('#5a6844', 2, 11, 9, 2);
  px('#2a2018', 2, 14, 9, 1);
  px('#c8c0aa', 4, 16, 5, 1);
  box(11, 12, 10, 9, WOOD[1]);
  px(WOOD[2], 12, 13, 8, 2);
  px('#1a1612', 12, 16, 8, 1); // tar line
  box(4, 2, 11, 9, WOOD[0]); // one on top
  px(WOOD[2], 5, 3, 9, 2);
  px('#1a1612', 5, 6, 9, 1);
  rust(6, 3, 2);
  rust(13, 13, 2);
  rust(3, 11, 2);
  box(15, 4, 6, 8, METAL.base); // a drum with a lid clamped on
  px(METAL.light, 16, 5, 2, 6);
  px('#2a2826', 15, 5, 6, 1);
  return k.c;
}

/** A door into a bank of earth, turf on top, a pipe for air: cool in summer, never freezes. */
export function makeCellar(): HTMLCanvasElement {
  const k = kit(26, 20, 'cellar');
  const { px, rust } = k;
  px('rgba(0,0,0,0.35)', 0, 18, 26, 2);
  px('#14120f', 0, 5, 26, 14); // the mound
  px('#4e3c28', 1, 6, 24, 12);
  px('#3e5a2a', 1, 4, 24, 4); // turf
  px('#4a6a34', 3, 3, 18, 2);
  for (let i = 0; i < 8; i++) px('#2e4a22', k.ri(1, 24), k.ri(3, 7), 1, 2);
  px('#14120f', 8, 9, 10, 10); // the doorway
  px(WOOD[1], 9, 10, 8, 9);
  for (let i = 0; i < 4; i++) px('#3a2c1e', 9 + i * 2, 10, 1, 9);
  px('#14120f', 9, 13, 8, 1); // a bar across it
  px('#8a8a7a', 15, 14, 1, 1);
  rust(15, 15, 2);
  for (const sx0 of [6, 18]) { px('#64605a', sx0, 10, 2, 9); px('#46423c', sx0, 12, 2, 1); px('#46423c', sx0, 16, 2, 1); } // stones round the door
  px('#14120f', 20, 0, 3, 6); // air pipe
  px(METAL.base, 21, 1, 1, 5);
  rust(21, 2, 3);
  return k.c;
}
