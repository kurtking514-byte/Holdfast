// Draws the city map of Kestrel Falls: the river, the roads, your base, the zones and any
// trip on the road. Drawn small in pixels, then scaled up whole, with the labels on top.

import { canvasOf, seeded } from './art';
import { plantOn } from './plant';
import { CITY_H, CITY_W, HOMES, RADIO_STATION, SITE_POS, cityZone, zonesFor } from './city';
import { FACTIONS, MOOD_COLOR, factionAt, moodOf, nameIn } from './factions';
import { SITES } from './data';
import { GameState } from './state';
import { stashAt } from './talk';
import { hordeKnown, radioOn, targetPos } from './hordes';

const CELL = 16; // art pixels per map cell
const MW = CITY_W * CELL;
const MH = CITY_H * CELL;

/** The map's place on screen: art pixel (0,0) is at (x,y), each art pixel is k screen pixels. */
export interface CityFit { x: number; y: number; k: number }

export function cityFit(W: number, H: number, top: number, bottom: number): CityFit {
  const k = Math.max(1, Math.min(W / MW, (H - top - bottom) / MH));
  return { k, x: (W - MW * k) / 2, y: top + (H - top - bottom - MH * k) / 2 };
}

const riverY = (x: number) => 3.55 * CELL + Math.sin(x / 23) * 5 + Math.sin(x / 9) * 1.5;

let base: { key: string; c: HTMLCanvasElement } | null = null;

/** The parts that never change: ground, river, roads, blocks of buildings. */
function baseMap(s: GameState): HTMLCanvasElement {
  const key = `${s.site}:${s.seed}`;
  if (base?.key === key) return base.c;
  const [c, x] = canvasOf(MW, MH);
  const rnd = seeded(s.seed ^ 0x51f3);
  const px = (a: number, b: number, w: number, h: number, col: string) => {
    x.fillStyle = col;
    x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h));
  };
  // Ground: farmland west, town in the middle, concrete east, woods north of the river
  px(0, 0, MW, MH, '#2b2f27');
  for (let i = 0; i < 900; i++) px(rnd() * MW, rnd() * MH, 1, 1, rnd() < 0.5 ? '#262a22' : '#30352b');
  for (let y = 4 * CELL + 8; y < MH; y += 4) px(0, y, 2.6 * CELL, 2, (y / 4) % 2 ? '#3a3822' : '#33361f'); // fields
  px(9.3 * CELL, 8.6 * CELL, MW - 9.3 * CELL, MH - 8.6 * CELL, '#34352f'); // industrial concrete
  for (let i = 0; i < 140; i++) {
    const tx = rnd() * MW;
    const ty = rnd() * riverY(tx) - 6;
    if (Math.hypot(tx - RADIO_STATION.x * CELL, ty - RADIO_STATION.y * CELL) < 12) continue;
    px(tx, ty, 3, 3, rnd() < 0.5 ? '#1e2a1c' : '#243020'); // the woods to the north
  }
  // Roads: a main street east-west, side streets, the highway north-south on the east side
  const road = '#4a4a44';
  const roadLine = '#6a6858';
  px(0, 7.5 * CELL, MW, 4, road);
  for (let a = 0; a < MW; a += 8) px(a, 7.5 * CELL + 2, 4, 1, roadLine);
  px(0, 11.1 * CELL, MW, 3, road);
  for (const rx of [2.7, 6.1, 8.9]) px(rx * CELL, 4.2 * CELL, 3, MH - 4.2 * CELL, road);
  px(11.0 * CELL, 0, 5, MH, '#504e46'); // the highway
  for (let b = 0; b < MH; b += 8) px(11.0 * CELL + 2, b, 1, 4, '#8a7a50');
  px(2.7 * CELL, 1.5 * CELL, 3, 3 * CELL, road); // the back road north
  // The river, then the bridges over it
  for (let a = 0; a < MW; a++) {
    const ry = riverY(a);
    px(a, ry - 5, 1, 10, '#28393f');
    if ((a * 7) % 11 < 2) px(a, ry - 1 + ((a * 3) % 4) - 2, 1, 1, '#3e555c');
  }
  for (const bx of [2.7 * CELL - 1, 11.0 * CELL - 1]) {
    const ry = riverY(bx);
    px(bx - 1, ry - 7, bx > 100 ? 9 : 7, 14, '#5a564c');
    px(bx, ry - 7, bx > 100 ? 7 : 5, 14, bx > 100 ? '#6a665a' : '#645e50');
  }
  // Blocks of town: small dark roofs along the streets
  for (let i = 0; i < 110; i++) {
    const bx = 2.6 * CELL + rnd() * 7 * CELL;
    const by = 4.4 * CELL + rnd() * 7.2 * CELL;
    const w = 4 + Math.floor(rnd() * 6);
    const h = 3 + Math.floor(rnd() * 4);
    if (Math.abs(by - 7.5 * CELL) < 6 || Math.abs(by - 11.1 * CELL) < 5) continue;
    if ([2.7, 6.1, 8.9].some((rx) => bx + w > rx * CELL - 1 && bx < rx * CELL + 4)) continue;
    px(bx, by, w, h, rnd() < 0.3 ? '#3a2e2a' : '#383830');
    px(bx, by, w, 1, '#4a4840');
  }
  // Warehouses in the east, barns in the west
  for (let i = 0; i < 9; i++) px(9.5 * CELL + rnd() * 1.2 * CELL, 9 * CELL + rnd() * 2.6 * CELL, 9, 5, '#45463e');
  for (let i = 0; i < 4; i++) px(0.4 * CELL + rnd() * 1.8 * CELL, 5 * CELL + rnd() * 6 * CELL, 5, 4, '#4a2e26');
  base = { key, c };
  return c;
}

const DANGER_COL = ['#888', '#d8c060', '#e0903a', '#e0503a'];

/** Draws the whole map. `selected` is the zone whose panel is open. */
export function drawCity(ctx: CanvasRenderingContext2D, W: number, H: number, s: GameState, fit: CityFit, time: number, selected: string | null): void {
  const dpr = ctx.canvas.width / W;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#141612';
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(baseMap(s), fit.x, fit.y, MW * fit.k, MH * fit.k);
  const sx = (cx: number) => fit.x + cx * CELL * fit.k;
  const sy = (cy: number) => fit.y + cy * CELL * fit.k;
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
  label('Radio station', rx, ry + 7 * k, fontSmall, '#b8b4a4');
  label('too far, for now', rx, ry + 7 * k + fontSmall + 1, fontSmall - 1, '#7a786c');

  if (s.wildfire > 0) drawWildfire(ctx, fit, time);

  // Zones
  for (const z of zonesFor(s.site)) {
    const r = s.city[z.id];
    if (!r) continue;
    const x = sx(z.x);
    const y = sy(z.y);
    const size = 9 * k;
    if (selected === z.id) {
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.95, 0, Math.PI * 2);
      ctx.stroke();
    }
    const holder = r.holder ? FACTIONS[r.holder as keyof typeof FACTIONS] : null;
    const known = holder ? s.factions[holder.id].met : false;
    const color = holder ? (known ? holder.color : '#c8c4b4') : r.claimed ? '#7ac25a' : r.undead === 0 ? '#a8d890' : r.scouted ? DANGER_COL[z.danger] : '#9a988c';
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
    ctx.fillText(holder ? (known ? holder.icon : '⚑') : r.claimed ? '⚑' : r.undead === 0 ? '✓' : r.scouted ? '☠' : '?', x, y + k * 0.5);
    label(z.name, x, y + size / 2 + 3, fontBig, '#e8e4d4');
    const nest = !!r.nest?.known && !holder && !r.claimed;
    const status = holder ? (known ? `Held by ${nameIn(holder.id)}` : 'Someone is here')
      : r.claimed ? 'Claimed' : nest ? `Nest · ${r.undead} undead` : r.undead === 0 ? 'Cleared' : r.scouted ? `${r.undead} undead` : 'Not scouted';
    label(status, x, y + size / 2 + 4 + fontBig, fontSmall, nest ? '#ff9a5a' : color);
    if (stashAt(s, z.id)) {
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
  for (const z of HOMES) {
    const id = factionAt(z.id);
    if (!id) continue;
    const f = s.factions[id];
    const d = FACTIONS[id];
    const gone = !!f.gone;
    const x = sx(z.x);
    const y = sy(z.y);
    const size = 9 * k;
    if (selected === z.id) {
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.95, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (id === 'grid' && plantOn(s)) {
      // The plant is running: its floodlights light up the sky over it, for anyone to see
      const r = size * (2.2 + 0.15 * Math.sin(time * 1.3));
      const glow = ctx.createRadialGradient(x, y, size * 0.3, x, y, r);
      glow.addColorStop(0, 'rgba(255,235,150,0.45)');
      glow.addColorStop(1, 'rgba(255,235,150,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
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
    ctx.fillText(gone ? '☠' : f.met ? d.icon : '?', x, y + k * 0.5);
    label(z.name, x, y + size / 2 + 3, fontBig, '#e8e4d4');
    const mood = moodOf(f.score);
    label(gone ? 'Empty. Overrun' : f.met ? `${d.name} · ${mood}` : 'Not scouted', x, y + size / 2 + 4 + fontBig, fontSmall, gone ? '#9a988c' : f.met ? MOOD_COLOR[mood] : '#9a988c');
  }

  // Your base
  const b = SITE_POS[s.site];
  const bx = sx(b.x);
  const by = sy(b.y);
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
  label('Your base', bx, by + 6 * k, fontBig, '#ffe08a');
  label(SITES[s.site].name, bx, by + 6 * k + fontBig + 1, fontSmall, '#c8b890');

  drawHordes(ctx, s, fit, time, label, fontSmall);

  // A trip on the road: a dot walking between the base and the zone
  const t = s.trip;
  const tz = t ? cityZone(t.zone) : undefined;
  if (t && tz) {
    let p: number;
    if (t.kind === 'scout') {
      const done = 1 - t.hours / (t.leg * 2);
      p = done < 0.5 ? done * 2 : (1 - done) * 2;
    } else p = t.phase === 'out' ? 1 - t.hours / t.leg : t.hours / t.leg;
    p = Math.max(0, Math.min(1, p));
    ctx.strokeStyle = 'rgba(255,224,138,0.35)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(sx(tz.x), sy(tz.y));
    ctx.stroke();
    ctx.setLineDash([]);
    const dx = bx + (sx(tz.x) - bx) * p;
    const dy = by + (sy(tz.y) - by) * p;
    ctx.fillStyle = '#0e0d0b';
    ctx.beginPath();
    ctx.arc(dx, dy, 3 * k + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.kind === 'scout' ? '#6ad1e3' : t.kind === 'lure' ? '#ff9a4a' : '#ffe08a';
    ctx.beginPath();
    ctx.arc(dx, dy, 3 * k, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The woods north of the river on fire: an orange glow through the trees, embers, and smoke drifting off. */
function drawWildfire(ctx: CanvasRenderingContext2D, fit: CityFit, time: number): void {
  const k = fit.k;
  const sx = (cx: number) => fit.x + cx * CELL * k;
  const sy = (cy: number) => fit.y + cy * CELL * k;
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
  const sx = (cx: number) => fit.x + cx * CELL * k;
  const sy = (cy: number) => fit.y + cy * CELL * k;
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
  let bestD = 14 * fit.k;
  for (const z of [...zonesFor(s.site), ...HOMES]) {
    const d = Math.hypot(x - (fit.x + z.x * CELL * fit.k), y - (fit.y + z.y * CELL * fit.k));
    if (d < bestD) {
      bestD = d;
      best = z.id;
    }
  }
  return best;
}
