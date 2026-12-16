// Draws the city map of Kestrel Falls: the river, the roads, your base, the zones and any
// trip on the road. Drawn small in pixels, then scaled up whole, with the labels on top.
// The map is bigger than the screen (step 17a): drag to move round it, pinch or wheel to zoom.

import { canvasOf, seeded } from './art';
import { plantOn } from './plant';
import { type Group, flagPixels } from './group';
import { CITY, HOMES, QUARRY, RADIO_STATION, SITE_POS, cityZone, zonesFor } from './city';
import { USES } from './uses';
import { FACTIONS, FACTION_IDS, MOOD_COLOR, factionAt, moodOf, nameIn } from './factions';
import { SITES } from './data';
import { GameState, trips } from './state';
import { stashAt } from './talk';
import { drawIcon } from './icons';
import { leadAt } from './leads';
import { hordeKnown, radioOn, targetPos } from './hordes';
import { BLOWN, CROSSINGS, DAM, LAKE, MAP_X0, MAP_X1, MAP_Y0, MAP_Y1, RIVER, TOWN_SOUTH, crossing, northBank, riverYAt } from './geo';
import { bridgeShut, crossingOpen, hordeStep, riverHigh } from './river';
import type { Camera } from './view';
import { drawMapLife, drawSeasonAndNight } from './render-maplife';
import { GROUND, type Painter, curbs, farms, harlan, landmarks, placed, shade, streets, town, wrecks } from './render-landmarks';
import { BACK_ROAD, CLINIC_ROAD, COUNTRY_ROADS, HARLAN, LAKE_PARTS, RAIL, SIDE_STREETS, TH, TW, cutOff, districts, landOf } from './territory';
import { FOG_H, FOG_W, known, placeKnown, seenAgo, shown } from './fog';

const CELL = 16; // art pixels per map cell
const MW = (MAP_X1 - MAP_X0) * CELL;
const MH = (MAP_Y1 - MAP_Y0) * CELL;
/** Art pixel of a map cell position. */
const AX = (cx: number) => (cx - MAP_X0) * CELL;
const AY = (cy: number) => (cy - MAP_Y0) * CELL;

/** The map's place on screen: art pixel (0,0) is at (x,y), each art pixel is k screen pixels. */
export interface CityFit { x: number; y: number; k: number }

/** The part of the screen the map shows in: between the bars at the top and the bottom. */
export interface MapArea { W: number; H: number; top: number; bottom: number; right?: number } // right: a panel open down the side (landscape)

const areaH = (a: MapArea) => Math.max(50, a.H - a.top - a.bottom);
const areaW = (a: MapArea) => Math.max(50, a.W - (a.right ?? 0));

/** The camera looks at art pixel (cam.x, cam.y), in the middle of the area, at cam.zoom screen pixels per art pixel. */
export function cityFit(cam: Camera, a: MapArea): CityFit {
  const k = cam.zoom;
  return { k, x: areaW(a) / 2 - cam.x * k, y: a.top + areaH(a) / 2 - cam.y * k };
}

/** Zoomed right out, the whole map fits; zoomed in, a few blocks fill the screen. */
export function cityZoomRange(a: MapArea): { min: number; max: number } {
  const min = Math.max(0.5, Math.min(a.W / MW, areaH(a) / MH)); // the whole width: a panel opening doesn't zoom you in
  return { min, max: Math.max(min * 6, 12) }; // close enough to see the cars in a car park
}

/** Keeps the zoom in range and the map on screen. */
export function clampCity(cam: Camera, a: MapArea): void {
  const z = cityZoomRange(a);
  cam.zoom = Math.max(z.min, Math.min(z.max, cam.zoom));
  const hw = areaW(a) / 2 / cam.zoom;
  const hh = areaH(a) / 2 / cam.zoom;
  cam.x = MW <= 2 * hw ? MW / 2 : Math.max(hw, Math.min(MW - hw, cam.x));
  cam.y = MH <= 2 * hh ? MH / 2 : Math.max(hh, Math.min(MH - hh, cam.y));
}

/** The first view: the town, as big as the old map was, with the north just off the top. */
export function homeCity(cam: Camera, a: MapArea): void {
  cam.zoom = Math.max(1, Math.min(areaW(a) / (12 * CELL), areaH(a) / (12 * CELL)));
  cam.x = AX(6);
  cam.y = AY(6.2);
  clampCity(cam, a);
}

/** Screen position to art pixel. */
export const cityToWorld = (fit: CityFit, sx: number, sy: number) => ({ x: (sx - fit.x) / fit.k, y: (sy - fit.y) / fit.k });

let base: { key: string; c: HTMLCanvasElement } | null = null;

/** The parts that never change: ground, hills, woods, the river and its crossings, roads, buildings. */
function baseMap(s: GameState): HTMLCanvasElement {
  const key = `${s.site}:${s.seed}`;
  if (base?.key === key) return base.c;
  const [c, x] = canvasOf(MW, MH);
  const rnd = seeded(s.seed ^ 0x51f3);
  const px = (a: number, b: number, w: number, h: number, col: string) => {
    x.fillStyle = col;
    x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h));
  };
  // What is on the ground at every pixel, so houses and places are never built across a road
  const ground = new Uint8Array(MW * MH);
  const mark = (a: number, b: number, w: number, h: number, v: number) => {
    const x0 = Math.max(0, Math.round(a));
    const y0 = Math.max(0, Math.round(b));
    const x1 = Math.min(MW, Math.round(a) + Math.round(w));
    const y1 = Math.min(MH, Math.round(b) + Math.round(h));
    for (let j = y0; j < y1; j++) ground.fill(v, j * MW + x0, j * MW + Math.max(x0, x1));
  };
  const at = (ax: number, ay: number) => {
    const i = Math.round(ax);
    const j = Math.round(ay);
    return i < 0 || j < 0 || i >= MW || j >= MH ? GROUND.water : ground[j * MW + i];
  };
  const free = (a: number, b: number, w: number, h: number) => {
    const x0 = Math.round(a);
    const y0 = Math.round(b);
    const x1 = x0 + Math.round(w);
    const y1 = y0 + Math.round(h);
    if (x0 < 0 || y0 < 0 || x1 > MW || y1 > MH) return false;
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) if (ground[j * MW + i]) return false;
    return true;
  };
  /** A filled ellipse, in map cells. */
  const disc = (cx: number, cy: number, rx: number, ry: number, col: string, v = 0) => {
    x.fillStyle = col;
    const r = rx * CELL;
    const q = ry * CELL;
    for (let dy = -Math.ceil(q); dy <= q; dy++) {
      const w = r * Math.sqrt(Math.max(0, 1 - (dy / q) ** 2));
      x.fillRect(Math.round(AX(cx) - w), Math.round(AY(cy) + dy), Math.round(2 * w), 1);
      if (v) mark(AX(cx) - w, AY(cy) + dy, 2 * w, 1, v);
    }
  };
  /** A line of width w art pixels along points in map cells, with a callback for every step. */
  const line = (pts: { x: number; y: number }[], w: number, col: string, each?: ((ax: number, ay: number, i: number) => void) | null, v = 0) => {
    let n = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const len = Math.hypot(AX(b.x) - AX(a.x), AY(b.y) - AY(a.y));
      for (let d = 0; d <= len; d += 0.5) {
        const ax = AX(a.x) + ((AX(b.x) - AX(a.x)) * d) / len;
        const ay = AY(a.y) + ((AY(b.y) - AY(a.y)) * d) / len;
        px(ax - w / 2, ay - w / 2, w, w, col);
        if (v) mark(ax - w / 2, ay - w / 2, w, w, v);
        if (each) each(ax, ay, n++);
      }
    }
  };
  const near = (cx: number, cy: number, p: { x: number; y: number }, r: number) => Math.hypot(cx - p.x, cy - p.y) < r;
  const paint: Painter = { px, AX, AY, rnd, mark, free, at };

  // Ground
  px(0, 0, MW, MH, '#2b2f27');
  const area = (MW * MH) / (256 * 320); // the country made the map this many times the old town's size
  for (let i = 0; i < 2400 * area; i++) px(rnd() * MW, rnd() * MH, 1, 1, rnd() < 0.5 ? '#262a22' : '#30352b');
  for (let i = 0; i < 500 * area; i++) px(rnd() * MW, rnd() * MH, 2, 1, rnd() < 0.5 ? '#2f3a28' : '#363426'); // scrub and bare earth
  // The country (14.16b): fields in the west, the south and round Harlan, each its own crop gone
  // wild, ploughed one way or the other, with hedges round them
  const CROPS = ['#3a3822', '#33361f', '#3e3a24', '#2f3620', '#41391f', '#363a24', '#3a3420'];
  const farmland = (cx: number, cy: number) =>
    (cx < 0.6 && cy > 3.9) || (cy > TOWN_SOUTH + 0.2 && cx < 21.8) || (cx > 13.8 && cy > 4.2 && !(cx > HARLAN.x0 - 0.3 && cx < HARLAN.x1 + 0.3 && cy < HARLAN.y1 + 0.3));
  for (let gy = 3.9; gy < MAP_Y1; gy += 1.6) {
    for (let gx = MAP_X0; gx < MAP_X1; gx += 2.2) {
      const fx = gx + rnd() * 0.3;
      const fy = gy + rnd() * 0.2;
      const fw = 1.6 + rnd() * 0.5;
      const fh = 1.15 + rnd() * 0.35;
      if (!farmland(fx + fw / 2, fy + fh / 2) || rnd() < 0.12) continue; // a few left as rough grass
      const col = CROPS[Math.floor(rnd() * CROPS.length)];
      const alt = shade(col, 0.88);
      const a = AX(fx), b = AY(fy), w = fw * CELL, h = fh * CELL;
      if (rnd() < 0.5) for (let y = 0; y < h; y += 3) px(a, b + y, w, 2, y % 6 ? col : alt);
      else for (let x = 0; x < w; x += 3) px(a + x, b, 2, h, x % 6 ? col : alt);
      // The hedge round it
      px(a - 1, b - 1, w + 2, 1, '#1e2a1a');
      px(a - 1, b - 1, 1, h + 2, '#1e2a1a');
      for (let i = 0; i < w; i += 6 + Math.floor(rnd() * 4)) px(a + i, b - 2, 2, 2, '#243020');
    }
  }
  // Fields: west of town, and the north fields round Hollins Farm
  for (let y = AY(4.5); y < AY(TOWN_SOUTH); y += 4) px(AX(-2), y, AX(2.6) - AX(-2), 2, (y / 4) % 2 ? '#3a3822' : '#33361f');
  for (let y = AY(-2.7); y < AY(0.1); y += 4) px(AX(6.8), y, 3.6 * CELL, 2, (y / 4) % 2 ? '#3a3822' : '#33361f');
  // Patches of different crops, gone wild, with hedgerows between them
  for (const [x0, y0, w, h, col] of [[0, 5.6, 1.2, 1.8, '#3e3a24'], [0.9, 9.6, 1.6, 1.5, '#2f3620'], [7.6, -2.7, 1.4, 1.3, '#41391f']] as const) px(AX(x0), AY(y0), w * CELL, h * CELL, col);
  const hedge = (pts: { x: number; y: number }[]) => line(pts, 1, '#1e2a1a', (ax, ay, i) => { if (i % 7 === 0) px(ax - 1, ay - 1, 2, 2, '#243020'); });
  hedge([{ x: -2, y: 6.6 }, { x: 2.5, y: 6.6 }]);
  hedge([{ x: -2, y: 9.4 }, { x: 2.5, y: 9.4 }]);
  hedge([{ x: 0.5, y: 4.5 }, { x: 0.5, y: 11.0 }]);
  hedge([{ x: 8.6, y: -2.7 }, { x: 8.6, y: 0.1 }]);
  hedge([{ x: 6.8, y: -1.4 }, { x: 10.4, y: -1.4 }]);
  // Industrial concrete in the east, out past the highway
  px(AX(9.3), AY(8.6), AX(14) - AX(9.3), AY(TOWN_SOUTH) - AY(8.6), '#34352f');
  // Hills in the north: soft rings, the highest round the radio mast, and the lookout's hill
  const HILLS = [
    { x: 6.9, y: -5.9, r: 2.6 }, { x: 10.2, y: -6.2, r: 1.7 }, { x: 4.0, y: -5.9, r: 1.6 }, { x: 13.0, y: -1.0, r: 1.4 },
    { x: 2.8, y: -9.4, r: 2.8 }, { x: -6.0, y: -8.6, r: 2.2 }, { x: 15.4, y: -5.2, r: 1.8 }, { x: 19.8, y: -8.2, r: 2.4 }, { x: -8.4, y: -4.0, r: 1.5 },
  ];
  for (const h of HILLS) {
    const rings = ['#2e3328', '#333a2b', '#383f2e', '#3d4431'];
    rings.forEach((col, i) => disc(h.x, h.y, h.r * (1 - i * 0.22), h.r * 0.75 * (1 - i * 0.22), col));
  }
  // The quarry: a pit cut in terraces
  ['#5a5248', '#4c463e', '#3e3a34', '#2e2b27'].forEach((col, i) => disc(QUARRY.x, QUARRY.y, 1.15 - i * 0.26, 0.9 - i * 0.2, col, GROUND.water));
  for (let i = 0; i < 30; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 0.4 + rnd() * 0.7;
    px(AX(QUARRY.x + Math.cos(a) * r), AY(QUARRY.y + Math.sin(a) * r * 0.78), 2, 1, '#6e665a');
  }
  // Woods: the north bank, and up the far side of the river past the bend
  const woods: { x: number; y: number; big: boolean }[] = [];
  for (let i = 0; i < 900 * 2.9; i++) {
    const cx = MAP_X0 + rnd() * (MAP_X1 - MAP_X0);
    const cy = MAP_Y0 + rnd() * (3.6 - MAP_Y0);
    if (!northBank({ x: cx, y: cy }) && !(cx < 0.4 && cy < 2.8)) continue;
    if (cy > riverYAt(cx) - 0.35 && cx > 1.5) continue;
    if (near(cx, cy, QUARRY, 1.4) || near(cx, cy, RADIO_STATION, 0.9) || near(cx, cy, LAKE, 1.6)) continue;
    if (cx > 6.7 && cx < 10.5 && cy > -2.8 && cy < 0.2) continue; // the north fields
    if (cx > 17.4 && cx < 21.4 && cy > -2.4 && cy < 0.9) continue; // the orchard's rows
    if (Math.abs(cx - 11.05) < 0.3) continue; // the highway
    woods.push({ x: AX(cx), y: AY(cy), big: rnd() < 0.25 });
  }
  // Woodlots out in the farm country, and trees along the streams between the fields
  for (let i = 0; i < 26; i++) {
    const c = { x: MAP_X0 + rnd() * (MAP_X1 - MAP_X0), y: 4 + rnd() * (MAP_Y1 - 4) };
    if (c.x > -2.5 && c.x < 14.3 && c.y < TOWN_SOUTH + 0.4) continue; // not in town
    if (c.x > HARLAN.x0 - 0.5 && c.x < HARLAN.x1 + 0.5 && c.y < HARLAN.y1 + 0.5) continue;
    const r = 0.5 + rnd() * 0.9;
    for (let j = 0; j < r * r * 40; j++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * r;
      woods.push({ x: AX(c.x + Math.cos(a) * d * 1.3), y: AY(c.y + Math.sin(a) * d * 0.8), big: rnd() < 0.3 });
    }
  }
  // Shadows first, so no tree's shadow falls on another's crown
  for (const t of woods) px(t.x + 1, t.y + 1, t.big ? 4 : 3, t.big ? 4 : 3, 'rgba(8,10,6,0.5)');
  for (const t of woods) {
    const r = t.big ? 4 : 3;
    const dark = rnd() < 0.5;
    px(t.x, t.y, r, r, dark ? '#1e2a1c' : '#243020');
    px(t.x, t.y, r - 1, 1, dark ? '#2a3826' : '#32422a');
    px(t.x + r - 1, t.y + r - 1, 1, 1, '#141c10');
  }
  // Roads: a main street east-west, side streets, the highway north-south on the east side
  const road = '#4a4a44';
  const roadLine = '#6a6858';
  curbs(paint); // pavements in town, under the roads (render-landmarks.ts)
  const roadBox = (a: number, b: number, w: number, h: number, col = road) => {
    px(a, b, w, h, col);
    mark(a, b, w, h, GROUND.road);
  };
  roadBox(0, AY(7.5), MW, 4);
  for (let a = 0; a < MW; a += 8) px(a, AY(7.5) + 2, 4, 1, roadLine);
  roadBox(0, AY(11.1), MW, 3);
  for (const rx of SIDE_STREETS) roadBox(AX(rx), AY(riverYAt(rx) + 0.45), 3, AY(TOWN_SOUTH) - AY(riverYAt(rx) + 0.45));
  streets(paint);
  roadBox(AX(11.0), 0, 5, MH, '#504e46'); // the highway
  for (let b = 0; b < MH; b += 8) px(AX(11.0) + 2, b, 1, 4, '#8a7a50');
  // The back road north, up past the sawmill to the mast; tracks to the quarry, the cabins and the farm
  line(BACK_ROAD, 3, road, null, GROUND.road);
  line([{ x: 2.9, y: 0.6 }, { x: 2.0, y: -1.3 }], 2, '#46443c', null, GROUND.road);
  line([{ x: 1.8, y: -3.2 }, { x: 1.5, y: -4.6 }], 2, '#46443c', null, GROUND.road);
  line([{ x: 11.0, y: -1.2 }, { x: 9.3, y: -1.2 }], 2, '#46443c', null, GROUND.road);
  line(CLINIC_ROAD, 2, '#46443c', null, GROUND.road); // to the clinic
  for (const r of COUNTRY_ROADS) line(r.pts, r.w, r.w > 2 ? road : '#46443c', null, GROUND.road); // the country lanes (14.16b)
  // The railway: up from the south, over the river, and round to the quarry it was built for
  line(RAIL, 2, '#36322c', (ax, ay, i) => {
    mark(ax - 2, ay - 2, 4, 4, GROUND.water); // nothing is built on the line
    if (i % 8 === 0) px(ax - 2, ay - 0.5, 4, 1, '#4e463a');
  });
  // The river, the lake above the dam, then the ways across
  line(RIVER, 1, '#3a3a2e', (ax, ay) => {
    const w = (ay / CELL + MAP_Y0 < 3 ? 7 : 10) + 3; // the banks: mud and reeds
    px(ax - w / 2, ay - w / 2, w, w, '#38382c');
    mark(ax - w / 2, ay - w / 2, w, w, GROUND.water);
  });
  line(RIVER, 1, '#28393f', (ax, ay, i) => {
    const cy = ay / CELL + MAP_Y0;
    const w = cy < 3 ? 7 : 10;
    if (i % 5 === 0) px(ax - w / 2 - 2 + ((i * 7) % (w + 3)), ay - w / 2 - 1, 1, 1, '#4a5232'); // reeds
    px(ax - w / 2, ay - w / 2, w, w, '#28393f');
    if (i % 13 === 0) px(ax + ((i * 3) % 5) - 2, ay + ((i * 7) % 5) - 2, 1, 1, '#3e555c');
  });
  for (const [dx, dy, r] of LAKE_PARTS) disc(LAKE.x + dx, LAKE.y + dy, r, r * 0.8, '#28393f', GROUND.water);
  for (let i = 0; i < 24; i++) px(AX(LAKE.x - 1 + rnd() * 2), AY(LAKE.y - 1.2 + rnd() * 1.6), 2, 1, '#3e555c');
  px(AX(DAM.x - 0.75), AY(DAM.y) - 2, 1.5 * CELL, 4, '#8a8678'); // the dam wall
  mark(AX(DAM.x - 0.75) - 2, AY(DAM.y) - 4, 1.5 * CELL + 4, 14, GROUND.water);
  px(AX(DAM.x - 0.75), AY(DAM.y) + 2, 1.5 * CELL, 1, '#5a5850');
  for (let i = 0; i < 8; i++) px(AX(DAM.x - 0.4 + rnd() * 0.8), AY(DAM.y) + 3 + rnd() * 6, 1, 1, '#c8d8d4'); // spill
  // The highway bridge, still standing
  {
    const bx = AX(11.0) - 1;
    const ry = AY(riverYAt(11.0));
    px(bx - 1, ry - 7, 9, 14, '#5a564c');
    px(bx, ry - 7, 7, 14, '#6a665a');
    mark(bx - 1, ry - 7, 9, 14, GROUND.road);
  }
  // The bridges the Tollmen blew: a stump on each bank, rubble in the water
  for (const b of BLOWN) {
    const bx = AX(b.x) - 1;
    const ry = AY(b.y);
    px(bx - 1, ry - 7, 7, 3, '#5a564c');
    px(bx - 1, ry + 5, 7, 3, '#5a564c');
    for (let i = 0; i < 5; i++) px(bx + rnd() * 5, ry - 3 + rnd() * 6, 2, 1, '#4a463e');
  }
  // Harlan's bridge: a plain road bridge, still standing, with their barricade on the south end
  {
    const bx = AX(18.65) - 3;
    const ry = AY(riverYAt(18.65));
    px(bx - 1, ry - 7, 7, 14, '#5a564c');
    px(bx, ry - 7, 5, 14, '#6a665a');
    mark(bx - 1, ry - 7, 7, 14, GROUND.road);
    px(bx - 1, ry + 6, 7, 2, '#5a4632'); // the barricade: pallets and a car door
  }
  // The rail bridge: twisted girders, one way left over them on foot
  {
    const bx = AX(7.3);
    const ry = AY(riverYAt(7.3));
    for (let dy = -7; dy <= 7; dy++) {
      const bend = dy > -2 && dy < 3 ? 2 : 0;
      px(bx - 2 + bend + Math.round(Math.sin(dy * 0.9)), ry + dy, 1, 1, '#7a6a52');
      px(bx + 2 + bend, ry + dy, 1, 1, '#6a5a48');
      if (dy % 3 === 0) px(bx - 2 + bend, ry + dy, 4, 1, '#5a4c3c');
    }
  }
  // The weir: a low concrete lip across the river, white water below it
  {
    const bx = AX(4.9);
    const ry = AY(riverYAt(4.9));
    for (let i = -5; i <= 5; i++) px(bx + i * 0.5 - 1, ry + i, 2, 1, '#8a9a98');
    for (let i = 0; i < 10; i++) px(bx + 1 + rnd() * 3, ry - 5 + rnd() * 10, 1, 1, '#c8d8d4');
  }
  // The wreck in the woods (step 17c), before the places look for their plots
  mark(AX(9.0) - 1, AY(-4.2) - 3, 16, 12, GROUND.built);
  // The places drawn as themselves, each on a clear plot by its spot; then the town round them
  landmarks(paint);
  town(paint);
  harlan(paint);
  farms(paint);
  // Warehouses in the east, barns in the west: only on open ground
  for (let i = 0, n = 0; i < 60 && n < 9; i++) {
    const wx = AX(9.5) + rnd() * 1.4 * CELL;
    const wy = AY(8.4) + rnd() * 3.6 * CELL;
    if (!free(wx - 1, wy - 1, 12, 8)) continue;
    px(wx + 1, wy + 1, 9, 5, 'rgba(8,10,6,0.55)');
    px(wx, wy, 9, 5, '#45463e');
    px(wx, wy, 9, 1, '#56574e');
    mark(wx, wy, 10, 6, GROUND.built);
    n++;
  }
  for (let i = 0, n = 0; i < 40 && n < 4; i++) {
    const bx = AX(0.4) + rnd() * 1.8 * CELL;
    const by = AY(5) + rnd() * 6 * CELL;
    if (!free(bx - 1, by - 1, 8, 7)) continue;
    px(bx + 1, by + 1, 5, 4, 'rgba(8,10,6,0.55)');
    px(bx, by, 5, 4, '#4a2e26');
    px(bx, by, 5, 1, '#5e3a30');
    mark(bx, by, 6, 5, GROUND.built);
    n++;
  }
  // The checkpoint across the highway (step 17c): meant to block it
  px(AX(10.6), AY(-6.35), 0.8 * CELL, 2, '#8a8678');
  for (let i = 0; i < 3; i++) px(AX(10.5) + i * 5, AY(-6.15), 4, 3, '#4a5038');
  px(AX(9.1), AY(-4.0), 7, 3, '#4a5038');
  px(AX(9.1) + 6, AY(-4.0) - 2, 1, 6, '#3a3e2c'); // a rotor blade, snapped
  for (let i = 0; i < 6; i++) px(AX(9.0) + rnd() * 12, AY(-4.2) + rnd() * 8, 1, 1, '#2a2620'); // scorch
  wrecks(paint);
  base = { key, c };
  return c;
}

let fogC: { key: string; c: HTMLCanvasElement } | null = null;

/** The fog as a tiny picture, one pixel per fog square, drawn stretched over the map so it blurs. */
function fogMap(fog: string): HTMLCanvasElement {
  if (fogC?.key === fog) return fogC.c;
  const [c, x] = canvasOf(FOG_W, FOG_H);
  for (let i = 0; i < fog.length; i++) {
    if (fog[i] === '1') continue;
    const gx = i % FOG_W;
    const gy = Math.floor(i / FOG_W);
    // Faint hatching in the dark, like an unfinished map
    x.fillStyle = (gx + gy) % 3 ? 'rgba(14,15,12,0.94)' : 'rgba(22,22,18,0.92)';
    x.fillRect(gx, gy, 1, 1);
  }
  fogC = { key: fog, c };
  return c;
}

const DANGER_COL = ['#888', '#d8c060', '#e0903a', '#e0503a'];

let landPic: { key: string; c: HTMLCanvasElement } | null = null;

/** The land: each district tinted in the colour of whoever holds it, with a line round each patch of
 *  land one holder has. Yours always shows (a patch cut off from your base is hatched); a faction's
 *  shows only where you know the place, as you last saw it. */
function territoryMap(s: GameState): HTMLCanvasElement {
  const { held, linked } = landOf(s);
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const look = CITY.map((z, i): { key: string; rgb: number[]; cut: boolean } | null => {
    const h = held[i];
    if (h === 'you') return { key: linked.has(i) ? 'you' : 'cut', rgb: [122, 194, 90], cut: !linked.has(i) };
    if (!placeKnown(s, z)) return null;
    const f = h && FACTIONS[h].home === z.id ? h : (shown(s, z).holder as keyof typeof FACTIONS | null);
    if (!f) return null;
    const met = s.factions[f]?.met;
    return { key: met ? f : 'unknown', rgb: met ? rgb(FACTIONS[f].color) : [200, 196, 180], cut: false };
  });
  const key = look.map((l) => l?.key ?? '').join(',');
  if (landPic?.key === key) return landPic.c;
  const [c, x] = landPic ? [landPic.c, landPic.c.getContext('2d')!] as const : canvasOf(TW, TH);
  const img = x.createImageData(TW, TH);
  const { of } = districts();
  const keyAt = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= TW || j >= TH) return '';
    const d = of[j * TW + i];
    return d >= 0 ? look[d]?.key ?? '' : '';
  };
  for (let j = 0; j < TH; j++) {
    for (let i = 0; i < TW; i++) {
      const d = of[j * TW + i];
      const l = d >= 0 ? look[d] : null;
      if (!l) continue;
      const edge = keyAt(i - 1, j) !== l.key || keyAt(i + 1, j) !== l.key || keyAt(i, j - 1) !== l.key || keyAt(i, j + 1) !== l.key;
      const a = edge ? (l.cut ? 0.55 : 0.85) : l.cut ? ((i + j) % 5 === 0 ? 0.32 : 0.06) : 0.2;
      const o = (j * TW + i) * 4;
      img.data[o] = l.rgb[0];
      img.data[o + 1] = l.rgb[1];
      img.data[o + 2] = l.rgb[2];
      img.data[o + 3] = Math.round(a * 255);
    }
  }
  x.putImageData(img, 0, 0);
  landPic = { key, c };
  return c;
}

/** How far above a place its marker stands, in art pixels. */
const PIN = 11;

/** The stem from a marker down to the place, and a dot where it stands. */
function pin(ctx: CanvasRenderingContext2D, x: number, y: number, gy: number, size: number, k: number): void {
  const w = Math.max(1, k * 0.8);
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(x - w / 2 - 0.5, y + size / 2, w + 1, gy - y - size / 2);
  ctx.fillStyle = '#d8d0b8';
  ctx.fillRect(x - w / 2, y + size / 2, w, gy - y - size / 2 - k);
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fillRect(x - 1.5 * k, gy - 1.5 * k, 3 * k, 3 * k);
  ctx.fillStyle = '#d8d0b8';
  ctx.fillRect(x - k, gy - k, 2 * k, 2 * k);
}

/** Draws the whole map. `selected` is the zone whose panel is open. */
export function drawCity(ctx: CanvasRenderingContext2D, W: number, H: number, s: GameState, fit: CityFit, time: number, selected: string | null): void {
  const dpr = ctx.canvas.width / W;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#141612';
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(baseMap(s), fit.x, fit.y, MW * fit.k, MH * fit.k);
  drawSeasonAndNight(ctx, s, fit, MW, MH, time); // the land through the year, the river, scars, the dark (step 17d)
  if (s.fog) {
    // The fog: what you haven't seen yet is dark, with soft edges where it meets what you have
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(fogMap(s.fog), fit.x, fit.y, MW * fit.k, MH * fit.k);
    ctx.imageSmoothingEnabled = false;
  }
  // The land: whose district is whose, over the fog, since you know what you hold (territory.ts)
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(territoryMap(s), fit.x, fit.y, MW * fit.k, MH * fit.k);
  const sx = (cx: number) => fit.x + AX(cx) * fit.k;
  const sy = (cy: number) => fit.y + AY(cy) * fit.k;
  /** Where a place is drawn on the screen: its spot, shifted onto its plot. */
  const spot = (z: { id: string; x: number; y: number }) => {
    const o = placed.get(z.id);
    return { x: sx(z.x) + (o?.dx ?? 0) * fit.k, y: sy(z.y) + (o?.dy ?? 0) * fit.k };
  };
  const k = fit.k;

  // Mood: darker at the edges
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const label = (text: string, x: number, y: number, size: number, color: string) => {
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  };
  const fontBig = Math.max(11, Math.min(14, k * 4.2));
  const fontSmall = fontBig - 2;
  /** Names of places wait until every marker is drawn. */
  const later: (() => void)[] = [];
  const placeLabel = (...a: Parameters<typeof label>) => later.push(() => label(...a));
  // Zoomed out, the places crowd together: first the status lines go, then the names
  const names = k >= 1.3;
  const statuses = k >= 1.8;

  // Places in the north you can see but can't reach yet, and the ways over the river
  if (names) {
    if (known(s, DAM)) label('Dam', sx(DAM.x), sy(DAM.y) + 0.3 * CELL * k, fontSmall, '#9a968a');
  }
  if (k >= 2.4) {
    for (const c of CROSSINGS) {
      if (c.id === 'highway' || !known(s, c)) continue; // the Tollmen's home is drawn on it
      const open = crossingOpen(s, c, 'us');
      const what = c.id === 'girders' ? 'Rail bridge girders' : 'Weir';
      label(`${what} · on foot`, sx(c.x), sy(c.y) + 0.55 * CELL * k, fontSmall - 1, '#a8b8b4');
      if (!open) label('river high', sx(c.x), sy(c.y) + 0.55 * CELL * k + fontSmall, fontSmall - 1, '#e0903a');
    }
    for (const b of BLOWN) if (known(s, b)) label('blown', sx(b.x), sy(b.y) + 0.55 * CELL * k, fontSmall - 1, '#7a786c');
    if (bridgeShut(s) && known(s, crossing('highway')!)) {
      // The Tollmen have shut their bridge to you: a red bar across it
      const hb = crossing('highway')!;
      ctx.fillStyle = '#e0503a';
      ctx.fillRect(sx(hb.x) - 6 * k, sy(hb.y) - 0.6 * CELL * k, 12 * k, Math.max(2, k));
    }
  } else if (riverHigh(s) && names && known(s, crossing('weir')!)) {
    const w = crossing('weir')!;
    label('river high', sx(w.x), sy(w.y) + 0.4 * CELL * k, fontSmall - 1, '#e0903a');
  }

  // The radio station, far to the north, with its blinking light
  const rx = sx(RADIO_STATION.x);
  const ry = sy(RADIO_STATION.y);
  ctx.fillStyle = '#5a5a54';
  ctx.fillRect(rx - k, ry - 10 * k, 2 * k, 12 * k);
  ctx.fillRect(rx - 4 * k, ry + 2 * k, 8 * k, 4 * k);
  if (Math.floor(time * 1.5) % 2) {
    ctx.fillStyle = '#ff4a3a';
    ctx.fillRect(rx - k, ry - 11 * k, 2 * k, 2 * k);
  }

  if (s.wildfire > 0) drawWildfire(ctx, fit, time);
  drawMapLife(ctx, s, fit, time); // smoke, lights, patrols, birds, barricades (step 17d)

  // Zones
  for (const z of zonesFor(s.site)) {
    const r = s.city[z.id];
    if (!r || !placeKnown(s, z)) continue;
    const v = shown(s, z); // as it is if it's in sight, as you last saw it if not
    const { x, y: gy } = spot(z); // the place itself, drawn on the map
    const size = (z.small ? 7 : 9) * k; // the small places (14.16c) a size down
    const y = gy - PIN * k; // its marker, on a pin above it so the place shows
    const ly = gy + 9 * k; // its name, under the place
    if (selected === z.id) {
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, gy, 14 * k, 0, Math.PI * 2);
      ctx.stroke();
    }
    pin(ctx, x, y, gy, size, k);
    const holder = v.holder ? FACTIONS[v.holder as keyof typeof FACTIONS] : null;
    const met = holder ? s.factions[holder.id].met : false;
    const color = holder ? (met ? holder.color : '#c8c4b4') : r.claimed ? '#7ac25a' : v.undead === 0 ? '#a8d890' : r.scouted ? DANGER_COL[z.danger] : '#9a988c';
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(x - size / 2 - k, y - size / 2 - k, size + 2 * k, size + 2 * k);
    ctx.fillStyle = r.claimed ? '#2e4a26' : '#2a2824';
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
    ctx.fillStyle = color;
    ctx.fillRect(x - size / 2, y - size / 2, size, k);
    ctx.font = `${Math.round(size * 0.62)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (holder) ctx.fillStyle = color;
    const use = r.claimed && r.use ? USES[r.use].icon : null; // what you made it into (uses.ts)
    const mark = holder ? (met ? holder.icon : '⚑') : use ?? (r.claimed ? '⚑' : v.undead === 0 ? '✓' : r.scouted ? '☠' : '?');
    if (!drawIcon(ctx, mark, x, y + k * 0.5, size * 0.7)) ctx.fillText(mark, x, y + k * 0.5);
    if ((z.small ? k >= 2.4 : names) || selected === z.id) placeLabel(z.name, x, ly, z.small ? fontSmall : fontBig, '#e8e4d4');
    const nest = v.nest && !holder && !r.claimed;
    const status = holder ? (met ? `Held by ${nameIn(holder.id)}` : 'Someone is here')
      : r.claimed ? (cutOff(s, z.id) ? 'Claimed · cut off' : 'Claimed') : nest ? `Nest · ${v.undead} undead` : v.undead === 0 ? 'Cleared' : r.scouted ? `${v.undead} undead` : 'Not scouted';
    const say = (z.small ? k >= 3.2 : statuses) || selected === z.id; // the small places' lines only close up
    if (say) placeLabel(status, x, ly + 1 + fontBig, fontSmall, nest ? '#ff9a5a' : color);
    const ago = say ? seenAgo(s, z) : '';
    if (ago) placeLabel(ago, x, ly + 2 + fontBig + fontSmall, fontSmall - 1, '#8a887c');
    if (s.rescue?.zone === z.id) {
      // Someone trapped here, calling on the radio: a pulsing ring
      const pulse = 0.5 + 0.5 * Math.sin(time * 4);
      ctx.strokeStyle = `rgba(255,214,90,${0.45 + 0.5 * pulse})`;
      ctx.lineWidth = Math.max(1.5, k * 1.2);
      ctx.beginPath();
      ctx.arc(x, gy, 12 * k + pulse * 2 * k, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (stashAt(s, z.id) || leadAt(s, z.id)) {
      // Someone said something's hidden here: a red cross on the corner, like a treasure map
      const px = x - size / 2;
      const py = y - size / 2;
      ctx.fillStyle = '#0c0b09';
      ctx.fillRect(px - 3 * k - 1, py - 3 * k - 1, 6 * k + 2, 6 * k + 2);
      ctx.strokeStyle = '#ff5a3a';
      ctx.lineWidth = Math.max(1.5, k * 1.2);
      ctx.beginPath();
      ctx.moveTo(px - 2 * k, py - 2 * k);
      ctx.lineTo(px + 2 * k, py + 2 * k);
      ctx.moveTo(px + 2 * k, py - 2 * k);
      ctx.lineTo(px - 2 * k, py + 2 * k);
      ctx.stroke();
    }
    if (nest) {
      // A dark mound on the corner of the square, flies circling over it
      const nx = x + size / 2;
      const ny = y - size / 2;
      ctx.fillStyle = '#0c0b09';
      ctx.fillRect(nx - 3 * k - 1, ny - k - 1, 6 * k + 2, 3 * k + 2);
      ctx.fillStyle = '#5a4434';
      ctx.fillRect(nx - 3 * k, ny - k, 6 * k, 3 * k);
      ctx.fillStyle = '#7a6250';
      ctx.fillRect(nx - 2 * k, ny - 2 * k, 4 * k, 2 * k);
      ctx.fillStyle = '#1a1210';
      ctx.fillRect(nx - k, ny, 2 * k, k);
      for (let f = 0; f < 3; f++) {
        ctx.fillStyle = '#d0c8b0';
        ctx.fillRect(nx + Math.cos(time * (3 + f) + f * 2) * 4 * k, ny - 4 * k + Math.sin(time * (4 + f)) * 2 * k, Math.max(1, k * 0.6), Math.max(1, k * 0.6));
      }
    }
  }

  // The factions' homes: an unscouted place until you meet who lives there
  const homes = [...HOMES, ...FACTION_IDS.map((o) => cityZone(FACTIONS[o].home)!).filter((z) => z && !z.home && !s.factions[factionAt(z.id)!]?.gone)];
  for (const z of homes) {
    const id = factionAt(z.id);
    if (!id || !placeKnown(s, z)) continue;
    const f = s.factions[id];
    const d = FACTIONS[id];
    const gone = !!f.gone;
    const { x, y: gy } = spot(z); // the place itself, drawn on the map
    const size = 9 * k;
    const y = gy - PIN * k; // its marker, on a pin above it so the place shows
    const ly = gy + 9 * k; // its name, under the place
    if (selected === z.id) {
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, gy, 14 * k, 0, Math.PI * 2);
      ctx.stroke();
    }
    pin(ctx, x, y, gy, size, k);
    if (id === 'grid' && plantOn(s)) {
      // The plant is running: its floodlights light up the sky over it, for anyone to see
      const r = size * (2.2 + 0.15 * Math.sin(time * 1.3));
      const glow = ctx.createRadialGradient(x, gy, size * 0.3, x, gy, r);
      glow.addColorStop(0, 'rgba(255,235,150,0.45)');
      glow.addColorStop(1, 'rgba(255,235,150,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - r, gy - r, 2 * r, 2 * r);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(x - size / 2 - k, y - size / 2 - k, size + 2 * k, size + 2 * k);
    ctx.fillStyle = f.met ? '#24221e' : '#2a2824';
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
    ctx.fillStyle = f.met && !gone ? d.color : '#9a988c';
    ctx.fillRect(x - size / 2, y - size / 2, size, k);
    if (f.met && !gone) {
      // A light in their window, so the place looks lived in
      ctx.fillStyle = Math.floor(time * 0.7 + z.x) % 3 ? d.color : '#fff2b0';
      ctx.fillRect(x + size / 2 - 2 * k, y - size / 2 + 2 * k, k, k);
    }
    ctx.font = `${Math.round(size * 0.62)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = f.met && !gone ? d.color : '#9a988c';
    const mark = gone ? '☠' : f.met ? d.icon : '?';
    if (!drawIcon(ctx, mark, x, y + k * 0.5, size * 0.7)) ctx.fillText(mark, x, y + k * 0.5);
    if (names || selected === z.id) placeLabel(z.name, x, ly, fontBig, '#e8e4d4');
    const mood = moodOf(f.score);
    if (statuses || selected === z.id) placeLabel(gone ? 'Empty. Overrun' : f.met ? `${d.name} · ${mood}` : 'Not scouted', x, ly + 1 + fontBig, fontSmall, gone ? '#9a988c' : f.met ? MOOD_COLOR[mood] : '#9a988c');
  }

  // Your base
  const b = SITE_POS[s.site];
  const { x: bx, y: bgy } = spot({ id: s.site, ...b });
  const by = bgy - (PIN + 2) * k;
  pin(ctx, bx, by, bgy, 10 * k, k);
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(bx - 6 * k, by - 6 * k, 12 * k, 11 * k);
  ctx.fillStyle = '#c8a050';
  ctx.beginPath();
  ctx.moveTo(bx - 5 * k, by - k);
  ctx.lineTo(bx, by - 5.5 * k);
  ctx.lineTo(bx + 5 * k, by - k);
  ctx.fill();
  ctx.fillRect(bx - 4 * k, by - k, 8 * k, 5 * k);
  ctx.fillStyle = Math.floor(time * 2) % 2 ? '#ffd88a' : '#e0b060';
  ctx.fillRect(bx - k, by + k, 2 * k, 3 * k);
  placeLabel('Your base', bx, bgy + 9 * k, fontBig, '#ffe08a');
  placeLabel(SITES[s.site].name, bx, bgy + 9 * k + fontBig + 1, fontSmall, '#c8b890');
  for (const f of later) f(); // the names last, so no marker hides a neighbour's name

  drawHordes(ctx, s, fit, time, label, fontSmall);

  // Teams on the road: a dot walking between the base and the zone, for each (two at once: step 24d)
  for (const t of trips(s)) {
    const tz = cityZone(t.zone);
    if (!tz) continue;
    let p: number;
    if (t.kind === 'scout') {
      const done = 1 - t.hours / (t.leg * 2);
      p = done < 0.5 ? done * 2 : (1 - done) * 2;
    } else p = t.phase === 'out' ? 1 - t.hours / t.leg : t.hours / t.leg;
    p = Math.max(0, Math.min(1, p));
    // The road they take: round by the way across, if it's over the river
    const via = crossing(t.via);
    const path = [{ x: bx, y: by }, ...(via ? [{ x: sx(via.x), y: sy(via.y) }] : []), spot(tz)];
    ctx.strokeStyle = 'rgba(255,224,138,0.35)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);
    for (const q of path.slice(1)) ctx.lineTo(q.x, q.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const { x: dx, y: dy } = along(path, p);
    // Which way they're walking, so the flag streams out behind them
    const key = `${t.kind}:${t.zone}`;
    const last = walked.get(key);
    const dir = last && Math.abs(dx - last.x) > 0.01 ? Math.sign(dx - last.x) : last?.dir ?? -1;
    walked.set(key, { x: dx, dir });
    banner(ctx, dx, dy, k, s.group ?? { name: '', color: 0, symbol: 0 }, Math.min(4, t.ids.length), t.kind === 'scout' ? '#6ad1e3' : t.kind === 'lure' ? '#ff9a4a' : '#ffe08a', time, dir);
  }
}

/** Where each team on the road was last frame, and which way it was going. */
const walked = new Map<string, { x: number; dir: number }>();

/** A team on the road: a few small people walking under your flag on its pole, the flag streaming
 *  back from the way they're going; the tip of the pole says what kind of trip it is. */
function banner(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, g: Group, people: number, tip: string, time: number, dir: number): void {
  const u = Math.max(1.6, k * 0.7); // screen pixels per pixel of the flag
  // A shadow on the ground
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(x, y + u * 0.5, u * 5, u * 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // The people, walking
  const spots = [-2.2, 2.2, -4.4, 4.4];
  for (let i = 0; i < Math.max(1, people); i++) {
    const px = x + spots[i] * u;
    const bob = Math.sin(time * 9 + i * 1.9) > 0 ? 0 : u * 0.5;
    ctx.fillStyle = '#0e0d0b';
    ctx.fillRect(px - u * 0.9, y - u * 4.4 - bob, u * 1.8, u * 4.4);
    ctx.fillStyle = i % 2 ? '#4a4236' : '#3a3e30';
    ctx.fillRect(px - u * 0.5, y - u * 3 - bob, u, u * 3);
    ctx.fillStyle = '#c89a78';
    ctx.fillRect(px - u * 0.5, y - u * 4 - bob, u, u);
  }
  // The pole
  const top = y - u * 17;
  ctx.fillStyle = '#0e0d0b';
  ctx.fillRect(x - u * 0.6, top - u * 0.6, u * 1.2, y - top + u * 0.6);
  ctx.fillStyle = '#6a5a44';
  ctx.fillRect(x - u * 0.3, top, u * 0.6, y - top);
  ctx.fillStyle = tip;
  ctx.fillRect(x - u * 0.7, top - u * 1.2, u * 1.4, u * 1.4);
  // The flag, rippling: the free end moves most
  const px = flagPixels(g);
  const side = dir > 0 ? -1 : 1; // streams out behind them
  for (const shadow of [true, false]) {
    for (let r = 0; r < px.length; r++) {
      for (let c = 0; c < px[r].length; c++) {
        const col = px[r][c];
        if (!col) continue;
        const wave = Math.sin(time * 5 - c * 0.75) * (c / 10) * u * 1.1;
        const fx = side > 0 ? x + u * 0.3 + c * u : x - u * 0.3 - (c + 1) * u;
        const fy = top + u * 0.4 + r * u + wave;
        ctx.fillStyle = shadow ? 'rgba(0,0,0,0.6)' : col;
        ctx.fillRect(fx + (shadow ? u * 0.4 : 0), fy + (shadow ? u * 0.4 : 0), u + 0.5, u + 0.5);
      }
    }
  }
}

/** The point a share p of the way along a path. */
function along(path: { x: number; y: number }[], p: number): { x: number; y: number } {
  const lens = path.slice(1).map((q, i) => Math.hypot(q.x - path[i].x, q.y - path[i].y));
  let left = p * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lens.length; i++) {
    if (left <= lens[i] || i === lens.length - 1) {
      const f = lens[i] > 0 ? Math.min(1, left / lens[i]) : 1;
      return { x: path[i].x + (path[i + 1].x - path[i].x) * f, y: path[i].y + (path[i + 1].y - path[i].y) * f };
    }
    left -= lens[i];
  }
  return path[path.length - 1];
}

/** The woods north of the river on fire: an orange glow through the trees, embers, and smoke drifting off. */
function drawWildfire(ctx: CanvasRenderingContext2D, fit: CityFit, time: number): void {
  const k = fit.k;
  const sx = (cx: number) => fit.x + AX(cx) * k;
  const sy = (cy: number) => fit.y + AY(cy) * k;
  const spots = [[2.6, 1.6], [3.4, 2.6], [4.6, 1.4], [5.2, 2.4], [2.2, 2.8], [4.0, 0.9], [3.0, 1.0]];
  for (const [i, [cx, cy]] of spots.entries()) {
    const x = sx(cx);
    const y = sy(cy);
    const flick = 0.7 + 0.3 * Math.sin(time * (5 + i) + i);
    const g = ctx.createRadialGradient(x, y, 0, x, y, 14 * k);
    g.addColorStop(0, `rgba(255,120,40,${(0.45 * flick).toFixed(2)})`);
    g.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 14 * k, y - 14 * k, 28 * k, 28 * k);
    for (let e = 0; e < 3; e++) {
      ctx.fillStyle = e % 2 ? '#ffb24a' : '#ff6a2a';
      ctx.fillRect(x + Math.sin(time * 3 + e * 2 + i) * 5 * k, y - ((time * 6 + e * 4 + i * 3) % 10) * k, Math.max(1, k * 0.8), Math.max(1, k * 0.8));
    }
    // Smoke, drifting east with the wind
    for (let n = 0; n < 3; n++) {
      const p = (time * 0.15 + n / 3 + i * 0.17) % 1;
      ctx.fillStyle = `rgba(70,66,60,${(0.4 * (1 - p)).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x + p * 30 * k, y - p * 26 * k, (3 + p * 9) * k, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The hordes you know of: a dark, shuffling crowd, and where the radio says it's heading. */
function drawHordes(ctx: CanvasRenderingContext2D, s: GameState, fit: CityFit, time: number, label: (t: string, x: number, y: number, size: number, c: string) => void, font: number): void {
  const k = fit.k;
  const sx = (cx: number) => fit.x + AX(cx) * k;
  const sy = (cy: number) => fit.y + AY(cy) * k;
  for (const h of s.hordes) {
    if (!hordeKnown(s, h)) continue;
    const x = sx(h.x);
    const y = sy(h.y);
    const p = h.target && radioOn(s) ? targetPos(s, h.target) : null;
    if (p) {
      ctx.strokeStyle = 'rgba(210,70,50,0.45)';
      ctx.setLineDash([3 * k, 3 * k]);
      ctx.lineWidth = Math.max(1, k * 0.8);
      ctx.beginPath();
      ctx.moveTo(x, y);
      const w = hordeStep(s, h, p); // over the river by the bridge or the weir
      if (w !== p) ctx.lineTo(sx(w.x), sy(w.y));
      ctx.lineTo(sx(p.x), sy(p.y));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // A smudge of dark figures, more for a bigger horde, each swaying a little
    const n = Math.min(26, 6 + Math.round(h.size / 3));
    const r = (4 + Math.min(6, h.size / 8)) * k;
    ctx.fillStyle = 'rgba(70,14,10,0.35)';
    ctx.beginPath();
    ctx.arc(x, y, r + 2 * k, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < n; i++) {
      const a = i * 2.399 + h.id;
      const d = Math.sqrt((i + 0.5) / n) * r;
      const wob = Math.sin(time * 2 + i * 1.7) * 0.6 * k;
      const fx = x + Math.cos(a) * d + wob;
      const fy = y + Math.sin(a) * d;
      // A grey-green body with a pale head, like the Hollows in a fight
      const w = Math.max(2, Math.round(k * 1.2));
      const hgt = Math.max(3, Math.round(k * 2.6));
      ctx.fillStyle = '#0c0b09';
      ctx.fillRect(Math.round(fx - w / 2) - 1, Math.round(fy - hgt) - 1, w + 2, hgt + 2);
      ctx.fillStyle = i % 3 ? '#5a6448' : '#6e6a56';
      ctx.fillRect(Math.round(fx - w / 2), Math.round(fy - hgt), w, hgt);
      ctx.fillStyle = '#a8ac8c';
      ctx.fillRect(Math.round(fx - w / 2), Math.round(fy - hgt), w, Math.max(1, Math.round(k * 0.8)));
    }
    label(`Horde · ~${h.size}`, x, y - r - 4 * k - font, font, '#ff7a5a');
  }
}

/** The zone under a tap, if any. */
export function cityZoneAt(s: GameState, fit: CityFit, x: number, y: number): string | null {
  let best: string | null = null;
  let bestD = Math.max(22, 14 * fit.k); // a finger's width at least, zoomed out
  for (const z of [...zonesFor(s.site), ...HOMES]) {
    if (!placeKnown(s, z)) continue;
    const o = placed.get(z.id) ?? { dx: 0, dy: 0 };
    const d = Math.hypot(x - (fit.x + (AX(z.x) + o.dx) * fit.k), y - (fit.y + (AY(z.y) + o.dy) * fit.k - (PIN / 2) * fit.k)); // the place or its pin
    if (d < bestD) {
      bestD = d;
      best = z.id;
    }
  }
  return best;
}
