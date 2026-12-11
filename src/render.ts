// The simple renderer: boxes and dots. Used when the pixel art isn't set up on this
// computer (its files aren't in the repository). Nothing here changes the game state.

import { BUILDINGS, MAP_SIZE } from './data';
import { personSprites } from './people';
import { GameState, clearHours, isConcrete, rectOf } from './state';
import { Camera, TILE, View, WORLD, viewport } from './view';

/** 0 in daytime, up to 0.55 at night, with fades at dawn and dusk. */
export function darkness(time: number): number {
  const h = time % 24;
  const max = 0.55;
  if (h >= 7 && h < 18) return 0;
  if (h >= 18 && h < 20) return ((h - 18) / 2) * max;
  if (h >= 5 && h < 7) return (1 - (h - 5) / 2) * max;
  return max;
}

function hash(x: number, y: number, n: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

export function drawSimple(ctx: CanvasRenderingContext2D, W: number, H: number, s: GameState, camera: Camera, view: View): void {
  const vp = viewport(camera, W, H);
  // Line widths below are divided by cam.zoom to stay about one screen pixel thick.
  const cam = { zoom: vp.S / vp.dpr };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1a1c18';
  ctx.fillRect(0, 0, vp.DW, vp.DH);

  ctx.save();
  ctx.setTransform(vp.S, 0, 0, vp.S, vp.ox, vp.oy);

  // Ground and grid
  ctx.fillStyle = '#3b4733';
  ctx.fillRect(0, 0, WORLD, WORLD);
  ctx.strokeStyle = 'rgba(0,0,0,0.13)';
  ctx.lineWidth = 1 / cam.zoom;
  ctx.beginPath();
  for (let i = 1; i < MAP_SIZE; i++) {
    ctx.moveTo(i * TILE, TILE);
    ctx.lineTo(i * TILE, WORLD - TILE);
    ctx.moveTo(TILE, i * TILE);
    ctx.lineTo(WORLD - TILE, i * TILE);
  }
  ctx.stroke();

  // Wall ring
  for (let i = 0; i < MAP_SIZE; i++) {
    for (const [x, y] of [[i, 0], [i, MAP_SIZE - 1], [0, i], [MAP_SIZE - 1, i]]) {
      ctx.fillStyle = '#4d4a45';
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      ctx.fillStyle = '#625e57';
      ctx.fillRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 10);
    }
  }

  // Concrete
  ctx.fillStyle = '#55554f';
  for (let y = 1; y < MAP_SIZE - 1; y++) for (let x = 1; x < MAP_SIZE - 1; x++) if (isConcrete(s, x, y)) ctx.fillRect(x * TILE, y * TILE, TILE, TILE);

  // Rubble
  for (const d of s.debris) {
    const px = d.x * TILE;
    const py = d.y * TILE;
    if (d.tree) {
      ctx.fillStyle = '#5a4432';
      ctx.fillRect(px + TILE / 2 - 3, py + TILE / 2, 6, TILE / 2 - 4);
      ctx.fillStyle = '#4a6a3a';
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE / 2 - 2, TILE / 2 - 4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let n = 0; n < (d.tree ? 0 : 4); n++) {
      const cx = px + 6 + hash(d.x, d.y, n) * (TILE - 18);
      const cy = py + 6 + hash(d.y, d.x, n + 9) * (TILE - 18);
      const sz = 7 + hash(d.x, d.y, n + 3) * 8;
      ctx.fillStyle = n % 2 ? '#6e6252' : '#5a5046';
      ctx.fillRect(cx, cy, sz, sz * 0.8);
    }
    if (d.marked) {
      dashed(ctx, px + 2, py + 2, TILE - 4, TILE - 4, '#f2d14b', cam.zoom);
      bar(ctx, px + 4, py + TILE - 8, TILE - 8, d.progress / clearHours(d));
    }
    if (view.selectedDebris && view.selectedDebris.x === d.x && view.selectedDebris.y === d.y) {
      outline(ctx, px, py, TILE, TILE, cam.zoom);
    }
  }

  // Buildings
  for (const b of s.buildings) {
    const d = BUILDINGS[b.type];
    const r = rectOf(b);
    const px = b.x * TILE;
    const py = b.y * TILE;
    const w = r.w * TILE;
    const h = r.h * TILE;
    ctx.globalAlpha = b.built ? 1 : 0.45;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.roundRect(px + 3, py + 3, w - 6, h - 6, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(px + 3, py + h - 9, w - 6, 6);
    ctx.globalAlpha = 1;
    if (!b.built) {
      dashed(ctx, px + 3, py + 3, w - 6, h - 6, '#e8e2d0', cam.zoom);
      bar(ctx, px + 6, py + h - 12, w - 12, b.progress / d.buildHours);
    }
    ctx.fillStyle = '#f4efe2';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.label, px + w / 2, py + h / 2 - (d.workers && b.built ? 5 : 0));
    if (b.built && d.workers) {
      ctx.font = '9px system-ui, sans-serif';
      ctx.fillStyle = b.workers.length ? '#f4efe2' : '#ffb3a0';
      ctx.fillText(`${b.workers.length}/${d.workers}`, px + w / 2, py + h / 2 + 7);
    }
    if (view.selectedBuilding === b.id) outline(ctx, px, py, w, h, cam.zoom);
  }

  // Survivors: their own little figures (drawn by the game, so they show even without the tileset)
  ctx.imageSmoothingEnabled = false;
  for (const v of s.survivors.filter((x) => !x.away)) {
    const im = personSprites(v.look, v.skill).down.idle[0];
    ctx.drawImage(im, v.x * TILE - im.width / 2, v.y * TILE - im.height + 2);
  }

  // Placement preview
  if (view.ghost) {
    const d = BUILDINGS[view.ghost.type];
    ctx.fillStyle = view.ghost.ok ? 'rgba(90,220,110,0.45)' : 'rgba(230,70,60,0.45)';
    ctx.fillRect(view.ghost.x * TILE, view.ghost.y * TILE, d.w * TILE, d.h * TILE);
    ctx.lineWidth = 2 / cam.zoom;
    ctx.strokeStyle = view.ghost.ok ? '#5ade6e' : '#e6463c';
    ctx.strokeRect(view.ghost.x * TILE, view.ghost.y * TILE, d.w * TILE, d.h * TILE);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.label, (view.ghost.x + d.w / 2) * TILE, (view.ghost.y + d.h / 2) * TILE);
  }
  ctx.restore();

  // Night
  const dark = darkness(s.time);
  if (dark > 0) {
    ctx.fillStyle = `rgba(8,12,38,${dark})`;
    ctx.fillRect(0, 0, vp.DW, vp.DH);
    // Warm window lights in staffed buildings
    ctx.save();
    ctx.setTransform(vp.S, 0, 0, vp.S, vp.ox, vp.oy);
    ctx.fillStyle = `rgba(255,200,110,${dark * 1.4})`;
    for (const b of s.buildings) {
      if (!b.built || (b.type !== 'hq' && b.workers.length === 0)) continue;
      ctx.fillRect((b.x + rectOf(b).w) * TILE - 12, b.y * TILE + 7, 5, 5);
    }
    ctx.restore();
  }
}

function dashed(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, zoom: number) {
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.5 / Math.min(zoom, 1.5);
  ctx.strokeStyle = color;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function outline(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, zoom: number) {
  ctx.lineWidth = 3 / Math.min(zoom, 1.5);
  ctx.strokeStyle = '#ffffff';
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, frac: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x, y, w, 4);
  ctx.fillStyle = '#f2d14b';
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), 4);
}
