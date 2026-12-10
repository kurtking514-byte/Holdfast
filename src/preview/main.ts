// Holdfast pixel-art preview: a living scene of the camp built from the
// Zombie Apocalypse Tileset, to judge the look and feel. Not the real game.

const ART = '/art-local/zat/';
const T = 16; // art pixels per tile
const COLS = 50;
const ROWS = 30;
const WORLD_W = COLS * T;
const WORLD_H = ROWS * T;

type Img = HTMLImageElement | HTMLCanvasElement;
type Dir = 'down' | 'side' | 'up';

// ---------- Helpers ----------

let seed = 20261210;
function rnd(): number {
  // Seeded random, so the layout is the same on every reload.
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error(`Could not load ${src}`));
    im.src = src;
  });
}

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  return [c, x];
}

/** Copy an image, changing each visible pixel with fn. */
function recolor(src: Img, fn: (r: number, g: number, b: number) => [number, number, number]): HTMLCanvasElement {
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
 * The gritty color grade: drain about 40% of the color, darken a little,
 * and push toward a sickly cold green. Applied once to every sprite at load.
 */
function grade(r: number, g: number, b: number, k = 0.4, dim = 1): [number, number, number] {
  const lum = 0.3 * r + 0.59 * g + 0.11 * b;
  const dr = lerp(r, lum, k) * 0.84 * dim;
  const dg = lerp(g, lum, k) * 0.88 * dim;
  const db = lerp(b, lum, k) * 0.82 * dim;
  return [Math.round(Math.min(255, dr)), Math.round(Math.min(255, dg)), Math.round(Math.min(255, db))];
}

/** Survivors get a lighter grade so they stay easy to spot against the dirt and the undead. */
const gradeSurvivor = (r: number, g: number, b: number) => grade(r, g, b, 0.12, 1.12);

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// ---------- Art ----------

const A: Record<string, Img[]> = {};
const B: Record<string, Img> = {};

async function loadArt(): Promise<void> {
  const manifest = (await fetch(`${ART}manifest.json`).then((r) => r.json())) as Record<string, number>;
  await Promise.all(
    Object.entries(manifest).map(async ([key, n]) => {
      A[key] = await Promise.all(Array.from({ length: n }, (_, i) => loadImage(`${ART}${key}_${i}.png`)));
    }),
  );
  for (const name of ['barn_red', 'barn_brown', 'gas_station']) B[name] = await loadImage(`${ART}${name}.png`);
  // The rebuilt barns carry a stray tile in their top-left corner: clear it.
  for (const name of ['barn_red', 'barn_brown']) {
    const [c, x] = canvasOf(B[name].width, B[name].height);
    x.drawImage(B[name], 0, 0);
    x.clearRect(0, 0, 16, 16);
    B[name] = c;
  }
  // Grade everything except the survivors' frames, which get their shirt colors first.
  for (const key of Object.keys(A)) if (key !== 'player') A[key] = A[key].map((f) => recolor(f, grade));
  for (const key of Object.keys(B)) B[key] = recolor(B[key], grade);
}

// ---------- Screen and camera ----------

const canvas = document.getElementById('c') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const [lightCanvas, lctx] = canvasOf(1, 1);
let DW = 0;
let DH = 0;
let S = 3; // device pixels per art pixel (always a whole number, so pixels stay crisp)
let zoomOffset = 0;
const cam = { x: 0, y: 0, vx: 0, vy: 0 };
let shake = 0;
let shakeX = 0;
let shakeY = 0;

function viewW() { return DW / S; }
function viewH() { return DH / S; }

function clampCam(): void {
  cam.x = viewW() >= WORLD_W ? (WORLD_W - viewW()) / 2 : clamp(cam.x, 0, WORLD_W - viewW());
  cam.y = viewH() >= WORLD_H ? (WORLD_H - viewH()) / 2 : clamp(cam.y, 0, WORLD_H - viewH());
}

function resize(): void {
  const cx = cam.x + viewW() / 2 || 25 * T;
  const cy = cam.y + viewH() / 2 || 15 * T;
  const dpr = window.devicePixelRatio || 1;
  DW = Math.round(innerWidth * dpr);
  DH = Math.round(innerHeight * dpr);
  canvas.width = DW;
  canvas.height = DH;
  lightCanvas.width = DW;
  lightCanvas.height = DH;
  const base = Math.max(2, Math.round(DH / 290));
  S = clamp(base + zoomOffset, 2, 12);
  cam.x = cx - viewW() / 2;
  cam.y = cy - viewH() / 2;
  clampCam();
}

const sx = (ax: number) => Math.round((ax - cam.x + shakeX) * S);
const sy = (ay: number) => Math.round((ay - cam.y + shakeY) * S);

function drawSprite(im: Img, ax: number, ay: number, flip = false, alpha = 1, scale = 1): void {
  const x = sx(ax);
  const y = sy(ay);
  const w = im.width * S * scale;
  const h = im.height * S * scale;
  if (x > DW || y > DH || x + w < 0 || y + h < 0) return;
  ctx.globalAlpha = alpha;
  if (flip) {
    ctx.save();
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
    ctx.drawImage(im, 0, 0, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(im, x, y, w, h);
  }
  ctx.globalAlpha = 1;
}

// ---------- The world ----------

const FENCE = { x0: 13, y0: 4, x1: 45, y1: 26, gateY0: 14, gateY1: 16 };
const FIRE = { x: 24 * T + 8, y: 19 * T + 8 };

interface Prop { im: Img; x: number; y: number; flip?: boolean; sortY?: number }
const props: Prop[] = [];
let ground: HTMLCanvasElement;
let groundCtx: CanvasRenderingContext2D;
let lamp = { x: 0, y: 0 };
let barnRed = { x: 0, y: 0 };
let barnBrown = { x: 0, y: 0 };
const windmill = { x: 41 * T, y: 9 * T, angle: 0 };
const corpses: { x: number; y: number; frames: number[] }[] = [];

function insideCamp(tx: number, ty: number, pad = 0): boolean {
  return tx >= FENCE.x0 - pad && tx <= FENCE.x1 + pad && ty >= FENCE.y0 - pad && ty <= FENCE.y1 + pad;
}

function buildWorld(): void {
  [ground, groundCtx] = canvasOf(WORLD_W, WORLD_H);
  const g = groundCtx;

  // Dirt everywhere, a few flowers
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const r = rnd();
      const im = r < 0.55 ? A.terrain[0] : r < 0.85 ? A.terrain[1] : r < 0.93 ? A.terrain[2] : A.terrain[3];
      g.drawImage(im, tx * T, ty * T);
      if (rnd() < 0.035 && !insideCamp(tx, ty)) g.drawImage(A.flowers[rnd() < 0.5 ? 0 : 1], tx * T, ty * T);
    }
  }

  // Road along the left side
  for (let ty = 0; ty < ROWS; ty++) {
    g.drawImage(A.road[0], 2 * T, ty * T);
    g.drawImage(A.road[ty % 2 ? 24 : 5], 3 * T, ty * T);
    g.drawImage(A.road[24], 4 * T, ty * T);
    g.drawImage(A.road[10], 5 * T, ty * T);
  }

  // Dirt path from the gate to the barn
  for (let tx = 6; tx <= 29; tx++) {
    if (tx >= 6 && tx <= 12) g.drawImage(A.path[2], tx * T, 15 * T);
    else if (tx > FENCE.x0) g.drawImage(A.path[2], tx * T, 15 * T);
  }
  for (let ty = 11; ty < 15; ty++) g.drawImage(A.path[3], 29 * T, ty * T);

  // Fields
  for (let ty = 6; ty <= 12; ty++) {
    for (let tx = 16; tx <= 20; tx++) g.drawImage(A.crop[ty < 9 ? 5 : 3], tx * T, ty * T);
    for (let tx = 22; tx <= 25; tx++) g.drawImage(A.crop[ty < 9 ? 2 : ty < 11 ? 1 : 0], tx * T, ty * T);
  }

  // Old blood outside the fence
  for (let i = 0; i < 34; i++) {
    // Most of it pooled along the outside of the fence, where the dead press
    const nearFence = i % 3 !== 0;
    const x = (nearFence ? rand(11.6, 12.8) : rand(6, 12)) * T;
    const y = rand(3, 27) * T;
    g.drawImage(A.blood[i % A.blood.length], Math.round(x), Math.round(y));
  }
  // A drag trail across the road
  for (let i = 0; i < 40; i++) {
    g.fillStyle = i % 4 === 0 ? '#5e1a12' : '#4a1410';
    g.fillRect(Math.round(2 * T + i * 1.6), Math.round(24 * T + Math.sin(i * 0.4) * 2 + rand(-1, 1)), 1, 1);
  }

  // Fence
  for (let tx = FENCE.x0; tx <= FENCE.x1; tx++) {
    props.push({ im: A.fence[9], x: tx * T, y: FENCE.y0 * T });
    props.push({ im: A.fence[9], x: tx * T, y: FENCE.y1 * T });
  }
  for (let ty = FENCE.y0 + 1; ty < FENCE.y1; ty++) {
    if (ty < FENCE.gateY0 || ty > FENCE.gateY1) props.push({ im: A.fence[11], x: FENCE.x0 * T + 6, y: ty * T });
    props.push({ im: A.fence[11], x: FENCE.x1 * T + 6, y: ty * T });
  }
  // Barricade across the gate
  props.push({ im: A.urban[2], x: FENCE.x0 * T, y: FENCE.gateY0 * T + 2 });
  props.push({ im: A.urban[2], x: FENCE.x0 * T, y: (FENCE.gateY0 + 1.2) * T + 2 });
  props.push({ im: A.urban[2], x: FENCE.x0 * T, y: (FENCE.gateY0 + 2.3) * T });

  // Buildings
  barnRed = { x: 27 * T, y: 5 * T + 4 };
  barnBrown = { x: 36 * T, y: 15 * T };
  props.push({ im: B.barn_red, ...barnRed });
  props.push({ im: B.barn_brown, ...barnBrown });
  props.push({ im: B.gas_station, x: 6 * T + 8, y: 1 * T });
  const lampIm = A.gas[2];
  lamp = { x: 6 * T - 4, y: 1 * T + B.gas_station.height - lampIm.height + 2 };
  props.push({ im: lampIm, ...lamp });

  // Camp props
  props.push({ im: A.straw[0], x: 33 * T, y: 8 * T });
  props.push({ im: A.straw[5], x: 34 * T + 4, y: 9 * T + 6 });
  props.push({ im: A.straw[1], x: 32 * T + 6, y: 9 * T + 4 });
  props.push({ im: A.barrel[1], x: 26 * T, y: 11 * T });
  props.push({ im: A.barrel[0], x: 26 * T + 10, y: 11 * T + 5 });
  props.push({ im: A.barrel[1], x: 41 * T, y: 20 * T });
  props.push({ im: A.scarecrow[0], x: 18 * T + 2, y: 8 * T });
  props.push({ im: A.tree[4], x: 43 * T, y: 23 * T });
  props.push({ im: A.tree[5], x: 16 * T, y: 23 * T + 4 });

  // Wrecks on the road
  props.push({ im: A.car[3], x: 2 * T + 6, y: 11 * T });
  props.push({ im: A.car[11], x: 3 * T + 12, y: 20 * T });
  props.push({ im: A.car[6], x: 7 * T, y: 18 * T });
  props.push({ im: A.car[12], x: 6 * T + 4, y: 21 * T });
  props.push({ im: A.car[13], x: 9 * T + 4, y: 16 * T + 10 });
  props.push({ im: A.urban[5], x: 6 * T + 2, y: 8 * T });
  props.push({ im: A.urban[6], x: 1 * T, y: 25 * T });

  // Trees and bushes outside the camp
  const treeIms = [A.tree[0], A.tree[1], A.tree[2], A.tree[8], A.tree[0]];
  const bushIms = [A.bush[1], A.bush[3], A.bush[4], A.bush[5], A.bush[7], A.bush[9]];
  let placed = 0;
  for (let tries = 0; tries < 600 && placed < 46; tries++) {
    const tx = Math.floor(rnd() * COLS);
    const ty = Math.floor(rnd() * ROWS);
    if (insideCamp(tx, ty, 1) || tx <= 6 || (tx < 13 && ty < 5) || (tx >= 46 && ty >= 19 && ty <= 26)) continue;
    const isTree = rnd() < 0.62;
    const im = isTree ? treeIms[Math.floor(rnd() * treeIms.length)] : bushIms[Math.floor(rnd() * bushIms.length)];
    props.push({ im, x: tx * T + rnd() * 6, y: ty * T + rnd() * 6, flip: rnd() < 0.5 });
    placed++;
  }

  // A small graveyard
  for (let i = 0; i < 7; i++) props.push({ im: A.tomb[0], x: (46.4 + (i % 3) * 1.1) * T, y: (20 + Math.floor(i / 3) * 1.6) * T });

  // Bodies with flies
  corpses.push({ x: 8 * T, y: 23 * T, frames: [0, 3, 5] });
  corpses.push({ x: 10 * T + 6, y: 6 * T, frames: [1, 2, 4] });

  for (const p of props) p.sortY = p.y + p.im.height;
}

// ---------- Characters ----------

interface Char {
  frames: Img[];
  white: Img[];
  x: number;
  y: number;
  dir: Dir;
  flip: boolean;
  moving: boolean;
  anim: number;
  speed: number;
  phase: number;
  // survivors
  path?: { x: number; y: number }[];
  wp?: number;
  wait?: number;
  pause?: number;
  sitting?: boolean;
  flashlight?: boolean;
  face?: number; // facing angle, for the flashlight
  // undead
  undead?: boolean;
  tx?: number;
  ty?: number;
  pressing?: number;
  kvx?: number;
  kvy?: number;
  hit?: number;
  top?: boolean;
}

const chars: Char[] = [];

function survivorFrames(shirt: string): Img[] {
  const [r, g, b] = hexRgb(shirt);
  return A.player.map((f) =>
    recolor(f, (pr, pg, pb) => {
      if (pr > 225 && pg > 225 && pb > 225) return gradeSurvivor(r, g, b);
      if (pr > 170 && pg > 170 && pb > 170) return gradeSurvivor(Math.round(r * 0.72), Math.round(g * 0.72), Math.round(b * 0.72));
      return gradeSurvivor(pr, pg, pb);
    }),
  );
}

function whiteFrames(frames: Img[]): Img[] {
  return frames.map((f) => recolor(f, () => [255, 255, 255]));
}

function addSurvivor(shirt: string, path: [number, number][], opts: Partial<Char> = {}): void {
  const frames = survivorFrames(shirt);
  chars.push({
    frames,
    white: frames,
    x: path[0][0] * T,
    y: path[0][1] * T,
    dir: 'down',
    flip: false,
    moving: false,
    anim: Math.random() * 4,
    speed: 14,
    phase: Math.random() * 10,
    path: path.map(([x, y]) => ({ x: x * T, y: y * T })),
    wp: 1 % path.length,
    wait: Math.random() * 2,
    pause: 1.5,
    face: 0,
    ...opts,
  });
}

function addUndead(kind: 'skinny' | 'kid' | 'big'): void {
  const top = Math.random() < 0.25;
  const x = top ? rand(16, 44) * T : rand(5, 12) * T;
  const y = top ? rand(0.5, 3) * T : rand(2, 28) * T;
  const speed = kind === 'kid' ? rand(11, 14) : kind === 'big' ? rand(4, 5.5) : rand(5.5, 9);
  chars.push({
    frames: A[kind],
    white: whiteFrames(A[kind]),
    x,
    y,
    dir: 'side',
    flip: false,
    moving: true,
    anim: Math.random() * 4,
    speed,
    phase: Math.random() * 10,
    undead: true,
    top,
    pressing: 0,
    kvx: 0,
    kvy: 0,
    hit: 0,
  });
  pickFenceTarget(chars[chars.length - 1]);
}

function pickFenceTarget(z: Char): void {
  if (z.top) {
    z.tx = clamp(z.x / T + rand(-4, 4), FENCE.x0 + 1, FENCE.x1 - 1) * T;
    z.ty = FENCE.y0 * T + 4;
  } else {
    z.tx = FENCE.x0 * T - rand(2, 6);
    z.ty = clamp(z.y / T + rand(-5, 5), FENCE.y0 + 1, FENCE.y1 - 0.5) * T;
  }
}

function spawnCast(): void {
  addSurvivor('#c9873a', [[17, 13.6], [20.5, 13.6], [24.5, 13.6], [24.5, 10.3], [20.5, 10.3], [17, 10.3]], { pause: 2.2 });
  addSurvivor('#4e8a86', [[14.9, 6.2], [14.9, 13], [14.9, 24.4], [14.9, 17]], { pause: 2.5, speed: 12, flashlight: true });
  addSurvivor('#a8483a', [[29.6, 12.2], [33.6, 12.6], [38.6, 22.2], [33, 17.2]], { pause: 1.6, speed: 16 });
  addSurvivor('#5a6e9c', [[40, 11], [43, 13.5], [40.5, 14.5]], { pause: 3, speed: 10 });
  // Two people resting by the fire
  addSurvivor('#7d8a4a', [[22.6, 20.1]], { sitting: true, dir: 'side', flip: true });
  addSurvivor('#9a6a9a', [[26.1, 20.2]], { sitting: true, dir: 'side', flip: false });
  addSurvivor('#c4b07a', [[24.5, 21.6]], { sitting: true, dir: 'up' });

  for (let i = 0; i < 9; i++) addUndead('skinny');
  for (let i = 0; i < 3; i++) addUndead('kid');
  for (let i = 0; i < 2; i++) addUndead('big');
}

const WALK = [0, 1, 0, 2];

function frameOf(c: Char): Img {
  const base = c.dir === 'down' ? 0 : c.dir === 'side' ? 3 : 6;
  const step = c.moving ? WALK[Math.floor(c.anim) % 4] : 0;
  return c.frames[base + step];
}

function faceToward(c: Char, dx: number, dy: number): void {
  if (Math.abs(dx) > Math.abs(dy) * 0.8) {
    c.dir = 'side';
    c.flip = dx > 0; // the side frames are drawn facing left
  } else {
    c.dir = dy > 0 ? 'down' : 'up';
  }
  c.face = Math.atan2(dy, dx);
}

function updateChar(c: Char, dt: number, t: number): void {
  if (c.sitting) {
    c.moving = false;
    return;
  }
  if (c.undead) {
    // Knockback from explosions
    if (c.kvx || c.kvy) {
      c.x += c.kvx! * dt;
      c.y += c.kvy! * dt;
      c.kvx! *= Math.pow(0.02, dt);
      c.kvy! *= Math.pow(0.02, dt);
      if (Math.hypot(c.kvx!, c.kvy!) < 2) c.kvx = c.kvy = 0;
    }
    c.hit = Math.max(0, c.hit! - dt);
    if (c.pressing! > 0) {
      c.pressing! -= dt;
      c.moving = Math.sin(t * 9 + c.phase) > 0.2; // shuffling against the fence
      if (c.moving) c.anim += dt * 6;
      // Clawing at the fence: wood splinters fly, blood drips into the dirt
      if (Math.random() < dt * 0.5) {
        const fx = c.top ? c.x : FENCE.x0 * T + 7;
        const fy = c.top ? FENCE.y0 * T + 12 : c.y - 3;
        particles.push({ x: fx, y: fy, z: 4, vx: rand(-14, 14), vy: rand(-6, 6), vz: rand(10, 30), life: 0, max: rand(0.6, 1.1), size: 1, kind: 'debris' });
      }
      if (Math.random() < dt * 0.25) {
        groundCtx.fillStyle = Math.random() < 0.5 ? '#4a1410' : '#5e1a12';
        groundCtx.fillRect(Math.round(c.x + rand(-3, 3)), Math.round(c.y + rand(-1, 2)), 1, 1);
      }
      if (c.pressing! <= 0) pickFenceTarget(c);
      return;
    }
    const dx = c.tx! - c.x;
    const dy = c.ty! - c.y;
    const d = Math.hypot(dx, dy);
    if (d < 1.5) {
      c.pressing = rand(4, 10);
      if (c.top) { c.dir = 'down'; } else { c.dir = 'side'; c.flip = true; }
      return;
    }
    // Lurching walk: speed rises and falls, body sways
    const lurch = 0.55 + 0.45 * Math.sin(t * 2.3 + c.phase);
    const v = c.speed * lurch * dt;
    c.x += (dx / d) * v + Math.sin(t * 3 + c.phase) * 0.12;
    c.y += (dy / d) * v;
    c.moving = true;
    c.anim += dt * (3 + c.speed * 0.35) * lurch;
    faceToward(c, dx, dy);
    return;
  }

  // Survivors follow their route
  if (c.wait! > 0) {
    c.wait! -= dt;
    c.moving = false;
    return;
  }
  const p = c.path![c.wp!];
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.6) {
    c.wp = (c.wp! + 1) % c.path!.length;
    c.wait = c.pause! * rand(0.6, 1.4);
    c.moving = false;
    return;
  }
  const v = Math.min(d, c.speed * dt);
  c.x += (dx / d) * v;
  c.y += (dy / d) * v;
  c.moving = true;
  c.anim += dt * 7;
  faceToward(c, dx, dy);
}

function drawChar(c: Char, t: number): void {
  const f = frameOf(c);
  // Flash white for a moment when hit
  const im = c.hit! > 0 && Math.floor(c.hit! * 20) % 2 === 0 ? c.white[c.frames.indexOf(f)] : f;
  // Resting survivors breathe: a one-pixel rise now and then
  const breathe = c.sitting && Math.sin(t * 2.2 + c.phase) > 0.55 ? -1 : 0;
  // Soft shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(sx(c.x), sy(c.y) - S, im.width * 0.42 * S, 1.6 * S, 0, 0, Math.PI * 2);
  ctx.fill();
  drawSprite(im, c.x - im.width / 2, c.y - im.height + breathe, c.flip);
  // Red eyes on the undead (none from behind). Remembered so they can glow at night.
  if (c.undead && c.dir !== 'up' && !(c.hit! > 0)) {
    const ey = c.y - im.height + (im.height > 13 ? 4 : 3);
    const pts = c.dir === 'down' ? [[c.x - 2, ey], [c.x + 1, ey]] : [[c.x + (c.flip ? 1 : -2), ey]];
    for (const [x, y] of pts) {
      px(x, y, 1, '#c8241a');
      eyes.push({ x, y });
    }
  }
}

const eyes: { x: number; y: number }[] = [];

// ---------- Effects ----------

interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; kind: 'fire' | 'ember' | 'smoke' | 'debris' | 'gib' }
const particles: Particle[] = [];
const explosions: { x: number; y: number; age: number }[] = [];
const flashes: { x: number; y: number; age: number }[] = [];
const fireflies: { x: number; y: number; phase: number }[] = [];
const crows: { cx: number; cy: number; r: number; a: number; speed: number; h: number }[] = [];

function spawnEffects(): void {
  for (let i = 0; i < 70; i++) fireflies.push({ x: rand(0, COLS) * T, y: rand(0, ROWS) * T, phase: rand(0, 10) });
  for (let i = 0; i < 9; i++) fog.push({ x: rand(0, WORLD_W), y: rand(2, 28) * T, r: rand(40, 90), v: rand(3, 7) });
  crows.push({ cx: 21 * T, cy: 9 * T, r: 60, a: 0, speed: 0.7, h: 34 });
  crows.push({ cx: 21 * T, cy: 9 * T, r: 44, a: 2.2, speed: 0.85, h: 40 });
  crows.push({ cx: 9 * T, cy: 22 * T, r: 30, a: 4, speed: 1.1, h: 26 });
}

let smokeTimer = 0;

function updateEffects(dt: number): void {
  // Campfire flames and embers
  for (let i = 0; i < 70 * dt; i++) {
    particles.push({ x: FIRE.x + rand(-3, 3), y: FIRE.y + rand(-1, 1), z: 0, vx: rand(-2, 2), vy: 0, vz: rand(10, 18), life: 0, max: rand(0.35, 0.8), size: Math.random() < 0.4 ? 2 : 1, kind: 'fire' });
  }
  if (Math.random() < dt * 4) particles.push({ x: FIRE.x + rand(-2, 2), y: FIRE.y, z: 4, vx: rand(-4, 4), vy: 0, vz: rand(14, 24), life: 0, max: rand(1.2, 2.2), size: 1, kind: 'ember' });

  // Chimney smoke
  smokeTimer -= dt;
  if (smokeTimer <= 0) {
    smokeTimer = 0.7;
    particles.push({ x: barnRed.x + 69, y: barnRed.y + 4, z: 0, vx: rand(1.5, 3.5), vy: 0, vz: rand(5, 8), life: 0, max: 3.4, size: 1, kind: 'smoke' });
  }

  for (const p of particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.kind === 'debris' || p.kind === 'gib') {
      p.vz -= 120 * dt;
      if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; }
    }
    if (p.kind === 'ember') p.vx += Math.sin(p.life * 6) * 10 * dt;
  }
  for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life >= particles[i].max) particles.splice(i, 1);

  for (const e of explosions) e.age += dt;
  for (let i = explosions.length - 1; i >= 0; i--) if (explosions[i].age > 0.6) explosions.splice(i, 1);
  for (const f of flashes) f.age += dt;
  for (let i = flashes.length - 1; i >= 0; i--) if (flashes[i].age > 0.7) flashes.splice(i, 1);
  for (const c of crows) c.a += c.speed * dt;
}

function explode(x: number, y: number): void {
  explosions.push({ x, y, age: 0 });
  flashes.push({ x, y, age: 0 });
  shake = 0.6;
  for (let i = 0; i < 26; i++) {
    const a = rand(0, Math.PI * 2);
    const v = rand(20, 70);
    particles.push({ x, y, z: 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: rand(30, 80), life: 0, max: rand(0.8, 1.5), size: Math.random() < 0.3 ? 2 : 1, kind: 'debris' });
  }
  // Scorch mark on the ground
  groundCtx.fillStyle = 'rgba(15,10,8,0.55)';
  for (let i = 0; i < 18; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(0, 9);
    groundCtx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.7), 2, 2);
  }
  for (const c of chars) {
    if (!c.undead) continue;
    const dx = c.x - x;
    const dy = c.y - y;
    const d = Math.hypot(dx, dy);
    if (d > 46) continue;
    const k = (1 - d / 46) * 140;
    c.kvx = (dx / (d || 1)) * k;
    c.kvy = (dy / (d || 1)) * k;
    c.hit = 0.4;
    c.pressing = 0;
    for (let i = 0; i < 3; i++) {
      groundCtx.drawImage(A.blood[Math.floor(Math.random() * A.blood.length)], Math.round(c.x - 6 + rand(-4, 4)), Math.round(c.y - 5 + rand(-3, 3)));
    }
    for (let i = 0; i < 8; i++) {
      const a = Math.atan2(dy, dx) + rand(-0.8, 0.8);
      const v = rand(25, 60);
      particles.push({ x: c.x, y: c.y - 4, z: 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: rand(20, 50), life: 0, max: rand(0.7, 1.2), size: Math.random() < 0.3 ? 2 : 1, kind: 'gib' });
    }
    setTimeout(() => pickFenceTarget(c), 900);
  }
}

// ---------- Time of day and lighting ----------

let hour = 18.2;
let autoTime = true;
let dayCount = 4;

const SKY: [number, [number, number, number]][] = [
  // Gritty light: a washed-out day, a blood-orange dusk, a cold dark night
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

function darkness(h: number): number {
  return clamp((255 - ambient(h)[1]) / 190, 0, 1);
}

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

function glow(x: number, y: number, r: number, color: string, alpha: number): void {
  const px = sx(x);
  const py = sy(y);
  const pr = r * S;
  const g = lctx.createRadialGradient(px, py, 0, px, py, pr);
  g.addColorStop(0, `rgba(${color},${alpha})`);
  g.addColorStop(0.45, `rgba(${color},${alpha * 0.45})`);
  g.addColorStop(1, `rgba(${color},0)`);
  lctx.fillStyle = g;
  lctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
}

function drawLighting(t: number): number {
  const [r, g, b] = ambient(hour);
  const dark = clamp((255 - g) / 190, 0, 1);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
  lctx.fillRect(0, 0, DW, DH);
  lctx.globalCompositeOperation = 'lighter';
  if (dark > 0.02) {
    const flick = 0.9 + 0.06 * Math.sin(t * 13) + 0.04 * Math.sin(t * 29 + 1);
    glow(FIRE.x, FIRE.y - 2, 78 * flick, '255,150,70', 0.95 * dark);
    glow(FIRE.x, FIRE.y - 2, 30 * flick, '255,210,140', 0.8 * dark);
    // A failing lamp: steady for a while, then it stutters
    const failing = Math.sin(t * 0.55) < -0.35;
    const lampOn = !failing || Math.sin(t * 47) * Math.sin(t * 13) > 0.15;
    if (lampOn) glow(lamp.x + 20, lamp.y + 8, 56, '255,226,160', 0.75 * dark);
    glow(barnRed.x + 40, barnRed.y + 58, 26, '255,196,110', 0.8 * dark);
    glow(barnBrown.x + 40, barnBrown.y + 58, 22, '255,196,110', 0.6 * dark);
    for (const c of chars) {
      if (!c.flashlight) continue;
      const px = sx(c.x);
      const py = sy(c.y - 6);
      const len = 70 * S;
      lctx.save();
      lctx.translate(px, py);
      lctx.rotate(c.face ?? 0);
      const gr = lctx.createRadialGradient(0, 0, 0, 0, 0, len);
      gr.addColorStop(0, `rgba(255,246,214,${0.85 * dark})`);
      gr.addColorStop(1, 'rgba(255,246,214,0)');
      lctx.fillStyle = gr;
      lctx.beginPath();
      lctx.moveTo(0, 0);
      lctx.arc(0, 0, len, -0.32, 0.32);
      lctx.closePath();
      lctx.fill();
      lctx.restore();
    }
  }
  for (const f of flashes) glow(f.x, f.y, 110, '255,220,170', Math.max(0, 1 - f.age / 0.7) * 1.2);
  lctx.globalCompositeOperation = 'source-over';

  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(lightCanvas, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  return dark;
}

// ---------- Drawing ----------

function px(x: number, y: number, size: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(sx(x), sy(y), size * S, size * S);
}

function render(t: number): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#120f0c';
  ctx.fillRect(0, 0, DW, DH);

  ctx.drawImage(ground, sx(0), sy(0), WORLD_W * S, WORLD_H * S);

  // Bodies with flies (on the ground)
  for (const c of corpses) drawSprite(A.corpse[c.frames[Math.floor(t * 6) % 3]], c.x, c.y);

  // Campfire stones and logs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    px(FIRE.x + Math.cos(a) * 6 - 1, FIRE.y + Math.sin(a) * 3.5, 2, '#6d665c');
  }
  ctx.fillStyle = '#3b2617';
  ctx.fillRect(sx(FIRE.x - 4), sy(FIRE.y), 8 * S, 2 * S);
  ctx.fillRect(sx(FIRE.x - 1), sy(FIRE.y - 2), 2 * S, 5 * S);

  // Everything that stands up, drawn back to front
  eyes.length = 0;
  const list: { y: number; draw: () => void }[] = [];
  for (const p of props) list.push({ y: p.sortY!, draw: () => drawSprite(p.im, p.x, p.y, p.flip) });
  for (const c of chars) list.push({ y: c.y, draw: () => drawChar(c, t) });
  list.push({ y: windmill.y, draw: () => drawWindmill(t) });
  list.sort((a, b) => a.y - b.y);
  for (const item of list) item.draw();

  // Smoke and debris
  for (const p of particles) {
    if (p.kind === 'smoke') {
      const k = p.life / p.max;
      const frame = A.smoke[Math.min(A.smoke.length - 1, Math.floor(k * A.smoke.length))];
      drawSprite(frame, p.x - frame.width / 2, p.y - p.z - frame.height / 2, false, 0.55 * (1 - k));
    } else if (p.kind === 'debris') {
      px(p.x, p.y - p.z, p.size, '#4a3a2c');
    } else if (p.kind === 'gib') {
      px(p.x, p.y - p.z, p.size, '#6e1812');
    }
  }
  for (const e of explosions) {
    const f = A.explosion[Math.min(A.explosion.length - 1, Math.floor(e.age * 11))];
    drawSprite(f, e.x - f.width, e.y - f.height, false, 1, 2);
  }

  // Crows circling overhead, with shadows on the ground
  for (const c of crows) {
    const x = c.cx + Math.cos(c.a) * c.r;
    const y = c.cy + Math.sin(c.a) * c.r * 0.55;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(sx(x - 2), sy(y), 4 * S, 1 * S);
    const f = A.crow[Math.floor(t * 9 + c.a) % 3];
    drawSprite(f, x - f.width / 2, y - c.h, Math.cos(c.a + Math.PI / 2) < 0);
  }

  // Ash drifting down
  for (const f of fireflies) {
    const x = f.x + Math.sin(t * 0.5 + f.phase) * 10 + t * 3;
    const y = ((f.y + t * 7 + f.phase * 40) % (WORLD_H + 20)) - 10;
    px(((x % WORLD_W) + WORLD_W) % WORLD_W, y, 1, f.phase > 5 ? '#8c887c' : '#6e6b62');
  }

  // Low fog rolling across the ground, thicker after dark
  const dk = darkness(hour);
  for (const f of fog) {
    const x = ((f.x + t * f.v) % (WORLD_W + 200)) - 100;
    const pxx = sx(x);
    const pyy = sy(f.y);
    const pr = f.r * S;
    const g = ctx.createRadialGradient(pxx, pyy, 0, pxx, pyy, pr);
    g.addColorStop(0, `rgba(150,158,148,${0.1 + dk * 0.12})`);
    g.addColorStop(1, 'rgba(150,158,148,0)');
    ctx.fillStyle = g;
    ctx.fillRect(pxx - pr, pyy - pr, pr * 2, pr * 2);
  }

  const dark = drawLighting(t);

  // Bright things drawn after the lighting, so night doesn't dim them
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    if (p.kind === 'fire') {
      const k = p.life / p.max;
      const color = k < 0.25 ? '#fff1b0' : k < 0.5 ? '#ffb84a' : k < 0.78 ? '#e8602a' : '#7a2614';
      px(p.x, p.y - p.z, p.size, color);
    } else if (p.kind === 'ember') {
      if (Math.sin(p.life * 30) > -0.3) px(p.x, p.y - p.z, 1, '#ff9a3a');
    }
  }
  // Undead eyes glow in the dark
  if (dark > 0.15) {
    for (const e of eyes) {
      ctx.globalAlpha = Math.min(1, dark * 1.2);
      px(e.x, e.y, 1, '#ff2a18');
      const gx = sx(e.x + 0.5);
      const gy = sy(e.y + 0.5);
      const gr = 4 * S;
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      g.addColorStop(0, `rgba(255,40,20,${0.35 * dark})`);
      g.addColorStop(1, 'rgba(255,40,20,0)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = 'source-over';

  // Heavy vignette
  const vg = ctx.createRadialGradient(DW / 2, DH / 2, Math.min(DW, DH) * 0.3, DW / 2, DH / 2, Math.max(DW, DH) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, `rgba(4,6,4,${0.5 + dark * 0.3})`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, DW, DH);

  // Film grain, one grain per art pixel, shifting every frame
  ctx.globalAlpha = 0.055;
  const ox = -Math.floor(Math.random() * 64) * S;
  const oy = -Math.floor(Math.random() * 64) * S;
  const gw = grain.width * S;
  for (let y = oy; y < DH; y += gw) for (let x = ox; x < DW; x += gw) ctx.drawImage(grain, x, y, gw, gw);
  ctx.globalAlpha = 1;
}

const fog: { x: number; y: number; r: number; v: number }[] = [];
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
  const { x, y } = windmill;
  // Legs, tower and head stacked from the ground up
  drawSprite(A.windmill[0], x, y - 16);
  drawSprite(A.windmill[1], x + 3, y - 32);
  drawSprite(A.windmill[2], x + 2, y - 38);
  // The blades turn smoothly by rotating the sprite
  windmill.angle = t * 1.6;
  const fan = A.windmill[4];
  const cx = sx(x + 8);
  const cy = sy(y - 36);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(windmill.angle);
  ctx.drawImage(fan, (-fan.width / 2) * S, (-fan.height / 2) * S, fan.width * S, fan.height * S);
  ctx.restore();
  drawSprite(A.windmill[3], x + 6, y - 38);
}

// ---------- Input ----------

let drag: { id: number; x: number; y: number; sx: number; sy: number; moved: boolean; t: number } | null = null;

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t: performance.now() };
  cam.vx = cam.vy = 0;
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dpr = window.devicePixelRatio || 1;
  const dx = ((e.clientX - drag.x) * dpr) / S;
  const dy = ((e.clientY - drag.y) * dpr) / S;
  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) drag.moved = true;
  if (drag.moved) {
    cam.x -= dx;
    cam.y -= dy;
    const now = performance.now();
    const dtm = Math.max(1, now - drag.t) / 1000;
    cam.vx = lerp(cam.vx, -dx / dtm, 0.4);
    cam.vy = lerp(cam.vy, -dy / dtm, 0.4);
    drag.t = now;
    clampCam();
  }
  drag.x = e.clientX;
  drag.y = e.clientY;
});
const endDrag = (e: PointerEvent) => {
  if (!drag || drag.id !== e.pointerId) return;
  if (!drag.moved && e.type === 'pointerup') {
    const dpr = window.devicePixelRatio || 1;
    explode(cam.x + (e.clientX * dpr) / S, cam.y + (e.clientY * dpr) / S);
    cam.vx = cam.vy = 0;
  }
  drag = null;
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoomOffset = clamp(zoomOffset + (e.deltaY < 0 ? 1 : -1), -4, 6);
  resize();
}, { passive: false });

document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest('button');
  if (!el) return;
  if (el.dataset.zoom) {
    zoomOffset = clamp(zoomOffset + Number(el.dataset.zoom), -4, 6);
    resize();
  }
  if (el.dataset.time) {
    document.querySelectorAll('[data-time]').forEach((b) => b.classList.remove('on'));
    el.classList.add('on');
    autoTime = el.dataset.time === 'auto';
    if (!autoTime) targetHour = Number(el.dataset.time);
  }
});

let targetHour: number | null = null;

// ---------- Main loop ----------

const clockEl = document.getElementById('clock')!;
let last = performance.now();
let time = 0;

function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;

  if (autoTime) {
    hour += dt * (24 / 150); // a full day every 2.5 minutes
    targetHour = null;
  } else if (targetHour !== null) {
    // Glide smoothly to the chosen time
    let diff = targetHour - hour;
    if (diff < -12) diff += 24;
    if (diff > 12) diff -= 24;
    hour += diff * Math.min(1, dt * 2.5);
  }
  if (hour >= 24) { hour -= 24; dayCount++; }
  if (hour < 0) hour += 24;

  if (!drag) {
    cam.x += cam.vx * dt;
    cam.y += cam.vy * dt;
    cam.vx *= Math.pow(0.04, dt);
    cam.vy *= Math.pow(0.04, dt);
    clampCam();
  }
  shake = Math.max(0, shake - dt);
  shakeX = shake > 0 ? rand(-1, 1) * shake * 6 : 0;
  shakeY = shake > 0 ? rand(-1, 1) * shake * 6 : 0;

  for (const c of chars) updateChar(c, dt, time);
  updateEffects(dt);
  render(time);

  const h = Math.floor(hour);
  const m = Math.floor((hour % 1) * 6) * 10;
  clockEl.textContent = `Day ${dayCount} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  requestAnimationFrame(frame);
}

loadArt()
  .then(() => {
    buildWorld();
    spawnCast();
    spawnEffects();
    resize();
    cam.x = 24 * T - viewW() / 2;
    cam.y = 15 * T - viewH() / 2;
    clampCam();
    window.addEventListener('resize', resize);
    requestAnimationFrame(frame);
    // Handy for testing from the browser console.
    (window as unknown as { preview: object }).preview = { explode, chars, particles, explosions, cam };
  })
  .catch((err) => {
    clockEl.textContent = `Art failed to load: ${err.message}`;
  });
