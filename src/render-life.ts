// The life round the base that nobody gives orders to (step 15e), drawn only: chickens and a goat
// at the Farmstead, rats round the food, a stray cat, crows on the fence that all fly up at once
// when Hollows come near, leaves blowing, breath steaming, rain on the puddles; and the world past
// the fence: Hollows out on the road, a crowd gathering in the trees before a night attack, smoke
// from a faction's fires, a wildfire, the plant's lights. Only what's really there: the Hollows on
// the road are the city's real wanderers, and the smoke is a real fire. Nothing here changes the
// game state.

import type { Art, Img } from './art';
import { seeded } from './art';
import { MAP_SIZE } from './data';
import { GameState, buildingAt, debrisAt, rectOf } from './state';
import { burning } from './fire';
import { CITY, SITE_POS, cityZone } from './city';
import { FACTIONS, FACTION_IDS } from './factions';
import { plantOn } from './plant';
import { gatherFrom, hollowsNear, takeSounds } from './life';
import { play } from './sound';
import { TILE, WORLD } from './view';
import { isWet, seasonOf } from './weather';

/** How the base screen lets us draw: world pixels in. */
export interface Pen {
  rect(x: number, y: number, w: number, h: number, c: string): void;
  sprite(im: Img, x: number, y: number, flip?: boolean, alpha?: number): void;
  alpha(a: number): void;
}

const N = MAP_SIZE;
const ROAD_X = -8 * TILE; // the old road west of the camp (render-pixel.ts)
const MARGIN = 12 * TILE;
const hourOf = (s: GameState) => ((s.time % 24) + 24) % 24;
const rnd = Math.random;
const between = (a: number, b: number) => a + rnd() * (b - a);

/** How hard the wind blows today, 0 to 1. */
export function windOf(s: GameState): number {
  return { storm: 1, rain: 0.6, snow: 0.45, clear: 0.35, heat: 0.12, fog: 0.05 }[s.weather?.kind ?? 'clear'] ?? 0.3;
}

const free = (s: GameState, px: number, py: number) => {
  const x = Math.floor(px / TILE);
  const y = Math.floor(py / TILE);
  return x >= 1 && y >= 1 && x < N - 1 && y < N - 1 && !buildingAt(s, x, y) && !debrisAt(s, x, y);
};

// ---------- Animals ----------

interface Beast { x: number; y: number; tx: number; ty: number; wait: number; flip: boolean; kind: number; hide?: number }
let beastsFor = '';
let hens: Beast[] = [];
let goat: Beast | null = null;
let rats: Beast[] = [];
let cat: (Beast & { mode: 'walk' | 'sit' | 'sleep' }) | null = null;
let dog: (Beast & { mode: 'walk' | 'sit' | 'sleep' }) | null = null; // once one is taken in (kin.ts)

function resetBeasts(s: GameState): void {
  const r = rectOf(s.buildings.find((b) => b.type === 'hq')!);
  const ax = (r.x + r.w / 2) * TILE;
  const ay = (r.y + r.h + 1.5) * TILE;
  hens = s.site === 'farmstead' ? Array.from({ length: 4 }, (_, i) => ({ x: ax + i * 9 - 14, y: ay + (i % 2) * 6, tx: ax, ty: ay, wait: i, flip: i % 2 === 0, kind: i === 3 ? 1 : 0 })) : [];
  goat = s.site === 'farmstead' ? { x: ax + 40, y: ay, tx: ax + 40, ty: ay, wait: 2, flip: false, kind: 0 } : null;
  rats = Array.from({ length: 4 }, (_, i) => ({ x: r.x * TILE + i * 20, y: (r.y + r.h) * TILE + 1, tx: 0, ty: 0, wait: i, flip: false, kind: i, hide: 2 + i * 3 }));
  const k = seeded(s.seed)();
  cat = { x: ax + 30, y: ay + 20, tx: ax, ty: ay, wait: 3, flip: false, kind: Math.floor(k * 3), mode: 'sit' };
  dog = { x: ax - 24, y: ay + 10, tx: ax, ty: ay, wait: 2, flip: true, kind: Math.floor(k * 7) % 3, mode: 'sit' };
}

/** Walks a creature toward its target; true when it's there. */
function amble(b: Beast, speed: number, dt: number): boolean {
  const dx = b.tx - b.x;
  const dy = b.ty - b.y;
  const d = Math.hypot(dx, dy);
  if (d < speed * dt + 0.5) {
    b.x = b.tx;
    b.y = b.ty;
    return true;
  }
  b.x += (dx / d) * speed * dt;
  b.y += (dy / d) * speed * dt;
  if (Math.abs(dx) > 0.5) b.flip = dx > 0;
  return false;
}

/** A spot near a point on open ground, in world pixels. */
function spotNear(s: GameState, x: number, y: number, r: number): { x: number; y: number } {
  for (let i = 0; i < 12; i++) {
    const px = x + between(-r, r);
    const py = y + between(-r, r) * 0.6;
    if (free(s, px, py)) return { x: px, y: py };
  }
  return { x, y };
}

function burningFire(s: GameState): { x: number; y: number } | null {
  const b = s.buildings.find((o) => burning(s, o));
  return b ? { x: (b.x + 0.5) * TILE, y: (b.y + 1) * TILE + 4 } : null;
}

function updateBeasts(s: GameState, dt: number, t: number): void {
  const key = `${s.seed}:${s.site}`;
  if (key !== beastsFor) {
    beastsFor = key;
    resetBeasts(s);
  }
  const h = hourOf(s);
  const r = rectOf(s.buildings.find((b) => b.type === 'hq')!);
  const home = { x: (r.x + r.w / 2) * TILE, y: (r.y + r.h + 1.6) * TILE };
  // Hens scratch about by the barn; they're shut in at night
  for (const b of hens) {
    if (amble(b, 7, dt) && (b.wait -= dt) <= 0) {
      const p = spotNear(s, home.x, home.y + 10, 70);
      b.tx = p.x;
      b.ty = p.y;
      b.wait = between(1.5, 5);
    }
  }
  if (goat && amble(goat, 3, dt) && (goat.wait -= dt) <= 0) {
    const p = spotNear(s, home.x + 30, home.y + 20, 60);
    goat.tx = p.x;
    goat.ty = p.y;
    goat.wait = between(3, 8);
  }
  // Rats dash along the foot of the main building, where the food is, then freeze, then vanish
  for (const b of rats) {
    if (b.hide !== undefined && b.hide > 0) {
      b.hide -= dt;
      continue;
    }
    if (amble(b, 46, dt) && (b.wait -= dt) <= 0) {
      if (rnd() < 0.3) b.hide = between(4, 14);
      b.tx = between(r.x * TILE + 2, (r.x + r.w) * TILE - 2);
      b.ty = (r.y + r.h) * TILE + between(0, 3);
      b.wait = between(0.4, 2.5);
    }
  }
  // The cat: a nap in the sun, a slow walk, the warm side of a fire after dark; gone when Hollows are near
  if (cat && amble(cat, 11, dt)) {
    if ((cat.wait -= dt) <= 0) {
      const fire = h >= 19 || h < 6 ? burningFire(s) : null;
      const p = fire ? { x: fire.x + between(-14, 14), y: fire.y + between(6, 12) } : spotNear(s, home.x + between(-140, 140), home.y + between(-60, 80), 30);
      cat.tx = p.x;
      cat.ty = p.y;
      cat.wait = between(6, 18);
      cat.mode = 'walk';
    } else cat.mode = cat.wait > 6 && (h < 7 || h > 12) ? 'sleep' : 'sit';
  }
  // The dog: at someone's heels by day, asleep by the gate at night; at the fence, hackles up, when Hollows are near
  if (dog && s.kin?.dog && amble(dog, 22, dt)) {
    if ((dog.wait -= dt) <= 0) {
      const g = s.buildings.find((b) => b.type === 'hq');
      const gr = g ? rectOf(g) : null;
      const heel = s.survivors.filter((v) => !v.away && !v.sleeping);
      const v = heel.length && (h >= 6 && h < 21) ? heel[Math.floor(Math.random() * heel.length)] : null;
      const p = hollowsNear(s) && gr ? { x: (gr.x + gr.w / 2) * TILE + between(-20, 20), y: (N - 1.2) * TILE }
        : v ? { x: v.x * TILE + between(-10, 10), y: v.y * TILE + between(2, 8) }
          : gr ? { x: (gr.x + gr.w / 2) * TILE + between(-12, 12), y: (gr.y + gr.h + 1) * TILE } : { x: home.x, y: home.y };
      dog.tx = p.x;
      dog.ty = p.y;
      dog.wait = between(4, 12);
      dog.mode = 'walk';
    } else dog.mode = (h < 6 || h > 22) && !hollowsNear(s) ? 'sleep' : 'sit';
  }
  void t;
}

const HEN = ['#d8d0bc', '#8a5a34'];
const CAT = [['#b8723a', '#8a4e24'], ['#6a6660', '#4a4642'], ['#2a2624', '#1a1614']];

function drawHen(p: Pen, b: Beast, t: number): void {
  const peck = b.x === b.tx && Math.sin(t * 6 + b.kind * 3 + b.wait) > 0.4;
  const f = (dx: number, w = 1) => (b.flip ? -dx - w + 1 : dx);
  const x = Math.round(b.x);
  const y = Math.round(b.y);
  const col = HEN[b.kind];
  p.rect(x - 3, y, 6, 1, 'rgba(0,0,0,0.28)');
  p.rect(x + f(-2, 5), y - 4, 5, 3, '#1a1612');
  p.rect(x + f(-2, 4), y - 4, 4, 2, col);
  p.rect(x + f(2), y - 5, 1, 2, col); // tail
  const hy = peck ? y - 2 : y - 6;
  p.rect(x + f(-4, 2), hy, 2, 2, col);
  p.rect(x + f(-4), hy - 1, 1, 1, '#b0302a'); // comb
  p.rect(x + f(-5), hy + 1, 1, 1, '#d89a3a'); // beak
  p.rect(x + f(-1), y - 1, 1, 1, '#c08a3a');
  p.rect(x + f(1), y - 1, 1, 1, '#c08a3a');
}

function drawGoat(p: Pen, b: Beast, t: number): void {
  const f = (dx: number, w = 1) => (b.flip ? -dx - w + 1 : dx);
  const x = Math.round(b.x);
  const y = Math.round(b.y);
  const graze = b.x === b.tx && Math.sin(t * 0.7 + b.wait) > 0;
  p.rect(x - 5, y, 10, 1, 'rgba(0,0,0,0.3)');
  for (const lx of [-4, -2, 2, 3]) p.rect(x + f(lx), y - 3, 1, 3, '#2a2420');
  p.rect(x + f(-5, 10), y - 8, 10, 5, '#1a1612');
  p.rect(x + f(-4, 8), y - 7, 8, 3, '#8a8070');
  p.rect(x + f(-3, 5), y - 7, 5, 1, '#a49a88');
  p.rect(x + f(4), y - 8, 1, 2, '#8a8070'); // tail
  const hy = graze ? y - 4 : y - 10;
  p.rect(x + f(-8, 4), hy, 4, 3, '#1a1612');
  p.rect(x + f(-7, 3), hy + 1, 3, 2, '#9a9080');
  p.rect(x + f(-6), hy - 1, 1, 1, '#4a4238'); // horn
  p.rect(x + f(-8), hy + 3, 1, 1, '#d8d0c0'); // beard
}

function drawRat(p: Pen, b: Beast): void {
  const flip = b.tx > b.x;
  const f = (dx: number, w = 1) => (flip ? -dx - w + 1 : dx);
  const x = Math.round(b.x);
  const y = Math.round(b.y);
  p.rect(x + f(-2, 4), y - 2, 4, 2, '#3a3430');
  p.rect(x + f(-3), y - 2, 1, 1, '#2a2420');
  p.rect(x + f(2, 3), y - 1, 3, 1, '#6a5a54'); // tail
}

function drawCat(p: Pen, c: NonNullable<typeof cat>, t: number): void {
  const [fur, dark] = CAT[c.kind];
  const f = (dx: number, w = 1) => (c.flip ? -dx - w + 1 : dx);
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  p.rect(x - 3, y, 7, 1, 'rgba(0,0,0,0.3)');
  if (c.mode === 'sleep') {
    p.rect(x - 3, y - 3, 7, 3, '#141210');
    p.rect(x - 2, y - 3, 5, 2, fur);
    p.rect(x - 1, y - 2, 3, 1, dark);
    return;
  }
  if (c.mode === 'sit') {
    p.rect(x - 2, y - 6, 4, 6, '#141210');
    p.rect(x - 1, y - 5, 3, 5, fur);
    p.rect(x - 1, y - 3, 3, 1, dark);
    p.rect(x - 2, y - 8, 3, 3, fur); // head
    p.rect(x - 2, y - 9, 1, 1, fur); // ears
    p.rect(x, y - 9, 1, 1, fur);
    const flick = Math.sin(t * 1.3 + c.kind) > 0.8 ? 1 : 0;
    p.rect(x + 2, y - 1 - flick, 2, 1, fur); // tail
    return;
  }
  const step = Math.floor(t * 6) % 2;
  p.rect(x + f(-3, 6), y - 5, 6, 3, '#141210');
  p.rect(x + f(-3, 5), y - 4, 5, 2, fur);
  p.rect(x + f(-1), y - 4, 1, 2, dark);
  p.rect(x + f(-5, 3), y - 6, 3, 3, fur);
  p.rect(x + f(-5), y - 7, 1, 1, fur);
  p.rect(x + f(3), y - 7, 1, 3, fur); // tail up
  p.rect(x + f(-3 + step), y - 2, 1, 2, dark);
  p.rect(x + f(1 - step), y - 2, 1, 2, dark);
}

const DOG = [['#7a5a3a', '#4e3824', '#c8b090'], ['#3a3632', '#22201c', '#8a8478'], ['#a8946a', '#6e5e40', '#d8ccb0']];

/** A rangy mutt: sat with one ear up, asleep curled tight, trotting, or rigid at the fence with its hackles up. */
function drawDog(p: Pen, d: NonNullable<typeof dog>, t: number, alert: boolean): void {
  const [fur, dark, pale] = DOG[d.kind];
  const f = (dx: number, w = 1) => (d.flip ? -dx - w + 1 : dx);
  const x = Math.round(d.x);
  const y = Math.round(d.y);
  p.rect(x - 5, y, 11, 1, 'rgba(0,0,0,0.3)');
  if (d.mode === 'sleep') {
    p.rect(x - 5, y - 4, 10, 4, '#141210');
    p.rect(x - 4, y - 4, 8, 3, fur);
    p.rect(x - 4, y - 2, 8, 1, dark);
    p.rect(x + f(2, 2), y - 4, 2, 2, pale); // muzzle tucked in
    return;
  }
  if (d.mode === 'sit' && !alert) {
    p.rect(x - 3, y - 8, 6, 8, '#141210');
    p.rect(x - 2, y - 7, 4, 7, fur);
    p.rect(x - 1, y - 4, 2, 3, pale); // chest
    p.rect(x + f(-3, 5), y - 11, 5, 4, fur); // head
    p.rect(x + f(-4, 2), y - 9, 2, 2, pale); // muzzle
    p.rect(x + f(-1), y - 12, 1, 1, dark); // one ear up
    p.rect(x + f(1), y - 11, 1, 2, dark); // one flopped
    const wag = Math.sin(t * 9 + d.kind) > 0.3 ? 1 : 0;
    p.rect(x + f(2 + wag, 2), y - 1, 2, 1, fur); // tail on the ground
    return;
  }
  // Walking, or rigid with its hackles up at something out in the dark
  const step = alert ? 0 : Math.floor(t * 8) % 2;
  p.rect(x + f(-5, 10), y - 7, 10, 5, '#141210');
  p.rect(x + f(-4, 8), y - 6, 8, 3, fur);
  p.rect(x + f(-4, 8), y - 4, 8, 1, dark);
  if (alert) p.rect(x + f(-3, 6), y - 7, 6, 1, dark); // hackles
  p.rect(x + f(-7, 4), y - 9, 4, 4, fur); // head, low when alert
  p.rect(x + f(-8, 2), y - 7 + (alert ? 1 : 0), 2, 2, pale);
  p.rect(x + f(-5), y - 10, 1, 1, dark);
  p.rect(x + f(4, 2), y - 8 - (alert ? 0 : step), 2, 1, fur); // tail
  for (const [lx, ph] of [[-4, step], [-2, 1 - step], [2, step], [3, 1 - step]]) p.rect(x + f(lx), y - 3 + (alert ? 0 : ph), 1, 3 - (alert ? 0 : ph), dark);
}

// ---------- Crows on the fence ----------

interface Crow { x: number; y: number; mode: 'sit' | 'in' | 'away'; vx: number; vy: number; px: number; py: number; flip: boolean; bob: number }
let crows: Crow[] = [];
let fled = -99; // game time the crows last took off all at once
let crowTimer = 0;

function updateCrows(s: GameState, art: Art, dt: number): void {
  const h = hourOf(s);
  const day = Math.floor(s.time / 24);
  const season = seasonOf(s);
  const fenceTop = TILE * 0.75 - (art.fences[s.site]?.h[0]?.height ?? 14) + 2;
  const want = h >= 6.3 && h < 20.2 && s.time - fled > 6 ? 3 + Math.floor(seeded(day * 31 + 7)() * 4) + (season === 'autumn' || season === 'winter' ? 2 : 0) : 0;
  if (hollowsNear(s)) {
    // Every one of them at once, up and away: a warning, if anyone's looking
    if (crows.some((c) => c.mode !== 'away')) fled = s.time;
    for (const c of crows) if (c.mode !== 'away') Object.assign(c, { mode: 'away', vx: between(-30, 30), vy: between(-55, -35) });
  } else if ((crowTimer -= dt) <= 0) {
    crowTimer = between(1.5, 5);
    const here = crows.filter((c) => c.mode !== 'away');
    if (here.length < want) {
      // One flies in and lands on a free stretch of fence
      const tx = between(2, N - 2);
      if (!s.gaps.some((g) => g.y === 0 && g.x === Math.floor(tx))) {
        const px = tx * TILE;
        crows.push({ x: px + between(-160, 160), y: fenceTop - 140, mode: 'in', vx: 0, vy: 0, px, py: fenceTop, flip: rnd() < 0.5, bob: rnd() * 6 });
      }
    } else if (here.length > want) {
      const c = here[Math.floor(rnd() * here.length)];
      Object.assign(c, { mode: 'away', vx: between(-40, 40), vy: between(-40, -25) });
    }
  }
  for (const c of crows) {
    if (c.mode === 'in') {
      const dx = c.px - c.x;
      const dy = c.py - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 2) Object.assign(c, { x: c.px, y: c.py, mode: 'sit' });
      else {
        c.x += (dx / d) * 60 * dt;
        c.y += (dy / d) * 60 * dt;
        c.flip = dx > 0;
      }
    } else if (c.mode === 'away') {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy -= 8 * dt;
      c.flip = c.vx > 0;
    }
  }
  crows = crows.filter((c) => c.y > -MARGIN - 200);
}

function drawCrow(p: Pen, art: Art, c: Crow, t: number): void {
  if (c.mode === 'sit') {
    const peck = Math.sin(t * 0.9 + c.bob * 5) > 0.85 ? 1 : 0;
    const f = (dx: number, w = 1) => (c.flip ? -dx - w + 1 : dx);
    const x = Math.round(c.x);
    const y = Math.round(c.y);
    p.rect(x + f(-1, 3), y - 3, 3, 3, '#121010');
    p.rect(x + f(2), y - 2, 1, 2, '#121010'); // tail
    p.rect(x + f(-2, 2), y - 4 + peck, 2, 2, '#121010');
    p.rect(x + f(-3), y - 3 + peck, 1, 1, '#3a3430'); // beak
    p.rect(x, y, 1, 1, '#2a2420');
    return;
  }
  const im = art.A.crow?.[Math.floor(t * 10 + c.bob) % 3];
  if (im) p.sprite(im, c.x - im.width / 2, c.y - im.height / 2, c.flip);
  else p.rect(c.x - 2, c.y, 5, 1, '#121010');
}

// ---------- The world past the fence ----------

interface Walker { x: number; y: number; v: number; anim: number }
let road: Walker[] = [];

/** How many Hollows are out on the road right now: the city's real wanderers, and a horde if one is close. */
function roadCount(s: GameState): number {
  const me = SITE_POS[s.site];
  let n = s.wild >= 15 ? Math.min(3, Math.ceil(s.wild / 45)) : 0;
  for (const h of s.hordes) if (Math.hypot(h.x - me.x, h.y - me.y) < 2.2) n += Math.min(12, Math.ceil(h.size / 5));
  return n;
}

function updateRoad(s: GameState, dt: number): void {
  const want = roadCount(s);
  while (road.length < want) {
    const down = rnd() < 0.5;
    road.push({ x: ROAD_X + between(6, 58), y: down ? -MARGIN - between(0, 300) : WORLD + MARGIN + between(0, 300), v: (down ? 1 : -1) * between(3.5, 6), anim: rnd() * 4 });
  }
  if (road.length > want) road.splice(want);
  for (const w of road) {
    w.y += w.v * dt;
    w.anim += Math.abs(w.v) * dt / 5;
    if (w.y > WORLD + MARGIN + 20 || w.y < -MARGIN - 20) {
      w.v = -w.v; // it shambles back the way it came, or another one does
      w.x = ROAD_X + between(6, 58);
    }
  }
}

function drawHollow(p: Pen, art: Art, x: number, y: number, dir: 'down' | 'up' | 'side', flip: boolean, anim: number, moving: boolean, alpha = 1): void {
  const fr = art.A.skinny;
  if (!fr?.length) {
    p.rect(x - 2, y - 12, 4, 12, '#3e4630');
    return;
  }
  const base = dir === 'down' ? 0 : dir === 'side' ? 3 : 6;
  const im = fr[base + (moving ? [0, 1, 0, 2][Math.floor(anim) % 4] : 0)] ?? fr[0];
  p.rect(x - 4, y - 1, 8, 2, 'rgba(0,0,0,0.3)');
  p.sprite(im, x - im.width / 2, y - im.height + (moving && Math.floor(anim) % 2 ? -1 : 0), flip, alpha);
}

/** Where the Hollows gathering for tonight stand: in the trees off each side they'll come from. */
function gathering(s: GameState): { x: number; y: number; flip: boolean; k: number }[] {
  const a = s.attack;
  const from = gatherFrom(s);
  if (!a || from === null || s.time < from) return [];
  const k = Math.min(1, (s.time - from) / Math.max(0.5, a.at - from));
  const per = Math.min(10, Math.ceil(a.size / 3 / a.sides.length));
  const out: { x: number; y: number; flip: boolean; k: number }[] = [];
  a.sides.forEach((side, si) => {
    const r = seeded(Math.floor(a.at * 10) + si * 101);
    const n = Math.ceil(per * k);
    for (let i = 0; i < n; i++) {
      const along = (2 + r() * (N - 4)) * TILE;
      const off = (4 + r() * 4) * TILE;
      const [x, y] = side === 'north' ? [along, -off] : side === 'south' ? [along, WORLD + off] : side === 'west' ? [-off + TILE * 3, along] : [WORLD + off, along];
      out.push({ x, y, flip: side === 'west', k: r() });
    }
  });
  return out;
}

/** Real fires on the horizon: each faction's home nearby (cook fires, while people live there), a wildfire. */
function horizon(s: GameState): { x: number; y: number; big: boolean }[] {
  const me = SITE_POS[s.site];
  const out: { x: number; y: number; big: boolean }[] = [];
  const at = (zx: number, zy: number, big: boolean) => {
    const dx = zx - me.x;
    const dy = zy - me.y;
    const d = Math.hypot(dx, dy) || 1;
    const k = WORLD / 2 + 10 * TILE;
    out.push({ x: WORLD / 2 + (dx / d) * k, y: WORLD / 2 + (dy / d) * k * 0.8, big });
  };
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    const z = cityZone(FACTIONS[id].home);
    if (!z || !f || f.gone || f.people <= 0 || Math.hypot(z.x - me.x, z.y - me.y) > 6) continue;
    at(z.x, z.y, false);
  }
  if (s.wildfire > 0) {
    const w = CITY.find((z) => z.woods);
    if (w) at(w.x, w.y, true);
  }
  return out;
}

/** A column of smoke going up far off: the same puffs as a chimney's, drifting with the wind. */
function drawSmokeColumn(p: Pen, art: Art, x: number, y: number, big: boolean, t: number, wind: number): void {
  const fr = art.A.smoke;
  const n = big ? 22 : 12;
  for (let i = 0; i < n; i++) {
    const k = (t * (big ? 0.05 : 0.035) + i / n) % 1;
    const h = k * (big ? 220 : 120);
    const cx = x + Math.sin(t * 0.4 + i * 1.7) * (2 + k * 6) + h * wind * 0.6;
    const a = (big ? 0.55 : 0.4) * Math.min(1, k * 6) * (1 - k);
    if (fr?.length) {
      const im = fr[Math.min(fr.length - 1, Math.floor(k * fr.length))];
      p.sprite(im, cx - im.width / 2, y - h - im.height / 2, i % 2 === 0, a);
      if (big) p.sprite(im, cx - im.width / 2 + 6, y - h - im.height / 2 + 4, i % 2 === 1, a * 0.8);
    } else {
      p.alpha(a);
      p.rect(cx - 3 - k * 6, y - h, 6 + k * 12, 4 + k * 6, big ? '#2a2622' : '#6a6862');
      p.alpha(1);
    }
  }
}

// ---------- Weather you can see ----------

interface Bit { x: number; y: number; life: number; max: number; vx: number; vy: number }
const leaves = Array.from({ length: 70 }, (_, i) => ({ x: Math.random() * (WORLD + MARGIN * 2) - MARGIN, y: Math.random() * (WORLD + MARGIN * 2) - MARGIN, p: Math.random() * 6, c: ['#8a4a1e', '#a8642a', '#6e3a1a', '#9a7a2a'][i % 4] }));
const breath: Bit[] = [];
const breathTimers = new Map<number, number>();

/** Spots where water lies after rain: low ground, the same every time for this base. */
let puddlesFor = '';
let puddleCache: { x: number; y: number; w: number }[] = [];
export function puddleSpots(s: GameState): { x: number; y: number; w: number }[] {
  const key = `${s.seed}:${s.site}:${s.buildings.length}:${s.debris.length}`;
  if (key === puddlesFor) return puddleCache;
  puddlesFor = key;
  const r = seeded(s.seed + 17);
  const out: { x: number; y: number; w: number }[] = [];
  for (let i = 0; i < 60 && out.length < 14; i++) {
    const x = (1.5 + r() * (N - 3)) * TILE;
    const y = (1.5 + r() * (N - 3)) * TILE;
    if (free(s, x, y) && free(s, x + 10, y)) out.push({ x, y, w: 6 + Math.floor(r() * 8) });
  }
  puddleCache = out;
  return out;
}

// ---------- Each frame ----------

/** Things on the ground that stand up, for the back-to-front list: animals, crows, Hollows past the fence. */
export function lifeItems(s: GameState, art: Art, p: Pen, dt: number, t: number, push: (y: number, draw: () => void) => void): void {
  updateBeasts(s, dt, t);
  updateCrows(s, art, dt);
  updateRoad(s, dt);
  const h = hourOf(s);
  const near = hollowsNear(s);
  const dayTime = h >= 6.5 && h < 19.6;
  if (dayTime) for (const b of hens) push(b.y, () => drawHen(p, b, t));
  if (goat && dayTime) push(goat.y, () => drawGoat(p, goat!, t));
  const lots = s.res.food >= 120 ? 1 + Math.min(3, Math.floor(s.res.food / 200) + ((s.junk?.length ?? 0) >= 15 ? 1 : 0)) : 0;
  const shown = Math.min(s.kin?.cat ? 1 : 9, dayTime ? Math.floor(lots / 2) : lots); // bolder in the dark; fewer with a cat about
  rats.slice(0, shown).forEach((b) => { if (!b.hide || b.hide <= 0) push(b.y, () => drawRat(p, b)); });
  if (cat && !near && s.kin?.cat) push(cat.y, () => drawCat(p, cat!, t)); // once a stray has moved in (kin.ts)
  if (dog && s.kin?.dog) push(dog.y, () => drawDog(p, dog!, t, near));
  for (const c of crows) if (c.mode === 'sit') push(c.y, () => drawCrow(p, art, c, t));
  // The road: the city's wanderers going about their business
  const fog = s.weather?.kind === 'fog' ? 0.45 : 1;
  for (const w of road) push(w.y, () => drawHollow(p, art, Math.round(w.x), Math.round(w.y), w.v > 0 ? 'down' : 'up', false, w.anim, true, fog));
  // Tonight's crowd gathering in the trees: they stand, sway, wait
  for (const g of gathering(s)) push(g.y, () => drawHollow(p, art, Math.round(g.x + Math.sin(t * 0.8 + g.k * 9) * 1.5), Math.round(g.y), 'side', g.flip, 0, false, fog));
}

/** Things in the air, drawn over everything: crows taking off, smoke on the horizon, leaves, breath, rain on the puddles. */
export function lifeAir(s: GameState, art: Art, p: Pen, dt: number, t: number, people: { id: number; x: number; y: number; awake: boolean }[]): void {
  const wind = windOf(s);
  for (const sm of horizon(s)) drawSmokeColumn(p, art, sm.x, sm.y, sm.big, t, wind);
  for (const c of crows) if (c.mode !== 'sit') drawCrow(p, art, c, t);
  const season = seasonOf(s);
  const kind = s.weather?.kind;
  // Leaves blowing through in autumn
  if (season === 'autumn' && kind !== 'snow') {
    const span = WORLD + MARGIN * 2;
    for (const l of leaves) {
      l.x += (10 + 40 * wind) * dt;
      l.y += (3 + Math.sin(t * 2 + l.p) * 8) * dt;
      l.x = ((((l.x + MARGIN) % span) + span) % span) - MARGIN;
      l.y = ((((l.y + MARGIN) % span) + span) % span) - MARGIN;
      const spin = Math.sin(t * 5 + l.p) > 0;
      p.rect(Math.round(l.x), Math.round(l.y), spin ? 2 : 1, 1, l.c);
    }
  }
  // Breath steaming in the cold
  if (season === 'winter' || kind === 'snow') {
    for (const v of people) {
      if (!v.awake) continue;
      const left = (breathTimers.get(v.id) ?? rnd() * 2) - dt;
      if (left <= 0) breath.push({ x: v.x - 1 + between(-1, 1), y: v.y - 14, life: 0, max: 1.3, vx: 3 + wind * 8, vy: -5 });
      breathTimers.set(v.id, left <= 0 ? between(1.6, 2.6) : left);
    }
  }
  for (const b of breath) {
    b.life += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const k = b.life / b.max;
    p.alpha(0.55 * (1 - k));
    p.rect(Math.round(b.x), Math.round(b.y), k < 0.4 ? 2 : 3, k < 0.4 ? 1 : 2, '#e8ecf0');
  }
  p.alpha(1);
  for (let i = breath.length - 1; i >= 0; i--) if (breath[i].life >= breath[i].max) breath.splice(i, 1);
  // Rain on the puddles: rings that open and go
  if (isWet(s)) {
    for (const pd of puddleSpots(s)) {
      for (let k = 0; k < 2; k++) {
        const ph = (t * (kind === 'storm' ? 1.6 : 1) + pd.x * 0.13 + k * 0.5) % 1;
        const rx = Math.round(pd.x + ((pd.x * 7 + k * 13 + Math.floor(t + k)) % pd.w));
        p.alpha(0.5 * (1 - ph));
        p.rect(rx - Math.round(ph * 2), Math.round(pd.y), 1 + Math.round(ph * 4), 1, '#a8b4b8');
      }
    }
    p.alpha(1);
  }
  // Far-off sounds the base just heard
  for (const snd of takeSounds()) play(snd.kind === 'alarm' ? 'alarm' : 'shot', snd.pan * 0.8, snd.kind === 'alarm' ? 0.18 : 0.22);
}

/** Lights far off at night: the plant running, a wildfire, the factions' fires. */
export function lifeGlows(s: GameState, glow: (x: number, y: number, r: number, color: string, alpha: number) => void, dark: number): void {
  for (const sm of horizon(s)) glow(sm.x, sm.y - 10, sm.big ? 140 : 40, sm.big ? '255,120,50' : '255,170,90', (sm.big ? 0.6 : 0.3) * dark);
  if (plantOn(s)) {
    const me = SITE_POS[s.site];
    const pl = cityZone(FACTIONS.grid.home);
    if (pl) {
      const dx = pl.x - me.x;
      const dy = pl.y - me.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 9) glow(WORLD / 2 + (dx / d) * (WORLD / 2 + 11 * TILE), WORLD / 2 + (dy / d) * (WORLD / 2 + 11 * TILE) * 0.8, 160, '220,230,255', 0.35 * dark);
    }
  }
}

/** For the decals: where snow has drifted against the fence, and how deep (0 to 1). */
export function snowDepth(s: GameState): number {
  if (s.weather?.kind !== 'snow') return 0;
  return Math.min(1, 0.35 + 0.22 * (s.weather.days - 1));
}
