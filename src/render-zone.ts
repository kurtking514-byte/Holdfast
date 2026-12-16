// Draws a zone fight: the street, buildings with their roofs off, doors and barricades, the squad,
// the shamblers, noise rings, slashes and shots. With no pixel art it draws plain dots instead.

import { Art, Img, canvasOf, clamp, seeded, whiteOf } from './art';
import { Camera, TILE, Viewport, viewport } from './view';
import { Corpse, Fighter, Raider, Shambler, ZoneState, canLeave, idx, tileAt } from './zone';
import { FACTIONS, FactionId } from './factions';
import { personFrame, personSprites } from './people';
import { UNDEAD, UndeadKind, Z } from './zones';
import { cbOn } from './comfort';

const A16 = 16;
let ctx: CanvasRenderingContext2D;
let vp: Viewport;
let S = 1;
let art: Art | null = null;
let clockT = 0; // seconds, for idle breathing and work motions

const sx = (x: number) => Math.round(vp.ox + x * S);
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const sy = (y: number) => Math.round(vp.oy + y * S);

function sprite(im: Img, x: number, y: number, flip = false, alpha = 1, scale = 1): void {
  const dx = sx(x);
  const dy = sy(y);
  const w = Math.round(im.width * scale) * S;
  const h = Math.round(im.height * scale) * S;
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
  ctx.fillRect(x0, y0, Math.max(1, sx(x + w) - x0), Math.max(1, sy(y + h) - y0));
}

const whites = new WeakMap<Img, HTMLCanvasElement>();
function white(im: Img): HTMLCanvasElement {
  let w = whites.get(im);
  if (!w) whites.set(im, (w = whiteOf(im)));
  return w;
}

// ---------- The ground, made once per zone (blood gets painted onto it as the fight goes) ----------

/**
 * Each kind of undead gets its own look from the same tileset frames: runners are pale and
 * gaunt, screamers a bruised purple with a white face, brutes use the big zombie.
 */
const TINT: Partial<Record<UndeadKind, string>> = {
  runner: 'saturate(0.25) brightness(1.45) contrast(1.15)',
  screamer: 'hue-rotate(215deg) saturate(1.5) brightness(1.1)',
  crawler: 'saturate(0.5) brightness(0.62) contrast(1.2)',
  bloater: 'hue-rotate(35deg) saturate(2.2) brightness(1.2)',
  climber: 'hue-rotate(150deg) saturate(0.7) brightness(0.95) contrast(1.2)',
  alpha: 'sepia(0.8) hue-rotate(-40deg) saturate(3) brightness(0.62) contrast(1.3)',
};
/** How big each kind is drawn. */
const SIZE: Partial<Record<UndeadKind, number>> = { brute: 1.3, bloater: 1.2, alpha: 1.25 };
const tints = new Map<string, WeakMap<Img, HTMLCanvasElement>>();
function tinted(im: Img, kind: UndeadKind): Img {
  const f = TINT[kind];
  if (!f) return im;
  let m = tints.get(kind);
  if (!m) tints.set(kind, (m = new WeakMap()));
  let c = m.get(im);
  if (!c) {
    const [cc, x] = canvasOf(im.width, im.height);
    x.filter = f;
    x.drawImage(im, 0, 0);
    m.set(im, (c = cc));
  }
  return c;
}
function undeadFrames(kind: UndeadKind, hit: boolean): Img[] {
  if (!art) return [];
  if (kind === 'brute') return art.A.big ?? art.A.skinny;
  return hit && art.A.zhit ? art.A.zhit : art.A.skinny;
}

const grounds = new WeakMap<ZoneState, HTMLCanvasElement>();

function px(g: CanvasRenderingContext2D, color: string, x: number, y: number, w = 1, h = 1): void {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}

function noiseTile(g: CanvasRenderingContext2D, x0: number, y0: number, base: [number, number, number], spread: number, rnd: () => number): void {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const v = Math.floor(rnd() * spread) - (rnd() < 0.03 ? 10 : 0);
      px(g, `rgb(${base[0] + v},${base[1] + v},${base[2] + v})`, x0 + x, y0 + y);
    }
  }
}

function buildGround(z: ZoneState, a: Art): HTMLCanvasElement {
  const rnd = seeded(77);
  const [c, g] = canvasOf(z.w * TILE, z.h * TILE);
  for (let ty = 0; ty < z.h; ty++) {
    for (let tx = 0; tx < z.w; tx++) {
      const t = z.under[idx(z, tx, ty)];
      const x0 = tx * TILE;
      const y0 = ty * TILE;
      if (t === '.' || t === 'E') {
        noiseTile(g, x0, y0, [52, 53, 50], 7, rnd);
        if (rnd() < 0.15) px(g, 'rgba(20,20,18,0.5)', x0 + Math.floor(rnd() * 20), y0 + Math.floor(rnd() * 20), 6 + Math.floor(rnd() * 8), 1);
      } else if (t === ',') {
        for (let k = 0; k < 4; k++) g.drawImage(a.concrete[rnd() < 0.85 ? Math.floor(rnd() * 3) : 3 + Math.floor(rnd() * 4)], x0 + (k % 2) * A16, y0 + Math.floor(k / 2) * A16);
        px(g, 'rgba(20,18,16,0.35)', x0, y0, TILE, 1);
        px(g, 'rgba(20,18,16,0.35)', x0, y0, 1, TILE);
      } else if (t === '_' || t === '/' || t === '+') {
        // Floorboards
        for (let row = 0; row < 4; row++) {
          const v = Math.floor(rnd() * 10);
          px(g, `rgb(${82 + v},${64 + v},${46 + v})`, x0, y0 + row * 8, TILE, 8);
          px(g, '#3a2c20', x0, y0 + row * 8 + 7, TILE, 1);
          px(g, '#3a2c20', x0 + ((row * 13 + tx * 7) % 28) + 2, y0 + row * 8, 1, 7);
        }
      } else if (t === '#') {
        px(g, '#24211d', x0, y0, TILE, TILE);
      } else if (t === 'q') {
        // A fire trap: a trench of brush and split wood, dark with oil
        noiseTile(g, x0, y0, [70, 56, 40], 10, rnd);
        px(g, '#2a1c10', x0 + 4, y0 + 8, TILE - 8, TILE - 14);
        for (let k = 0; k < 6; k++) px(g, k % 2 ? '#6a4a2a' : '#4a3018', x0 + 5 + ((k * 7) % (TILE - 14)), y0 + 9 + ((k * 5) % 10), 9, 2);
        px(g, 'rgba(30,20,10,0.6)', x0 + 6, y0 + TILE - 8, TILE - 12, 2);
      } else if (t === 'p') {
        // A spike pit: loose dirt round a dark hole, stakes pointing up
        noiseTile(g, x0, y0, [74, 60, 44], 10, rnd);
        px(g, '#14100c', x0 + 5, y0 + 6, TILE - 10, TILE - 11);
        px(g, '#221a12', x0 + 6, y0 + 7, TILE - 12, 3);
        for (let k = 0; k < 5; k++) {
          const sx0 = x0 + 8 + k * 4;
          const sy0 = y0 + 12 + ((k * 5) % 7);
          px(g, '#6a5236', sx0, sy0, 2, 7);
          px(g, '#c8b48a', sx0, sy0, 2, 1);
        }
      } else {
        // Dirt and weeds (also under fences, trees and props)
        for (let k = 0; k < 4; k++) {
          const v = rnd();
          g.drawImage(a.A.terrain[v < 0.55 ? 0 : v < 0.85 ? 1 : v < 0.93 ? 2 : 3], x0 + (k % 2) * A16, y0 + Math.floor(k / 2) * A16);
        }
      }
    }
  }
  // The road's center line, worn away in places
  const roadRows: number[] = [];
  for (let ty = 0; ty < z.h; ty++) if (z.under[idx(z, 5, ty)] === '.') roadRows.push(ty);
  if (roadRows.length >= 2) {
    const ly = Math.round(((roadRows[0] + roadRows[roadRows.length - 1] + 1) / 2) * TILE);
    for (let x = 0; x < z.w * TILE; x += 24) if (rnd() < 0.8) px(g, 'rgba(196,168,72,0.55)', x, ly - 1, 12, 2);
  }
  // Walls: dark tops, and a brick face where the wall meets open floor below
  for (let ty = 0; ty < z.h; ty++) {
    for (let tx = 0; tx < z.w; tx++) {
      if (z.under[idx(z, tx, ty)] !== '#') continue;
      const x0 = tx * TILE;
      const y0 = ty * TILE;
      px(g, '#3b3630', x0, y0, TILE, TILE);
      px(g, '#4c463e', x0, y0, TILE, 2);
      if (tileAt(z, tx, ty + 1) !== '#') {
        const fy = y0 + TILE - 12;
        px(g, '#6a4636', x0, fy, TILE, 12);
        for (let r = 0; r < 3; r++) {
          px(g, '#4a2e24', x0, fy + r * 4 + 3, TILE, 1);
          for (let b = (r % 2) * 4; b < TILE; b += 8) px(g, '#4a2e24', x0 + b, fy + r * 4, 1, 3);
        }
        px(g, '#1a1612', x0, y0 + TILE - 1, TILE, 1);
      }
      if (tileAt(z, tx - 1, ty) !== '#') px(g, '#1a1612', x0, y0, 1, TILE);
      if (tileAt(z, tx + 1, ty) !== '#') px(g, '#1a1612', x0 + TILE - 1, y0, 1, TILE);
      if (tileAt(z, tx, ty - 1) !== '#') px(g, '#1a1612', x0, y0, TILE, 1);
    }
  }
  // Old stains
  for (let k = 0; k < 18; k++) {
    const tx = Math.floor(rnd() * z.w);
    const ty = Math.floor(rnd() * z.h);
    if (z.under[idx(z, tx, ty)] === '#') continue;
    g.drawImage(a.A.blood[k % a.A.blood.length], tx * TILE + Math.floor(rnd() * 16), ty * TILE + Math.floor(rnd() * 16));
  }
  return c;
}

/** Paints a blood stain onto the ground for good. */
function stain(z: ZoneState, x: number, y: number): void {
  const g = grounds.get(z);
  if (!g || !art) return;
  const b = art.A.blood[Math.floor(Math.random() * art.A.blood.length)];
  g.getContext('2d')!.drawImage(b, Math.round(x * TILE - b.width / 2), Math.round(y * TILE - b.height / 2));
}

// ---------- Walk animation, kept per unit ----------

interface Anim { dir: 'down' | 'side' | 'up'; flip: boolean; step: number; lastX: number; lastY: number; moving: number }
const anims = new Map<string, Anim>();
const WALK = [0, 1, 0, 2];

function animOf(key: string, u: { x: number; y: number; fx: number; fy: number; moving: boolean }, dt: number): Anim {
  let a = anims.get(key);
  if (!a) anims.set(key, (a = { dir: 'down', flip: false, step: 0, lastX: u.x, lastY: u.y, moving: 0 }));
  const d = Math.hypot(u.x - a.lastX, u.y - a.lastY) * TILE;
  a.step += d / 5;
  a.moving = d > 0.05 ? 0.15 : Math.max(0, a.moving - dt);
  if (Math.abs(u.fx) > Math.abs(u.fy) * 1.1) {
    a.dir = 'side';
    a.flip = u.fx > 0;
  } else if (u.fy || u.fx) a.dir = u.fy > 0 ? 'down' : 'up';
  a.lastX = u.x;
  a.lastY = u.y;
  return a;
}

function frameOf(frames: Img[], a: Anim): Img {
  const base = a.dir === 'down' ? 0 : a.dir === 'side' ? 3 : 6;
  return frames[base + (a.moving > 0 ? WALK[Math.floor(a.step) % 4] : 0)];
}

// ---------- The frame ----------

export interface ZoneView { barricadeMode: boolean }

let seenFx = new WeakSet<object>();

export function drawZone(c: CanvasRenderingContext2D, W: number, H: number, z: ZoneState, cam: Camera, a: Art | null, dt: number, view: ZoneView): void {
  ctx = c;
  art = a;
  vp = viewport(cam, W, H);
  S = vp.S;
  clockT += dt;
  // A hard hit, a fall or a door giving way shakes the screen for a moment
  if (z.shake > 0 && !reducedMotion) {
    const m = z.shake * z.shake * 5 * S;
    vp = { ...vp, ox: vp.ox + (Math.random() * 2 - 1) * m, oy: vp.oy + (Math.random() * 2 - 1) * m };
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0c0b09';
  ctx.fillRect(0, 0, vp.DW, vp.DH);
  const t = performance.now() / 1000;

  // New blood goes onto the ground for good
  for (const e of z.fx) {
    if (e.kind === 'blood' && !seenFx.has(e)) {
      seenFx.add(e);
      stain(z, e.x, e.y);
    }
  }

  if (a) {
    let g = grounds.get(z);
    if (!g) grounds.set(z, (g = buildGround(z, a)));
    ctx.drawImage(g, sx(0), sy(0), g.width * S, g.height * S);
  } else drawFlatGround(z);

  drawExit(z, t);
  drawScorch(z);
  if (view.barricadeMode) drawBarricadeSpots(z);

  // Corpses lie flat, under everyone
  for (const cp of z.corpses) drawCorpse(cp);

  // Selection rings and where they're headed
  for (const f of z.squad) {
    if (!z.selected.has(f.id)) continue;
    ring(f.x * TILE, f.y * TILE, 9, 3, '#f2d36b');
    const end = f.path[f.path.length - 1];
    if (end && f.order?.kind === 'move') {
      const ex = (end.x + 0.5) * TILE;
      const ey = (end.y + 0.5) * TILE;
      rect(ex - 3, ey, 7, 1, 'rgba(242,211,107,0.7)');
      rect(ex, ey - 3, 1, 7, 'rgba(242,211,107,0.7)');
    }
  }

  // Everything standing, back to front
  const list: { y: number; draw: () => void }[] = [];
  for (let ty = 0; ty < z.h; ty++) {
    for (let tx = 0; tx < z.w; tx++) {
      const tile = z.tiles[idx(z, tx, ty)];
      if ('fTbcaLS+/-BRN'.includes(tile)) list.push({ y: (ty + 1) * TILE - (tile === '/' || tile === '-' ? 30 : 1), draw: () => drawThing(z, tile, tx, ty, t) });
    }
  }
  if (z.def.base) drawBase(z, list, t);
  for (const f of z.squad) list.push({ y: f.y * TILE, draw: () => drawFighter(z, f, dt) });
  for (const zb of z.zombies) list.push({ y: zb.y * TILE, draw: () => drawShambler(zb, dt) });
  for (const p of z.people) list.push({ y: p.y * TILE, draw: () => drawPerson(p, dt) });
  list.sort((p, q) => p.y - q.y);
  for (const item of list) item.draw();

  // Bars over heads
  for (const f of z.squad) {
    bar(f.x * TILE - 7, f.y * TILE - 21, 14, f.hp / f.maxHp, f.hp > 4 ? (cbOn() ? '#5ab0f0' : '#8fd16a') : (cbOn() ? '#f0a030' : '#e6463c'));
    if (f.work > 0 && f.order?.kind === 'fire') bar(f.x * TILE - 7, f.y * TILE - 25, 14, f.work / Z.FIRE_LIGHT, '#ff8a2a');
    if (f.work > 0 && f.order && (f.order.kind === 'search' || f.order.kind === 'barricade')) {
      const need = f.order.kind === 'search' ? Z.LOOT_TIME * f.st.searchTime : Z.BARRICADE_TIME / (f.skill === 'builder' ? 2 : 1);
      bar(f.x * TILE - 7, f.y * TILE - 25, 14, (f.work * (f.order.kind === 'barricade' && f.skill === 'builder' ? 0.5 : 1)) / need, '#e8c24a');
    }
  }
  for (const zb of z.zombies) {
    const max = UNDEAD[zb.kind].hp;
    const big = (SIZE[zb.kind] ?? 1) > 1;
    const w = big ? 18 : 12;
    const top = zb.kind === 'crawler' ? 10 : big ? 25 : 19;
    if (zb.hp < max && !zb.hidden) bar(zb.x * TILE - w / 2, zb.y * TILE - top, w, zb.hp / max, '#c0392b');
  }
  for (const p of z.people) {
    const col = FACTIONS[p.faction as FactionId]?.color ?? '#c0392b';
    if (p.hp < Z.RAIDER_HP) bar(p.x * TILE - 6, p.y * TILE - 22, 12, p.hp / Z.RAIDER_HP, col);
    // A small diamond in their colour: these are people, and they're not yours
    const mx = p.x * TILE;
    const my = p.y * TILE - (p.hp < Z.RAIDER_HP ? 27 : 23);
    rect(mx - 1, my - 2, 2, 1, '#0a0a08');
    rect(mx - 2, my - 1, 4, 2, p.state === 'guard' ? 'rgba(200,196,180,0.8)' : col);
    rect(mx - 1, my + 1, 2, 1, p.state === 'guard' ? 'rgba(200,196,180,0.8)' : col);
  }

  drawGas(z);
  drawFires(z);
  // Charges set and burning down: a red stick bundle and a spitting fuse (step 18a)
  for (const b of z.bombs) {
    const x = b.x * TILE, y = b.y * TILE;
    rect(Math.round(x) - 3, Math.round(y) - 2, 6, 4, '#8a2418');
    rect(Math.round(x) - 3, Math.round(y) - 1, 6, 1, '#c8b890');
    if (Math.floor(clockT * 12) % 2) rect(Math.round(x) + 2, Math.round(y) - 4, 1, 1, '#ffe680');
    rect(Math.round(x) + 2 + (Math.floor(clockT * 9) % 2), Math.round(y) - 5, 1, 1, b.t < 1.5 ? '#ff5a2a' : '#ffa22e');
  }
  if (z.night) drawNight(z);
  drawFx(z);
  if (z.night) drawEyes(z);
  drawWindups(z);

  // Mood: a grey overcast grade and a vignette
  ctx.fillStyle = 'rgba(40,46,44,0.16)';
  ctx.fillRect(0, 0, vp.DW, vp.DH);
  const vg = ctx.createRadialGradient(vp.DW / 2, vp.DH / 2, Math.min(vp.DW, vp.DH) * 0.32, vp.DW / 2, vp.DH / 2, Math.max(vp.DW, vp.DH) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(4,6,4,0.5)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, vp.DW, vp.DH);
}

/** Forget a finished zone's leftovers. */
export function resetZoneArt(): void {
  anims.clear();
  seenFx = new WeakSet();
}

// ---------- Pieces ----------

function bar(x: number, y: number, w: number, frac: number, color: string): void {
  rect(x - 1, y - 1, w + 2, 4, 'rgba(0,0,0,0.75)');
  rect(x, y, w * clamp(frac, 0, 1), 2, color);
}

function ring(x: number, y: number, rx: number, ry: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, S);
  ctx.beginPath();
  ctx.ellipse(sx(x), sy(y), rx * S, ry * S, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawFlatGround(z: ZoneState): void {
  const colors: Record<string, string> = { '.': '#3a3b38', E: '#3a3b38', ',': '#6b6a64', _: '#5e4a36', '#': '#2a2622', '"': '#4a4232' };
  for (let ty = 0; ty < z.h; ty++) {
    for (let tx = 0; tx < z.w; tx++) {
      rect(tx * TILE, ty * TILE, TILE, TILE, colors[z.under[idx(z, tx, ty)]] ?? '#4a4232');
    }
  }
}

function drawExit(z: ZoneState, t: number): void {
  const ok = canLeave(z);
  const pulse = 0.12 + 0.08 * Math.sin(t * 3);
  for (let ty = 0; ty < z.h; ty++) {
    for (let tx = 0; tx < z.w; tx++) {
      if (z.tiles[idx(z, tx, ty)] !== 'E') continue;
      rect(tx * TILE, ty * TILE, TILE, TILE, ok ? `rgba(120,230,120,${pulse + 0.1})` : `rgba(120,200,120,${pulse})`);
      if (tx === 0) {
        // Chevrons pointing out
        for (let k = 0; k < 3; k++) {
          rect(tx * TILE + 12 + k, ty * TILE + 12 + k, 1, 1, 'rgba(200,255,200,0.6)');
          rect(tx * TILE + 12 + k, ty * TILE + 20 - k, 1, 1, 'rgba(200,255,200,0.6)');
        }
      }
    }
  }
}

function drawBarricadeSpots(z: ZoneState): void {
  for (let ty = 0; ty < z.h; ty++) {
    for (let tx = 0; tx < z.w; tx++) {
      const t = z.tiles[idx(z, tx, ty)];
      if (t === '/' || t === '-') rect(tx * TILE + 2, ty * TILE + 2, TILE - 4, TILE - 4, 'rgba(232,194,74,0.35)');
      if (t === 'N') rect(tx * TILE, ty * TILE, TILE, TILE, `rgba(255,120,40,${0.25 + 0.15 * Math.sin(clockT * 5)})`);
    }
  }
}

function drawThing(z: ZoneState, t: string, tx: number, ty: number, time: number): void {
  const x0 = tx * TILE;
  const y0 = ty * TILE;
  const A = art?.A;
  const i = idx(z, tx, ty);
  if (!A) {
    const col: Record<string, string> = { f: '#6b5a40', T: '#2f4a28', b: '#7a3a2a', c: '#6a6660', a: '#8a4a3a', L: '#8a6a3a', S: '#5a4430', '+': '#7a5a34', B: '#a07a40' };
    if (col[t]) rect(x0 + 3, y0 + 3, TILE - 6, TILE - 6, col[t]);
    if (t === '/' || t === '-') rect(x0, y0, 4, TILE, '#7a5a34');
    return;
  }
  if (t === 'f') {
    const vertical = tileAt(z, tx, ty - 1) === 'f' || tileAt(z, tx, ty + 1) === 'f';
    const horizontal = tileAt(z, tx - 1, ty) === 'f' || tileAt(z, tx + 1, ty) === 'f';
    if (horizontal || !vertical) for (let k = 0; k < 2; k++) sprite(A.fence[9], x0 + k * A16, y0 + TILE - A.fence[9].height - 4);
    else sprite(A.fence[11], x0 + 16 - A.fence[11].width / 2, y0 + TILE - A.fence[11].height);
  } else if (t === 'T') {
    const tr = A.tree[(tx * 3) % 2 ? 0 : 2];
    sprite(tr, x0 + 8, y0 + TILE - tr.height - 6);
    sprite(A.tree[(tx * 3) % 2 ? 2 : 0], x0, y0 + TILE - tr.height - 14);
  } else if (t === 'b') {
    sprite(A.barrel[0], x0 + 10, y0 + 12);
  } else if (t === 'c' || t === 'a') {
    const im = t === 'a' ? A.car[0] : A.car[[4, 8, 1, 5, 9][(tx + ty * 3) % 5]];
    sprite(im, x0, y0 + TILE - im.height - 4, (tx + ty) % 2 === 1);
    if (t === 'a' && z.alarm && Math.floor(time * 4) % 2) {
      rect(x0 + 3, y0 + TILE - im.height + 2, 3, 2, '#ffd25a');
      rect(x0 + im.width - 6, y0 + TILE - im.height + 2, 3, 2, '#ffd25a');
    }
  } else if (t === 'L') {
    const searched = z.loot.get(i) === null;
    sprite(A.box[searched ? 5 : 4], x0 + 9, y0 + 12, false, searched ? 0.6 : 1);
  } else if (t === 'S') {
    const searched = z.loot.get(i) === null;
    rect(x0 + 2, y0 + 6, TILE - 4, 22, '#2e2218');
    rect(x0 + 3, y0 + 7, TILE - 6, 20, '#5a4030');
    for (let r = 0; r < 3; r++) {
      rect(x0 + 3, y0 + 13 + r * 6, TILE - 6, 1, '#2e2218');
      if (searched) continue;
      for (let k = 0; k < 6; k++) {
        if ((tx * 5 + ty * 3 + r * 7 + k) % 4 === 0) continue;
        const col = ['#8a3a2a', '#c8b060', '#5a7a8a', '#9a9a8a'][(k + r + tx) % 4];
        rect(x0 + 5 + k * 4, y0 + 9 + r * 6, 3, 4, col);
      }
    }
  } else if (t === '+') {
    // A closed door: planks across the doorway
    const vertical = tileAt(z, tx - 1, ty) !== '#';
    const hp = z.hp.get(i) ?? Z.DOOR_HP;
    if (vertical) {
      rect(x0 + 12, y0, 8, TILE, '#3a2a1a');
      rect(x0 + 13, y0 + 1, 6, TILE - 2, '#7a5634');
      rect(x0 + 17, y0 + 15, 2, 2, '#c8b060');
    } else {
      rect(x0, y0 + 14, TILE, 12, '#3a2a1a');
      rect(x0 + 1, y0 + 15, TILE - 2, 10, '#7a5634');
      for (let k = 6; k < TILE; k += 7) rect(x0 + k, y0 + 15, 1, 10, '#5a3e24');
      rect(x0 + 24, y0 + 19, 2, 2, '#c8b060');
    }
    if (hp < Z.DOOR_HP) {
      for (let k = 0; k < Math.ceil((1 - hp / Z.DOOR_HP) * 6); k++) rect(x0 + 4 + k * 4, y0 + 17 + (k % 2) * 3, 2, 2, '#1a120a');
      bar(x0 + 6, y0 + 4, 20, hp / Z.DOOR_HP, '#e8c24a');
    }
  } else if (t === '/') {
    // Open: the door swung against the frame
    rect(x0, y0 + 2, 4, TILE - 4, '#3a2a1a');
    rect(x0 + 1, y0 + 3, 2, TILE - 6, '#7a5634');
  } else if (t === '-') {
    // Broken: splinters on the floor
    for (let k = 0; k < 5; k++) rect(x0 + 3 + k * 6, y0 + 18 + ((k * 7) % 9), 5, 2, k % 2 ? '#7a5634' : '#5a3e24');
  } else if (t === 'R') {
    // A rubble pile at the base
    const im = art!.rubble[(tx * 7 + ty * 13) % art!.rubble.length];
    sprite(im, x0, y0);
  } else if (t === 'N') {
    // The nest: a heaped mound of rags, bones and bodies, a dark hollow in it, flies over it
    const cx = x0 + 16;
    const cy = y0 + 22;
    for (let dy = -12; dy <= 8; dy++) {
      const half = Math.round(20 * Math.sqrt(Math.max(0, 1 - (dy / (dy < 0 ? 13 : 9)) ** 2)) + ((dy * 7 + tx) % 3) - 1);
      if (half <= 0) continue;
      const col = dy > 4 ? '#1e1812' : dy > 0 ? '#2e2419' : dy > -5 ? '#3e3226' : '#4a3c2c';
      rect(cx - half, cy + dy, half * 2, 1, col);
    }
    for (let k = 0; k < 11; k++) rect(cx - 16 + ((k * 13) % 30), cy - 9 + ((k * 7) % 14), 4 + (k % 3), 2, ['#5a4a3a', '#6a5a48', '#4a2a22', '#7a6e5a', '#3a4a3a'][k % 5]); // rags
    for (let k = 0; k < 4; k++) rect(cx - 13 + k * 8, cy - 6 + (k % 2) * 5, 4, 1, '#c8bca0'); // bones
    rect(cx - 3, cy - 8, 3, 2, '#d8ccb0'); // a skull
    rect(cx - 6, cy - 2, 12, 5, '#0e0a08'); // the hollow
    rect(cx - 4, cy - 3, 8, 1, '#0e0a08');
    for (let k = 0; k < 4; k++) {
      const fx = x0 + 16 + Math.cos(time * (3 + k) + k * 2) * (8 + k * 2);
      const fy = y0 + 2 + Math.sin(time * (4 + k) + k) * 4;
      rect(fx, fy, 1, 1, '#1a1a16');
    }
    if (z.candles) for (let k = 0; k < 3; k++) {
      const cx0 = x0 - 2 + k * 14;
      rect(cx0, y0 + 26, 2, 4, '#e8e0c8');
      rect(cx0, y0 + 24 - (Math.sin(time * 8 + k) > 0 ? 1 : 0), 2, 2, '#ffd25a');
    }
  } else if (t === 'B') {
    const hp = z.hp.get(i) ?? Z.BARRICADE_HP;
    for (let k = 0; k < 3; k++) {
      rect(x0 + 1, y0 + 8 + k * 7, TILE - 2, 5, '#3a2a1a');
      rect(x0 + 2, y0 + 9 + k * 7, TILE - 4, 3, k === 1 ? '#8a6a44' : '#a07a4a');
    }
    rect(x0 + 6, y0 + 4, 3, 26, '#5a3e24');
    rect(x0 + 23, y0 + 4, 3, 26, '#5a3e24');
    if (hp < Z.BARRICADE_HP) bar(x0 + 6, y0 + 1, 20, hp / Z.BARRICADE_HP, '#e8c24a');
  }
}

/** Your own base in a fight: its crops flat on the ground, its buildings in their own pictures. */
function drawBase(z: ZoneState, list: { y: number; draw: () => void }[], t: number): void {
  const lay = z.def.base!;
  const a = art;
  for (const c of lay.crops) {
    if (a) for (let k = 0; k < 4; k++) sprite(a.A.crop[4], c.x * TILE + (k % 2) * A16, c.y * TILE + Math.floor(k / 2) * A16);
    else rect(c.x * TILE + 2, c.y * TILE + 2, TILE - 4, TILE - 4, '#4a5a2a');
  }
  for (const b of lay.sprites) {
    const im: Img | undefined = !a ? undefined
      : b.type === 'hq' ? a.hqs[lay.site as keyof typeof a.hqs]
      : b.type in a.smalls ? a.smalls[b.type as keyof typeof a.smalls]
      : a.houses[b.type as keyof typeof a.houses];
    const bottom = (b.y + b.h) * TILE;
    list.push({
      y: bottom - 1,
      draw: () => {
        if (!im) {
          rect(b.x * TILE + 2, b.y * TILE + 2, b.w * TILE - 4, b.h * TILE - 4, '#5a524a');
          return;
        }
        const x = b.x * TILE + Math.round((b.w * TILE - im.width) / 2);
        const y = bottom - im.height - (b.type === 'hq' ? 1 : 0);
        sprite(im, x, y);
        // Burning, or burned out: black with soot
        const burnt = lay.houses.some(([i, id]) => id === b.id && (z.burnt.has(i) || z.fires.has(i)));
        if (burnt) {
          const done = lay.houses.filter(([i, id]) => id === b.id && z.burnt.has(i)).length;
          const all = lay.houses.filter(([, id]) => id === b.id).length;
          rect(x, y + im.height * 0.2, im.width, im.height * 0.8, `rgba(16,12,10,${(0.3 + 0.55 * (done / Math.max(1, all))).toFixed(2)})`);
        }
        // People still asleep in there
        if (z.sleepers.some((sl) => sl.house === b.id)) sleepZ(x + im.width / 2 + 4, y + 6, b.id);
        // Claw marks and broken boards where it's been wrecked
        const dmg = Math.max(b.damage, Math.min(0.9, (z.clawed.get(b.id) ?? 0) / 60));
        for (let k = 0; k < Math.round(dmg * 10); k++) rect(x + 4 + ((k * 11) % Math.max(1, im.width - 8)), bottom - 8 - ((k * 7) % 16), 3, 1, '#14100c');
        if (lay.lights.some((l) => Math.floor(l.x) === b.x && Math.floor(l.y) === b.y)) {
          // A fire barrel, burning
          for (let i = 0; i < 5; i++) {
            const h = 2 + Math.round(2.5 + 2.5 * Math.sin(t * (9 + i * 2.3) + i * 1.7));
            const fx = x + 3 + i * 2;
            rect(fx, y + 5 - h, 2, h, '#c0401a');
            if (h > 2) rect(fx, y + 6 - h, 2, h - 2, '#ff8a2a');
            if (h > 4) rect(fx, y + 7 - h, 1, h - 4, '#ffd34a');
          }
        }
      },
    });
  }
}

function drawFighter(z: ZoneState, f: Fighter, dt: number): void {
  const x = f.x * TILE;
  const y = f.y * TILE;
  const a = animOf(`f${f.id}`, f, dt);
  const gun = z.stance === 'loud' && f.ammo > 0;
  const sp = personSprites(f.look, f.skill, gun);
  const working = !!f.order && (f.order.kind === 'search' || f.order.kind === 'barricade') && f.work > 0;
  let im;
  if (f.actKind === 'melee' && f.act < 0.32) im = personFrame(sp, a.dir, 'melee', f.act < 0.09 ? 0 : 1); // up, then down
  else if (f.actKind === 'shot' && f.act < 0.12) im = personFrame(sp, a.dir, 'shoot', 1); // the kick and flash
  else if (a.moving > 0) im = personFrame(sp, a.dir, 'walk', a.step);
  else if (working) im = personFrame(sp, a.dir, 'work', clockT * 5);
  else if (f.actKind === 'shot' && f.act < 1.5) im = personFrame(sp, a.dir, 'shoot', 0); // still aiming
  else im = personFrame(sp, a.dir, 'idle', (clockT + f.id * 0.37) % 1.7 < 0.3 ? 1 : 0);
  rect(x - 5, y - 1, 10, 2, 'rgba(0,0,0,0.35)');
  sprite(f.hit > 0 ? white(im) : im, x - im.width / 2, y - im.height, a.dir === 'side' && a.flip);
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

/** A faction member: drawn like a survivor, in their uniform with an armband in their colour. */
function drawPerson(p: Raider, dt: number): void {
  const x = p.x * TILE;
  const y = p.y * TILE;
  const a = animOf(`p${p.id}`, p, dt);
  const sp = personSprites(p.look, 'scout', p.ammo > 0 && p.state !== 'guard', FACTIONS[p.faction as FactionId]?.color);
  let im;
  if (p.actKind === 'melee' && p.act < 0.32) im = personFrame(sp, a.dir, 'melee', p.act < 0.09 ? 0 : 1);
  else if (p.actKind === 'shot' && p.act < 0.12) im = personFrame(sp, a.dir, 'shoot', 1);
  else if (a.moving > 0) im = personFrame(sp, a.dir, 'walk', a.step);
  else if (p.state === 'fight' && p.ammo > 0 && p.actKind === 'shot' && p.act < 2.5) im = personFrame(sp, a.dir, 'shoot', 0);
  else im = personFrame(sp, a.dir, 'idle', (clockT + p.id * 0.37) % 1.7 < 0.3 ? 1 : 0);
  rect(x - 5, y - 1, 10, 2, 'rgba(0,0,0,0.35)');
  sprite(p.hit > 0 ? white(im) : im, x - im.width / 2, y - im.height, a.dir === 'side' && a.flip);
}

function drawShambler(zb: Shambler, dt: number): void {
  const x = zb.x * TILE;
  const y = zb.y * TILE;
  if (!art) {
    dot(x, y, 6, zb.state === 'chase' ? '#5a6a3a' : '#3e4630', zb.hit > 0);
    return;
  }
  const a = animOf(`z${zb.id}`, zb, dt);
  const brute = zb.kind === 'brute';
  let im = frameOf(undeadFrames(zb.kind, zb.hit > 0), a);
  if (brute && zb.hit > 0) im = white(im);
  else if (zb.hit <= 0 || !art.A.zhit) im = tinted(im, zb.kind);
  if (zb.kind !== 'crawler') rect(x - (brute ? 8 : 5), y - 1, brute ? 16 : 10, 2, 'rgba(0,0,0,0.35)');
  // A lurch: the body dips and rises with each dragging step, so they don't glide.
  // Runners bound along, brutes stomp.
  const lurch = a.moving > 0 ? (zb.kind === 'runner' || zb.kind === 'climber' ? [0, -2, 0, -1] : [0, -1, 0, -1])[Math.floor(a.step) % 4] : 0;
  // A crawler drags itself along the ground, and is hard to make out until it's spotted
  if (zb.kind === 'crawler') {
    const right = zb.fx >= 0;
    const wriggle = a.moving > 0 ? Math.round(Math.sin(clockT * 10)) : 0;
    ctx.save();
    ctx.globalAlpha = zb.hidden ? 0.22 : 1;
    ctx.translate(sx(x + wriggle), sy(y - 3));
    ctx.rotate(right ? Math.PI / 2 : -Math.PI / 2);
    ctx.drawImage(im, (-im.width / 2) * S, (-im.height / 2) * S, im.width * S, im.height * S);
    ctx.restore();
    return;
  }
  // An alpha: a faint red ring shows how far its lead reaches
  if (zb.kind === 'alpha') {
    ctx.strokeStyle = 'rgba(210,60,45,0.4)';
    ctx.lineWidth = Math.max(1, S);
    ctx.setLineDash([3 * S, 4 * S]);
    ctx.beginPath();
    ctx.arc(sx(x), sy(y), Z.ALPHA_RADIUS * TILE * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // A screamer drawing breath shakes on the spot
  const shake = zb.windup >= 0 ? Math.round(Math.sin(clockT * 60)) : 0;
  // One of yours who died out here and got up again: still in their own clothes and gear, grey, their name over them (kin.ts)
  if (zb.known) {
    const sp = personSprites(zb.known.look, zb.known.skill);
    const pim = a.moving > 0 ? personFrame(sp, a.dir, 'walk', a.step) : personFrame(sp, a.dir, 'idle', 0);
    ctx.save();
    ctx.filter = zb.hit > 0 ? 'brightness(2)' : 'grayscale(0.75) sepia(0.35) hue-rotate(35deg) brightness(0.7)';
    sprite(pim, x - pim.width / 2 + shake, y - pim.height + lurch, a.dir === 'side' && a.flip);
    ctx.restore();
    if (zb.state === 'chase' && a.dir !== 'up') rect(Math.round(x - pim.width / 2 + (a.dir === 'side' ? (a.flip ? pim.width - 4 : 2) : 3)), y - pim.height + 4 + lurch, 1, 1, '#ff3a2a');
    ctx.save();
    ctx.font = `${Math.max(9, Math.round(3.2 * S))}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(zb.known.name, sx(x) + 1, sy(y - pim.height - 3) + 1);
    ctx.fillStyle = '#c8c0a8';
    ctx.fillText(zb.known.name, sx(x), sy(y - pim.height - 3));
    ctx.restore();
    return;
  }
  const sc = SIZE[zb.kind] ?? 1;
  const w = Math.round(im.width * sc);
  const h = Math.round(im.height * sc);
  sprite(im, x - w / 2 + shake, y - h + lurch, a.dir === 'side' && a.flip, 1, sc);
  // Lost without their alpha: a grey swirl over the head
  if (zb.falter > 0) for (let n = 0; n < 3; n++) {
    const ang = clockT * 4 + (n * Math.PI * 2) / 3;
    rect(x + Math.cos(ang) * 4, y - h - 2 + Math.sin(ang) * 1.5, 1, 1, 'rgba(200,200,190,0.9)');
  }
  // Red eyes on the ones that have seen you
  if (zb.state === 'chase' && a.dir !== 'up') {
    const ex = Math.round(x - im.width / 2 + (a.dir === 'side' ? (a.flip ? im.width - 4 : 2) : 3));
    rect(ex, y - im.height + 4 + lurch, 1, 1, '#ff3a2a');
    if (a.dir === 'down') rect(ex + 3, y - im.height + 4 + lurch, 1, 1, '#ff3a2a');
  }
}

function drawCorpse(cp: Corpse): void {
  const wx = cp.x * TILE;
  const wy = cp.y * TILE;
  const flip = cp.flip;
  if (!art) {
    rect(wx - 6, wy - 2, 12, 4, cp.zombie ? '#2a2e22' : '#6a3030');
    return;
  }
  const kind = cp.kind ?? 'shambler';
  const im = cp.zombie || !cp.look ? tinted(kind === 'brute' ? (art.A.big ?? art.A.skinny)[3] : art.A.skinny[3], kind) : personSprites(cp.look, cp.skill ?? 'scout').side.idle[0];
  // Lying on its side: turned a quarter, darker
  ctx.save();
  ctx.translate(sx(wx), sy(wy - 3));
  ctx.rotate(flip ? Math.PI / 2 : -Math.PI / 2);
  ctx.filter = 'brightness(0.6)';
  ctx.drawImage(im, (-im.width / 2) * S, (-im.height / 2) * S, im.width * S, im.height * S);
  ctx.restore();
}

/**
 * Night: the zone goes dark except for a pool of torchlight around each of your people,
 * and the flash of every gunshot.
 */
let dark: HTMLCanvasElement | null = null;
function drawNight(z: ZoneState): void {
  if (!dark || dark.width !== vp.DW || dark.height !== vp.DH) [dark] = canvasOf(vp.DW, vp.DH);
  const d = dark.getContext('2d')!;
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, vp.DW, vp.DH);
  d.fillStyle = 'rgba(4,7,16,0.84)';
  d.fillRect(0, 0, vp.DW, vp.DH);
  d.globalCompositeOperation = 'destination-out';
  const hole = (x: number, y: number, r: number, a: number) => {
    const g = d.createRadialGradient(sx(x), sy(y), 0, sx(x), sy(y), r * S);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(0.6, `rgba(0,0,0,${a * 0.75})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g;
    d.fillRect(sx(x) - r * S, sy(y) - r * S, r * 2 * S, r * 2 * S);
  };
  const flick = 0.95 + 0.05 * Math.sin(clockT * 9);
  for (const f of z.squad) hole(f.x * TILE, f.y * TILE - 6, Z.LIGHT_RADIUS * f.st.light * TILE * flick, 1);
  for (const e of z.fx) if (e.kind === 'shot') hole(e.x * TILE, e.y * TILE - 8, 3 * TILE * (1 - e.t / e.life), 0.9);
  // Fire barrels at the base light everything round them
  for (const l of z.def.base?.lights ?? []) hole(l.x * TILE, l.y * TILE, Z.LAMP_RADIUS * TILE * flick, 1);
  // Anything burning lights the dark round it
  for (const i of z.fires.keys()) hole(((i % z.w) + 0.5) * TILE, (Math.floor(i / z.w) + 0.5) * TILE, 2.6 * TILE * flick, 1);
  // The holes in the fence, faintly, so you know where they'll come through
  for (const g of z.def.base?.gaps ?? []) hole((g.x + 0.5) * TILE, (g.y + 0.5) * TILE, 1.6 * TILE, 0.45);
  // The way out, so you can always find it
  if (!z.base) hole(TILE, (z.h / 2) * TILE, 1.5 * TILE, 0.5);
  ctx.drawImage(dark, 0, 0);
  // A warm tint inside the light (fainter in a crowd, or the lanterns all add up to a glare)
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  const warm = 0.3 * Math.min(1, 4 / Math.max(1, z.squad.length));
  for (const f of z.squad) {
    const g = ctx.createRadialGradient(sx(f.x * TILE), sy(f.y * TILE - 6), 0, sx(f.x * TILE), sy(f.y * TILE - 6), Z.LIGHT_RADIUS * TILE * S);
    g.addColorStop(0, `rgba(255,200,120,${warm})`);
    g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx(f.x * TILE) - Z.LIGHT_RADIUS * TILE * S, sy(f.y * TILE - 6) - Z.LIGHT_RADIUS * TILE * S, Z.LIGHT_RADIUS * TILE * S * 2, Z.LIGHT_RADIUS * TILE * S * 2);
  }
  ctx.restore();
}

/** A screamer drawing breath: sound lines from its mouth, growing until the shriek. Drawn over the dark. */
function drawWindups(z: ZoneState): void {
  for (const zb of z.zombies) {
    if (zb.windup < 0) continue;
    const k = 1 - zb.windup / Z.SCREAM_WINDUP;
    const x = zb.x * TILE;
    const y = zb.y * TILE - 16;
    for (let n = 0; n < 3; n++) {
      const r = 3 + n * 3 + k * 3;
      const col = `rgba(220,150,255,${0.5 + 0.5 * k})`;
      rect(x - r, y - 2 - n * 2, 1, 3, col);
      rect(x + r, y - 2 - n * 2, 1, 3, col);
    }
  }
}


/** Burned ground: soot where fires have been, and round anything still burning. */
function drawScorch(z: ZoneState): void {
  for (const i of [...z.burnt.keys(), ...z.fires.keys()]) {
    const tx = i % z.w;
    const ty = Math.floor(i / z.w);
    const x0 = tx * TILE;
    const y0 = ty * TILE;
    // Soot runs on into a burnt neighbour with no seam, and frays at the edge of the burn
    const sooty = (j: number) => z.burnt.has(j) || z.fires.has(j);
    const soot = 'rgba(14,10,8,0.55)';
    const W = tx > 0 && sooty(i - 1), E = tx < z.w - 1 && sooty(i + 1);
    const N = ty > 0 && sooty(i - z.w), S = ty < z.h - 1 && sooty(i + z.w);
    const l = W ? 0 : 4, r = E ? TILE : TILE - 4, tp = N ? 0 : 4, bt = S ? TILE : TILE - 4;
    rect(x0 + l, y0 + tp, r - l, bt - tp, soot);
    for (let k = 0; k < 3; k++) {
      const o = 4 + ((k * 11 + tx * 7 + ty * 3) % (TILE - 12));
      if (!W) rect(x0 + 1, y0 + o, 3, 4 + (k % 2) * 3, soot);
      if (!E) rect(x0 + TILE - 4, y0 + o, 3, 3 + (k % 2) * 4, soot);
      if (!N) rect(x0 + o, y0 + 1, 5 + (k % 2) * 2, 3, soot);
      if (!S) rect(x0 + o, y0 + TILE - 4, 4 + (k % 2) * 3, 3, soot);
    }
    for (let k = 0; k < 4; k++) rect(x0 + 3 + ((k * 9 + tx * 5) % (TILE - 8)), y0 + 5 + ((k * 7 + ty * 3) % (TILE - 10)), 4, 2, 'rgba(60,50,44,0.6)'); // ash
  }
}

/** Flames on every burning tile, and on any Hollow that's alight. Drawn over everything standing. */
function drawFires(z: ZoneState): void {
  // Real flame shapes: tongues built row by row, wide at the root and tapering to a point that
  // sways, red outside, orange, then a yellow heart. Several overlap, each flickering on its own,
  // with a glow on the ground, wisps that break off the tips and embers rising.
  const tongue = (cx: number, base: number, w: number, h: number, ph: number) => {
    const layers: [number, number, string][] = [[1, 1, '#9a2a12'], [0.72, 0.86, '#ee5a1e'], [0.48, 0.66, '#ffa22e'], [0.24, 0.42, '#ffe680']];
    for (const [ws, hs, col] of layers) {
      const lh = Math.max(2, Math.round(h * hs));
      for (let r = 0; r < lh; r++) {
        const u = r / lh; // 0 at the root, 1 at the tip
        const half = (w * ws * 0.5) * Math.pow(1 - u, 0.75) * (u < 0.15 ? 0.75 + u * 1.7 : 1);
        if (half < 0.4) continue;
        const sway = Math.sin(clockT * 7 + ph + u * 3) * u * u * w * 0.35;
        rect(Math.round(cx + sway - half), base - r - 1, Math.max(1, Math.round(half * 2)), 1, col);
      }
    }
  };
  const flame = (x: number, y: number, w: number, hMax: number, seed: number) => {
    // Glow on the ground
    const gr = w * 0.9 * S;
    const glow = ctx.createRadialGradient(sx(x), sy(y - 2), 0, sx(x), sy(y - 2), gr);
    const pulse = 0.3 + 0.08 * Math.sin(clockT * 9 + seed);
    glow.addColorStop(0, `rgba(255,140,40,${pulse.toFixed(2)})`);
    glow.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx(x) - gr, sy(y - 2) - gr, gr * 2, gr * 2);
    rect(x - w * 0.45, y - 2, w * 0.9, 2, '#5a1a0c'); // embers at the root
    const n = Math.max(2, Math.round(w / 7));
    for (let k = 0; k < n; k++) {
      const off = n === 1 ? 0 : (k / (n - 1) - 0.5) * w * 0.55;
      const mid = 1 - Math.abs(off) / (w * 0.6);
      const ph = seed * 1.7 + k * 2.3;
      const flick = 0.7 + 0.3 * Math.sin(clockT * (8 + (k % 3) * 2.5) + ph) + 0.12 * Math.sin(clockT * 19 + ph * 2);
      tongue(x + off, y, w * 0.55, Math.round(hMax * mid * flick), ph);
    }
    // A wisp that breaks off the top and fades
    const wp = (clockT * 1.6 + seed * 0.37) % 1;
    if (wp < 0.6) {
      const a = 1 - wp / 0.6;
      rect(x + Math.sin(clockT * 5 + seed) * w * 0.15, y - hMax - wp * 8, 2, 2, `rgba(255,150,50,${a.toFixed(2)})`);
    }
    for (let e = 0; e < 3; e++) {
      const p = (clockT * 0.7 + e / 3 + seed * 0.31) % 1;
      rect(x + Math.sin(p * 5 + seed + e * 2) * w * 0.4, y - hMax * 0.8 - p * 18, 1, 1, `rgba(255,${200 - Math.round(p * 80)},90,${(1 - p).toFixed(2)})`);
    }
  };
  for (const [i, left] of z.fires) {
    const tx = i % z.w;
    const ty = Math.floor(i / z.w);
    const t = z.tiles[i];
    const big = t === 'H' || t === 'N' || t === 'T' ? 1.6 : t === 'B' || t === 'f' ? 1.25 : 1;
    const fade = Math.min(1, left / 3);
    const jx = (((i * 37) % 11) - 5) * 0.8; // not every flame dead centre on its tile, so a patch reads as one fire
    const jy = (((i * 53) % 7) - 3) * 1.2;
    flame((tx + 0.5) * TILE + jx, (ty + 1) * TILE - 6 + jy, 36 * big, 26 * big * (0.4 + 0.6 * fade), i);
    // Smoke rising off it
    for (let n = 0; n < 2; n++) {
      const k = (clockT * 0.5 + n * 0.5 + i * 0.13) % 1;
      ctx.fillStyle = `rgba(60,56,52,${(0.35 * (1 - k)).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx((tx + 0.5) * TILE + Math.sin(k * 4 + i) * 4), sy(ty * TILE - k * 26 * big), (3 + k * 7) * S, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const zb of z.zombies) if (zb.burn > 0) flame(zb.x * TILE, zb.y * TILE - 6, 12, 12, zb.id);
}

/** A bloater's gas: sickly green puffs that drift and thin out. */
function drawGas(z: ZoneState): void {
  for (const g of z.gas) {
    const fade = Math.min(1, g.t / 1.5) * Math.min(1, (Z.GAS_TIME - g.t) / 0.4 + 0.3);
    for (let n = 0; n < 7; n++) {
      const ang = n * 0.9 + clockT * 0.35 * (n % 2 ? 1 : -1);
      const rr = n ? Z.GAS_RADIUS * 0.55 : 0;
      const cx = g.x * TILE + Math.cos(ang) * rr * TILE;
      const cy = g.y * TILE - 4 + Math.sin(ang) * rr * TILE * 0.7;
      const r = (n ? 0.7 : 1) * Z.GAS_RADIUS * TILE * 0.75;
      const grad = ctx.createRadialGradient(sx(cx), sy(cy), 0, sx(cx), sy(cy), r * S);
      grad.addColorStop(0, `rgba(150,190,60,${0.32 * fade})`);
      grad.addColorStop(1, 'rgba(150,190,60,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx(cx) - r * S, sy(cy) - r * S, r * 2 * S, r * 2 * S);
    }
  }
}

/** In the dark, the ones hunting you still show their eyes. */
function drawEyes(z: ZoneState): void {
  for (const zb of z.zombies) {
    if (zb.state !== 'chase' || zb.hidden || zb.kind === 'crawler') continue;
    if (z.squad.some((f) => Math.hypot(f.x - zb.x, f.y - zb.y) < Z.LIGHT_RADIUS * 0.8)) continue; // already lit
    const h = zb.kind === 'brute' ? 14 : 15;
    const x = zb.x * TILE;
    const y = zb.y * TILE - h + 4;
    const blink = (clockT + zb.id * 0.7) % 3 < 0.12;
    if (blink) continue;
    rect(x - 2, y, 1, 1, '#ff3a2a');
    rect(x + 1, y, 1, 1, '#ff3a2a');
  }
}

function dot(x: number, y: number, r: number, color: string, flash: boolean): void {
  ctx.fillStyle = flash ? '#ffffff' : color;
  ctx.strokeStyle = '#0a0a08';
  ctx.lineWidth = Math.max(1, S);
  ctx.beginPath();
  ctx.arc(sx(x), sy(y - r), r * S, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawFx(z: ZoneState): void {
  for (const e of z.fx) {
    const k = e.t / e.life;
    if (e.kind === 'noise') {
      // A sound ring: how far the undead can hear it
      const color = e.r >= Z.NOISE_ALARM ? '255,90,70' : e.r >= Z.NOISE_SHOT ? '255,190,90' : '235,235,225';
      ctx.strokeStyle = `rgba(${color},${0.55 * (1 - k)})`;
      ctx.lineWidth = Math.max(1, S);
      ctx.beginPath();
      ctx.arc(sx(e.x * TILE), sy(e.y * TILE), e.r * TILE * S * (0.25 + 0.75 * k), 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === 'slash') {
      const frames = art?.A.knife;
      if (frames) {
        const im = frames[Math.min(frames.length - 1, Math.floor(k * frames.length))];
        sprite(im, e.x * TILE - im.width / 2, e.y * TILE - 14, e.x < e.x2, 0.9);
      } else rect(e.x * TILE - 5, e.y * TILE - 9, 10, 2, 'rgba(255,255,255,0.8)');
    } else if (e.kind === 'shot') {
      ctx.strokeStyle = `rgba(255,226,140,${1 - k})`;
      ctx.lineWidth = Math.max(1, S);
      ctx.beginPath();
      ctx.moveTo(sx(e.x * TILE), sy(e.y * TILE - 8));
      ctx.lineTo(sx(e.x2 * TILE), sy(e.y2 * TILE - 8));
      ctx.stroke();
      rect(e.x * TILE - 2, e.y * TILE - 10, 4, 4, `rgba(255,240,180,${1 - k})`);
    } else if (e.kind === 'heal') {
      // A medic's patch-up: a small green cross rising
      const a = 1 - k;
      const y = e.y * TILE - 22 - k * 6;
      rect(e.x * TILE - 1, y - 2, 2, 6, `rgba(120,230,120,${a})`);
      rect(e.x * TILE - 3, y, 6, 2, `rgba(120,230,120,${a})`);
    } else if (e.kind === 'scream') {
      // The shriek: a fast purple ring out to everyone who heard it
      for (let n = 0; n < 2; n++) {
        const kk = clamp(k * 1.6 - n * 0.25, 0, 1);
        ctx.strokeStyle = `rgba(200,110,255,${0.75 * (1 - kk)})`;
        ctx.lineWidth = Math.max(2, 2 * S);
        ctx.beginPath();
        ctx.arc(sx(e.x * TILE), sy(e.y * TILE - 8), e.r * TILE * S * kk, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (e.kind === 'smoke') {
      // Gun smoke: a few grey puffs that rise, spread and fade
      for (let n = 0; n < 3; n++) {
        const a = 0.35 * (1 - k);
        const r = 2 + k * (4 + n * 2);
        ctx.fillStyle = `rgba(190,185,175,${a})`;
        ctx.beginPath();
        ctx.arc(sx(e.x * TILE + (n - 1) * 3 * k), sy(e.y * TILE - 9 - k * (6 + n * 3)), r * S, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.kind === 'splinters') {
      // A door or barricade giving way: wood chips fly and drop
      for (let n = 0; n < 9; n++) {
        const ang = n * 0.7 + 0.3;
        const d = k * (8 + (n % 3) * 5);
        rect(e.x * TILE + Math.cos(ang) * d, e.y * TILE - 10 + Math.sin(ang) * d * 0.6 - 10 * k + 22 * k * k, 2, 1, `rgba(140,100,60,${1 - k * 0.6})`);
      }
    } else if (e.kind === 'pop') {
      // A bloater bursting: a green flash that swells out to the edge of the gas
      ctx.fillStyle = `rgba(150,200,90,${0.45 * (1 - k)})`;
      ctx.beginPath();
      ctx.arc(sx(e.x * TILE), sy(e.y * TILE - 6), e.r * TILE * S * (0.3 + 0.7 * k), 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'flare') {
      // Fire catching: a bright orange whoosh
      ctx.fillStyle = `rgba(255,150,60,${(0.6 * (1 - k)).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx(e.x * TILE), sy(e.y * TILE - 6), e.r * TILE * S * (0.3 + 0.7 * k), 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'blood') {
      for (let n = 0; n < 5; n++) {
        const ang = n * 1.3 + e.x;
        rect(e.x * TILE + Math.cos(ang) * k * 9, e.y * TILE - 8 + Math.sin(ang) * k * 6 + k * k * 6, 1, 1, '#8a1a12');
      }
    }
  }
}
