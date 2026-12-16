// Life on the city map (section 14.9, step 17d). Only where you've seen (the fog hides the rest),
// and only what's really there: smoke from the factions' homes by day and their lights at night,
// their patrols walking out to the places they hold, birds that rise from a place where something
// is moving, smoke after a fight, places that burned staying black, barricades round held places,
// the seasons on the land and the river high and brown in a flood.

import type { GameState } from './state';
import { CITY, SITE_POS, cityZone, zonesFor } from './city';
import { FACTIONS, FACTION_IDS } from './factions';
import { MAP_X0, MAP_Y0, RIVER } from './geo';
import { known, placeKnown, shown } from './fog';
import { isNight } from './zones';
import { seasonOf } from './weather';
import { riverHigh } from './river';
import { flooding } from './dam';
import { drawTravellers } from './roads';
import { drawOutposts } from './outposts';
import { drawCreedMark } from './laws';

const CELL = 16;

export interface Fit { x: number; y: number; k: number }

/** Screen position of a map cell position. */
const at = (fit: Fit, cx: number, cy: number) => ({ x: fit.x + (cx - MAP_X0) * CELL * fit.k, y: fit.y + (cy - MAP_Y0) * CELL * fit.k });

/** A small number from a string and a whole number, the same every time. */
function hash(text: string, n: number): number {
  let h = (n * 2654435761) >>> 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 2246822519) >>> 0;
  return h;
}

/** The land through the year, and the dark: drawn over the ground, before the fog and the places. */
export function drawSeasonAndNight(ctx: CanvasRenderingContext2D, s: GameState, fit: Fit, w: number, h: number, time: number): void {
  const k = fit.k;
  const tint = { spring: '', summer: 'rgba(60,96,28,0.10)', autumn: 'rgba(130,74,22,0.14)', winter: 'rgba(214,220,226,0.20)' }[seasonOf(s)];
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(fit.x, fit.y, w * k, h * k);
  }
  // The river high and brown: spring melt, heavy rain, or the sluices open
  if (riverHigh(s)) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(fit.x, fit.y, w * k, h * k); // the water stays on the map
    ctx.clip();
    ctx.strokeStyle = flooding(s) ? 'rgba(110,84,50,0.75)' : 'rgba(96,78,52,0.55)';
    ctx.lineWidth = (flooding(s) ? 26 : 15) * k;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'butt';
    ctx.beginPath();
    RIVER.forEach((p, i) => {
      const q = at(fit, p.x, p.y);
      if (i) ctx.lineTo(q.x, q.y);
      else ctx.moveTo(q.x, q.y);
    });
    ctx.stroke();
    // Flotsam drifting downstream
    ctx.fillStyle = 'rgba(170,150,110,0.6)';
    for (let i = 0; i < 18; i++) {
      const f = ((time * 0.02 + i / 18) % 1) * (RIVER.length - 1);
      const a = RIVER[Math.floor(f)];
      const b = RIVER[Math.min(RIVER.length - 1, Math.floor(f) + 1)];
      const q = at(fit, a.x + (b.x - a.x) * (f % 1), a.y + (b.y - a.y) * (f % 1) + ((i % 3) - 1) * 0.12);
      ctx.fillRect(q.x, q.y, 2 * k, k);
    }
    ctx.restore();
  }
  // Woods that burned stay black for a month, fading
  if (s.woodsBurnt && s.wildfire <= 0) {
    const days = Math.floor(s.time / 24) + 1 - s.woodsBurnt;
    const a = Math.max(0, 0.5 * (1 - days / 30));
    if (a > 0.02) {
      for (const [cx, cy] of [[2.6, 1.6], [3.4, 2.6], [4.6, 1.4], [5.2, 2.4], [2.2, 2.8], [4.0, 0.9], [3.0, 1.0]]) {
        const q = at(fit, cx, cy);
        const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, 16 * k);
        g.addColorStop(0, `rgba(12,10,8,${a.toFixed(2)})`);
        g.addColorStop(1, 'rgba(12,10,8,0)');
        ctx.fillStyle = g;
        ctx.fillRect(q.x - 16 * k, q.y - 16 * k, 32 * k, 32 * k);
      }
    }
  }
  // Places where a fire burned: a black scar that fades over a few weeks
  for (const z of zonesFor(s.site)) {
    const r = s.city[z.id];
    if (!r?.burned || !known(s, z)) continue;
    const a = Math.max(0, 0.6 * (1 - (Math.floor(s.time / 24) + 1 - r.burned) / 40));
    if (a < 0.02) continue;
    const q = at(fit, z.x, z.y);
    const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, 13 * k);
    g.addColorStop(0, `rgba(10,8,6,${a.toFixed(2)})`);
    g.addColorStop(1, 'rgba(10,8,6,0)');
    ctx.fillStyle = g;
    ctx.fillRect(q.x - 13 * k, q.y - 13 * k, 26 * k, 26 * k);
  }
  // Night: the whole map goes dark, so the lights show
  if (isNight(s.time)) {
    ctx.fillStyle = 'rgba(4,7,18,0.42)';
    ctx.fillRect(fit.x, fit.y, w * k, h * k);
  }
}

/** A plume of smoke rising and drifting with the wind. */
function smoke(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, time: number, seed: number, strength: number): void {
  for (let n = 0; n < 4; n++) {
    const p = (((time * 0.12 + n / 4 + seed * 0.37) % 1) + 1) % 1; // homes west of the old map have a negative seed
    ctx.fillStyle = `rgba(120,114,104,${(0.32 * strength * (1 - p)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x + p * 14 * k + Math.sin(time + n) * k, y - 4 * k - p * 20 * k, (2 + p * 6) * k, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A warm light in the dark. */
function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, flick: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color.replace('A', (0.5 * flick).toFixed(2)));
  g.addColorStop(1, color.replace('A', '0'));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/** Smoke, lights, patrols, birds and barricades: drawn after the fog, under the places' squares. */
export function drawMapLife(ctx: CanvasRenderingContext2D, s: GameState, fit: Fit, time: number): void {
  const k = fit.k;
  const night = isNight(s.time);
  const hour = ((s.time % 24) + 24) % 24;

  // The factions' homes: smoke by day while they have wood, lights by night
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    const z = cityZone(FACTIONS[id].home);
    if (!z || f.gone || !placeKnown(s, z)) continue;
    const q = at(fit, z.x, z.y);
    if (night) glow(ctx, q.x, q.y, 16 * k, 'rgba(255,200,120,A)', 0.8 + 0.2 * Math.sin(time * 3 + z.x));
    else if (f.stock.wood > 0) smoke(ctx, q.x - 2 * k, q.y - 4 * k, k, time, z.x, 1);
    // The Choir ring their bells at dusk and dawn: rings spreading from the steeple
    if (id === 'choir' && (Math.abs(hour - 19) < 0.6 || Math.abs(hour - 6.5) < 0.6)) {
      for (let n = 0; n < 2; n++) {
        const p = (time * 0.7 + n / 2) % 1;
        ctx.strokeStyle = `rgba(200,190,240,${(0.6 * (1 - p)).toFixed(2)})`;
        ctx.lineWidth = Math.max(1, k * 0.7);
        ctx.beginPath();
        ctx.arc(q.x, q.y - 8 * k, (3 + p * 14) * k, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    }
  }
  // Your own fires, unless you've gone quiet
  {
    const b = SITE_POS[s.site];
    const q = at(fit, b.x, b.y);
    const fires = s.buildings.some((o) => o.built && (o.type === 'firebarrel' || o.type === 'kitchen'));
    if (fires && !s.quiet) {
      if (night) glow(ctx, q.x, q.y, 14 * k, 'rgba(255,180,90,A)', 0.8 + 0.2 * Math.sin(time * 4));
      else smoke(ctx, q.x + 3 * k, q.y - 5 * k, k, time, 1.7, 0.8);
    }
  }
  // Smoke where there's been gunfire and fire lately: a fight, a raid
  for (const z of zonesFor(s.site)) {
    const n = s.noise[z.id] ?? 0;
    if (n < 2 || !known(s, z)) continue;
    const q = at(fit, z.x, z.y);
    smoke(ctx, q.x, q.y - 2 * k, k, time, z.y, Math.min(1, n / 10));
  }

  // Patrols: by day, the factions walk out to the places they hold and back
  if (!night) {
    for (const id of FACTION_IDS) {
      const f = s.factions[id];
      const home = cityZone(FACTIONS[id].home);
      if (!home || f.gone) continue;
      for (const z of CITY) {
        if (s.city[z.id]?.holder !== id) continue;
        const period = 22 + (hash(z.id, 1) % 10);
        const p = ((time + (hash(z.id, 2) % 100)) % period) / period;
        const f2 = p < 0.5 ? p * 2 : (1 - p) * 2; // out and back
        const cx = home.x + (z.x - home.x) * f2;
        const cy = home.y + (z.y - home.y) * f2;
        if (!known(s, { x: cx, y: cy })) continue;
        const q = at(fit, cx, cy);
        for (let i = 0; i < 2; i++) {
          const fx = q.x + i * 2.2 * k;
          const step = Math.floor(time * 4 + i) % 2;
          ctx.fillStyle = '#0c0b09';
          ctx.fillRect(fx - k - 0.5, q.y - 3 * k - 0.5, 2 * k + 1, 3 * k + 1);
          ctx.fillStyle = FACTIONS[id].color;
          ctx.fillRect(fx - k, q.y - 3 * k, 2 * k, 2 * k);
          ctx.fillStyle = '#3a3630';
          ctx.fillRect(fx - k + (step ? 0 : k), q.y - k, k, k);
        }
      }
    }
  }

  drawTravellers(ctx, s, (x, y) => at(fit, x, y), k, time);
  drawOutposts(ctx, s, (x, y) => at(fit, x, y), k, time);
  drawCreedMark(ctx, s, (x, y) => at(fit, x, y), k, time); // what kind of place it is (laws.ts) // your outposts (outposts.ts) // wanderers on the roads, while in sight (roads.ts)

  // Birds: now and then a flock rises from a place where something is moving, Hollows or people.
  // You only find out which by scouting it.
  for (const z of zonesFor(s.site)) {
    const r = s.city[z.id];
    if (!r || !known(s, z) || r.claimed || (r.undead < 3 && !r.holder)) continue;
    const period = 14 + (hash(z.id, 3) % 9);
    const t = time + (hash(z.id, 4) % 50);
    const slot = Math.floor(t / period);
    if (hash(z.id, slot) % 3) continue;
    const p = (t % period) / 3.5;
    if (p > 1) continue;
    const q = at(fit, z.x, z.y);
    const dir = hash(z.id, slot + 7) % 2 ? 1 : -1;
    ctx.fillStyle = `rgba(20,18,16,${(1 - p).toFixed(2)})`;
    for (let i = 0; i < 6; i++) {
      const bx = q.x + dir * (p * 26 * k + ((i * 5) % 7) * k) + Math.sin(i * 2) * 2 * k;
      const by = q.y - 4 * k - p * 18 * k - ((i * 3) % 5) * k + Math.sin(time * 14 + i) * 0.6 * k;
      const wing = Math.floor(time * 10 + i) % 2;
      ctx.fillRect(bx - k, by - (wing ? k * 0.6 : 0), k, Math.max(1, k * 0.5));
      ctx.fillRect(bx, by, k, Math.max(1, k * 0.5));
      ctx.fillRect(bx + k, by - (wing ? k * 0.6 : 0), k, Math.max(1, k * 0.5));
    }
  }

  // Barricades round the places a faction holds (as you last saw them): planks at the corners
  for (const z of zonesFor(s.site)) {
    if (!s.city[z.id] || !known(s, z)) continue;
    const v = shown(s, z);
    if (!v.holder) continue;
    const q = at(fit, z.x, z.y);
    const d = 6.5 * k;
    ctx.fillStyle = '#5a4630';
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.fillRect(q.x + sx * d - 1.5 * k, q.y + sy * d - 0.5 * k, 3 * k, k);
      ctx.fillRect(q.x + sx * d - 0.5 * k, q.y + sy * d - 1.5 * k, k, 3 * k);
    }
  }
}
