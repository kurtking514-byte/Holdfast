// Puts together a zone map for a kind of place, from simple building pieces. The same seed
// always gives the same map, so a zone looks the same every time the squad goes back.
//
// Every map has the same frame as the Corner Store: a north lot, a sidewalk, a road through
// the middle with the way in on the left, another sidewalk, and a south lot.

import { seeded } from './art';

export type ZoneKind =
  | 'houses' | 'diner' | 'hardware' | 'motel' | 'school' | 'supermarket' | 'police'
  | 'farmstead' | 'warehouse' | 'gasstation' | 'pharmacy' | 'outdoor' | 'mall' | 'sawmill'
  | 'crash' | 'checkpoint' | 'dam' | 'clinic' | 'mast' // places worth finding in the north (step 17c)
  | 'quarry'; // the quarry crew's home and the Pit (step 18a)

const MW = 30;
const MH = 22;
const ROAD_TOP = 11; // road rows 11-14, sidewalks on rows 10 and 15

class Map2 {
  g: string[][];
  constructor(fill: string) {
    this.g = Array.from({ length: MH }, () => Array.from({ length: MW }, () => fill));
  }
  get(x: number, y: number): string {
    return this.g[y]?.[x] ?? '#';
  }
  set(x: number, y: number, t: string): void {
    if (x >= 0 && y >= 0 && x < MW && y < MH) this.g[y][x] = t;
  }
  fill(x: number, y: number, w: number, h: number, t: string): void {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, t);
  }
  /** Walls around, floor inside. Doors are added separately. */
  building(x: number, y: number, w: number, h: number): void {
    this.fill(x, y, w, h, '#');
    this.fill(x + 1, y + 1, w - 2, h - 2, '_');
  }
  /** An inside wall from (x,y0) to (x,y1) with a door at doorY. */
  wallV(x: number, y0: number, y1: number, doorY: number): void {
    for (let y = y0; y <= y1; y++) this.set(x, y, y === doorY ? '+' : '#');
  }
  wallH(y: number, x0: number, x1: number, doorX: number): void {
    for (let x = x0; x <= x1; x++) this.set(x, y, x === doorX ? '+' : '#');
  }
  rows(): string[] {
    return this.g.map((r) => r.join(''));
  }
}

/** Danger 1-3: how many shamblers a generated zone holds. */
export const UNDEAD_BY_DANGER = [0, 12, 17, 23];

export function generateZone(kind: ZoneKind, seed: number, danger: number): string[] {
  // Rarely, props end up blocking a room. Then try again with the next seed.
  let map: string[] = [];
  for (let attempt = 0; attempt < 30; attempt++) {
    map = buildZone(kind, seeded(seed + attempt * 7919), danger);
    if (allReachable(map)) break;
  }
  return map;
}

const WALKABLE = new Set(['"', ',', '.', 'E', '_', '/', '+', 'z', 'Z']);

/** True when every shambler can be reached, and every crate and shelf has a reachable side. */
export function allReachable(m: string[]): boolean {
  const h = m.length;
  const w = m[0].length;
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y][x] === 'E') { seen[y * w + x] = 1; stack.push(y * w + x); }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    const y = (i - x) / w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      if (seen[j] || !WALKABLE.has(m[ny][nx])) continue;
      seen[j] = 1;
      stack.push(j);
    }
  }
  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && seen[y * w + x] === 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = m[y][x];
      if ((t === 'z' || t === 'Z') && !ok(x, y)) return false;
      if ((t === 'L' || t === 'S') && !(ok(x + 1, y) || ok(x - 1, y) || ok(x, y + 1) || ok(x, y - 1))) return false;
    }
  }
  return true;
}

function buildZone(kind: ZoneKind, rnd: () => number, danger: number): string[] {
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const chance = (p: number) => rnd() < p;
  const residential = kind === 'houses' || kind === 'farmstead' || kind === 'school' || kind === 'outdoor' || kind === 'sawmill'
    || kind === 'crash' || kind === 'dam' || kind === 'mast';
  const ground = residential ? '"' : ',';
  const m = new Map2(ground);

  // The frame: a fence along the top, sidewalks and the road
  m.fill(0, 0, MW, 1, residential ? 'f' : '"');
  m.fill(0, 10, MW, 1, ',');
  m.fill(0, ROAD_TOP, MW, 4, '.');
  m.fill(0, 15, MW, 1, ',');
  for (let y = ROAD_TOP; y < ROAD_TOP + 4; y++) { m.set(0, y, 'E'); m.set(1, y, 'E'); }
  for (let x = int(3, 6); x < MW; x += int(7, 11)) m.set(x, 10, 'T');

  const inside = (x: number, y: number, w: number, h: number, t: string, n: number) => {
    // n loot or props on free floor tiles inside a rectangle
    for (let k = 0, tries = 0; k < n && tries < 200; tries++) {
      const i = int(x, x + w - 1);
      const j = int(y, y + h - 1);
      if (m.get(i, j) !== '_') continue;
      // keep the tiles in front of doors free
      if (['+', '/'].some((d) => [m.get(i + 1, j), m.get(i - 1, j), m.get(i, j + 1), m.get(i, j - 1)].includes(d))) continue;
      m.set(i, j, t);
      k++;
    }
  };
  /** n of something on open ground (never on top of anything else) inside a rectangle. */
  const scatter = (t: string, n: number, x0: number, x1: number, y0: number, y1: number) => {
    for (let k = 0, tries = 0; k < n && tries < 200; tries++) {
      const x = int(x0, x1);
      const y = int(y0, y1);
      if (m.get(x, y) !== ground) continue;
      m.set(x, y, t);
      k++;
    }
  };
  const shelfRows = (x: number, y: number, w: number, rows: number[], gapEvery: number) => {
    for (const r of rows) for (let i = x; i < x + w; i++) if ((i - x) % gapEvery !== gapEvery - 1) m.set(i, y + r, 'S');
  };

  switch (kind) {
    case 'houses': {
      // Three houses up top, two below, with fenced yards
      for (const hx of [1, 11, 21]) {
        const w = 8;
        m.building(hx, 2, w, 7);
        const wx = hx + int(3, 4);
        m.wallV(wx, 3, 7, int(4, 6));
        let dx = hx + int(1, w - 2);
        if (dx === wx) dx = wx + 1;
        m.set(dx, 8, '+');
        inside(hx + 1, 3, w - 2, 5, 'S', int(1, 2));
        inside(hx + 1, 3, w - 2, 5, 'L', 1);
      }
      for (const fx of [10, 20]) for (let y = 1; y <= 7; y++) m.set(fx, y, 'f');
      for (const hx of [4, 18]) {
        m.building(hx, 17, 8, 5);
        m.set(hx + int(2, 5), 17, '+');
        inside(hx + 1, 18, 6, 3, 'S', 1);
        inside(hx + 1, 18, 6, 3, 'L', 1);
      }
      for (let k = 0; k < 4; k++) m.set(int(13, 16), int(17, 20), 'T');
      m.set(int(3, 25), int(12, 13), 'c');
      m.set(int(3, 25), 14, chance(0.6) ? 'a' : 'c');
      break;
    }
    case 'diner': {
      m.building(6, 1, 16, 8);
      m.wallH(4, 7, 20, int(9, 18)); // the kitchen at the back
      m.set(int(8, 12), 8, '+');
      m.set(int(15, 19), 8, '+');
      for (let x = 8; x <= 19; x += 3) m.set(x, 6, 'S'); // counter stools and booths
      inside(7, 2, 14, 1, 'L', 2);
      inside(7, 2, 14, 1, 'S', 2);
      // Parking lot with cars
      for (let k = 0; k < 6; k++) m.set(int(3, 26), int(17, 20), 'c');
      m.set(int(3, 26), int(17, 20), 'a');
      m.set(24, 4, 'b'); m.set(25, 4, 'b');
      break;
    }
    case 'hardware': {
      m.building(4, 1, 20, 9);
      m.wallH(4, 5, 22, int(7, 20)); // the stockroom
      m.set(11, 9, '+');
      m.set(17, 9, '+');
      shelfRows(6, 5, 16, [1, 2], 6);
      inside(5, 2, 18, 1, 'L', 4);
      // A fenced lumber yard below
      for (let x = 14; x <= 28; x++) m.set(x, 16, 'f');
      for (let y = 16; y <= 21; y++) m.set(14, y, 'f');
      m.set(14, 18, ','); m.set(14, 19, ',');
      for (let k = 0; k < 5; k++) m.set(int(16, 27), int(17, 20), chance(0.6) ? 'L' : 'b');
      m.set(int(3, 10), int(17, 20), 'c');
      m.set(int(3, 25), int(12, 13), 'c');
      break;
    }
    case 'motel': {
      // A row of small rooms, each with its own door to the walkway
      m.building(1, 2, 27, 6);
      for (let x = 6; x < 26; x += 5) m.wallV(x, 3, 6, -1);
      for (let x = 1; x < 26; x += 5) {
        m.set(x + 2, 7, '+');
        inside(x + 1, 3, 4, 3, chance(0.5) ? 'L' : 'S', 1);
      }
      // The office and the car park
      m.building(20, 16, 8, 6);
      m.set(23, 16, '+');
      inside(21, 17, 6, 4, 'S', 2);
      inside(21, 17, 6, 4, 'L', 1);
      for (let k = 0; k < 5; k++) m.set(int(3, 17), int(17, 20), 'c');
      m.set(int(3, 17), int(17, 20), 'a');
      break;
    }
    case 'school': {
      m.building(2, 1, 26, 8);
      m.wallH(4, 3, 26, -1); // classrooms at the back, a corridor in front
      for (let x = 8; x < 26; x += 6) m.wallV(x, 2, 3, -1);
      for (let x = 2; x < 26; x += 6) m.set(x + 3, 4, '+');
      for (let x = 2; x < 26; x += 6) inside(x + 1, 2, 5, 2, chance(0.5) ? 'L' : 'S', 1);
      shelfRows(4, 5, 22, [1], 4); // lockers along the corridor
      m.set(int(6, 10), 8, '+');
      m.set(int(18, 23), 8, '+');
      // The playground
      for (let x = 2; x <= 27; x++) m.set(x, 16, chance(0.85) ? 'f' : '"');
      for (let k = 0; k < 5; k++) m.set(int(3, 27), int(17, 21), 'T');
      m.set(int(3, 25), int(12, 14), 'c');
      break;
    }
    case 'supermarket': {
      m.building(2, 1, 26, 9);
      m.wallH(4, 3, 26, [8, 13, 18, 23][int(0, 3)]); // the storeroom
      m.set(int(6, 9), 9, '+');
      m.set(int(13, 16), 9, '+');
      m.set(int(20, 24), 9, '+');
      shelfRows(4, 4, 22, [1, 3], 5);
      inside(3, 2, 24, 1, 'L', 4);
      for (let k = 0; k < 9; k++) m.set(int(3, 27), int(17, 21), 'c');
      for (let k = 0; k < 2; k++) m.set(int(3, 27), int(17, 21), 'a');
      m.set(int(3, 25), int(12, 13), 'c');
      break;
    }
    case 'police': {
      m.building(6, 1, 18, 8);
      m.wallV(14, 2, 7, int(5, 6)); // front office | lockers and cells
      m.wallH(4, 15, 22, int(16, 21));
      m.set(int(8, 12), 8, '+');
      inside(15, 2, 8, 2, 'L', 3); // the gun lockers
      inside(7, 2, 7, 6, 'S', 2);
      inside(15, 5, 8, 3, 'L', 1);
      for (let k = 0; k < 6; k++) m.set(int(3, 27), int(17, 21), 'c');
      m.set(int(3, 27), int(17, 21), 'a');
      m.set(int(3, 25), int(12, 14), 'c');
      break;
    }
    case 'farmstead': {
      m.building(3, 2, 11, 7); // the barn
      m.set(int(6, 10), 8, '+');
      inside(4, 3, 9, 5, 'L', 4);
      m.building(18, 3, 9, 6); // the farmhouse
      m.wallV(22, 4, 7, 6);
      m.set([20, 24][int(0, 1)], 8, '+');
      inside(19, 4, 7, 4, 'S', 2);
      // Fields with fences below
      for (let x = 2; x <= 27; x++) if (x % 9 !== 0) m.set(x, 16, 'f');
      for (let k = 0; k < 4; k++) m.set(int(3, 27), int(17, 21), 'T');
      m.set(int(3, 25), int(12, 14), 'c');
      break;
    }
    case 'warehouse': {
      m.building(2, 1, 24, 8);
      m.set(int(6, 10), 8, '+');
      m.set(int(16, 22), 8, '+');
      for (let x = 4; x < 24; x += 3) for (const y of [3, 5]) if (chance(0.7)) m.set(x, y, 'L');
      // The loading yard and a small office
      m.building(20, 16, 7, 5);
      m.set(23, 16, '+');
      inside(21, 17, 5, 3, 'S', 1);
      for (let k = 0; k < 6; k++) m.set(int(3, 18), int(17, 21), chance(0.5) ? 'b' : 'L');
      m.set(int(3, 18), int(17, 21), 'c');
      m.set(int(3, 25), int(12, 14), 'c');
      break;
    }
    case 'pharmacy': {
      m.building(8, 1, 14, 9);
      m.wallH(5, 9, 20, int(11, 18)); // the dispensary behind the counter
      m.set(int(10, 13), 9, '+');
      m.set(int(16, 19), 9, '+');
      shelfRows(10, 6, 10, [1], 4);
      inside(9, 2, 12, 3, 'L', 3); // drawers and boxes of pills
      inside(9, 6, 12, 3, 'S', 1);
      // The doctor's office next door
      m.building(1, 3, 6, 7);
      m.set(int(2, 5), 9, '+');
      inside(2, 4, 4, 5, 'L', 1);
      inside(2, 4, 4, 5, 'S', 1);
      // A small parking lot with an ambulance
      m.set(int(3, 26), int(17, 20), 'a');
      scatter('c', 4, 3, 26, 17, 20);
      scatter('c', 1, 3, 25, 12, 13);
      break;
    }
    case 'outdoor': {
      m.building(3, 1, 18, 9);
      m.set(int(6, 9), 9, '+');
      m.set(int(12, 14), 9, '+');
      m.wallV(16, 2, 8, int(3, 7)); // the locked counter at the back
      shelfRows(5, 3, 10, [1, 4], 4); // racks of camping gear
      inside(17, 2, 3, 7, 'L', 3);
      // A fenced yard of boats and tents
      for (let y = 1; y <= 9; y++) if (y < 5 || y > 6) m.set(22, y, 'f');
      for (let x = 23; x < MW; x++) m.set(x, 9, 'f');
      scatter('b', 2, 23, 28, 2, 8);
      scatter('L', 2, 23, 28, 2, 8);
      // Trees, and a few cars on the shoulder
      scatter('T', 7, 3, 27, 17, 21);
      scatter('c', 2, 3, 27, 17, 20);
      scatter('c', 1, 3, 25, 12, 13);
      break;
    }
    case 'mall': {
      m.building(1, 1, 28, 9);
      m.wallH(5, 2, 27, -1); // shop fronts along the hall
      // Five shops, each with its own door onto the hall
      const shops = [[2, 6], [8, 11], [13, 16], [18, 21], [23, 27]];
      for (const [a] of shops.slice(1)) m.wallV(a - 1, 2, 4, -1);
      for (const [a, b] of shops) {
        m.set(int(a, b), 5, '+');
        inside(a, 2, b - a + 1, 3, 'S', int(1, 2));
        inside(a, 2, b - a + 1, 3, 'L', int(1, 2));
      }
      // The hall: kiosks and bins
      for (let x = 4; x < 27; x += 6) m.set(x + int(0, 1), 7, chance(0.6) ? 'S' : 'b');
      m.set(int(4, 8), 9, '+');
      m.set(int(13, 16), 9, '+');
      m.set(int(21, 25), 9, '+');
      // The huge parking lot
      scatter('c', 11, 2, 27, 17, 21);
      scatter('a', 2, 2, 27, 17, 21);
      scatter('c', 1, 3, 25, 12, 13);
      break;
    }
    case 'sawmill': {
      // The mill shed: the saw line down the middle, stacked boards all round
      m.building(3, 1, 15, 8);
      m.set(int(5, 8), 8, '+');
      m.set(int(12, 15), 8, '+');
      m.set(17, int(3, 6), '+');
      for (let x = 5; x < 16; x += 3) m.set(x, 4, 'b');
      inside(4, 2, 13, 5, 'L', 6);
      // The log yard behind a fence
      for (let y = 1; y <= 9; y++) if (y < 5 || y > 6) m.set(19, y, 'f');
      scatter('L', 4, 20, 28, 2, 8);
      scatter('b', 3, 20, 28, 2, 8);
      // The woods across the road, and the office
      m.building(22, 17, 6, 4);
      m.set(24, 17, '+');
      inside(23, 18, 4, 2, 'S', 1);
      scatter('T', 12, 1, 28, 16, 21);
      scatter('c', 1, 3, 25, 12, 14);
      break;
    }
    case 'crash': {
      // A crashed army helicopter in the woods: the hull split open, ammo cases thrown clear
      m.building(10, 3, 10, 5);
      m.set(int(12, 17), 7, '/');
      m.set(19, int(4, 6), '/');
      inside(11, 4, 8, 3, 'L', 3);
      scatter('L', 3, 3, 27, 2, 9);
      scatter('T', 10, 2, 28, 1, 9);
      scatter('T', 6, 2, 28, 16, 21);
      break;
    }
    case 'checkpoint': {
      // The army checkpoint on the north road: a guard post, a supply tent, trucks across the road
      m.building(4, 3, 8, 6);
      m.set(int(6, 9), 8, '+');
      inside(5, 4, 6, 4, 'L', 3);
      m.building(17, 2, 10, 7);
      m.set(int(19, 24), 8, '+');
      inside(18, 3, 8, 5, 'L', 3);
      for (let k = 0; k < 3; k++) m.set(int(14, 27), int(12, 14), 'c');
      for (let k = 0; k < 4; k++) m.set(int(3, 27), int(17, 21), 'c');
      break;
    }
    case 'dam': {
      // The dam: the keeper's control house and the turbine hall on top of the wall
      m.building(3, 2, 9, 7);
      m.wallV(7, 3, 7, int(4, 6));
      m.set(int(4, 6), 8, '+');
      inside(4, 3, 3, 5, 'L', 2);
      inside(8, 3, 3, 5, 'S', 2);
      m.building(16, 3, 9, 6);
      m.set(int(18, 22), 8, '+');
      inside(17, 4, 7, 4, 'L', 3);
      scatter('T', 5, 2, 28, 16, 21);
      break;
    }
    case 'clinic': {
      // The sleep clinic: a long low building of bedrooms and offices, the files in the front
      m.building(3, 1, 24, 9);
      m.wallV(10, 2, 8, int(3, 7));
      m.wallV(18, 2, 8, int(3, 7));
      m.wallH(5, 11, 17, int(12, 16));
      m.set(int(5, 8), 9, '+');
      m.set(int(20, 25), 9, '+');
      inside(4, 2, 6, 7, 'S', 3);
      inside(11, 2, 7, 3, 'L', 2);
      inside(11, 6, 7, 3, 'S', 2);
      inside(19, 2, 7, 7, 'L', 3);
      for (let k = 0; k < 3; k++) m.set(int(3, 27), int(17, 21), 'c');
      break;
    }
    case 'quarry': {
      // The quarry: the blasting shed and the crew's hut up top, trucks, and the Pit below
      m.building(3, 2, 8, 6);
      m.set(int(4, 9), 7, '+');
      inside(4, 3, 6, 3, 'S', 3);
      m.building(14, 2, 7, 6);
      m.set(int(15, 19), 7, '+');
      inside(15, 3, 5, 3, 'L', 2);
      for (let k = 0; k < 3; k++) m.set(int(22, 27), int(2, 8), 'c');
      // the Pit: a fenced ring round a bare floor
      m.fill(8, 16, 12, 5, 'f');
      m.fill(9, 17, 10, 3, ',');
      m.set(int(10, 17), 16, ',');
      scatter('b', 4, 2, 28, 16, 21);
      break;
    }
    case 'mast': {
      // The radio station: the transmitter house, and the fenced foot of the mast
      m.building(5, 2, 11, 7);
      m.wallV(11, 3, 7, int(4, 6));
      m.set(int(6, 10), 8, '+');
      inside(6, 3, 5, 5, 'S', 2);
      inside(12, 3, 3, 5, 'L', 2);
      m.fill(19, 2, 6, 6, 'f');
      m.fill(20, 3, 4, 4, '"');
      m.set(21, 4, 'b');
      m.set(22, 7, '"');
      scatter('T', 8, 2, 28, 16, 21);
      break;
    }
    case 'gasstation': {
      m.building(9, 2, 12, 6);
      m.wallV(16, 3, 6, int(4, 5)); // shop | back room
      m.set([12, 15][int(0, 1)], 7, '+');
      shelfRows(10, 3, 6, [1, 3], 3);
      inside(17, 3, 3, 4, 'L', 2);
      for (const x of [10, 14, 18]) m.set(x, 9, 'b'); // the pumps
      for (let k = 0; k < 5; k++) m.set(int(3, 27), int(17, 21), 'c');
      m.set(int(3, 25), int(12, 14), chance(0.5) ? 'a' : 'c');
      break;
    }
  }

  // Shamblers: some inside, most outside, none near the way in
  const n = UNDEAD_BY_DANGER[Math.max(1, Math.min(3, danger))];
  const indoors = Math.round(n * 0.4);
  for (let k = 0, tries = 0; k < n && tries < 4000; tries++) {
    const x = int(6, MW - 1);
    const y = int(0, MH - 1);
    const t = m.get(x, y);
    const wantIn = k < indoors;
    if (wantIn && t === '_') { m.set(x, y, 'Z'); k++; }
    else if (!wantIn && (t === '"' || t === ',' || t === '.')) { m.set(x, y, 'z'); k++; }
  }
  return m.rows();
}
