// Each site's own fence (step 15c), drawn tile by tile in our own code: split rails and barbed
// wire round the Farmstead, chain-link and razor wire round the Warehouse, wrecked cars pushed
// end to end round the Gas Station. Gaps show the fence broken; boarded gaps and stretches
// stood back up show what they were mended with. Each site has a gate on its south side with a
// board where the nights survived are scratched. Also the graves outside, and name boards.
//
// The fence along the top and bottom is seen face on (H pieces, a tile wide). Down the sides it
// is seen end on (V pieces): a run from one tile's post to the next, with things at a height z
// above the ground drawn z pixels higher.

import type { SiteId } from './data';
import type { HouseId } from './art';
import { GREYWOOD, Kit, METAL, OUT, RED, RUST, WOOD, kit } from './art-houses';
import { letters } from './art-main';
import { MEND_KINDS } from './history';

export interface FenceArt {
  h: HTMLCanvasElement[]; // a tile of fence seen face on, a few kinds
  v: HTMLCanvasElement[]; // a tile of fence seen end on, down the sides
  post: HTMLCanvasElement; // the corner posts
  gapH: HTMLCanvasElement; // broken open
  gapV: HTMLCanvasElement;
  patchH: HTMLCanvasElement[]; // mended, one per mend kind (history.ts)
  patchV: HTMLCanvasElement[];
  gate: HTMLCanvasElement; // the gate, with a board for the tally
}

/** Where things sit on a gate picture: the tally board, and where a bell hangs from the beam. */
export const GATE = { board: { x: 6, y: 15, w: 20, h: 14 }, bell: { x: 16, y: 4 } };

const RISE: Record<SiteId, number> = { farmstead: 20, warehouse: 30, gasstation: 22 }; // how tall each fence stands
const GATE_H = 34;
const V_W = 14;

// ---------- Bits used by every fence ----------

function tufts(k: Kit, x0: number, w: number, y: number): void {
  for (let i = 0; i < w / 5; i++) {
    const tx = x0 + k.ri(0, w - 2);
    k.px('#3e4a2a', tx, y - 2, 1, 2);
    k.px('#4e5a32', tx + 1, y - 3, 1, 3);
  }
}

/** A timber post standing on the ground at y. */
function woodPost(k: Kit, x0: number, top: number, y: number, w = 4): void {
  k.box(x0, top, w, y - top, '#5a4632');
  k.px('#6e5a44', x0 + 1, top + 1, 1, y - top - 2);
  k.px('#7a6a52', x0 + 1, top, w - 2, 1); // the cut top, pale
  k.grime(x0 + 1, y - 5, w - 2, 4);
}

/** A steel pipe post. */
function pipePost(k: Kit, x0: number, top: number, y: number): void {
  k.box(x0, top, 3, y - top, METAL.base);
  k.px(METAL.light, x0 + 1, top + 1, 1, y - top - 2);
  k.rust(x0 + 1, top + 3, 4);
  k.px(OUT, x0 - 1, top, 5, 1); // cap
}

/** A strand of barbed wire, barbs every few pixels. */
function barbed(k: Kit, x0: number, x1: number, y: number): void {
  k.px('#2e2a26', x0, y, x1 - x0, 1);
  for (let x = x0 + 2; x < x1; x += 4) {
    k.px('#46403a', x, y - 1, 1, 1);
    k.px('#46403a', x + 1, y + 1, 1, 1);
  }
}

/** A coil of razor wire, seen face on. */
function razor(k: Kit, x0: number, x1: number, y: number): void {
  for (let cx = x0 + 2; cx < x1; cx += 4) {
    k.px('#8a8c86', cx - 2, y - 1, 1, 3);
    k.px('#8a8c86', cx + 2, y - 1, 1, 3);
    k.px('#9c9e96', cx - 1, y - 2, 3, 1);
    k.px('#6a6c66', cx - 1, y + 2, 3, 1);
  }
}

// ---------- Mended stretches: whatever was to hand ----------

/** A patch seen face on, w wide, standing on y, as tall as h. Kinds as in history.ts. */
function patchFace(k: Kit, kind: number, x0: number, w: number, y: number, h: number): void {
  const top = y - h;
  if (kind === 0) {
    // Planks nailed across two posts
    woodPost(k, x0, top, y, 3);
    k.planks(x0 + 2, top + 3, w - 4, h - 5, WOOD, false, 3);
    k.box(x0 + 2, top + 3, w - 4, 1, OUT);
  } else if (kind === 1) {
    // A pallet stood on end, and a second leaning on it
    k.px(OUT, x0 + 1, top + 2, w - 2, h - 2);
    for (let i = 0; i < 4; i++) k.px(k.pick(WOOD), x0 + 2, top + 3 + i * Math.floor((h - 4) / 4), w - 4, 2);
    k.px('#4e3e2e', x0 + 3, top + 3, 2, h - 4);
    k.px('#4e3e2e', x0 + w - 5, top + 3, 2, h - 4);
  } else if (kind === 2) {
    // A car door wired between the posts, window gone
    k.box(x0 + 2, top + 3, w - 4, h - 3, '#5a5248');
    k.px('#6a6054', x0 + 3, top + 4, w - 6, 2);
    k.box(x0 + 4, top + 5, w - 10, 6, '#141210');
    k.px('#8a8a7a', x0 + w - 9, top + 12, 3, 1); // the handle
    for (let i = 0; i < 5; i++) k.px('rgba(110,58,28,0.6)', x0 + k.ri(3, w - 5), top + k.ri(11, h - 2), k.ri(1, 3), 1);
    k.px('#2e2a26', x0, top + 6, 3, 1);
    k.px('#2e2a26', x0 + w - 3, top + 9, 3, 1);
  } else if (kind === 3) {
    // A road sign on its own pole
    k.post(x0 + Math.floor(w / 2) - 1, top + 2, h - 2, '#5e625e');
    k.box(x0 + 2, top + 2, w - 4, Math.min(12, h - 6), '#5e6a3a');
    k.px('#a8a690', x0 + 3, top + 3, w - 6, 1);
    letters(k, 'STOP'.slice(0, Math.floor((w - 6) / 4)), x0 + 4, top + 5, '#c8c4a8');
    k.px('rgba(16,12,8,0.6)', x0 + 6, top + 9, 2, 2); // bullet holes
  } else if (kind === 4) {
    // A mattress, stained, roped to the posts
    k.box(x0 + 1, top + 3, w - 2, h - 3, '#8e8670');
    for (let i = x0 + 3; i < x0 + w - 2; i += 3) k.px('#7a725e', i, top + 4, 1, h - 5); // ticking stripes
    k.px('rgba(90,60,30,0.45)', x0 + 6, top + 8, 8, 6); // a stain
    k.px('#2e2a26', x0 + 2, top + 5, 1, 2); // a spring poking out
    k.px('#8a7a5a', x0, top + 6, w, 1); // rope
  } else {
    // A sheet of tin, bent
    k.box(x0 + 1, top + 2, w - 2, h - 2, OUT);
    k.sheet(x0 + 2, top + 3, w - 4, h - 4, RUST, 0.9);
  }
  k.grime(x0 + 1, y - 5, w - 2, 5);
}

/** The same patch seen end on, down a side: a narrow edge of it. */
function patchEdge(k: Kit, kind: number, rise: number): void {
  const col = [WOOD[0], WOOD[2], '#5a5248', '#5e6a3a', '#8e8670', RUST.base][kind];
  const x0 = Math.floor(V_W / 2) - 2;
  const h = Math.min(rise, 18);
  k.box(x0, rise - h, 4, 32, col);
  k.px('rgba(255,240,210,0.12)', x0 + 1, rise - h + 1, 1, 30);
  if (kind === 4) for (let y = rise - h + 2; y < rise - h + 30; y += 4) k.px('#7a725e', x0 + 1, y, 2, 1);
  if (kind === 1 || kind === 0) for (let y = rise - h + 3; y < rise - h + 30; y += 6) k.px(OUT, x0, y, 4, 1);
  k.grime(x0 + 1, rise - h + 24, 2, 7);
}

// ---------- The Farmstead: split rails and barbed wire ----------

function farmH(n: number): HTMLCanvasElement {
  const R = RISE.farmstead;
  const k = kit(32, R, `farm-h${n}`);
  const y = R - 1;
  if (n === 3) {
    // An old farm gate standing in for a stretch: a frame of steel tube, bars and a brace
    woodPost(k, 0, 3, y);
    for (const by of [6, 10, 14, 17]) k.px('#6a6c66', 4, by, 28, 1);
    k.px('#6a6c66', 4, 6, 1, 12);
    k.px('#6a6c66', 31, 6, 1, 12);
    for (let i = 0; i < 26; i++) k.px('#6a6c66', 5 + i, 17 - Math.floor(i * 0.42), 1, 1);
    for (let i = 0; i < 6; i++) k.px('rgba(110,58,28,0.8)', k.ri(5, 30), k.pick([6, 10, 14, 17]), 2, 1);
    tufts(k, 4, 28, y + 1);
    return k.c;
  }
  // Split rails, grey with age, sagging in the middle
  const rail = (ry: number, from: number, to: number, sag: number) => {
    for (let x = from; x < to; x++) {
      const d = Math.round(sag * Math.sin(((x - from) / (to - from)) * Math.PI));
      k.px(OUT, x, ry + d, 1, 4);
      k.px(k.pick(GREYWOOD), x, ry + d + 1, 1, 2);
    }
    k.px('rgba(255,240,210,0.1)', from, ry + 1, to - from, 1);
  };
  rail(5, 3, 32, n === 1 ? 2 : 1);
  if (n === 2) {
    // The lower rail broke: one half hangs to the ground, wired back up
    rail(11, 3, 15, 0);
    for (let i = 0; i < 16; i++) {
      k.px(OUT, 15 + i, 12 + Math.floor(i * 0.4), 1, 3);
      k.px(GREYWOOD[1], 15 + i, 13 + Math.floor(i * 0.4), 1, 1);
    }
    k.px('#8a8478', 14, 10, 2, 5); // a twist of wire round the break
  } else rail(11, 3, 32, n === 1 ? 2 : 1);
  barbed(k, 3, 32, 3);
  barbed(k, 3, 32, 9);
  barbed(k, 3, 32, 16);
  woodPost(k, 0, 1, y);
  k.rust(1, 4, 3);
  tufts(k, 2, 30, y + 1);
  return k.c;
}

function farmV(n: number): HTMLCanvasElement {
  const R = RISE.farmstead;
  const k = kit(V_W, 32 + R, `farm-v${n}`);
  // The rails, end on: a strip from this post down to the next one's
  for (const z of [14, 8]) {
    k.px(OUT, 5, R - z, 4, 32);
    k.px(k.pick(GREYWOOD), 6, R - z + 1, 2, 30);
  }
  for (const z of [17, 11, 4]) {
    k.px('#2e2a26', 9, R - z, 1, 32);
    for (let y = R - z + 2; y < R - z + 32; y += 4) k.px('#46403a', 10, y, 1, 1);
  }
  woodPost(k, 5, 1, R);
  tufts(k, 2, 10, 32 + R);
  return k.c;
}

function farmGate(): HTMLCanvasElement {
  const k = kit(32, GATE_H, 'farm-gate');
  const y = GATE_H - 1;
  // Two tall posts and a beam across, the old farm sign long gone
  woodPost(k, 0, 2, y);
  woodPost(k, 28, 2, y);
  k.box(0, 1, 32, 3, '#5a4632');
  k.px('#6e5a44', 1, 2, 30, 1);
  // The tube gate, chained shut
  for (const by of [14, 19, 24, 29]) k.px('#6a6c66', 4, by, 24, 1);
  k.px('#6a6c66', 4, 13, 1, 18);
  k.px('#6a6c66', 27, 13, 1, 18);
  for (let i = 0; i < 6; i++) k.px('rgba(110,58,28,0.8)', k.ri(5, 26), k.pick([14, 19, 24, 29]), 2, 1);
  k.px('#8a8478', 26, 21, 4, 3); // chain and padlock
  k.px('#5a5448', 27, 24, 2, 2);
  tallyBoard(k);
  tufts(k, 2, 28, y + 1);
  return k.c;
}

// ---------- The Warehouse: chain-link and razor wire, concrete blocks ----------

function mesh(k: Kit, x0: number, x1: number, y0: number, y1: number, hole = false): void {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (hole && (x - 16) ** 2 / 36 + (y - (y0 + y1) / 2) ** 2 / 25 < 1) continue; // cut open
      if ((x + y) % 4 === 0 || (x - y + 64) % 4 === 0) k.px((x + y) % 8 === 0 ? '#8a8c84' : '#6e706a', x, y, 1, 1);
    }
  }
}

function wareH(n: number): HTMLCanvasElement {
  const R = RISE.warehouse;
  const k = kit(32, R, `ware-h${n}`);
  const y = R - 1;
  if (n === 2) {
    // A concrete block where the mesh gave out, razor wire laid along the top
    k.box(1, y - 14, 31, 15, '#6a6862');
    k.px('#7a7870', 2, y - 13, 29, 2);
    k.px('#56544e', 2, y - 3, 29, 3);
    for (let i = 0; i < 4; i++) k.px('#5e5232', 4 + i * 7, y - 9, 3, 3); // faded hazard stripes
    for (let i = 0; i < 4; i++) k.px('#3a3834', k.ri(3, 28), k.ri(y - 12, y - 3), k.ri(1, 3), 1); // chips
    k.stains(2, y - 13, 29, 3);
    razor(k, 1, 32, y - 17);
    return k.c;
  }
  mesh(k, 3, 32, 7, y - 1, n === 1);
  if (n === 1) {
    // A hole cut and peeled back, the edges curled
    k.px('#8a8c84', 11, 11, 2, 1);
    k.px('#8a8c84', 20, 20, 3, 1);
  }
  k.px(METAL.base, 3, 6, 29, 1); // top rail
  k.px(OUT, 3, 7, 29, 1);
  razor(k, 2, 32, 3);
  if (n === 3) {
    // A sign wired to the mesh
    k.box(10, 12, 15, 8, '#8a8270');
    letters(k, 'KEEP', 11, 13, RED);
    k.rust(12, 19, 3);
  }
  for (let i = 0; i < 3; i++) k.px(k.pick(['#7a7060', '#5a6a3a', '#8a8270']), k.ri(4, 29), k.ri(y - 4, y - 2), 2, 1); // litter caught at the foot
  pipePost(k, 0, 4, y);
  tufts(k, 2, 30, y + 1);
  return k.c;
}

function wareV(n: number): HTMLCanvasElement {
  const R = RISE.warehouse;
  const k = kit(V_W, 32 + R, `ware-v${n}`);
  if (n === 2) {
    k.box(3, R - 14, 8, 32, '#6a6862');
    k.px('#7a7870', 4, R - 13, 2, 30);
    k.grime(4, R + 10, 6, 7);
  } else {
    // The mesh end on: a thin grey line, with the top rail and a coil of razor wire above it
    k.px('#6e706a', 6, R - 22, 1, 32 + 20);
    k.px('#8a8c84', 7, R - 22, 1, 32 + 20);
    k.px(METAL.base, 6, R - 24, 2, 32);
  }
  for (let y = R - 27; y < R - 27 + 32; y += 4) {
    k.px('#8a8c86', 4, y, 1, 3);
    k.px('#8a8c86', 9, y, 1, 3);
    k.px('#9c9e96', 5, y - 1, 4, 1);
  }
  pipePost(k, 5, 4, R);
  tufts(k, 2, 10, 32 + R);
  return k.c;
}

function wareGate(): HTMLCanvasElement {
  const k = kit(32, GATE_H, 'ware-gate');
  const y = GATE_H - 1;
  pipePost(k, 0, 2, y);
  pipePost(k, 29, 2, y);
  k.box(0, 1, 32, 3, METAL.base); // the beam
  k.px(METAL.light, 1, 2, 30, 1);
  mesh(k, 3, 29, 10, y - 1);
  k.px(METAL.base, 3, 9, 26, 1);
  k.px(METAL.base, 3, y - 1, 26, 1);
  razor(k, 3, 29, 7);
  k.px('#8a8478', 26, 22, 3, 4); // chain and padlock
  tallyBoard(k);
  return k.c;
}

// ---------- The Gas Station: wrecked cars end to end, sheet metal between ----------

const PAINT = ['#6a3a30', '#3e4e5a', '#8a8268', '#4e5a44', '#6a6a62'];

function gasH(n: number): HTMLCanvasElement {
  const R = RISE.gasstation;
  const k = kit(32, R, `gas-h${n}`);
  const y = R - 1;
  if (n === 2) {
    // Sheets of tin wired between two wrecks
    k.box(0, y - 16, 32, 17, OUT);
    k.sheet(1, y - 15, 15, 15, METAL, 0.8);
    k.sheet(16, y - 13, 15, 13, RUST, 0.9);
    k.px('#2e2a26', 0, y - 10, 32, 1); // wire
    k.grime(1, y - 5, 30, 5);
    return k.c;
  }
  // A car on its rims, glass gone, pushed nose to tail with the next
  const paint = PAINT[n % PAINT.length];
  k.box(0, y - 11, 32, 10, paint); // body
  k.px('rgba(255,240,210,0.12)', 1, y - 10, 30, 1);
  k.box(6, y - 17, 19, 7, paint); // the cabin
  k.box(8, y - 16, 7, 5, '#141210'); // windows, smashed
  k.box(16, y - 16, 7, 5, '#141210');
  k.px('#6a7070', 9, y - 15, 2, 1); // a shard left in the frame
  if (n === 4) k.box(13, y - 10, 9, 8, '#141210'); // the door's gone
  k.px(OUT, 13, y - 10, 1, 8); // door seams
  k.px(OUT, 22, y - 10, 1, 8);
  for (let i = 0; i < 7; i++) k.px('rgba(110,58,28,0.7)', k.ri(1, 29), k.ri(y - 11, y - 3), k.ri(1, 4), k.ri(1, 2)); // rust eating through
  k.px('rgba(20,16,12,0.5)', k.ri(4, 20), y - 7, 4, 2); // a dent
  for (const wx of [3, 23]) {
    k.box(wx, y - 4, 7, 5, '#1e1c1a'); // bare rims on the ground
    k.px('#5a5a54', wx + 2, y - 3, 3, 2);
  }
  k.grime(1, y - 5, 30, 5);
  return k.c;
}

function gasV(n: number): HTMLCanvasElement {
  const R = RISE.gasstation;
  const k = kit(16, 32 + R, `gas-v${n}`);
  if (n === 2) {
    k.box(6, R - 16, 4, 32, OUT);
    k.px(METAL.light, 7, R - 15, 1, 30);
    k.px(RUST.base, 8, R - 15, 1, 30);
    return k.c;
  }
  // A car lying down the side: its hood, roof and trunk seen from above, its tail at the bottom
  const paint = PAINT[(n + 2) % PAINT.length];
  k.box(1, R - 10, 14, 32, paint);
  k.px('rgba(255,240,210,0.12)', 2, R - 9, 1, 30);
  k.box(2, R - 18 + 9, 12, 13, paint); // the roof, higher up
  k.box(3, R - 18 + 7, 10, 3, '#141210'); // windshield
  k.box(3, R - 18 + 22, 10, 2, '#141210'); // back window
  for (let i = 0; i < 6; i++) k.px('rgba(110,58,28,0.7)', k.ri(2, 12), k.ri(R - 9, R + 20), k.ri(1, 3), k.ri(1, 2));
  k.box(1, 32 + R - 10, 14, 10, paint); // the tail, end on
  k.px('#6a2a22', 2, 32 + R - 8, 2, 2); // tail lights, smashed
  k.px('#6a2a22', 12, 32 + R - 8, 2, 2);
  k.px('#4a4a44', 2, 32 + R - 4, 12, 2); // bumper
  k.grime(2, 32 + R - 5, 12, 5);
  return k.c;
}

function gasGate(): HTMLCanvasElement {
  const k = kit(32, GATE_H, 'gas-gate');
  const y = GATE_H - 1;
  // Two steel posts, a beam, and a gate made from a car hood and tin on a frame
  pipePost(k, 0, 2, y);
  pipePost(k, 29, 2, y);
  k.box(0, 1, 32, 3, RUST.base);
  k.px(RUST.light, 1, 2, 30, 1);
  k.box(3, 11, 26, y - 10, OUT);
  k.sheet(4, 12, 12, y - 12, METAL, 1);
  k.box(16, 12, 12, y - 12, '#3e4e5a'); // the hood, still blue in places
  for (let i = 0; i < 5; i++) k.px('rgba(110,58,28,0.7)', k.ri(17, 26), k.ri(13, y - 3), 2, 1);
  k.px('#8a8478', 26, 22, 3, 4);
  tallyBoard(k);
  return k.c;
}

/** The board nailed to every gate, where the nights survived get scratched (drawn live). */
function tallyBoard(k: Kit): void {
  const b = GATE.board;
  k.box(b.x - 1, b.y - 1, b.w + 2, b.h + 2, OUT);
  k.planks(b.x, b.y, b.w, b.h, ['#7a6a52', '#84745a', '#6e5e48'], false, 5);
  k.rust(b.x, b.y, 2);
  k.rust(b.x + b.w - 1, b.y, 2);
}

// ---------- Gaps: broken open ----------

function gapH(site: SiteId): HTMLCanvasElement {
  const R = RISE[site];
  const k = kit(32, R, `${site}-gap`);
  const y = R - 1;
  if (site === 'farmstead') {
    // A snapped post, a rail lying in the dirt, wire curled loose
    k.box(1, y - 6, 4, 7, '#5a4632');
    k.px('#8a7a5a', 2, y - 7, 2, 1);
    for (let i = 0; i < 22; i++) k.px(GREYWOOD[i % 2], 6 + i, y - 2 + Math.floor(i / 11), 1, 2);
    for (let i = 0; i < 9; i++) k.px('#2e2a26', 4 + i * 2, y - 4 - (i % 3), 2, 1);
  } else if (site === 'warehouse') {
    // The mesh torn down and trampled flat, a bent post
    mesh(k, 2, 30, y - 3, y + 1);
    for (let i = 0; i < 10; i++) k.px(METAL.base, 1 + Math.floor(i * 0.6), y - 10 + i, 2, 1);
    razor(k, 18, 31, y - 3);
  } else {
    // Two wrecks shoved apart; a door torn off lies between them
    k.box(0, y - 11, 5, 10, PAINT[1]);
    k.box(27, y - 11, 5, 10, PAINT[0]);
    k.box(9, y - 3, 14, 4, '#5a5248');
    k.px('#141210', 11, y - 3, 6, 2);
  }
  k.grime(0, y - 3, 32, 4);
  return k.c;
}

function gapV(site: SiteId): HTMLCanvasElement {
  const R = RISE[site];
  const k = kit(V_W, 32 + R, `${site}-gapv`);
  k.box(5, R - 5, 4, 6, site === 'farmstead' ? '#5a4632' : METAL.base); // a stump of post
  for (let y = R + 4; y < R + 28; y += 3) k.px(site === 'farmstead' ? GREYWOOD[0] : '#6e706a', 3 + (y % 5), y, 4, 1); // wreckage in the dirt
  return k.c;
}

// ---------- Everything for one site ----------

export function makeFence(site: SiteId): FenceArt {
  const R = RISE[site];
  const [H, V, gate] = site === 'farmstead' ? [farmH, farmV, farmGate] : site === 'warehouse' ? [wareH, wareV, wareGate] : [gasH, gasV, gasGate];
  const post = kit(8, R + 2, `${site}-post`);
  if (site === 'farmstead') woodPost(post, 2, 0, R + 1, 5);
  else pipePost(post, 3, 1, R + 1);
  const patchH: HTMLCanvasElement[] = [];
  const patchV: HTMLCanvasElement[] = [];
  for (let n = 0; n < MEND_KINDS; n++) {
    const kh = kit(32, R, `${site}-patch${n}`);
    patchFace(kh, n, 0, 32, R - 1, Math.min(R - 2, 20));
    patchH.push(kh.c);
    const kv = kit(V_W, 32 + R, `${site}-patchv${n}`);
    patchEdge(kv, n, R);
    patchV.push(kv.c);
  }
  return {
    h: [0, 1, 2, 3, 4].map((n) => H(site === 'farmstead' && n === 4 ? 0 : n)),
    v: [0, 1, 2, 3].map((n) => V(n)),
    post: post.c,
    gapH: gapH(site),
    gapV: gapV(site),
    patchH,
    patchV,
    gate: gate(),
  };
}

// ---------- Graves ----------

/** A grave: a mound and a marker. Fresh ones are bare dirt; old ones have grassed over. */
export function makeGrave(n: number, fresh: boolean): HTMLCanvasElement {
  const k = kit(16, 22, `grave${n}${fresh ? 'f' : ''}`);
  const { px } = k;
  px(OUT, 1, 15, 14, 6);
  px(fresh ? '#4a3a26' : '#4a4a30', 2, 16, 12, 4);
  px(fresh ? '#5e4a32' : '#56583a', 3, 16, 10, 1);
  if (!fresh) for (let i = 0; i < 4; i++) px('#3e4a2a', k.ri(2, 12), k.ri(15, 18), 1, 2);
  const m = n % 4;
  if (m === 0) {
    // Two sticks lashed into a cross
    px(OUT, 7, 2, 3, 15);
    px('#6a5440', 8, 3, 1, 13);
    px(OUT, 4, 5, 9, 3);
    px('#6a5440', 5, 6, 7, 1);
  } else if (m === 1) {
    // A plank with a name scratched on it
    k.box(5, 4, 7, 13, '#7a6a52');
    for (let y = 6; y < 13; y += 2) px('#3a3024', 6, y, k.ri(3, 5), 1);
  } else if (m === 2) {
    // A rifle stuck in the ground, a helmet on it
    px(OUT, 8, 4, 2, 13);
    px('#3a3a34', 8, 5, 1, 11);
    k.box(5, 2, 8, 4, OLIVE_HELMET);
  } else {
    // A ring of stones and a tin can of flowers, long dead
    for (let i = 0; i < 5; i++) px('#7e796e', 2 + i * 3, 14 + (i % 2), 2, 2);
    px(OUT, 7, 9, 4, 6);
    px('#8a8a80', 7, 10, 3, 4);
    px('#6a5a3a', 7, 7, 1, 3);
    px('#6a5a3a', 9, 6, 1, 4);
  }
  return k.c;
}
const OLIVE_HELMET = '#4e5638';

// ---------- Name boards ----------

const SIGN_TEXT: Partial<Record<HouseId, string>> = {
  shelter: 'BUNKS', kitchen: 'EAT', workshop: 'TOOLS', clinic: 'DOC', commons: 'BAR', training: 'GYM',
  armory: 'AMMO', gunsmith: 'GUNS', woodshed: 'WOOD', radio: 'RADIO',
};

/** A board with the building's name painted on it, leaned by the door once it's been lived in a while. */
export function makeSign(id: HouseId): HTMLCanvasElement | null {
  const text = SIGN_TEXT[id];
  if (!text) return null;
  const w = text.length * 4 + 3;
  const k = kit(w, 10, `sign-${id}`);
  k.box(0, 1, w, 8, '#6e5e48');
  k.px('#7e6c52', 1, 2, w - 2, 1);
  letters(k, text, 2, 3, id === 'clinic' ? RED : '#c8bc9c');
  k.px(OUT, 1, 0, 1, 2);
  k.px(OUT, w - 2, 0, 1, 2);
  return k.c;
}

