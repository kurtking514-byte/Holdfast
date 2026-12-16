// What a place is used for (section 14.16c). A place you hold sends home what's in it, picked over
// a little each day, until you make it into something: dig the yards into fields, strip the shop
// for a workshop, cut the woods round a cabin, put rain barrels on the roofs, make it a safehouse
// for your trips, or barricade it so nobody walks in. It costs materials, and takes your people a
// few days to set up, and in that time the place sends nothing. What you can make depends on what
// the place is: there are no fields to dig in a gravel pit.

import type { GameState } from './state';
import type { CityZone } from './city';
import { cityZone, incomeText, the } from './city';
import type { Cost, ResourceId } from './data';
import { farmMult } from './weather';
import type { Log } from './factions';

export type UseId = 'fields' | 'workshop' | 'woodlot' | 'rain' | 'safehouse' | 'barricade';

/** How a place looks on the map: the small places (14.16c) are drawn by look, not one by one. */
export type Look = 'row' | 'shop' | 'garage' | 'tank' | 'cabin' | 'pit' | 'range' | 'logs' | 'farm' | 'greenhouse' | 'schoolhouse';

interface UseDef {
  name: string;
  what: string; // in a sentence: "start work on ... 
  icon: string;
  cost: number; // materials
  days: number; // to set up
  text: string; // what it does, after "It ..."
  make?: ResourceId;
  amount?: number; // a day
}

export const USES: Record<UseId, UseDef> = {
  fields: { name: 'Fields', what: 'fields', icon: '🌾', cost: 10, days: 4, make: 'food', amount: 8, text: 'grows food: lawns and yards dug up and planted. Less in winter' },
  workshop: { name: 'Workshop', what: 'a workshop', icon: '🔧', cost: 15, days: 3, make: 'materials', amount: 8, text: 'strips the place down and works what it finds into materials' },
  woodlot: { name: 'Woodlot', what: 'a woodlot', icon: '🪓', cost: 5, days: 2, make: 'wood', amount: 10, text: 'cuts wood from the trees round it, from the woods everyone shares' },
  rain: { name: 'Rain catch', what: 'a rain catch', icon: '🛢', cost: 10, days: 2, make: 'water', amount: 8, text: 'catches rain off the roofs in barrels and tanks' },
  safehouse: { name: 'Safehouse', what: 'a safehouse', icon: '🛏', cost: 10, days: 2, text: 'is stocked with beds and food, so trips that pass it rest there on the way' },
  barricade: { name: 'Barricade', what: 'a barricade', icon: '🧱', cost: 20, days: 3, text: 'is boarded and wired shut, so the factions can\'t just walk in and take it' },
};

export const USE_IDS = Object.keys(USES) as UseId[];

const OPEN_GROUND: string[] = ['houses', 'farmstead', 'school', 'motel'];
const BUILDINGS: string[] = ['hardware', 'warehouse', 'gasstation', 'mall', 'sawmill', 'school', 'checkpoint', 'police', 'quarry', 'pharmacy', 'supermarket', 'diner', 'motel', 'clinic', 'corner'];

/** What a place can be made into. */
export function usesFor(z: CityZone): UseId[] {
  const out: UseId[] = [];
  const look = z.look;
  if (look ? ['farm', 'greenhouse', 'row', 'cabin', 'schoolhouse'].includes(look) : OPEN_GROUND.includes(z.kind)) out.push('fields');
  if (look ? ['garage', 'shop', 'pit', 'logs', 'range', 'tank', 'schoolhouse', 'farm'].includes(look) : BUILDINGS.includes(z.kind)) out.push('workshop');
  if (z.woods || look === 'cabin' || look === 'logs') out.push('woodlot');
  if (look !== 'pit' && look !== 'range' && z.kind !== 'crash' && z.kind !== 'quarry') out.push('rain');
  if (look !== 'pit' && z.kind !== 'crash' && z.kind !== 'dam') out.push('safehouse');
  out.push('barricade');
  return out;
}

/** The use a place has now, once it's set up (none while your people are still at work on it). */
export function useOf(s: GameState, zone: string): UseId | null {
  const r = s.city[zone];
  if (!r?.claimed || !r.use) return null;
  return s.time >= (r.useAt ?? 0) ? r.use : null;
}

/** Still being set up. */
const building = (s: GameState, zone: string) => {
  const r = s.city[zone];
  return !!r?.claimed && !!r.use && s.time < (r.useAt ?? 0);
};

/** A day's worth of what a place sends home, by what it's used for. */
export function incomeOf(s: GameState, z: CityZone): Cost {
  if (building(s, z.id)) return {};
  const u = useOf(s, z.id);
  if (!u) return z.income;
  const d = USES[u];
  if (!d.make) return {};
  const n = amountFor(z, u) * (u === 'fields' && z.look !== 'greenhouse' ? farmMult(s) : 1); // the greenhouses don't feel the winter
  return { [d.make]: n };
}

/** A day's worth, in a good season: real farmland grows more than dug-up lawns. */
export function amountFor(z: CityZone, u: UseId): number {
  const farm = z.look === 'farm' || z.look === 'greenhouse' || z.kind === 'farmstead';
  return u === 'fields' && farm ? 12 : USES[u].amount ?? 0;
}

/** Its wood comes from the woods everyone shares (woods.ts). */
export const cutsWoods = (s: GameState, z: CityZone) => !!z.woods || useOf(s, z.id) === 'woodlot';

export const isSafehouse = (s: GameState, zone: string) => useOf(s, zone) === 'safehouse';
export const isBarricaded = (s: GameState, zone: string) => useOf(s, zone) === 'barricade';

export function canSetUse(s: GameState, zone: string, use: UseId): string | null {
  const r = s.city[zone];
  const z = cityZone(zone);
  if (!r?.claimed || !z) return 'Claim it first.';
  if (!usesFor(z).includes(use)) return 'Not here.';
  if (r.use === use) return 'It is already.';
  if (s.res.materials < USES[use].cost) return `Needs ${USES[use].cost} materials.`;
  return null;
}

export function setUse(s: GameState, zone: string, use: UseId | null, log: Log): void {
  const r = s.city[zone];
  const z = cityZone(zone);
  if (!r || !z) return;
  if (!use) {
    if (!r.use) return;
    r.use = undefined;
    r.useAt = undefined;
    log(`⚑ ${the(z.name, true)} is left as it was: your people go back to picking through it.`);
    return;
  }
  if (canSetUse(s, zone, use)) return;
  const d = USES[use];
  s.res.materials -= d.cost;
  r.use = use;
  r.useAt = s.time + d.days * 24;
  log(`${d.icon} Your people start work on ${the(z.name)}: ${d.what}, ready in ${d.days} days.`);
}

/** Once a day: say so when one is ready. */
export function usesDay(s: GameState, log: Log): void {
  for (const [zone, r] of Object.entries(s.city)) {
    if (!r.claimed || !r.use || r.useAt === undefined) continue;
    if (s.time < r.useAt || s.time - 24 >= r.useAt) continue;
    const z = cityZone(zone);
    const d = USES[r.use];
    if (z) log(`${d.icon} ${d.what.charAt(0).toUpperCase() + d.what.slice(1)} at ${the(z.name)} ${r.use === 'fields' ? 'are' : 'is'} ready. It ${r.use === 'fields' ? 'grows food now' : d.text}.`);
  }
}

/** On the place's sheet, once it's yours. */
export function useHtml(s: GameState, z: CityZone): string {
  const r = s.city[z.id];
  if (!r?.claimed || z.site) return '';
  const now = r.use;
  const left = now && s.time < (r.useAt ?? 0) ? Math.ceil(((r.useAt ?? 0) - s.time) / 24) : 0;
  const head = now
    ? `<p class="good">${USES[now].icon} <b>${USES[now].name}</b>${left ? ` · being set up, ready in ${left} day${left > 1 ? 's' : ''}. It sends nothing until then.` : `. It ${USES[now].text}.`}</p>`
    : `<p class="hint">Make it into something, and it sends that instead of what you pick through (${incomeText(z.income)}). It costs materials, and it sends nothing for the days it takes to set up.</p>`;
  const buttons = usesFor(z).map((u) => {
    const d = USES[u];
    const why = canSetUse(s, z.id, u);
    const get = d.make ? ` · ${amountFor(z, u)} a day` : '';
    return `<button class="btn" data-action="use" data-zone="${z.id}" data-what="${u}" ${why ? 'disabled' : ''} title="It ${d.text}${why && why !== 'It is already.' ? `. ${why}` : ''}">${d.icon} ${d.name} (${d.cost} 🔩${get})</button>`;
  });
  if (now) buttons.push(`<button class="btn" data-action="use" data-zone="${z.id}" data-what="none" title="Go back to picking through it">⚑ Back to scavenging</button>`);
  return `${head}<div class="row wrap">${buttons.join('')}</div>`;
}
