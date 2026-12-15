// Draws the base in pixel art: ground and scenery, buildings, survivors, rubble, smoke,
// day and night lighting, fog and ash. Nothing here changes the game state.

import { BUILDINGS, BuildingId, MAP_SIZE, SiteId } from './data';
import { Building, GameState, Rect, Survivor, buildingName, clearHours, isConcrete, quartersOf, rectOf } from './state';
import { burning } from './fire';
import { siteKeyBuilding, siteKeyDebris } from './sim';
import { Art, HOUSE_SPOTS, HQ_SPOTS, HouseId, Img, SmallId, canvasOf, clamp, lerp, seeded } from './art';
import { Camera, TILE, View, Viewport, WORLD, viewport } from './view';
import { personFrame, personSprites } from './people';
import type { WeatherId } from './weather';

const MARGIN = 12 * TILE; // scenery drawn around the walled map
const A16 = 16; // one tileset tile

let art: Art;
let clockT = 0; // seconds, for idle breathing and work motions
let site: SiteId = 'farmstead';
let ctx: CanvasRenderingContext2D;
let vp: Viewport;
let S = 1;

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

interface Prop { im: Img; x: number; y: number; flip?: boolean; sortY: number }

interface World {
  ground: HTMLCanvasElement;
  props: Prop[];
  corpses: { x: number; y: number; frames: number[] }[];
  crows: { cx: number; cy: number; r: number; a: number; speed: number; h: number }[];
  fog: { x: number; y: number; r: number; v: number }[];
  ash: { x: number; y: number; phase: number }[];
  lamp: { x: number; y: number } | null; // the roadside station's lamp (not there when you live in it)
  windmill: { x: number; y: number };
}

let world: World | null = null;
let worldFor = '';
let worldArt: Art | null = null;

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
  const add = (im: Img, x: number, y: number, flip = false) => props.push({ im, x, y, flip, sortY: y + im.height });

  // The camp wall: a picket fence along the middle of the outer ring of tiles
  // with holes where it's broken (the Hollows come through those)
  const pick = A.fence[9];
  const side = A.fence[11];
  const open = s.gaps.filter((g) => !g.patch); // boarded-up gaps look like fence again
  const broken = (px: number, py: number) => open.some((g) => Math.floor(px / TILE) === g.x && Math.floor(py / TILE) === g.y);
  for (let x = TILE / 2; x < WORLD - TILE / 2; x += A16) {
    if (!broken(x + 8, TILE / 2)) add(pick, x, TILE * 0.75 - pick.height);
    if (!broken(x + 8, WORLD - TILE / 2)) add(pick, x, WORLD - TILE * 0.25 - pick.height);
  }
  for (let y = TILE * 0.75; y < WORLD - TILE * 0.5; y += A16) {
    if (!broken(TILE / 2, y + 8)) add(side, TILE / 2 - side.width / 2, y - side.height + A16);
    if (!broken(WORLD - TILE / 2, y + 8)) add(side, WORLD - TILE / 2 - side.width / 2, y - side.height + A16);
  }
  // A few loose boards lie in each gap
  for (const g of open) {
    add(A.fence[9], g.x * TILE + 4, g.y * TILE + TILE - A.fence[9].height + 2, true);
  }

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
  const busy = (x: number, y: number) =>
    inMap(x, y, 40) ||
    (x > roadX - 20 && x < roadX + 80) ||
    (x > gas.x - 30 && x < gas.x + 115 && y > gas.y - 20 && y < gas.y + 128) ||
    (x > WORLD + 3 * TILE && x < WORLD + 8 * TILE && y < -2 * TILE) ||
    (x > WORLD + TILE && x < WORLD + 4 * TILE && y > 3 * TILE && y < 7 * TILE) ||
    (x > WORLD + 2 * TILE && x < WORLD + 6.5 * TILE && y > WORLD - 6 * TILE && y < WORLD - 1 * TILE);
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
  return { ground, props, corpses, crows, fog, ash, lamp, windmill };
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
    } else w.moving = Math.max(0, w.moving - dt);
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
  // Walking, working at a building site or a job, or just standing and breathing
  const im = w.moving > 0
    ? personFrame(sp, w.dir, 'walk', w.anim)
    : v.site || v.job !== null
      ? personFrame(sp, w.dir, 'work', clockT * 4 + v.id)
      : personFrame(sp, w.dir, 'idle', (clockT + v.id * 0.37) % 1.7 < 0.3 ? 1 : 0);
  ctx.globalAlpha = w.alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(sx(w.x), sy(w.y) - S, im.width * 0.42 * S, 1.6 * S, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  sprite(im, w.x - im.width / 2, w.y - im.height, w.dir === 'side' && w.flip, w.alpha);
}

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
    sprite(im, p.x, p.y);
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
  sprite(im, p.x, p.y);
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
  const [r, g, b] = ambient(s.time % 24);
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
    // A failing lamp at the gas station: steady for a while, then it stutters
    const w = world!;
    const failing = Math.sin(t * 0.55) < -0.35;
    if (w.lamp && (!failing || Math.sin(t * 47) * Math.sin(t * 13) > 0.15)) glow(w.lamp.x, w.lamp.y + 10, 56, '255,226,160', 0.75 * dark);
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
  const key = `${s.site}:${s.ground}:${s.gaps.filter((g) => !g.patch).map((g) => `${g.x},${g.y}`).join(';')}`;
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
    const casters: Caster[] = w.props.map((p) => ({ im: p.im, x: p.x, y: p.y, flip: p.flip }));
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
  list.push({ y: w.windmill.y, draw: () => drawWindmill(t) });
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
}
