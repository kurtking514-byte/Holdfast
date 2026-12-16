// A simple player for balance tests: builds and staffs the base the way a sensible new
// player would, with no trips. Only used from the browser console, never by the game.

import { BUILDINGS, BuildingId, MAP_SIZE } from '../data';
import { canAfford, canPlace, GameState, hq, mostlyConcrete, newGame, newId, pay, totalBeds } from '../state';
import { sparkRisk, trapRisk } from '../fire';
import { isNight } from '../zones';
import { AttackReport, attackDue, attackNow } from '../siege';
import { netRates, tick } from '../sim';
import { answerStranger } from '../strangers';
import { answerWolf, wolfChoices } from '../wolves';
import { prisonerAction } from '../prisoners';
import { SICK, isSick, sickTent } from '../sickness';
import { buildOutpost, canBuildOutpost } from '../outposts';
import { heirs, pickLeader } from '../group';
import { answerPast } from '../pasts';
import { answerSpyCase } from '../spies';
import { answerAsk } from '../kin';
import type { SiteId } from '../data';
import { newEndless } from '../endless';

type Survivor = GameState['survivors'][number];

/** A careless player: fires and fire traps go anywhere, even right next to wooden buildings. */
let careless = false;

function spot(s: GameState, type: BuildingId, near?: BuildingId): { x: number; y: number } | null {
  const d = BUILDINGS[type];
  const anchor = (near && s.buildings.find((b) => b.type === near && b.built)) || hq(s);
  let best: { x: number; y: number; score: number } | null = null;
  for (let y = 1; y < MAP_SIZE - 1; y++) for (let x = 1; x < MAP_SIZE - 1; x++) {
    if (!canPlace(s, type, x, y)) continue;
    let score = Math.hypot(x - anchor.x, y - anchor.y);
    if (type === 'farm' && mostlyConcrete(s, { x, y, w: d.w, h: d.h })) score += 30;
    // A fire is kept a tile away from anything wooden
    if (!careless && sparkRisk(s, type, { x, y, w: d.w, h: d.h })) continue;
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
    if (!careless && type === 'firetrap' && trapRisk(s, type, { x, y, w: 1, h: 1 })) continue;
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
  // Once the scrap round the base runs out, more hands on salvage; a second Armory for a big base
  if (s.scrap <= 0 && count(s, 'workshop') < 2 + Math.floor(people / 12)) { place(s, 'workshop'); return; }
  if (people >= 25 && count(s, 'armory') < 2) { place(s, 'armory', 'workshop'); return; }
}

function assign(v: Survivor, b: GameState['buildings'][number]): void {
  v.job = b.id;
  v.site = null;
  b.workers.push(v.id);
}

function unassign(v: Survivor, b: GameState['buildings'][number]): void {
  b.workers = b.workers.filter((id) => id !== v.id);
  v.job = null;
}

/**
 * Take someone off a job that can wait, to build or to man the radio: the workshop, armory and
 * tower first, then wood if there's plenty, and food only if it still holds up without them.
 * For building, a builder comes off first; for the radio, a builder comes off last.
 */
function spareOne(s: GameState, need: 'build' | 'radio'): boolean {
  const jobOf = (v: Survivor) => s.buildings.find((b) => b.id === v.job);
  const bedsFree = totalBeds(s) > s.survivors.length;
  const order: BuildingId[] = [...(bedsFree ? [] : ['radio' as const]), 'workshop', 'armory', 'tower', ...(s.res.wood > 60 ? ['woodshed' as const] : []), 'farm', 'kitchen'];
  const builderFirst = (v: Survivor) => (v.skill === 'builder' ? (need === 'build' ? 0 : 1) : need === 'build' ? 1 : 0);
  const pool = s.survivors
    .filter((v) => !v.away && jobOf(v) && order.includes(jobOf(v)!.type))
    .sort((a, b) => builderFirst(a) - builderFirst(b) || order.indexOf(jobOf(a)!.type) - order.indexOf(jobOf(b)!.type));
  for (const v of pool) {
    const b = jobOf(v)!;
    unassign(v, b);
    if (b.type !== 'farm' && b.type !== 'kitchen') return true;
    if (netRates(s).food >= 1 && s.res.food > s.survivors.length * 5) return true;
    assign(v, b); // the food can't spare them
  }
  return false;
}

/** Food first (just enough), then the radio while beds are free, then the rest. While there is
 * anything to build or clear, builders stay free for it, and if there is no free builder, one
 * other hand does (two while there is a lot of rubble). */
function staff(s: GameState): void {
  const work = s.buildings.some((b) => !b.built) || s.debris.length > 0;
  const free = () => s.survivors.filter((v) => v.job === null && !v.away);
  // Something to build and everyone busy: take someone off a job that can wait
  if (work && !free().length) spareOne(s, 'build');
  const idle = () => free().filter((v) => !(work && v.skill === 'builder'));
  const reserve = () => (s.debris.length > 6 ? 1 : 0) + (work && !free().some((v) => v.skill === 'builder') ? 1 : 0);
  const open = (t: BuildingId) => s.buildings.find((b) => b.built && b.type === t && b.workers.length < BUILDINGS[t].workers);
  const best = (t: BuildingId) => idle().sort((a, b) => (b.skill === BUILDINGS[t].skill ? 1 : 0) - (a.skill === BUILDINGS[t].skill ? 1 : 0))[0];
  // Rates drop after dark (work is slower away from a fire): judge food by day, unless it's
  // running out. The hand kept for building is only taken when food is short.
  while (netRates(s).food < 0.8 && (!isNight(s.time) || s.res.food < 30) && (idle().length > reserve() || s.res.food < s.survivors.length * 4)) {
    const b = open('kitchen') ?? open('farm');
    const v = b && best(b.type);
    if (!b || !v) break;
    assign(v, b);
  }
  // Free beds and nobody at the radio: nobody new will ever come. Someone goes to it.
  const bedsFree = totalBeds(s) > s.survivors.length;
  if (bedsFree && open('radio') && idle().length <= reserve()) spareOne(s, 'radio');
  const wants: BuildingId[] = [];
  if (bedsFree) wants.push('radio');
  if (s.survivors.some((v) => v.injury || v.infected)) wants.push('clinic');
  if (s.res.wood < 60) wants.push('woodshed');
  wants.push('workshop', 'armory', 'tower', 'workshop');
  for (const t of wants) {
    if (idle().length <= reserve()) return;
    const b = open(t);
    const v = b && best(t);
    if (b && v) assign(v, b);
  }
}

export interface DayRow { wild: number; debris: number; day: number; people: number; beds: number; food: number; water: number; mats: number; ammo: number; foodRate: number; morale: number; built: string }

/** Play a base for some days with no trips. `opts.careless` places fires and traps without keeping
 * them away from wooden buildings, to see how often a base burns. */
export function runBase(site: SiteId, days = 30, opts: { careless?: boolean; endless?: boolean } = {}) {
  careless = !!opts.careless;
  const s = newGame(site);
  if (opts.endless) s.endless = newEndless(); // endless mode: harder every few days (step 27)
  s.tutorial = -1;
  const rows: DayRow[] = [];
  const logs: string[] = [];
  const pasts: string[] = [];
  const spyCases: string[] = [];
  const leaders: string[] = []; // leaders lost, and the day
  let left = 0, joined = 0, burned = 0, heard = 0, humGone = 0;
  const attacks: (AttackReport & { day: number; size: number; sides: number; people: number; horde: boolean })[] = [];
  const log = (m: string) => { logs.push(`d${Math.floor(s.time / 24) + 1} ${m}`); if (/left to find|leaves/.test(m)) left++; if (/joined!/.test(m)) joined++; if (/can hear a low hum/.test(m)) heard++; if (/^🎧 .*(walked off from|walk out through the fence|turned in the night)/.test(m)) humGone++; if (/burned to the ground/i.test(m)) burned += m.startsWith('🔥 The fire took') ? m.split(' and the ').length : 1; };
  for (let h = 0; h < days * 24; h++) {
    markRubble(s);
    decideBuild(s);
    staff(s);
    if (s.event) s.event = null; // faction moments ignored here
    if (s.pickLeader && s.survivors.length) { leaders.push(`d${Math.floor(s.time / 24) + 1} ${s.leaderLost}`); pickLeader(s, heirs(s)[0].id, log); } // the most experienced leads next
    if (s.spyCase) { spyCases.push(`d${Math.floor(s.time / 24) + 1} ${s.spyCase.faction}`); answerSpyCase(s, 0, log); } // a spy of theirs caught: thrown out
    // Someone at the gate with no bed: take them in while there's food and the floor isn't crowded
    // Someone with a past: keep them (the bot never meets the factions, so it can't hand them back)
    // An outpost: a farm at the first zone it claimed, once it has people to spare
    if (!Object.keys(s.outposts ?? {}).length && s.survivors.length >= 10) {
      const z = Object.keys(s.city).find((id) => !canBuildOutpost(s, id));
      if (z) buildOutpost(s, z, 'farm', log);
    }
    // Fever: put up a sick tent
    if (!s.sickTent && s.survivors.some(isSick) && s.res.materials >= SICK.TENT_COST + 10) sickTent(s, log);
    // Prisoners: question them, then trade them back
    for (let i = (s.prisoners ?? []).length - 1; i >= 0; i--) {
      const p = s.prisoners![i];
      if (!p.asked) prisonerAction(s, i, 'ask', log);
      else prisonerAction(s, i, 'trade', log);
    }
    if (s.kin?.ask) answerAsk(s, s.kin.ask.kind === 'dog' ? (s.res.food > s.survivors.length * 15 ? 0 : 1) : 0, log); // take the dog in if there's food; let people go and look for their own
    if (s.stranger?.wolf) answerWolf(s, s.res.food > s.survivors.length * 20 ? 0 : wolfChoices(s, s.stranger.wolf).length - 1, log);
    if (s.stranger?.past) { pasts.push(`d${Math.floor(s.time / 24) + 1} ${s.stranger.past}`); answerPast(s, 0, log); }
    if (s.stranger) answerStranger(s, s.res.food > s.survivors.length * 20 && s.survivors.length - totalBeds(s) < 3, log);
    for (let k = 0; k < 4; k++) {
      tick(s, 0.25, log);
      if (attackDue(s)) attacks.push({ day: Math.floor(s.time / 24) + 1, size: s.attack!.size, sides: s.attack!.sides.length, people: s.survivors.length, horde: !!s.attack!.horde, ...attackNow(s, log) });
    }
    if (h % 24 === 23) {
      rows.push({
        wild: Math.round(s.wild), debris: s.debris.length, day: Math.floor(s.time / 24), people: s.survivors.length, beds: totalBeds(s), food: Math.round(s.res.food), water: Math.round(s.res.water), mats: Math.round(s.res.materials), ammo: Math.round(s.res.ammo),
        foodRate: +netRates(s).food.toFixed(1), morale: Math.round(s.survivors.reduce((a, v) => a + v.morale, 0) / Math.max(1, s.survivors.length)),
        built: s.buildings.filter((b) => b.built && b.type !== 'hq').map((b) => b.type.slice(0, 4)).join(','),
      });
    }
    if (!s.survivors.length) break;
  }
  // The Hum: yours who heard it and who it took, and each faction's (hearing it now, gone to it in Ward 3)
  const hum = { heard, gone: humGone, factions: Object.fromEntries(Object.entries(s.factions).map(([id, f]) => [id, `${f.people} people, ${f.hum?.length ?? 0} hear it${f.research ? `, ${f.research} turned in Ward 3` : ''}`])) };
  // The Grid's plant: the day it started running, if it did
  const plantStart = logs.find((m) => m.includes('The power plant is running'))?.split(' ')[0] ?? null;
  const plant = { start: plantStart, done: Math.round((s.factions.grid.plant ?? 0) / 7) + '%', on: !!s.factions.grid.plantOn, gridMats: Math.round(s.factions.grid.stock.materials) };
  return { rows, logs, left, joined, burned, s, attacks, hum, plant, pasts, spyCases, leaders };
}
