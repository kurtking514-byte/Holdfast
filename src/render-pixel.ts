// Draws the base in pixel art: ground and scenery, buildings, survivors, rubble, smoke,
// day and night lighting, fog and ash. Nothing here changes the game state.

import { BUILDINGS, BuildingId, MAP_SIZE, SiteId } from './data';
import { Building, GameState, Rect, Survivor, buildingName, clearHours, isConcrete, quartersOf, rectOf } from './state';
import { burning } from './fire';
import { floodlit } from './power';
import { siteKeyBuilding, siteKeyDebris } from './sim';
import { Art, HOUSE_SPOTS, HQ_SPOTS, HouseId, Img, SmallId, canvasOf, clamp, lerp, seeded } from './art';
import { Camera, TILE, View, Viewport, WORLD, viewport } from './view';
import { personFrame, personSprites } from './people';
import { WeatherId, isWet, seasonOf } from './weather';
import { MARK_DAYS, gateTile, gravePos } from './history';
import { GATE } from './art-fence';
import { Group, flagPixels } from './group';
import { cakeAt, heardFrom, lifeOf } from './life';
import { bubblesNow } from './talk';
import { groundPatches, outsideJunk } from './ground';
import { Pen, lifeAir, lifeGlows, lifeItems, puddleSpots, snowDepth, windOf } from './render-life';

const MARGIN = 12 * TILE; // scenery drawn around the walled map
const A16 = 16; // one tileset tile

let art: Art;
let clockT = 0; // seconds, for idle breathing and work motions
let site: SiteId = 'farmstead';
let ctx: CanvasRenderingContext2D;
let vp: Viewport;
let S = 1;
let now = 0; // game hours, for how lived-in the buildings look

// ---------- Drawing helpers (world pixels in, device pixels out) ----------

const sx = (x: number) => Math.round(vp.ox + x * S);
const sy = (y: number) => Math.round(vp.oy + y * S);

function sprite(im: Img, x: number, y: number, flip = false, alpha = 1): void {
  const dx = sx(x);
  const dy = sy(y);
  const w = im.width * S;
  const h = im.height * S;
  if (dx > vp.DW || dy > vp.DH || dx + w < 0 || dy + h < 0) return;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (flip) {
    ctx.save();
    ctx.translate(dx + w, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(im, 0, 0, w, h);
    ctx.restore();
  } else ctx.drawImage(im, dx, dy, w, h);
  if (alpha !== 1) ctx.globalAlpha = 1;
}

function rect(x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  const x0 = sx(x);
  const y0 = sy(y);
  ctx.fillRect(x0, y0, sx(x + w) - x0, sy(y + h) - y0);
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

// ---------- The world around the base (made once) ----------

interface Prop { im: Img; x: number; y: number; flip?: boolean; sortY: number; flat?: boolean } // flat: casts no shadow

interface World {
  ground: HTMLCanvasElement;
  props: Prop[];
  corpses: { x: number; y: number; frames: number[] }[];
  crows: { cx: number; cy: number; r: number; a: number; speed: number; h: number }[];
  fog: { x: number; y: number; r: number; v: number }[];
  ash: { x: number; y: number; phase: number }[];
  lamp: { x: number; y: number } | null; // the roadside station's lamp (not there when you live in it)
  gate: { x: number; y: number; im: Img }; // the gate in the south fence, with the nights scratched on it
  windmill: { x: number; y: number };
}

let world: World | null = null;
let worldFor = '';
let worldArt: Art | null = null;

/** The left or right half of a picture (the fence at the corners), made once. */
const halves = new WeakMap<Img, Record<'left' | 'right', HTMLCanvasElement>>();
function halfOf(im: Img, side: 'left' | 'right'): HTMLCanvasElement {
  let h = halves.get(im);
  if (!h) {
    const w = Math.floor(im.width / 2);
    const [l, lx] = canvasOf(w, im.height);
    lx.drawImage(im, 0, 0);
    const [r, rx] = canvasOf(im.width - w, im.height);
    rx.drawImage(im, -w, 0);
    h = { left: l, right: r };
    halves.set(im, h);
  }
  return h[side];
}

function buildWorld(s: GameState): World {
  const A = art.A;
  const rnd = seeded(20261210);
  const r = (a: number, b: number) => a + rnd() * (b - a);
  const size = WORLD + MARGIN * 2;
  const [ground, g] = canvasOf(size, size);
  const at = (wx: number) => wx + MARGIN; // world x/y to ground-canvas x/y
  const inMap = (wx: number, wy: number, pad = 0) => wx >= -pad && wy >= -pad && wx < WORLD + pad && wy < WORLD + pad;

  // Dirt, with flowers and weeds outside the fence
  for (let ty = 0; ty < size / A16; ty++) {
    for (let tx = 0; tx < size / A16; tx++) {
      const v = rnd();
      g.drawImage(v < 0.55 ? A.terrain[0] : v < 0.85 ? A.terrain[1] : v < 0.93 ? A.terrain[2] : A.terrain[3], tx * A16, ty * A16);
      if (rnd() < 0.04 && !inMap(tx * A16 - MARGIN, ty * A16 - MARGIN, 8)) g.drawImage(A.flowers[rnd() < 0.5 ? 0 : 1], tx * A16, ty * A16);
    }
  }
  // Big soft patches of grass and mud over it, paler and darker ground, pebbles (ground.ts)
  const patches = groundPatches(s.seed, seasonOf(s), size, MARGIN, WORLD);
  g.drawImage(patches.ground, 0, 0);
  if (isWet(s)) g.drawImage(patches.water, 0, 0); // rain lying in the hollows

  // Concrete inside the fence where the site has it, in slabs with dark seams
  for (let ty = 0; ty < MAP_SIZE * 2; ty++) {
    for (let tx = 0; tx < MAP_SIZE * 2; tx++) {
      const mx = tx >> 1;
      const my = ty >> 1;
      if (!isConcrete(s, mx, my)) continue;
      const v = rnd();
      const kind = v < 0.8 ? Math.floor(rnd() * 3) : v < 0.9 ? 3 + Math.floor(rnd() * 2) : v < 0.96 ? 5 : 6;
      g.drawImage(art.concrete[kind], at(tx * A16), at(ty * A16));
      g.fillStyle = 'rgba(20,18,16,0.32)';
      if (tx % 2 === 0) g.fillRect(at(tx * A16), at(ty * A16), 1, A16);
      if (ty % 2 === 0) g.fillRect(at(tx * A16), at(ty * A16), A16, 1);
      // A hard edge where concrete meets soil
      g.fillStyle = 'rgba(12,10,8,0.7)';
      if (tx % 2 === 1 && mx + 1 < MAP_SIZE && !isConcrete(s, mx + 1, my)) g.fillRect(at(tx * A16 + 15), at(ty * A16), 1, A16);
      if (ty % 2 === 1 && my + 1 < MAP_SIZE && !isConcrete(s, mx, my + 1)) g.fillRect(at(tx * A16), at(ty * A16 + 15), A16, 1);
    }
  }
  // Faded parking lines on the warehouse yard
  if (s.site === 'warehouse') {
    g.fillStyle = 'rgba(200,190,140,0.35)';
    for (let i = 0; i < 6; i++) g.fillRect(at(3 * TILE + i * 40), at(2 * TILE), 2, 40);
  }

  // An old road west of the camp
  const roadX = -8 * TILE;
  for (let ty = 0; ty < size / A16; ty++) {
    g.drawImage(A.road[0], at(roadX), ty * A16);
    g.drawImage(A.road[ty % 2 ? 24 : 5], at(roadX + 16), ty * A16);
    g.drawImage(A.road[24], at(roadX + 32), ty * A16);
    g.drawImage(A.road[10], at(roadX + 48), ty * A16);
  }
  // A drag trail across it
  for (let i = 0; i < 60; i++) {
    g.fillStyle = i % 4 === 0 ? '#5e1a12' : '#4a1410';
    g.fillRect(Math.round(at(roadX - 6) + i * 1.5), Math.round(at(WORLD * 0.7) + Math.sin(i * 0.4) * 2 + r(-1, 1)), 1, 1);
  }

  // Old blood pooled outside the fence, where the dead press
  for (let i = 0; i < 44; i++) {
    const side = Math.floor(rnd() * 4);
    const along = r(0, WORLD);
    const out = r(2, 30);
    const [wx, wy] = side === 0 ? [along, -out] : side === 1 ? [along, WORLD + out - 12] : side === 2 ? [-out, along] : [WORLD + out - 12, along];
    g.drawImage(A.blood[i % A.blood.length], Math.round(at(wx)), Math.round(at(wy)));
  }

  const props: Prop[] = [];
  const add = (im: Img, x: number, y: number, flip = false, flat = false) => props.push({ im, x, y, flip, sortY: y + im.height, flat });

  // The camp wall: this site's own fence (art-fence.ts), a tile at a time round the outer ring.
  // Open gaps show it broken; boarded gaps and stretches stood back up show what mended them.
  const F = art.fences[s.site];
  const N = MAP_SIZE;
  const hash = (x: number, y: number) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000;
  const gate = gateTile(s);
  const piece = (tx: number, ty: number, face: boolean): Img => {
    const g = s.gaps.find((o) => o.x === tx && o.y === ty);
    const m = s.mends?.find((o) => o.x === tx && o.y === ty);
    if (g && !g.patch) return face ? F.gapH : F.gapV;
    if (g || m) {
      const k = m ? m.k : hash(tx, ty) % F.patchH.length;
      return face ? F.patchH[k] : F.patchV[k];
    }
    const h = hash(tx, ty) % 10; // mostly the plain kind, now and then another
    return face ? F.h[h < 5 ? 0 : h < 7 ? 1 : h - 5] : F.v[h < 6 ? 0 : h - 6];
  };
  const top = TILE * 0.75; // where the fence stands in its row of tiles
  const bottom = WORLD - TILE * 0.25;
  for (let tx = 0; tx < N; tx++) {
    for (const [ty, line] of [[0, top], [N - 1, bottom]] as const) {
      if (ty === N - 1 && tx === gate.x && !s.gaps.some((g) => g.x === tx && g.y === ty)) continue; // the gate, drawn with its tally
      const im = piece(tx, ty, true);
      if (tx === 0) add(halfOf(im, 'right'), TILE / 2, line - im.height); // the corners: half a tile each
      else if (tx === N - 1) add(halfOf(im, 'left'), tx * TILE, line - im.height);
      else add(im, tx * TILE, line - im.height);
    }
  }
  for (let ty = 1; ty < N; ty++) {
    for (const tx of [0, N - 1]) {
      const im = piece(tx, ty, false);
      // Seen end on, the picture's height is mostly the run along the ground, not how tall it stands: no sun shadow
      add(im, tx * TILE + TILE / 2 - Math.floor(im.width / 2), ty * TILE + top - im.height, false, true);
    }
  }
  for (const [px0, py0] of [[TILE / 2, top], [WORLD - TILE / 2, top], [TILE / 2, bottom], [WORLD - TILE / 2, bottom]]) add(F.post, px0 - F.post.width / 2, py0 - F.post.height + 1);
  const gateAt = { x: gate.x * TILE, y: bottom - F.gate.height, im: F.gate };

  // Graves outside the south fence, east of the gate: fresh dirt for a few days, then grass
  const today = Math.floor(s.time / 24) + 1;
  (s.graves ?? []).forEach((gr, i) => {
    const n = [...gr.name].reduce((a, ch) => a + ch.charCodeAt(0), i) % 4;
    const im = art.graves[(today - gr.day < 4 ? 4 : 0) + n];
    const at = gravePos(s, i);
    add(im, at.x, at.y);
  });

  // A gas station across the road, unless that's where you live
  const gas = { x: roadX + 80, y: -9 * TILE };
  let lamp: { x: number; y: number } | null = null;
  if (s.site !== 'gasstation') {
    add(art.hqs.gasstation, gas.x, gas.y - 4);
    lamp = { x: gas.x + 96, y: gas.y + 19 };
  }

  // Wrecks on the road
  add(A.car[3], roadX + 8, 3 * TILE);
  add(A.car[11], roadX + 30, 13 * TILE);
  add(A.car[7], roadX + 4, 24 * TILE);
  add(A.car[6], roadX + 70, 17 * TILE);
  add(A.car[12], roadX + 64, 9 * TILE);
  add(A.car[13], roadX + 90, 11 * TILE);
  add(A.urban[5], roadX + 72, -2 * TILE);
  add(A.urban[6], roadX - 20, 20 * TILE);

  // The farm's old barn, abandoned to the north-east
  add(art.barnBrown, WORLD + 4 * TILE, -7 * TILE);
  const windmill = { x: WORLD + 2 * TILE, y: 6 * TILE };

  // A small graveyard south-east
  for (let i = 0; i < 9; i++) add(A.tomb[0], WORLD + (2.4 + (i % 3) * 1.2) * TILE, WORLD - (5 - Math.floor(i / 3) * 1.5) * TILE);

  // Trees and bushes everywhere outside
  const trees = [A.tree[0], A.tree[1], A.tree[2], A.tree[8], A.tree[0], A.tree[4]];
  const bushes = [A.bush[1], A.bush[3], A.bush[4], A.bush[5], A.bush[7], A.bush[9]];
  const taken = (x: number, y: number) =>
    (y > WORLD - 10 && y < WORLD + 80 && x > WORLD / 2 - 3 * TILE) || // the graves
    (x > gas.x - 30 && x < gas.x + 115 && y > gas.y - 20 && y < gas.y + 128) ||
    (x > WORLD + 3 * TILE && x < WORLD + 8 * TILE && y < -2 * TILE) ||
    (x > WORLD + TILE && x < WORLD + 4 * TILE && y > 3 * TILE && y < 7 * TILE) ||
    (x > WORLD + 2 * TILE && x < WORLD + 6.5 * TILE && y > WORLD - 6 * TILE && y < WORLD - 1 * TILE);
  const busy = (x: number, y: number) => inMap(x, y, 40) || (x > roadX - 20 && x < roadX + 80) || taken(x, y);

  // Old junk lying about outside: along the road, by the pumps, where people fought at the fence, here and there
  const lay = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(Math.round(at(x)), Math.round(at(y)), w, h);
  };
  outsideJunk(
    lay,
    (x, y, k) => drawJunk(lay, x, y, k),
    (x, y) => !inMap(x, y, 10) && !taken(x, y) && x > -MARGIN + 4 && y > -MARGIN + 4 && x < WORLD + MARGIN - 16 && y < WORLD + MARGIN - 12,
    [
      { x: roadX + 32, y: WORLD * 0.3, r: 70, n: 8 },
      { x: roadX + 32, y: WORLD * 0.85, r: 70, n: 8 },
      { x: roadX + 40, y: -5 * TILE, r: 60, n: 5 },
      { x: gas.x + 50, y: gas.y + 112, r: 46, n: 6 },
      { x: WORLD / 2, y: -22, r: 100, n: 5 },
      { x: WORLD + 24, y: WORLD / 2, r: 100, n: 5 },
      { x: -24, y: WORLD * 0.35, r: 80, n: 4 },
      { x: WORLD * 0.25, y: WORLD + 26, r: 70, n: 4 },
      { x: WORLD / 2, y: WORLD / 2, r: WORLD, n: 14 },
    ],
  );
  for (let placed = 0, tries = 0; placed < 150 && tries < 3000; tries++) {
    const x = r(-MARGIN, WORLD + MARGIN - 16);
    const y = r(-MARGIN, WORLD + MARGIN - 16);
    if (busy(x, y)) continue;
    const isTree = rnd() < 0.55;
    add(isTree ? trees[Math.floor(rnd() * trees.length)] : bushes[Math.floor(rnd() * bushes.length)], Math.round(x), Math.round(y), rnd() < 0.5);
    placed++;
  }

  const corpses = [
    { x: roadX + 22, y: 7 * TILE, frames: [0, 3, 5] },
    { x: -2 * TILE, y: 15 * TILE, frames: [1, 2, 4] },
    { x: WORLD + 1.5 * TILE, y: WORLD - 2 * TILE, frames: [0, 3, 5] },
  ];
  const crows = [
    { cx: WORLD + 4 * TILE, cy: WORLD - 3 * TILE, r: 50, a: 0, speed: 0.7, h: 34 },
    { cx: WORLD + 4 * TILE, cy: WORLD - 3 * TILE, r: 36, a: 2.2, speed: 0.85, h: 40 },
    { cx: roadX + 30, cy: 7 * TILE, r: 28, a: 4, speed: 1.1, h: 26 },
  ];
  const fog = Array.from({ length: 16 }, () => ({ x: r(-MARGIN, WORLD + MARGIN), y: r(-MARGIN, WORLD + MARGIN), r: r(50, 110), v: r(3, 7) }));
  const ash = Array.from({ length: 420 }, () => ({ x: r(-MARGIN, WORLD + MARGIN), y: r(-MARGIN, WORLD + MARGIN), phase: r(0, 10) }));
  return { ground, props, corpses, crows, fog, ash, lamp, windmill, gate: gateAt };
}

// ---------- Survivors: walking state kept by the renderer ----------

interface Walker { x: number; y: number; dir: 'down' | 'side' | 'up'; flip: boolean; anim: number; moving: number; alpha: number }
const walkers = new Map<number, Walker>();

/** Places with no walls round them: the people there stay in sight. */
const OPEN_AIR: BuildingId[] = ['farm', 'training'];

/** True when a survivor is inside a building with walls (they're indoors: hide them). */
function indoors(s: GameState, v: Survivor): boolean {
  return s.buildings.some((b) => {
    if (!b.built || OPEN_AIR.includes(b.type)) return false;
    const r = rectOf(b);
    return v.x > r.x + 0.06 && v.x < r.x + r.w - 0.06 && v.y > r.y + 0.1 && v.y < r.y + r.h - 0.02;
  });
}

function updateWalkers(s: GameState, dt: number): void {
  const seen = new Set<number>();
  const heard = heardFrom(s);
  for (const v of s.survivors.filter((x) => !x.away)) {
    seen.add(v.id);
    const x = v.x * TILE;
    const y = v.y * TILE;
    let w = walkers.get(v.id);
    if (!w) {
      w = { x, y, dir: 'down', flip: false, anim: Math.random() * 4, moving: 0, alpha: 0 };
      walkers.set(v.id, w);
    }
    const dx = x - w.x;
    const dy = y - w.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.01) {
      if (Math.abs(dx) > Math.abs(dy) * 1.1) {
        w.dir = 'side';
        w.flip = dx > 0; // the side frames are drawn facing left
      } else w.dir = dy > 0 ? 'down' : 'up';
      w.anim += d / 5; // a new frame every 5 pixels walked
      w.moving = 0.15;
    } else {
      w.moving = Math.max(0, w.moving - dt);
      // Standing still: they face what they're looking at (a fire, a grave, a noise far off)
      const look = heard ?? lifeOf(v)?.look;
      if (look && w.moving <= 0) {
        const lx = look.x * TILE - x;
        const ly = look.y * TILE - y;
        if (Math.abs(lx) > Math.abs(ly) * 1.1) {
          w.dir = 'side';
          w.flip = lx > 0;
        } else w.dir = ly > 0 ? 'down' : 'up';
      }
    }
    w.x = x;
    w.y = y;
    const target = indoors(s, v) ? 0 : 1;
    w.alpha = target > w.alpha ? Math.min(1, w.alpha + dt * 5) : Math.max(0, w.alpha - dt * 5);
  }
  for (const id of [...walkers.keys()]) if (!seen.has(id)) walkers.delete(id);
}

function drawSurvivor(v: Survivor): void {
  const w = walkers.get(v.id);
  if (!w || w.alpha <= 0) return;
  const sp = personSprites(v.look, v.skill);
  const life = lifeOf(v);
  const doing = life?.doing;
  const still = w.moving <= 0;
  // Walking, working at a building site or a job, sat down, or just standing and breathing
  let im = w.moving > 0
    ? personFrame(sp, w.dir, 'walk', w.anim)
    : (v.site || v.job !== null) && doing !== 'funeral'
      ? personFrame(sp, w.dir, 'work', clockT * 4 + v.id)
      : life?.sit
        ? personFrame(sp, w.dir, 'work', doing === 'whittle' || doing === 'gun' ? Math.floor(clockT * 1.4 + v.id) : 0)
        : personFrame(sp, w.dir, 'idle', doing === 'funeral' || (clockT + v.id * 0.37) % 1.7 < 0.3 ? 1 : 0); // heads bowed at a grave
  let ox = 0;
  let oy = 0;
  if (still && doing === 'brawl') {
    // Shoving and swinging: they lurch at each other and back
    const k = Math.sin(clockT * 14 + v.id);
    ox = Math.round(k * 2) * (w.flip ? 1 : -1);
    if (Math.sin(clockT * 9 + v.id * 2) > 0.5) im = personFrame(sp, w.dir, 'walk', Math.floor(clockT * 8));
    if (Math.sin(clockT * 5 + v.id) > 0.9) dust({ x: w.x / TILE - 0.2, y: w.y / TILE - 0.9, w: 0.4, h: 0.1 });
  }
  if (still && doing === 'cry' && Math.sin(clockT * 7 + v.id) > 0.6) oy = 1; // shoulders shaking
  ctx.globalAlpha = w.alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(sx(w.x), sy(w.y) - S, im.width * 0.42 * S, 1.6 * S, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  const kid = v.age === 'kid'; // a kid stands about three quarters as tall (kin.ts)
  if (kid) {
    const fx = sx(w.x);
    const fy = sy(w.y);
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(0.72, 0.72);
    ctx.translate(-fx, -fy);
  }
  sprite(im, w.x - im.width / 2 + ox, w.y - im.height + oy, w.dir === 'side' && w.flip, w.alpha);
  if (kid) ctx.restore();
  if (still && life && w.alpha > 0.5 && !kid) habitProps(v, w, life.doing);
}

/** What's in their hands, or by them: a cigarette, a book, a gun in pieces, a broom, cards, a bowl. */
function habitProps(v: Survivor, w: Walker, doing: string): void {
  const x = Math.round(w.x);
  const y = Math.round(w.y);
  const side = w.dir === 'side';
  const fx = side ? (w.flip ? 4 : -5) : w.dir === 'up' ? 5 : -5; // the hand, roughly
  if (w.dir === 'up' && doing !== 'smoke' && doing !== 'sweep') return; // seen from behind
  if (doing === 'smoke') {
    // An ember that glows when they draw on it, and a thread of smoke
    const draw = Math.sin(clockT * 1.1 + v.id) > 0.6;
    rect(x + (side ? (w.flip ? 3 : -4) : -3), y - 11, 1, 1, draw ? '#ffb040' : '#a8502a');
    for (let i = 0; i < 3; i++) {
      const k = (clockT * 0.5 + i / 3 + v.id * 0.1) % 1;
      ctx.globalAlpha = 0.45 * (1 - k);
      rect(x + (side ? (w.flip ? 3 : -4) : -3) + Math.round(Math.sin(k * 6 + i) * 1.5), y - 12 - Math.round(k * 10), 1, 1, '#b8b4aa');
    }
    ctx.globalAlpha = 1;
  } else if (doing === 'read') {
    rect(x + fx - 1, y - 9, 4, 3, '#2a221a');
    rect(x + fx, y - 9, 2, 2, '#cfc4a4');
  } else if (doing === 'gun') {
    rect(x + fx - 2, y - 8, 6, 1, '#2a2a28');
    rect(x + fx + 3, y - 8, 1, 2, '#6a4a30');
    if (Math.floor(clockT * 1.4 + v.id) % 2) rect(x + fx - 3, y - 2, 2, 1, '#5a5c58'); // a part set down
  } else if (doing === 'whittle') {
    rect(x + fx, y - 10, 1, 3, '#9a7a50');
    const k = (clockT * 0.9 + v.id * 0.3) % 1;
    if (k < 0.6) rect(x + fx + 1, y - 7 + Math.round(k * 8), 1, 1, '#d8c49a'); // a shaving falling
  } else if (doing === 'sweep') {
    const sw = Math.round(Math.sin(clockT * 6 + v.id) * 2);
    for (let i = 0; i < 8; i++) rect(x + (side ? (w.flip ? 3 : -4) : -4) + Math.round((i * sw) / 8), y - 12 + i, 1, 1, '#7a5a3a');
    rect(x + (side ? (w.flip ? 2 : -6) : -6) + sw, y - 4, 4, 2, '#a8925a');
    if (Math.sin(clockT * 6 + v.id) > 0.8) dust({ x: (w.x - 4) / TILE, y: w.y / TILE - 0.1, w: 0.2, h: 0.05 });
  } else if (doing === 'cards' && side && !w.flip) {
    // The crate between them, with the cards on it (drawn once, by the one on the left)
    rect(x + 4, y - 6, 8, 6, '#1a140e');
    rect(x + 5, y - 5, 6, 4, '#6a5034');
    rect(x + 5, y - 5, 6, 1, '#7a6040');
    rect(x + 6, y - 6, 2, 1, '#e8e2d4');
    rect(x + 9, y - 6, 1, 1, '#e8e2d4');
  } else if (doing === 'meal') {
    rect(x + fx - 1, y - 7, 4, 2, '#2a2420');
    rect(x + fx, y - 7, 2, 1, '#8a7050');
  } else if (doing === 'cry' && Math.sin(clockT * 2.3 + v.id) > 0.2) {
    rect(x + (side ? (w.flip ? 1 : -2) : -2), y - 11 + Math.floor((clockT * 3) % 3), 1, 1, '#9ab8d0'); // a tear
  }
}

/** The birthday can of peaches with its candle, in the middle of supper. */
function drawCake(x: number, y: number, t: number): void {
  rect(x - 3, y - 4, 6, 5, '#141210');
  rect(x - 2, y - 3, 4, 4, '#a8a49a');
  rect(x - 2, y - 2, 4, 1, '#c8782a'); // the label
  rect(x, y - 7, 1, 3, '#e8e0c8');
  const fl = Math.sin(t * 17) > 0 ? 1 : 0;
  rect(x - fl, y - 9, 1 + fl, 2, '#ffd34a');
  rect(x, y - 9, 1, 1, '#fff2b0');
}

/** How render-life.ts draws onto the base: world pixels in. */
const pen: Pen = {
  rect: (x, y, w, h, c) => rect(x, y, w, h, c),
  sprite: (im, x, y, flip, alpha) => sprite(im, x, y, flip, alpha),
  alpha: (a) => { ctx.globalAlpha = a; },
};

// ---------- Particles ----------

interface Particle { x: number; y: number; z: number; vx: number; vz: number; life: number; max: number; kind: 'smoke' | 'dust' }
const particles: Particle[] = [];
const timers = new Map<string, number>();

/** Calls fn about every `every` seconds for the emitter called key. */
function emit(key: string, every: number, dt: number, fn: () => void): void {
  const left = (timers.get(key) ?? Math.random() * every) - dt;
  if (left <= 0) fn();
  timers.set(key, left <= 0 ? every : left);
}

function smoke(x: number, y: number): void {
  particles.push({ x, y, z: 0, vx: rand(1.5, 3.5), vz: rand(5, 8), life: 0, max: 3.4, kind: 'smoke' });
}

function dust(r: Rect): void {
  particles.push({ x: (r.x + Math.random() * r.w) * TILE, y: (r.y + r.h) * TILE - rand(1, 6), z: 0, vx: rand(-4, 4), vz: rand(4, 9), life: 0, max: rand(0.6, 1.1), kind: 'dust' });
}

/** The fire barrels burning right now, worked out once a frame. */
let fires = new Set<number>();
let sleepers = new Set<number>(); // buildings with someone asleep in them

function updateParticles(s: GameState, dt: number): void {
  fires = new Set(s.buildings.filter((b) => burning(s, b)).map((b) => b.id));
  sleepers = new Set(s.survivors.filter((v) => v.sleeping).map((v) => quartersOf(s, v)?.id ?? -1));
  for (const b of s.buildings) {
    if (!fires.has(b.id)) continue;
    const p = spritePosOf(b);
    emit(`f${b.id}`, 0.5, dt, () => smoke(p.x + 7, p.y + 1));
  }
  const working = new Set(s.survivors.map((v) => v.site).filter(Boolean));
  for (const b of s.buildings) {
    const r = rectOf(b);
    const chimney = HQ_SPOTS[site].chimney;
    if (b.type === 'hq' && chimney) {
      const p = spritePosOf(b);
      emit(`hq${b.id}`, 0.7, dt, () => smoke(p.x + chimney.x, p.y + chimney.y));
    }
    else if (b.built && b.type === 'kitchen' && b.workers.length) {
      const c = HOUSE_SPOTS.kitchen.chimney!;
      const p = spritePos('kitchen', b.x, b.y);
      emit(`k${b.id}`, 0.45, dt, () => smoke(p.x + c.x, p.y + c.y));
    }
    if (!b.built && working.has(siteKeyBuilding(b))) emit(`b${b.id}`, 0.12, dt, () => dust(r));
  }
  for (const d of s.debris) {
    if (d.marked && working.has(siteKeyDebris(d.x, d.y))) emit(`d${d.x},${d.y}`, 0.15, dt, () => dust({ x: d.x, y: d.y, w: 1, h: 1 }));
  }
  for (const p of particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    if (p.kind === 'dust') p.vz *= 1 - dt * 2;
  }
  for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life >= particles[i].max) particles.splice(i, 1);
}

// ---------- Buildings ----------

const CROP_STAGES = [0, 1, 2, 3, 5];

function farmTiles(b: Building, s: GameState, t: number, frac: number, ghost = false): void {
  const d = BUILDINGS[b.type];
  const n = d.w * 2 * d.h * 2;
  const shown = ghost ? n : Math.floor(n * frac);
  for (let i = 0; i < n; i++) {
    const tx = i % (d.w * 2);
    const ty = Math.floor(i / (d.w * 2));
    const x = b.x * TILE + tx * A16;
    const y = b.y * TILE + ty * A16;
    if (i >= shown) continue;
    let stage = 0;
    if (ghost) stage = 3;
    else if (b.built) {
      // Staffed farms grow a crop every 10 game hours; unstaffed ones sit at sprouts.
      if (b.workers.length) stage = CROP_STAGES[Math.floor((((s.time + b.id * 3) / 10 + ty * 0.04 + tx * 0.01) % 1) * CROP_STAGES.length)];
      else stage = 1;
    }
    sprite(art.A.crop[stage], x, y);
    // Tall crops sway a little in the wind
    if (b.built && stage === 5 && Math.sin(t * 1.3 + tx * 0.7 + ty) > 0.6) rect(x + 3, y + 2, 1, 1, 'rgba(0,0,0,0.25)');
  }
}

const BARE_HOURS = 48; // just built: rough and bare, nothing piled up round it yet
const SIGN_HOURS = 5 * 24; // lived in long enough that someone paints its name on a board

/** How a building looks today: bare when it's new; missing builtAt means it's been there a long time. */
function lookOf(b: Building): Img {
  const im = houseOf(b.type)!;
  if (b.builtAt !== undefined && now - b.builtAt < BARE_HOURS && b.type in art.housesBare) return art.housesBare[b.type as HouseId];
  return im;
}

function houseOf(type: BuildingId): Img | null {
  if (type === 'hq') return art.hqs[site];
  if (type === 'farm') return null;
  if (type in art.smalls) return art.smalls[type as SmallId];
  return art.houses[type as HouseId];
}

/** Where a building's sprite goes, from its top-left tile. */
function spritePos(type: BuildingId, x: number, y: number, w = BUILDINGS[type].w, h = BUILDINGS[type].h): { x: number; y: number } {
  const im = houseOf(type)!;
  return { x: x * TILE + Math.round((w * TILE - im.width) / 2), y: (y + h) * TILE - im.height - (type === 'hq' ? 1 : 0) };
}

function spritePosOf(b: Building): { x: number; y: number } {
  const r = rectOf(b);
  return spritePos(b.type, b.x, b.y, r.w, r.h);
}

function drawFoundation(b: Building): void {
  const r = rectOf(b);
  const x = r.x * TILE;
  const y = r.y * TILE;
  const w = r.w * TILE;
  const h = r.h * TILE;
  rect(x + 2, y + 2, w - 4, h - 4, 'rgba(26,20,14,0.45)');
  // Planks around the edge, and stakes at the corners
  rect(x + 2, y + 2, w - 4, 1, '#5a4430');
  rect(x + 2, y + h - 3, w - 4, 1, '#5a4430');
  rect(x + 2, y + 2, 1, h - 4, '#5a4430');
  rect(x + w - 3, y + 2, 1, h - 4, '#5a4430');
  for (const [cx, cy] of [[x + 1, y], [x + w - 4, y], [x + 1, y + h - 5], [x + w - 4, y + h - 5]]) {
    rect(cx, cy, 3, 5, '#1e1812');
    rect(cx + 1, cy, 1, 4, '#8a6a48');
  }
}

/** The first row of a picture with anything in it: where the roof really starts. */
const roofs = new WeakMap<Img, number>();
function roofOf(im: Img): number {
  let top = roofs.get(im);
  if (top !== undefined) return top;
  top = 0;
  const x = (im as HTMLCanvasElement).getContext?.('2d');
  if (x) {
    const d = x.getImageData(0, 0, im.width, im.height).data;
    search: for (let y = 0; y < im.height; y++) for (let i = 0; i < im.width; i++) if (d[(y * im.width + i) * 4 + 3] > 0) { top = y; break search; }
  }
  roofs.set(im, top);
  return top;
}

/** A little stream of "z"s drifting up: someone asleep in there. */
function sleepZ(x: number, y: number, seed: number): void {
  for (let i = 0; i < 3; i++) {
    const k = (clockT * 0.4 + seed * 0.37 + i / 3) % 1; // each z is a third of the way behind the last
    const s = 3 + Math.round(k * 2); // they grow as they rise
    const zx = Math.round(x + k * 9 + Math.sin(k * 6 + seed) * 1.5);
    const zy = Math.round(y + 2 - k * 24);
    const col = `rgba(232,224,200,${(Math.min(1, k * 5) * (1 - k)).toFixed(2)})`; // fade in, then out
    rect(zx, zy, s, 1, col);
    for (let r = 1; r < s - 1; r++) rect(zx + s - 1 - r, zy + r, 1, 1, col);
    rect(zx, zy + s - 1, s, 1, col);
  }
}

function drawBuilding(b: Building, t: number): void {
  const d = BUILDINGS[b.type];
  const im = houseOf(b.type);
  if (!im) return; // farms are drawn flat on the ground
  const p = spritePosOf(b);
  if (b.built) {
    sprite(lookOf(b), p.x, p.y);
    const sign = art.signs[b.type as HouseId];
    if (sign && (b.builtAt === undefined || now - b.builtAt >= SIGN_HOURS)) {
      // The name board leans by the door
      const door = HOUSE_SPOTS[b.type as HouseId].door;
      sprite(sign, p.x + clamp(door.x + 7, 1, im.width - sign.width - 1), p.y + im.height - 12);
    }
    if (b.spent) {
      // A fire trap that went off: a black scorched trench, waiting to be laid again
      rect(p.x + 2, p.y + 4, im.width - 4, im.height - 5, 'rgba(14,10,8,0.8)');
      for (let k = 0; k < 4; k++) rect(p.x + 4 + k * 5, p.y + 7 + (k % 2) * 3, 3, 1, '#4a4440');
    }
    if (sleepers.has(b.id)) {
      // A stream of "z"s drifting up off the roof: people asleep in there
      sleepZ(p.x + im.width / 2 + 4, p.y + roofOf(im) - 2, b.id);
    }
    if (b.damage) {
      // Claw marks and broken boards, more the worse it is
      for (let k = 0; k < Math.round(b.damage * 10); k++) rect(p.x + 4 + ((k * 11) % Math.max(1, im.width - 8)), p.y + im.height - 8 - ((k * 7) % 16), 3, 1, '#14100c');
    }
    if (fires.has(b.id)) {
      // Flames licking over the rim, flickering
      for (let i = 0; i < 5; i++) {
        const h = 2 + Math.round(2.5 + 2.5 * Math.sin(t * (9 + i * 2.3) + i * 1.7));
        const fx = p.x + 3 + i * 2;
        rect(fx, p.y + 5 - h, 2, h, '#c0401a');
        if (h > 2) rect(fx, p.y + 6 - h, 2, h - 2, '#ff8a2a');
        if (h > 4) rect(fx, p.y + 7 - h, 1, h - 4, '#ffd34a');
      }
    }
    if (b.type === 'radio' && b.workers.length && Math.sin(t * 4) > 0.3) {
      const bc = HOUSE_SPOTS.radio.beacon!;
      rect(p.x + bc.x, p.y + bc.y, 1, 1, '#ff3a26');
    }
    if (b.type === 'tower' && b.workers.length) {
      // The lookout pacing the platform: a face going along the slit in the shield, stopping to stare
      const k = Math.sin(t * 0.45 + b.id);
      const fx = p.x + 10 + Math.round((Math.max(-0.8, Math.min(0.8, k)) / 0.8 + 1) * 4.5);
      rect(fx, p.y + 16, 2, 1, '#b8906c');
      rect(fx, p.y + 15, 2, 1, '#2a2018');
    }
    if (b.type === 'shelter' && lookOf(b) === art.houses.shelter) flap(p.x, p.y, t);
    const spark = HOUSE_SPOTS[b.type as HouseId]?.spark;
    if (spark && b.workers.length && Math.sin(t * 2.3 + b.id) > 0.2) {
      // Sparks off the grinder while someone works: a few bright flecks, new every frame or so
      for (let i = 0; i < 4; i++) {
        const k = (t * 3 + i * 0.27) % 1;
        const a = i * 1.9 + Math.floor(t * 8) * 0.7;
        rect(Math.round(p.x + spark.x + Math.cos(a) * k * 7), Math.round(p.y + spark.y - Math.abs(Math.sin(a)) * k * 6 + k * k * 6), 1, 1, k < 0.5 ? '#ffe08a' : '#e8802a');
      }
    }
    return;
  }
  // Under construction: the building rises from the ground inside its scaffolding.
  const frac = clamp(b.progress / d.buildHours, 0, 1);
  const bottom = (b.y + d.h) * TILE;
  const shownH = Math.round(lerp(4, im.height - 14, frac));
  ctx.save();
  ctx.beginPath();
  ctx.rect(sx(p.x - 2), sy(bottom - shownH), (im.width + 4) * S, shownH * S);
  ctx.clip();
  sprite(art.housesBare[b.type as HouseId] ?? im, p.x, p.y); // nothing piles up round a building site
  ctx.restore();
  // Scaffolding: two poles and a plank at the top of what's built so far
  const top = bottom - shownH - 3;
  const left = b.x * TILE + 1;
  const right = (b.x + d.w) * TILE - 3;
  for (const x of [left, right]) {
    rect(x, top, 2, bottom - top, '#1e1812');
    rect(x, top, 1, bottom - top - 1, '#7a5a3a');
  }
  rect(left, top, right - left + 2, 2, '#1e1812');
  rect(left, top, right - left + 2, 1, '#8a6a48');
}

/** The washing on the Shelter's line and the tarp on its roof, moving in the wind (step 15e). */
let windNow = 0.3;
/** The wind right now: the day's wind, rising and falling in gusts that never quite repeat. */
let gustNow = 0.3;
let flagPhase = 0; // how far the flag's ripple has run: it speeds up and slows down with the gusts

function windGust(t: number, base: number, storm: boolean): number {
  // Three slow waves that don't line up, so the gusts come and go unevenly
  const n = (Math.sin(t * 0.37) + Math.sin(t * 0.91 + 1.3) * 0.7 + Math.sin(t * 2.3 + 0.4) * 0.3) / 2;
  const lull = Math.sin(t * 0.13 + 2) > 0.75 ? 0.5 : 1; // now and then it drops away for a while
  return clamp(base * lull * (0.75 + (storm ? 0.55 : 0.35) * n), 0, 1.3);
}
function flap(x: number, y: number, t: number): void {
  ([[4, '#7a7560'], [9, '#5a6070'], [14, '#7a5a4a'], [18, '#8a8676']] as const).forEach(([wx, col], i) => {
    // Pegged at the top: the bottom swings out with the gusts
    const gust = windNow * (0.6 + 0.4 * Math.sin(t * (2 + windNow * 5) + i * 1.3));
    const lift = Math.round(gust * 2);
    if (!lift) return;
    rect(x + wx, y + 48, 3, 2, '#3a3226'); // the wall behind, where the cloth swung away from
    rect(x + wx + lift, y + 47, 3, 2, col);
    rect(x + wx + lift, y + 49, 3, 1, '#0e0d0b');
  });
  // The tarp's loose edge lifts and drops
  if (windNow > 0.3) for (let i = 0; i < 18; i++) if (Math.sin(t * (3 + windNow * 6) + i * 0.6) > 0.3) rect(x + 43 + i, y + 29, 1, 1, '#4e6670');
}

// ---------- The gate and the ground's history (step 15d) ----------

/** The gate, with the nights survived scratched on its board, and the Choir's bell hung over it if you have it. */
function drawGate(s: GameState, g: World['gate']): void {
  if (s.group) drawFlag(s.group, g.x + g.im.width - 3, g.y - 38);
  sprite(g.im, g.x, g.y);
  const nights = Math.floor(s.time / 24);
  const b = GATE.board;
  const scratch = '#cbbd9e';
  // Groups of five, four strokes and one across, three rows on the board, then along the beam
  for (let n = 0; n < Math.min(nights, 45); n++) {
    const group = Math.floor(n / 5);
    const k = n % 5;
    const onBoard = group < 6;
    const gx = onBoard ? g.x + b.x + 1 + (group % 2) * 10 : g.x + 1 + (group - 6) * 10;
    const gy = onBoard ? g.y + b.y + 1 + Math.floor(group / 2) * 4 + 1 : g.y + 1;
    const tall = onBoard ? 3 : 2;
    if (k < 4) rect(gx + k * 2, gy, 1, tall, scratch);
    else for (let i = 0; i < 8; i++) rect(gx + i, gy + Math.floor((i * tall) / 8), 1, 1, scratch);
  }
  if (s.bell) {
    // The Choir runaway's bell, hung from the beam
    const bx = g.x + GATE.bell.x;
    rect(bx, g.y + GATE.bell.y, 1, 3, '#2a2420');
    rect(bx - 2, g.y + GATE.bell.y + 3, 5, 4, '#1c1612');
    rect(bx - 1, g.y + GATE.bell.y + 3, 3, 3, '#8a6a2a');
    rect(bx - 1, g.y + GATE.bell.y + 3, 1, 2, '#c09a3a');
  }
}

/** Your group's flag on a pole by the gate (step 16), flapping with the wind. x, y: the top of the pole. */
function drawFlag(g: Group, x: number, y: number): void {
  const F = 2; // each flag pixel drawn 2 by 2, so it reads from across the base
  rect(x, y, 3, 46, '#2a221a');
  rect(x, y, 1, 46, '#4a3c2c');
  rect(x - 1, y - 2, 5, 3, '#6a6a64'); // the cap
  const px = flagPixels(g);
  const gust = gustNow;
  // How far it stands out from the pole: hanging limp on a still day, straight out in a gale
  const out = clamp(0.2 + gust * 1.0, 0.2, 1);
  for (let c = 0; c < 11; c++) {
    const f = c / 10; // tied at the pole, loose at the end
    // A ripple that runs out from the pole, faster and deeper as the wind gets up
    const ph = flagPhase - c * (0.7 + gust * 0.3);
    const wave = Math.sin(ph) * f * (0.8 + gust * 3);
    const flutter = gust > 0.75 ? Math.sin(flagPhase * 3.1 - c * 1.9) * f * f * 1.6 : 0; // the loose end snapping in a gale
    const fx = x + 3 + Math.round(c * F * (0.35 + 0.65 * out)); // limp, the cloth bunches up by the pole
    const dy = Math.round(wave + flutter + (1 - out) * f * f * 14); // and the end hangs down
    for (let r = 0; r < 8; r++) {
      const col = px[r][c];
      if (col) rect(fx, y + 2 + r * F + dy, F, F, col);
    }
    // The folds: the side of each ripple turned from the light is darker
    const shade = Math.max(0, -Math.cos(ph)) * (0.15 + 0.2 * out);
    if (shade > 0.04) rect(fx, y + 2 + dy, F, 8 * F, `rgba(0,0,0,${shade.toFixed(2)})`);
    rect(fx, y + 2 + 8 * F + dy, F, 1, '#0e0d0b'); // its shadow edge
  }
}

const DECAL_PAD = 3 * TILE; // marks can lie a little past the fence
let decals: HTMLCanvasElement | null = null;
let decalFor = '';

const BLOOD = ['#4a1410', '#5e1a12', '#3a100c'];
const OILY = ['workshop', 'armory', 'gunsmith', 'hq'];

interface Footpath { pts: { x: number; y: number }[]; worn: number } // world pixels; worn 0 to 1

/** The tile just outside a building's door: below the middle of it (doors face south), or the nearest open one. */
function doorTile(b: Building, open: (x: number, y: number) => boolean): { x: number; y: number } | null {
  const r = rectOf(b);
  const cx = Math.floor(r.x + r.w / 2);
  for (const [x, y] of [[cx, r.y + r.h], [r.x - 1, r.y + r.h - 1], [r.x + r.w, r.y + r.h - 1], [cx, r.y - 1]]) if (open(x, y)) return { x, y };
  return null;
}

/**
 * The paths people wear between their doors, the main building and the gate. Each one takes the
 * easiest way round buildings and rubble, and prefers ground already walked, so they join into
 * trunks the way real paths do. How worn each one shows comes from the footsteps the base counted
 * along it (history.ts): a route nobody uses doesn't show at all.
 */
let pathsFor = '';
let pathsCache: Footpath[] = [];
function footpaths(s: GameState): Footpath[] {
  // Worked out again each day, or when something is built, knocked down or cleared
  const key = `${Math.floor(s.time / 24)}:${s.buildings.map((b) => `${b.x},${b.y},${b.built ? 1 : 0}`).join(';')}:${s.debris.length}`;
  if (key === pathsFor) return pathsCache;
  pathsFor = key;
  pathsCache = findPaths(s);
  return pathsCache;
}

function findPaths(s: GameState): Footpath[] {
  const N = MAP_SIZE;
  const blocked = new Uint8Array(N * N);
  for (let i = 0; i < N; i++) for (const [x, y] of [[i, 0], [i, N - 1], [0, i], [N - 1, i]]) blocked[y * N + x] = 1; // the fence
  for (const b of s.buildings) {
    const r = rectOf(b);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (x >= 0 && y >= 0 && x < N && y < N) blocked[y * N + x] = 1;
  }
  for (const d of s.debris) blocked[d.y * N + d.x] = 1;
  const gate = gateTile(s);
  blocked[gate.y * N + gate.x] = 0;
  const open = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && !blocked[y * N + x];
  const hq = s.buildings.find((b) => b.type === 'hq');
  const hub = hq ? doorTile(hq, open) : null;
  if (!hub) return [];
  const trodden = new Uint8Array(N * N); // tiles an earlier path already uses: cheaper to walk
  const wear = (x: number, y: number) => {
    let sum = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += s.wear?.[(y + dy) * N + x + dx] ?? 0;
    return sum / 9;
  };

  const route = (from: { x: number; y: number }, to: { x: number; y: number }): { x: number; y: number }[] | null => {
    // Dijkstra over the tiles: 8 ways, a bit cheaper along trodden ground
    const dist = new Float32Array(N * N).fill(Infinity);
    const prev = new Int32Array(N * N).fill(-1);
    const done = new Uint8Array(N * N);
    const start = from.y * N + from.x;
    const goal = to.y * N + to.x;
    dist[start] = 0;
    for (;;) {
      let u = -1;
      let best = Infinity;
      for (let i = 0; i < N * N; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
      if (u < 0) return null;
      if (u === goal) break;
      done[u] = 1;
      const ux = u % N;
      const uy = Math.floor(u / N);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const vx = ux + dx;
          const vy = uy + dy;
          if (!open(vx, vy) && vy * N + vx !== goal) continue;
          if (dx && dy && (!open(ux + dx, uy) || !open(ux, uy + dy))) continue; // no cutting corners of buildings
          const v = vy * N + vx;
          const step = (dx && dy ? 1.42 : 1) * (trodden[v] ? 0.6 : 1);
          if (dist[u] + step < dist[v]) { dist[v] = dist[u] + step; prev[v] = u; }
        }
      }
    }
    const tiles: { x: number; y: number }[] = [];
    for (let i = goal; i >= 0; i = prev[i]) tiles.unshift({ x: i % N, y: Math.floor(i / N) });
    return tiles;
  };

  // Ends: every door that people use, nearest the main building first, so the far ones join the near ones' paths
  const ends: { x: number; y: number }[] = [];
  for (const b of s.buildings) {
    if (b.type === 'hq' || b.type === 'pit' || b.type === 'firetrap' || b.type === 'bells' || !b.built) continue;
    const d = doorTile(b, open);
    if (d) ends.push(d);
  }
  ends.sort((a, b) => Math.hypot(a.x - hub.x, a.y - hub.y) - Math.hypot(b.x - hub.x, b.y - hub.y));
  const out: Footpath[] = [];
  const add = (from: { x: number; y: number }, to: { x: number; y: number }, ownEnd: boolean) => {
    const tiles = route(from, to);
    if (!tiles || tiles.length < 2) return;
    const worn = Math.min(1, tiles.reduce((n, t) => n + wear(t.x, t.y), 0) / tiles.length / 22);
    for (const t of tiles) trodden[t.y * N + t.x] = 1;
    if (worn < 0.08) return; // hardly anyone goes this way
    // Through the middle of each tile, rounded off so it doesn't zigzag, a little off the grid
    let pts = tiles.map((t, i) => ({ x: (t.x + 0.5) * TILE + (i && i < tiles.length - 1 ? Math.sin(t.x * 3 + t.y) * 2.5 : 0), y: (t.y + 0.5) * TILE + (i && i < tiles.length - 1 ? Math.cos(t.y * 5 + t.x) * 2.5 : 0) }));
    pts[0].y = from.y * TILE + 4; // from right at the door
    if (ownEnd) pts[pts.length - 1].y = (to.y + 0.5) * TILE + 12; // right up to the gate
    for (let n = 0; n < 2; n++) {
      const sm = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        sm.push({ x: pts[i].x * 0.75 + pts[i + 1].x * 0.25, y: pts[i].y * 0.75 + pts[i + 1].y * 0.25 });
        sm.push({ x: pts[i].x * 0.25 + pts[i + 1].x * 0.75, y: pts[i].y * 0.25 + pts[i + 1].y * 0.75 });
      }
      sm.push(pts[pts.length - 1]);
      pts = sm;
    }
    out.push({ pts, worn });
  };
  add(hub, gate, true); // the main way in and out
  for (const e of ends) add(e, hub, false);
  return out;
}

/** Draws everything the base has worn into its ground, onto one picture of the whole base. */
function buildDecals(s: GameState): HTMLCanvasElement {
  const size = WORLD + DECAL_PAD * 2;
  const [c, g] = canvasOf(size, size);
  const at = (v: number) => Math.round(v + DECAL_PAD);
  const dot = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(at(x), at(y), w, h);
  };
  const wet = isWet(s);
  const frozen = seasonOf(s) === 'winter' || s.weather?.kind === 'snow';
  const day = Math.floor(s.time / 24);

  // Where nobody walks, a few weeds come up
  for (let y = 1; y < MAP_SIZE - 1; y++) {
    for (let x = 1; x < MAP_SIZE - 1; x++) {
      if ((s.wear?.[y * MAP_SIZE + x] ?? 0) >= 3) continue;
      const rnd = seeded(x * 131 + y * 977);
      if (rnd() >= (isConcrete(s, x, y) ? 0.22 : 0.1)) continue;
      const tx = x * TILE + 4 + Math.floor(rnd() * 22);
      const ty = y * TILE + 6 + Math.floor(rnd() * 20);
      dot(tx, ty, 1, 2, 'rgba(86,100,56,0.7)');
      dot(tx + 1, ty - 1, 1, 2, 'rgba(100,114,62,0.7)');
    }
  }

  // Footpaths from each door to the main building and the gate, as worn as people really walk them
  for (const path of footpaths(s)) {
    const rnd = seeded(Math.round(path.pts[0].x * 7 + path.pts[0].y * 13));
    const k = path.worn;
    const half = 2.5 + k * 3; // half the path's width
    for (let i = 0; i < path.pts.length - 1; i++) {
      const p0 = path.pts[i];
      const p1 = path.pts[i + 1];
      const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const nx = -(p1.y - p0.y) / (len || 1); // across the path
      const ny = (p1.x - p0.x) / (len || 1);
      for (let d = 0; d < len; d += 1.5) {
        const px0 = p0.x + ((p1.x - p0.x) * d) / len;
        const py0 = p0.y + ((p1.y - p0.y) * d) / len;
        const conc = isConcrete(s, Math.floor(px0 / TILE), Math.floor(py0 / TILE));
        // The packed middle, then ragged edges
        for (let n = 0; n < 2; n++) {
          const off = (rnd() - 0.5) * 2 * half;
          const edge = Math.abs(off) / half;
          const col = conc ? `rgba(26,22,16,${(0.1 + k * 0.14) * (1 - edge * 0.5)})`
            : wet ? `rgba(40,30,18,${(0.22 + k * 0.4) * (1 - edge * 0.6)})`
            : frozen ? `rgba(160,156,146,${(0.12 + k * 0.25) * (1 - edge * 0.6)})`
            : `rgba(136,114,80,${(0.14 + k * 0.32) * (1 - edge * 0.6)})`;
          dot(px0 + nx * off, py0 + ny * off, 2 + Math.floor(rnd() * 2), 2, col);
        }
        if (!conc && frozen && k > 0.3 && Math.floor(d) % 3 === 0) {
          // Frozen ruts: two dark grooves along it
          for (const side of [-1, 1]) dot(px0 + nx * side * half * 0.45, py0 + ny * side * half * 0.45, 1, 1, 'rgba(40,36,30,0.5)');
        }
        if (!conc && wet && k > 0.4 && rnd() < 0.025) {
          // A puddle where the path dips
          dot(px0 - 4, py0 - 1, 8, 3, 'rgba(46,54,58,0.75)');
          dot(px0 - 2, py0 - 1, 4, 1, 'rgba(120,130,130,0.45)');
        }
      }
    }
  }

  // Oil on the concrete round the workshops and the pumps
  for (const b of s.buildings) {
    if (!OILY.includes(b.type) || (b.type === 'hq' && s.site !== 'gasstation')) continue;
    const r = rectOf(b);
    for (let y = r.y - 1; y <= r.y + r.h; y++) {
      for (let x = r.x - 1; x <= r.x + r.w; x++) {
        const rnd = seeded(x * 37 + y * 101 + 5);
        if (!isConcrete(s, x, y) || rnd() > 0.35) continue;
        let ox = x * TILE + 8 + rnd() * 14;
        let oy = y * TILE + 8 + rnd() * 14;
        for (let i = 0; i < 18; i++) {
          dot(ox, oy, 2, 2, 'rgba(18,16,14,0.32)');
          ox += Math.floor(rnd() * 3) - 1;
          oy += Math.floor(rnd() * 3) - 1;
        }
      }
    }
  }

  // Fading marks: scorch, then drag marks, then blood on top
  const order = { scorch: 0, drag: 1, blood: 2 };
  for (const m of [...(s.marks ?? [])].sort((a, b) => order[a.k] - order[b.k])) {
    const fade = Math.max(0, 1 - (day - m.day) / MARK_DAYS[m.k]);
    if (fade <= 0) continue;
    const rnd = seeded(Math.round(m.x * 97 + m.y * 131 + m.day * 7));
    const cx = m.x * TILE;
    const cy = m.y * TILE;
    if (m.k === 'scorch') {
      for (let i = 0; i < 60; i++) {
        const a = rnd() * Math.PI * 2;
        const d = rnd() * 18;
        dot(cx + 16 + Math.cos(a) * d, cy + 16 + Math.sin(a) * d * 0.8, 3, 2, `rgba(14,10,8,${(0.5 * fade * (1 - d / 22)).toFixed(2)})`);
      }
      for (let i = 0; i < 8; i++) dot(cx + 4 + rnd() * 24, cy + 4 + rnd() * 24, 1, 1, `rgba(140,136,128,${(0.6 * fade).toFixed(2)})`); // ash
    } else if (m.k === 'drag') {
      const a = m.a ?? 0;
      for (let i = 0; i < 26; i++) {
        const wob = Math.sin(i * 0.5 + rnd()) * 1.5;
        const px0 = cx + Math.cos(a) * i * 1.6 - Math.sin(a) * wob;
        const py0 = cy + Math.sin(a) * i * 1.6 + Math.cos(a) * wob;
        if (rnd() < 0.8) dot(px0, py0, 2, 1, `rgba(74,20,16,${(0.55 * fade * (1 - i / 34)).toFixed(2)})`);
      }
    } else {
      // A pool and spatters: red at first, drying brown, fading into the dirt
      const cols = day - m.day < 2 ? BLOOD : ['#3e2418', '#4a2a1c', '#34201a'];
      g.globalAlpha = 0.9 * fade;
      dot(cx - 2, cy - 1, 5, 3, cols[0]);
      dot(cx - 1, cy - 2, 3, 1, cols[1]);
      for (let i = 0; i < 7; i++) dot(cx - 5 + rnd() * 10, cy - 4 + rnd() * 8, 1 + Math.floor(rnd() * 2), 1, cols[Math.floor(rnd() * 3)]);
      g.globalAlpha = 1;
    }
  }

  // Puddles lying in the low spots while it rains (step 15e)
  if (wet) {
    for (const pd of puddleSpots(s)) {
      dot(pd.x - 1, pd.y - 1, pd.w + 2, 4, 'rgba(30,26,20,0.35)');
      dot(pd.x, pd.y - 1, pd.w, 3, 'rgba(52,62,66,0.8)');
      dot(pd.x + 1, pd.y - 1, Math.max(1, pd.w - 4), 1, 'rgba(130,140,142,0.45)');
    }
  }

  // Snow piled against the fence while it snows, deeper each day it keeps on
  const deep = snowDepth(s);
  if (deep > 0) {
    const top = TILE * 0.75;
    const bottom = WORLD - TILE * 0.25;
    for (let x = TILE / 2; x < WORLD - TILE / 2; x += 2) {
      const hgt = Math.round(deep * (3 + 2 * Math.sin(x * 0.07) + Math.sin(x * 0.31)));
      if (hgt <= 0) continue;
      dot(x, top, 2, hgt, 'rgba(232,236,242,0.9)'); // drifted in under the north fence
      dot(x, bottom - hgt, 2, hgt, 'rgba(232,236,242,0.9)'); // and banked against the south
      dot(x, bottom + 2, 2, Math.max(1, hgt - 1), 'rgba(232,236,242,0.75)');
    }
    for (let y = TILE; y < WORLD - TILE / 2; y += 2) {
      const wd = Math.round(deep * (3 + 2 * Math.sin(y * 0.09)));
      dot(TILE / 2 + 3, y, wd, 2, 'rgba(232,236,242,0.85)');
      dot(WORLD - TILE / 2 - 3 - wd, y, wd, 2, 'rgba(232,236,242,0.85)');
    }
  }

  // Litter
  for (const j of s.junk ?? []) drawJunk(dot, j.x * TILE, j.y * TILE, j.k);
  return c;
}

/** One bit of litter: a can, paper, a bottle, a rag, a box, a bone, a scrap of tyre, a wrapper. */
function drawJunk(dot: (x: number, y: number, w: number, h: number, col: string) => void, x: number, y: number, k: number): void {
  if (k === 0) { dot(x, y, 2, 3, '#1c1a18'); dot(x, y, 1, 2, '#8a8a80'); }
  else if (k === 1) { dot(x, y, 3, 2, '#a8a08a'); dot(x + 1, y + 1, 2, 1, '#8a826e'); }
  else if (k === 2) { dot(x, y, 1, 3, '#3e5a3a'); dot(x, y - 1, 1, 1, '#2a3a28'); dot(x, y, 1, 1, '#6a8a62'); }
  else if (k === 3) { dot(x, y, 3, 2, '#5a5048'); dot(x + 1, y, 2, 1, '#6e645a'); }
  else if (k === 4) { dot(x, y, 5, 4, '#1c1610'); dot(x + 1, y, 3, 3, '#7a6444'); dot(x + 1, y, 3, 1, '#8a7452'); }
  else if (k === 5) { dot(x, y, 4, 1, '#bcb49c'); dot(x - 1, y - 1, 1, 1, '#bcb49c'); dot(x + 4, y + 1, 1, 1, '#bcb49c'); }
  else if (k === 6) { dot(x, y, 4, 2, '#1e1c1a'); dot(x, y, 4, 1, '#2e2c2a'); }
  else { dot(x, y, 2, 2, '#6a3a30'); dot(x, y, 1, 1, '#8a5a40'); }
}

// ---------- Shadows ----------

interface Caster { im: Img; x: number; y: number; flip?: boolean }
interface Sun { kx: number; ky: number; alpha: number }

const SHADE: Record<WeatherId, number> = { clear: 1, heat: 1.1, rain: 0.35, storm: 0.2, fog: 0.15, snow: 0.45 };

/**
 * Where the sun throws shadows, or null at night. It crosses from east to west, so shadows lean
 * left in the morning and right in the evening, longest at dawn and dusk. Clouds, rain and fog
 * soften them.
 */
function sunOf(s: GameState): Sun | null {
  const h = s.time % 24;
  const day = clamp(Math.min(h - 5.5, 19.5 - h) / 2, 0, 1); // fades in after dawn, out at dusk
  const alpha = 0.36 * day * (SHADE[s.weather?.kind] ?? 1);
  if (alpha < 0.02) return null;
  const p = clamp((h - 6) / 13, 0, 1);
  return { kx: 0.25 + 0.75 * (2 * p - 1), ky: 0.45 + 0.25 * Math.abs(2 * p - 1), alpha };
}

/** A solid black copy of a picture's solid parts: the shape it casts. Faint pixels (baked shadows, stains) cast nothing. */
const casts = new WeakMap<Img, HTMLCanvasElement>();
function castOf(im: Img): HTMLCanvasElement {
  let c = casts.get(im);
  if (c) return c;
  const [cv, x] = canvasOf(im.width, im.height);
  x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, im.width, im.height);
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 0;
    d.data[i + 3] = d.data[i + 3] > 160 ? 255 : 0;
  }
  x.putImageData(d, 0, 0);
  casts.set(im, cv);
  return cv;
}

const [shadeCanvas, shx] = canvasOf(1, 1);

/**
 * Lays each thing's shape flat on the ground from its foot, sheared away from the sun. They're
 * all drawn solid on one layer first, then laid down at once, so where two shadows overlap the
 * ground doesn't get darker twice.
 */
function castShadows(list: Caster[], sun: Sun): void {
  if (shadeCanvas.width !== vp.DW || shadeCanvas.height !== vp.DH) {
    shadeCanvas.width = vp.DW;
    shadeCanvas.height = vp.DH;
  }
  shx.setTransform(1, 0, 0, 1, 0, 0);
  shx.clearRect(0, 0, vp.DW, vp.DH);
  shx.imageSmoothingEnabled = false;
  for (const c of list) {
    const w = c.im.width;
    const h = c.im.height;
    const lean = sun.kx * h;
    const foot = c.y + h;
    if (sx(Math.max(c.x + w, c.x + w + lean)) < 0 || sx(Math.min(c.x, c.x + lean)) > vp.DW || sy(foot) < 0 || sy(foot - sun.ky * h) > vp.DH) continue;
    shx.setTransform(c.flip ? -S : S, 0, -sun.kx * S, sun.ky * S, vp.ox + (c.x + lean + (c.flip ? w : 0)) * S, vp.oy + (foot - sun.ky * h) * S);
    shx.drawImage(castOf(c.im), 0, 0);
  }
  shx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = sun.alpha;
  ctx.drawImage(shadeCanvas, 0, 0);
  ctx.globalAlpha = 1;
}

// ---------- Light and weather ----------

const SKY: [number, [number, number, number]][] = [
  // Gritty light: a washed-out day, a blood-orange dusk, a cold night that stays readable
  [0, [66, 72, 104]],
  [4.8, [66, 72, 104]],
  [6.4, [170, 120, 118]],
  [8, [232, 228, 208]],
  [16.8, [232, 228, 208]],
  [18.4, [212, 112, 80]],
  [19.8, [62, 52, 88]],
  [21, [66, 72, 104]],
  [24, [66, 72, 104]],
];

function ambient(h: number): [number, number, number] {
  for (let i = 0; i < SKY.length - 1; i++) {
    const [h0, c0] = SKY[i];
    const [h1, c1] = SKY[i + 1];
    if (h >= h0 && h <= h1) {
      const k = (h - h0) / (h1 - h0);
      return [lerp(c0[0], c1[0], k), lerp(c0[1], c1[1], k), lerp(c0[2], c1[2], k)];
    }
  }
  return SKY[0][1];
}

// ---------- Rain, drawn in the scene ----------
// Under the light, so it is dim at night and shines where the lamps are; in art pixels, so it
// matches everything else. It slants with the wind, sheets of it sweep across in a storm, and
// drops splash on the ground.

const rainDrops = Array.from({ length: 460 }, () => ({ x: Math.random(), y: Math.random(), v: 0.8 + Math.random() * 0.45, l: Math.random() }));
const splashes: { x: number; y: number; life: number }[] = [];
let rainT = 0;
let rainDX = 0; // how far the wind has pushed the rain sideways, in screen pixels

function drawRain(s: GameState, dt: number): void {
  const kind = s.weather?.kind;
  if (kind !== 'rain' && kind !== 'storm') {
    splashes.length = 0;
    return;
  }
  const storm = kind === 'storm';
  const P = S; // one art pixel on screen
  const DW = vp.DW;
  const DH = vp.DH;
  const fall = (storm ? 2.3 : 1.7) * DH; // screen pixels a second
  const slant = (storm ? 0.3 : 0.1) + gustNow * (storm ? 0.5 : 0.22); // across for every pixel down
  rainT += dt;
  rainDX += dt * fall * slant;
  const n = storm ? rainDrops.length : 240;
  const len = storm ? 7 : 5;
  for (let i = 0; i < n; i++) {
    const d = rainDrops[i];
    const y = ((d.y * (DH + 60) + rainT * fall * d.v) % (DH + 60)) - 40;
    const x = (((d.x * DW + rainDX * d.v) % DW) + DW) % DW;
    // In a storm the rain comes in sheets that sweep across
    const a = storm ? 0.28 + 0.22 * Math.max(0, Math.sin((x / DW) * 7 - rainT * 2.6)) + 0.1 * d.l : 0.24 + 0.12 * d.l;
    const x0 = Math.round(x / P) * P;
    const y0 = Math.round(y / P) * P;
    ctx.fillStyle = `rgba(170,190,210,${a.toFixed(2)})`;
    for (let j = 0; j < len - 1; j++) ctx.fillRect(x0 + Math.round(j * slant) * P, y0 + j * P, P, P);
    ctx.fillStyle = `rgba(214,226,236,${Math.min(1, a + 0.2).toFixed(2)})`; // the drop itself, at the front
    ctx.fillRect(x0 + Math.round((len - 1) * slant) * P, y0 + (len - 1) * P, P, P);
  }
  // Splashes where it hits the ground: a dot, then a little crown, then gone
  const SPLASH = 0.2;
  let born = dt * (storm ? 110 : 55);
  while (born > 0 && splashes.length < 220) {
    if (born >= 1 || Math.random() < born) splashes.push({ x: Math.round((Math.random() * DW) / P) * P, y: Math.round((Math.random() * DH) / P) * P, life: 0 });
    born -= 1;
  }
  for (let i = splashes.length - 1; i >= 0; i--) {
    const sp = splashes[i];
    sp.life += dt;
    if (sp.life >= SPLASH) {
      splashes.splice(i, 1);
      continue;
    }
    const k = sp.life / SPLASH;
    ctx.fillStyle = `rgba(200,214,228,${(0.55 * (1 - k)).toFixed(2)})`;
    if (k < 0.35) ctx.fillRect(sp.x, sp.y, P, P);
    else {
      ctx.fillRect(sp.x - P, sp.y - P, P, P);
      ctx.fillRect(sp.x + P, sp.y - P, P, P);
      ctx.fillRect(sp.x - 2 * P, sp.y, P, P);
      ctx.fillRect(sp.x + 2 * P, sp.y, P, P);
    }
  }
}

const WEATHER_LIGHT: Record<WeatherId, [number, number, number]> = {
  clear: [1, 1, 1], heat: [1.04, 1, 0.92], rain: [0.74, 0.78, 0.88], storm: [0.55, 0.6, 0.74], fog: [0.9, 0.91, 0.92], snow: [1.02, 1.03, 1.06],
};

const [lightCanvas, lctx] = canvasOf(1, 1);

function glow(x: number, y: number, r: number, color: string, alpha: number): void {
  const px = sx(x);
  const py = sy(y);
  const pr = r * S;
  if (px + pr < 0 || py + pr < 0 || px - pr > vp.DW || py - pr > vp.DH) return;
  const g = lctx.createRadialGradient(px, py, 0, px, py, pr);
  g.addColorStop(0, `rgba(${color},${alpha})`);
  g.addColorStop(0.45, `rgba(${color},${alpha * 0.45})`);
  g.addColorStop(1, `rgba(${color},0)`);
  lctx.fillStyle = g;
  lctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
}

function drawLighting(s: GameState, t: number): number {
  if (lightCanvas.width !== vp.DW || lightCanvas.height !== vp.DH) {
    lightCanvas.width = vp.DW;
    lightCanvas.height = vp.DH;
  }
  const [r0, g0, b0] = ambient(s.time % 24);
  // Clouds: rain dims and cools the light, a storm turns the day to dusk
  const [wr, wg, wb] = WEATHER_LIGHT[s.weather?.kind] ?? [1, 1, 1];
  const r = Math.min(255, r0 * wr);
  const g = Math.min(255, g0 * wg);
  const b = Math.min(255, b0 * wb);
  const dark = clamp((255 - g) / 190, 0, 1);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
  lctx.fillRect(0, 0, vp.DW, vp.DH);
  if (dark > 0.02) {
    lctx.globalCompositeOperation = 'lighter';
    const flick = 0.9 + 0.06 * Math.sin(t * 13) + 0.04 * Math.sin(t * 29 + 1);
    const working = new Set(s.survivors.map((v) => v.site).filter(Boolean));
    for (const bd of s.buildings) {
      const d = BUILDINGS[bd.type];
      const fx = bd.x * TILE;
      const fy = bd.y * TILE;
      if (bd.type === 'hq') {
        const p = spritePosOf(bd);
        const spots = HQ_SPOTS[site];
        spots.glows.forEach((gl, i) => glow(p.x + gl.x, p.y + gl.y, gl.r * flick, i === 0 ? '255,196,110' : '255,170,90', (i === 0 ? 0.85 : 0.5) * dark));
        if (spots.lamp) glow(p.x + spots.lamp.x, p.y + spots.lamp.y + 10, 60, '255,226,160', 0.8 * dark);
      } else if (bd.built && bd.type !== 'farm' && bd.type in HOUSE_SPOTS) {
        const lit = bd.workers.length > 0 || bd.type === 'shelter' || bd.type === 'commons';
        const p = spritePos(bd.type, bd.x, bd.y);
        const spots = HOUSE_SPOTS[bd.type as HouseId];
        if (lit) glow(p.x + spots.door.x, p.y + spots.door.y, 26 * flick, '255,196,110', 0.65 * dark);
        // String lights, a lookout's lantern
        if (lit) for (const l of spots.lamps ?? []) glow(p.x + l.x, p.y + l.y + 1, 10 * flick, '255,214,140', 0.7 * dark);
        if (spots.fire && bd.workers.length) glow(p.x + spots.fire.x, p.y + spots.fire.y, 34 * flick, '255,140,60', 0.5 * dark);
        if (bd.type === 'radio' && bd.workers.length && Math.sin(t * 4) > 0.3) {
          const bc = HOUSE_SPOTS.radio.beacon!;
          glow(p.x + bc.x, p.y + bc.y, 12, '255,50,30', 0.9 * dark);
        }
      } else if (fires.has(bd.id)) {
        // A fire barrel lights up everything within 2 tiles
        const p = spritePosOf(bd);
        const f2 = flick * (0.94 + 0.06 * Math.sin(t * 21 + bd.id));
        glow(p.x + 7, p.y + 8, 88 * f2, '255,150,70', 1 * dark);
        glow(p.x + 7, p.y + 8, 60 * f2, '255,170,90', 1 * dark);
        glow(p.x + 7, p.y + 2, 30 * f2, '255,214,120', 1 * dark);
      } else if (!bd.built && working.has(siteKeyBuilding(bd))) {
        // A work lamp on busy building sites
        glow(fx + (d.w * TILE) / 2, fy + d.h * TILE - 4, 38, '255,226,170', 0.55 * dark);
      }
    }
    // The Generator's floodlights: a hard white light on the pole, and pools of it over every building
    if (floodlit(s)) {
      const hum = 0.97 + 0.03 * Math.sin(t * 60);
      for (const bd of s.buildings) {
        if (!bd.built || bd.type === 'pit' || bd.type === 'firetrap') continue;
        const d = BUILDINGS[bd.type];
        if (bd.type === 'generator') {
          const p = spritePos('generator', bd.x, bd.y);
          const l = HOUSE_SPOTS.generator.lamps![0];
          glow(p.x + l.x, p.y + l.y + 2, 150 * hum, '226,232,255', 0.9 * dark);
          glow(p.x + l.x, p.y + l.y + 2, 30, '255,255,240', 1 * dark);
        } else glow(bd.x * TILE + (d.w * TILE) / 2, bd.y * TILE + (d.h * TILE) / 2, (40 + 14 * Math.max(d.w, d.h)) * hum, '214,222,250', 0.55 * dark);
      }
    }
    // A failing lamp at the gas station: steady for a while, then it stutters
    const w = world!;
    const failing = Math.sin(t * 0.55) < -0.35;
    if (w.lamp && (!failing || Math.sin(t * 47) * Math.sin(t * 13) > 0.15)) glow(w.lamp.x, w.lamp.y + 10, 56, '255,226,160', 0.75 * dark);
    // Far off: the plant's lights, a wildfire, the factions' fires
    lifeGlows(s, glow, dark);
    // Survivors carry a small lantern after dark
    for (const v of s.survivors) {
      const wk = walkers.get(v.id);
      if (wk && wk.alpha > 0) glow(wk.x, wk.y - 6, 26, '255,214,150', 0.42 * dark * wk.alpha);
    }
  }
  lctx.globalCompositeOperation = 'source-over';
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(lightCanvas, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  return dark;
}

const grain = (() => {
  const [c, x] = canvasOf(128, 128);
  const d = x.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random() < 0.5 ? 0 : 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = Math.random() < 0.35 ? 255 : 0;
  }
  x.putImageData(d, 0, 0);
  return c;
})();

function drawWindmill(t: number): void {
  const { x, y } = world!.windmill;
  const A = art.A;
  sprite(A.windmill[0], x, y - 16);
  sprite(A.windmill[1], x + 3, y - 32);
  sprite(A.windmill[2], x + 2, y - 38);
  const fan = A.windmill[4];
  ctx.save();
  ctx.translate(sx(x + 8), sy(y - 36));
  ctx.rotate(t * 1.6);
  ctx.drawImage(fan, (-fan.width / 2) * S, (-fan.height / 2) * S, fan.width * S, fan.height * S);
  ctx.restore();
  sprite(A.windmill[3], x + 6, y - 38);
}

// ---------- Marks drawn on top (they stay readable at night) ----------

function brackets(x: number, y: number, w: number, h: number, color: string): void {
  const L = 5;
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    rect(dx > 0 ? cx : cx - L, dy > 0 ? cy : cy - 1, L, 1, color);
    rect(dx > 0 ? cx : cx - 1, dy > 0 ? cy : cy - L, 1, L, color);
  }
}

function bar(x: number, y: number, w: number, frac: number): void {
  rect(x - 1, y - 1, w + 2, 4, 'rgba(10,8,6,0.85)');
  rect(x, y, w * clamp(frac, 0, 1), 2, '#e8c24a');
}

/** A small label. y is its top edge, or its bottom edge when fromBottom is true (world pixels). */
function pill(text: string, cx: number, y0: number, color: string, fromBottom = false): void {
  const r = vp.dpr;
  ctx.font = `bold ${Math.round(10 * r)}px system-ui, sans-serif`;
  const tw = ctx.measureText(text).width;
  const w = tw + 10 * r;
  const h = 15 * r;
  const x = Math.round(sx(cx) - w / 2);
  const y = Math.round(sy(y0) - (fromBottom ? h : 0));
  ctx.fillStyle = 'rgba(14,12,10,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4 * r);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 0.5 * r);
}

function drawMarks(s: GameState, view: View): void {
  for (const deb of s.debris) {
    const x = deb.x * TILE;
    const y = deb.y * TILE;
    if (deb.marked) {
      brackets(x + 2, y + 2, TILE - 4, TILE - 4, '#e8c24a');
      if (deb.progress > 0) bar(x + 5, y + TILE - 5, TILE - 10, deb.progress / clearHours(deb));
    }
    if (view.selectedDebris && view.selectedDebris.x === deb.x && view.selectedDebris.y === deb.y) brackets(x, y, TILE, TILE, '#ffffff');
  }
  for (const b of s.buildings) {
    const d = BUILDINGS[b.type];
    const r = rectOf(b);
    const x = r.x * TILE;
    const y = r.y * TILE;
    const w = r.w * TILE;
    const h = r.h * TILE;
    if (!b.built) bar(x + 5, y + h - 6, w - 10, b.progress / d.buildHours);
    // Inside the building's own base, so it never sits on the building in front
    else if (d.workers) pill(`${b.workers.length}/${d.workers}`, x + w / 2, y + h - 1, b.workers.length ? '#f0e8d4' : '#ffb3a0', true);
    if (view.selectedBuilding === b.id) {
      brackets(x, y, w, h, '#ffffff');
      pill(buildingName(s, b), x + w / 2, spritePosTop(b) - 14, '#ffffff');
    }
  }
  if (view.ghost) {
    const g = view.ghost;
    const d = BUILDINGS[g.type];
    const fake: Building = { id: -1, type: g.type, x: g.x, y: g.y, built: true, progress: 0, workers: [] };
    if (g.type === 'farm') farmTiles(fake, s, 0, 1, true);
    else {
      const p = spritePos(g.type, g.x, g.y);
      sprite(houseOf(g.type)!, p.x, p.y, false, 0.8);
    }
    rect(g.x * TILE, g.y * TILE, d.w * TILE, d.h * TILE, g.ok ? 'rgba(90,220,110,0.28)' : 'rgba(230,70,60,0.38)');
    brackets(g.x * TILE, g.y * TILE, d.w * TILE, d.h * TILE, g.ok ? '#5ade6e' : '#e6463c');
  }
}

function spritePosTop(b: Building): number {
  if (b.type === 'farm') return b.y * TILE;
  const p = spritePosOf(b);
  return p.y + roofOf(houseOf(b.type)!); // the top of what's drawn: a roof, a mast, a stovepipe
}

// ---------- The frame ----------

export function drawPixel(
  c: CanvasRenderingContext2D, W: number, H: number, s: GameState, cam: Camera, view: View, a: Art, dt: number,
): void {
  ctx = c;
  art = a;
  vp = viewport(cam, W, H);
  S = vp.S;
  clockT += dt;
  site = s.site;
  now = s.time;
  windNow = windOf(s);
  gustNow = windGust(clockT, windNow, s.weather?.kind === 'storm');
  flagPhase += dt * (1.2 + gustNow * 7);
  const key = `${s.site}:${s.ground}:${s.gaps.map((g) => `${g.x},${g.y},${g.patch ? 1 : 0}`).join(';')}:${(s.mends ?? []).length}:${(s.graves ?? []).length}:${Math.floor(s.time / 24)}:${isWet(s)}`;
  if (worldArt !== a || worldFor !== key) {
    world = buildWorld(s);
    worldArt = a;
    worldFor = key;
  }
  const w = world!;
  const t = performance.now() / 1000;
  updateWalkers(s, dt);
  updateParticles(s, dt);
  for (const cr of w.crows) cr.a += cr.speed * dt;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0e0c0a';
  ctx.fillRect(0, 0, vp.DW, vp.DH);
  ctx.drawImage(w.ground, sx(-MARGIN), sy(-MARGIN), w.ground.width * S, w.ground.height * S);
  // Worn paths, mud, weeds, litter, blood and scorch (step 15d), redrawn as they change
  const dkey = `${Math.floor(s.time)}:${s.site}:${s.weather?.kind}:${s.weather?.days}:${s.junk?.length ?? 0}:${s.marks?.length ?? 0}:${s.buildings.length}`;
  if (dkey !== decalFor || !decals) {
    decals = buildDecals(s);
    decalFor = dkey;
  }
  ctx.drawImage(decals, sx(-DECAL_PAD), sy(-DECAL_PAD), decals.width * S, decals.height * S);

  // Flat things on the ground
  for (const cp of w.corpses) sprite(art.A.corpse[cp.frames[Math.floor(t * 6) % 3]], cp.x, cp.y);
  for (const b of s.buildings) {
    if (!b.built) drawFoundation(b);
    if (b.type === 'farm') farmTiles(b, s, t, b.built ? 1 : clamp(b.progress / BUILDINGS.farm.buildHours, 0, 1));
    else if (b.built) {
      const r = rectOf(b);
      rect(r.x * TILE + 1, (r.y + r.h) * TILE - 2, r.w * TILE - 2, 3, 'rgba(0,0,0,0.3)');
    }
  }

  // Shadows cast by the sun, under everything that stands up
  const sun = sunOf(s);
  if (sun) {
    const casters: Caster[] = w.props.filter((p) => !p.flat).map((p) => ({ im: p.im, x: p.x, y: p.y, flip: p.flip }));
    casters.push({ im: w.gate.im, x: w.gate.x, y: w.gate.y });
    for (const b of s.buildings) {
      if (!b.built || b.type === 'pit' || b.type === 'firetrap') continue;
      if (b.type === 'farm') casters.push({ im: art.A.scarecrow[0], x: b.x * TILE + 3, y: b.y * TILE + 2 });
      else {
        const p = spritePosOf(b);
        casters.push({ im: houseOf(b.type)!, x: p.x, y: p.y });
      }
    }
    for (const deb of s.debris) {
      if (!deb.tree) continue;
      const im = art.trees[(deb.x * 5 + deb.y * 3) % art.trees.length];
      casters.push({ im, x: deb.x * TILE, y: deb.y * TILE + TILE - im.height + 2, flip: (deb.x + deb.y) % 2 === 0 });
    }
    castShadows(casters, sun);
  }

  // Everything that stands up, drawn back to front
  const list: { y: number; draw: () => void }[] = [];
  for (const p of w.props) list.push({ y: p.sortY, draw: () => sprite(p.im, p.x, p.y, p.flip) });
  for (const b of s.buildings) {
    if (b.type === 'farm') {
      if (b.built) {
        const sc = art.A.scarecrow[0];
        list.push({ y: b.y * TILE + 2 + sc.height, draw: () => sprite(sc, b.x * TILE + 3, b.y * TILE + 2) });
      }
    } else list.push({ y: (b.y + rectOf(b).h) * TILE, draw: () => drawBuilding(b, t) });
  }
  for (const deb of s.debris) {
    if (deb.tree) {
      const im = art.trees[(deb.x * 5 + deb.y * 3) % art.trees.length];
      list.push({ y: deb.y * TILE + 30, draw: () => sprite(im, deb.x * TILE, deb.y * TILE + TILE - im.height + 2, (deb.x + deb.y) % 2 === 0) });
      continue;
    }
    const im = art.rubble[(deb.x * 7 + deb.y * 13) % art.rubble.length];
    list.push({ y: deb.y * TILE + 26, draw: () => sprite(im, deb.x * TILE, deb.y * TILE) });
  }
  for (const v of s.survivors) if (!v.away) list.push({ y: v.y * TILE, draw: () => drawSurvivor(v) });
  // Animals, crows on the fence, and the Hollows out past it (render-life.ts, step 15e)
  lifeItems(s, art, pen, dt, t, (y, draw) => list.push({ y, draw }));
  const cake = cakeAt(s);
  if (cake) list.push({ y: cake.y * TILE + 1, draw: () => drawCake(cake.x * TILE, cake.y * TILE, t) });
  list.push({ y: w.windmill.y, draw: () => drawWindmill(t) });
  if (!s.gaps.some((g) => g.x * TILE === w.gate.x && g.y === MAP_SIZE - 1)) list.push({ y: w.gate.y + w.gate.im.height, draw: () => drawGate(s, w.gate) });
  list.sort((a2, b2) => a2.y - b2.y);
  for (const item of list) item.draw();

  // Smoke and dust
  for (const p of particles) {
    const k = p.life / p.max;
    if (p.kind === 'smoke') {
      const f = art.A.smoke[Math.min(art.A.smoke.length - 1, Math.floor(k * art.A.smoke.length))];
      sprite(f, p.x - f.width / 2, p.y - p.z - f.height / 2, false, 0.55 * (1 - k));
    } else {
      ctx.globalAlpha = 0.6 * (1 - k);
      rect(p.x, p.y - p.z, k < 0.4 ? 2 : 1, k < 0.4 ? 2 : 1, '#9a8a72');
      ctx.globalAlpha = 1;
    }
  }

  // Crows taking off, smoke on the horizon, leaves, breath in the cold, rain on the puddles
  lifeAir(s, art, pen, dt, t, s.survivors.filter((v) => !v.away && !v.sleeping).map((v) => {
    const wk = walkers.get(v.id);
    return { id: v.id, x: wk?.x ?? v.x * TILE, y: wk?.y ?? v.y * TILE, awake: (wk?.alpha ?? 0) > 0.5 };
  }));

  // Crows circling overhead, with shadows on the ground
  for (const cr of w.crows) {
    const x = cr.cx + Math.cos(cr.a) * cr.r;
    const y = cr.cy + Math.sin(cr.a) * cr.r * 0.55;
    rect(x - 2, y, 4, 1, 'rgba(0,0,0,0.25)');
    const f = art.A.crow[Math.floor(t * 9 + cr.a) % 3];
    sprite(f, x - f.width / 2, y - cr.h, Math.cos(cr.a + Math.PI / 2) < 0);
  }

  // Ash drifting down
  const span = WORLD + MARGIN * 2;
  for (const f of w.ash) {
    const x = ((((f.x + Math.sin(t * 0.5 + f.phase) * 10 + t * 3 + MARGIN) % span) + span) % span) - MARGIN;
    const y = ((((f.y + t * 7 + f.phase * 40 + MARGIN) % span) + span) % span) - MARGIN;
    const dx = sx(x);
    const dy = sy(y);
    if (dx < 0 || dy < 0 || dx > vp.DW || dy > vp.DH) continue;
    ctx.fillStyle = f.phase > 5 ? '#8c887c' : '#6e6b62';
    ctx.fillRect(dx, dy, S, S);
  }

  // Low fog rolling across the ground, thicker after dark
  const dk = clamp((255 - ambient(s.time % 24)[1]) / 190, 0, 1);
  for (const f of w.fog) {
    const x = ((((f.x + t * f.v + MARGIN) % span) + span) % span) - MARGIN;
    const pxx = sx(x);
    const pyy = sy(f.y);
    const pr = f.r * S;
    if (pxx + pr < 0 || pyy + pr < 0 || pxx - pr > vp.DW || pyy - pr > vp.DH) continue;
    const g = ctx.createRadialGradient(pxx, pyy, 0, pxx, pyy, pr);
    g.addColorStop(0, `rgba(150,158,148,${0.1 + dk * 0.12})`);
    g.addColorStop(1, 'rgba(150,158,148,0)');
    ctx.fillStyle = g;
    ctx.fillRect(pxx - pr, pyy - pr, pr * 2, pr * 2);
  }

  drawRain(s, dt);
  const dark = drawLighting(s, t);

  // Heavy vignette
  const vg = ctx.createRadialGradient(vp.DW / 2, vp.DH / 2, Math.min(vp.DW, vp.DH) * 0.3, vp.DW / 2, vp.DH / 2, Math.max(vp.DW, vp.DH) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, `rgba(4,6,4,${0.45 + dark * 0.3})`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, vp.DW, vp.DH);

  // Film grain, one grain per art pixel, shifting every frame
  ctx.globalAlpha = 0.055;
  const gx = -Math.floor(Math.random() * 64) * S;
  const gy = -Math.floor(Math.random() * 64) * S;
  const gw = grain.width * S;
  for (let y = gy; y < vp.DH; y += gw) for (let x = gx; x < vp.DW; x += gw) ctx.drawImage(grain, x, y, gw, gw);
  ctx.globalAlpha = 1;

  drawMarks(s, view);
  drawBubbles(s);
}

// ---------- Speech bubbles (talk.ts, step 15f) ----------

/** Splits a line into rows that fit a width, at spaces. */
function wrap(text: string, max: number): string[] {
  const rows: string[] = [];
  let row = '';
  for (const word of text.split(' ')) {
    const next = row ? `${row} ${word}` : word;
    if (row && ctx.measureText(next).width > max) {
      rows.push(row);
      row = word;
    } else row = next;
  }
  if (row) rows.push(row);
  return rows;
}

/** Little speech bubbles over the heads of whoever's talking, drawn on top so they read at night. */
function drawBubbles(s: GameState): void {
  const r = vp.dpr;
  ctx.font = `${Math.round(11 * r)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const b of bubblesNow(s)) {
    const w = walkers.get(b.id);
    if (!w || w.alpha < 0.5) continue; // indoors or out of the base: nobody sees it
    const fade = Math.min(1, (s.time - b.from) * 6, (b.until - s.time) * 6);
    const rows = wrap(b.text, 150 * r);
    const lh = 13 * r;
    const bw = Math.max(...rows.map((t) => ctx.measureText(t).width)) + 12 * r;
    const bh = rows.length * lh + 8 * r;
    const cx = sx(w.x);
    const top = sy(w.y - 26) - bh - 5 * r;
    const x = Math.round(Math.min(vp.DW - bw - 4 * r, Math.max(4 * r, cx - bw / 2)));
    const y = Math.round(Math.max(4 * r, top));
    if (cx < -bw || cx > vp.DW + bw || y > vp.DH) continue;
    ctx.globalAlpha = 0.94 * fade;
    ctx.fillStyle = '#e9e2cf';
    ctx.strokeStyle = '#1c1915';
    ctx.lineWidth = 1.5 * r;
    ctx.beginPath();
    ctx.roundRect(x, y, bw, bh, 5 * r);
    ctx.fill();
    ctx.stroke();
    // The tail, pointing down at whoever's talking
    const tx = Math.min(x + bw - 8 * r, Math.max(x + 8 * r, cx));
    ctx.beginPath();
    ctx.moveTo(tx - 4 * r, y + bh - 1);
    ctx.lineTo(tx, y + bh + 5 * r);
    ctx.lineTo(tx + 4 * r, y + bh - 1);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tx - 4 * r, y + bh);
    ctx.lineTo(tx, y + bh + 5 * r);
    ctx.lineTo(tx + 4 * r, y + bh);
    ctx.stroke();
    ctx.fillStyle = '#1c1915';
    rows.forEach((t, i) => ctx.fillText(t, x + bw / 2, y + 4 * r + lh * (i + 0.5) + 0.5 * r));
  }
  ctx.globalAlpha = 1;
}
