// A simple player for balance tests: builds and staffs the base the way a sensible new
// player would, with no trips. Only used from the browser console, never by the game.

import { BUILDINGS, BuildingId, MAP_SIZE } from '../data';
import { canAfford, canPlace, GameState, hq, mostlyConcrete, newGame, newId, pay, totalBeds } from '../state';
import { sparkRisk, trapRisk } from '../fire';
import { isNight } from '../zones';
import { AttackReport, attackDue, attackNow } from '../siege';
import { netRates, tick } from '../sim';
import type { SiteId } from '../data';

function spot(s: GameState, type: BuildingId, near?: BuildingId): { x: number; y: number } | null {
  const d = BUILDINGS[type];
  const anchor = (near && s.buildings.find((b) => b.type === near && b.built)) || hq(s);
  let best: { x: number; y: number; score: number } | null = null;
  for (let y = 1; y < 19; y++) for (let x = 1; x < 19; x++) {
    if (!canPlace(s, type, x, y)) continue;
    let score = Math.hypot(x - anchor.x, y - anchor.y);
    if (type === 'farm' && mostlyConcrete(s, { x, y, w: d.w, h: d.h })) score += 30;
    // A fire is kept a tile away from anything wooden
    if (sparkRisk(s, type, { x, y, w: d.w, h: d.h })) continue;
    if (!best || score < best.score) best = { x, y, score };
  }
  return best;
}

function place(s: GameState, type: BuildingId, near?: BuildingId): boolean {
  const d = BUILDINGS[type];
  if (!canAfford(s, d.cost)) return false;
  const p = spot(s, type, near);
  if (!p) return false;
  pay(s, d.cost);
  s.buildings.push({ id: newId(s), type, x: p.x, y: p.y, built: false, progress: 0, workers: [] });
  return true;
}

/** A spike pit (1 tile in) or a fire trap (3 in, clear of the fence) inside a gap that has none yet. */
function byGap(s: GameState, type: 'pit' | 'firetrap'): boolean {
  const d = BUILDINGS[type];
  if (!canAfford(s, d.cost)) return false;
  const k = type === 'pit' ? 1 : 3;
  for (const g of s.gaps) {
    const x = g.x === 0 ? k : g.x === MAP_SIZE - 1 ? MAP_SIZE - 1 - k : g.x;
    const y = g.y === 0 ? k : g.y === MAP_SIZE - 1 ? MAP_SIZE - 1 - k : g.y;
    if (s.buildings.some((b) => b.type === type && b.x === x && b.y === y) || !canPlace(s, type, x, y)) continue;
    if (type === 'firetrap' && trapRisk(s, type, { x, y, w: 1, h: 1 })) continue;
    pay(s, d.cost);
    s.buildings.push({ id: newId(s), type, x, y, built: false, progress: 0, workers: [] });
    return true;
  }
  return false;
}

const count = (s: GameState, t: BuildingId) => s.buildings.filter((b) => b.type === t).length;

/** Keep a few rubble piles near home marked for clearing. */
function markRubble(s: GameState): void {
  const h = hq(s);
  const want = 3 - s.debris.filter((d) => d.marked).length;
  const piles = s.debris.filter((d) => !d.marked).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y));
  for (const d of piles.slice(0, Math.max(0, want))) d.marked = true;
}

function decideBuild(s: GameState): void {
  if (s.buildings.some((b) => !b.built)) return; // one site at a time
  const food = netRates(s).food;
  const people = s.survivors.length;
  const farmRoom = s.buildings.some((b) => (b.type === 'farm' || b.type === 'kitchen') && b.workers.length < BUILDINGS[b.type].workers);
  if (food < 0.8 && !farmRoom) { place(s, count(s, 'farm') >= 2 && !count(s, 'kitchen') ? 'kitchen' : 'farm', 'farm'); return; }
  // Water: a well first; another well once a well can't keep up; a few barrels for the rain
  const wells = count(s, 'well');
  if (!wells || (people > wells * 8 && s.res.water < people * 4 * 2)) { place(s, 'well'); return; }
  if (count(s, 'barrel') < Math.min(4, Math.floor(people / 3))) { place(s, 'barrel'); return; }
  if (!count(s, 'radio')) { place(s, 'radio'); return; }
  if (!count(s, 'woodshed') && people >= 5) { place(s, 'woodshed'); return; }
  // A fire barrel among every few work buildings, once there's wood to spare
  const workplaces = s.buildings.filter((b) => b.built && BUILDINGS[b.type].workers > 0).length;
  if (count(s, 'firebarrel') < Math.floor(workplaces / 4) && s.res.wood > 40) { place(s, 'firebarrel', 'workshop'); return; }
  if (!count(s, 'workshop')) { place(s, 'workshop'); return; }
  // Against the nights: a Bell Line, then a spike pit inside each gap in the fence
  if (people >= 8 && !count(s, 'bells')) { place(s, 'bells'); return; }
  if (people >= 10 && s.res.wood > 30 && count(s, 'pit') < s.gaps.length && byGap(s, 'pit')) return;
  if (people >= 14 && s.res.wood > 40 && count(s, 'firetrap') < s.gaps.length && byGap(s, 'firetrap')) return;
  if (totalBeds(s) <= people && count(s, 'radio')) { place(s, 'shelter'); return; }
  if (!count(s, 'kitchen') && count(s, 'farm')) { place(s, 'kitchen', 'farm'); return; }
  if (!count(s, 'commons') && people >= 6) { place(s, 'commons'); return; }
  if (!count(s, 'clinic') && people >= 6) { place(s, 'clinic'); return; }
  if (!count(s, 'armory') && people >= 7) { place(s, 'armory', 'workshop'); return; }
  if (count(s, 'workshop') < 2 && people >= 8) { place(s, 'workshop'); return; }
}

function assign(v: GameState['survivors'][number], b: GameState['buildings'][number]): void {
  v.job = b.id;
  v.site = null;
  b.workers.push(v.id);
}

/** Food first (just enough), then the radio while beds are free, then the rest. Builders stay
 * free to build and clear rubble while there is any. */
function staff(s: GameState): void {
  const work = s.buildings.some((b) => !b.built) || s.debris.length > 0;
  // Something to build and everyone busy: free the builder (or a workshop hand) to do it
  if (work && !s.survivors.some((v) => v.job === null && !v.away)) {
    const jobOf = (v: GameState['survivors'][number]) => s.buildings.find((b) => b.id === v.job);
    const v = s.survivors.find((x) => x.skill === 'builder' && x.job !== null) ?? s.survivors.find((x) => jobOf(x)?.type === 'workshop');
    const b = v && jobOf(v);
    if (v && b) {
      b.workers = b.workers.filter((id) => id !== v.id);
      v.job = null;
    }
  }
  const idle = () => s.survivors.filter((v) => v.job === null && !v.away && !(work && v.skill === 'builder'));
  const open = (t: BuildingId) => s.buildings.find((b) => b.built && b.type === t && b.workers.length < BUILDINGS[t].workers);
  const best = (t: BuildingId) => idle().sort((a, b) => (b.skill === BUILDINGS[t].skill ? 1 : 0) - (a.skill === BUILDINGS[t].skill ? 1 : 0))[0];
  // Rates drop after dark (work is slower away from a fire): judge food by day, unless it's running out
  while (netRates(s).food < 0.8 && (!isNight(s.time) || s.res.food < 30)) {
    const b = open('kitchen') ?? open('farm');
    const v = b && best(b.type);
    if (!b || !v) break;
    assign(v, b);
  }
  const wants: BuildingId[] = [];
  if (totalBeds(s) > s.survivors.length) wants.push('radio');
  if (s.survivors.some((v) => v.injury || v.infected)) wants.push('clinic');
  // Keep one more person free for rubble while there is a lot of it
  const spare = s.debris.length > 6 ? 1 : 0;
  if (s.res.wood < 60) wants.push('woodshed');
  wants.push('workshop', 'armory', 'tower', 'workshop');
  for (const t of wants) {
    if (idle().length <= spare) return;
    const b = open(t);
    const v = b && best(t);
    if (b && v) assign(v, b);
  }
}

export interface DayRow { debris: number; day: number; people: number; beds: number; food: number; water: number; mats: number; ammo: number; foodRate: number; morale: number; built: string }

export function runBase(site: SiteId, days = 30) {
  const s = newGame(site);
  s.tutorial = -1;
  const rows: DayRow[] = [];
  const logs: string[] = [];
  let left = 0, joined = 0;
  const attacks: (AttackReport & { day: number; size: number; sides: number; people: number; horde: boolean })[] = [];
  const log = (m: string) => { logs.push(`d${Math.floor(s.time / 24) + 1} ${m}`); if (/left to find|leaves/.test(m)) left++; if (/joined!/.test(m)) joined++; };
  for (let h = 0; h < days * 24; h++) {
    markRubble(s);
    decideBuild(s);
    staff(s);
    if (s.event) s.event = null; // faction moments ignored here
    for (let k = 0; k < 4; k++) {
      tick(s, 0.25, log);
      if (attackDue(s)) attacks.push({ day: Math.floor(s.time / 24) + 1, size: s.attack!.size, sides: s.attack!.sides.length, people: s.survivors.length, horde: !!s.attack!.horde, ...attackNow(s, log) });
    }
    if (h % 24 === 23) {
      rows.push({
        debris: s.debris.length, day: Math.floor(s.time / 24), people: s.survivors.length, beds: totalBeds(s), food: Math.round(s.res.food), water: Math.round(s.res.water), mats: Math.round(s.res.materials), ammo: Math.round(s.res.ammo),
        foodRate: +netRates(s).food.toFixed(1), morale: Math.round(s.survivors.reduce((a, v) => a + v.morale, 0) / Math.max(1, s.survivors.length)),
        built: s.buildings.filter((b) => b.built && b.type !== 'hq').map((b) => b.type.slice(0, 4)).join(','),
      });
    }
    if (!s.survivors.length) break;
  }
  return { rows, logs, left, joined, s, attacks };
}
