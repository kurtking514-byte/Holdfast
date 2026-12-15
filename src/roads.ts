// Wanderers on the roads (section 14.14, step 22b). Traders, refugees and lone travellers walk
// between the factions' homes. You see them on the map only while they're in sight. When one
// passes close by you can trade, take them in, let them pass or rob them. The factions do the
// same: the Tollmen toll whoever crosses at the bridge, and the Ledger's market lives on them.

import type { GameState } from './state';
import type { ResourceId } from './data';

type Res = Record<ResourceId, number>;
import { makeSurvivor, totalBeds } from './state';
import { FACTIONS, FACTION_IDS, type FactionId, type Log, moodChange, newsOf } from './factions';
import { SITE_POS, cityZone } from './city';
import { inSight } from './fog';
import { deed, repOf } from './reputation';
import { W, moraleAll } from './wellbeing';
import { factionFalls, fallIll, maybeCarrying } from './sickness';
import { DARK, darkAct, walk } from './dark';

export type TravellerKind = 'trader' | 'refugees' | 'lone';

export interface Traveller {
  id: number;
  kind: TravellerKind;
  name: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  dest: FactionId | 'you' | 'away'; // where they're going
  start: number; // game hour
  hours: number;
  people: number;
  goods: Partial<Res>;
  tolled?: boolean;
  met?: boolean; // they passed close and you know of them
  sick?: boolean; // they carry the fever (sickness.ts)
}

export const ROAD = {
  PER_DAY: 0.8, // new travellers a day, on average
  SPEED: 0.45, // map units an hour
  TOLL: 0.15, // of a trader's goods, at the bridge
  BRIDGE_NEAR: 1.4,
  TO_YOU: 0.15, // refugees who head for your base, more if your name is kind
  PRICE: 1.2, // materials or ammo for a food, from a trader
  DEAL: 10, // food in one trade
};

const FIRST = ['Ada', 'Bo', 'Cal', 'Dee', 'Eben', 'Faye', 'Gus', 'Hal', 'Ivy', 'Jem', 'Kit', 'Lark', 'Mo', 'Ned', 'Ona', 'Pell'];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
let nextId = 1;

/** Where a traveller is now. */
export function travellerPos(s: GameState, t: Traveller): { x: number; y: number } {
  const p = Math.min(1, Math.max(0, (s.time - t.start) / t.hours));
  return { x: t.from.x + (t.to.x - t.from.x) * p, y: t.from.y + (t.to.y - t.from.y) * p };
}

const homeOf = (id: FactionId) => cityZone(FACTIONS[id].home);
const live = (s: GameState) => FACTION_IDS.filter((id) => !s.factions[id].gone && homeOf(id));

/** Someone sets out. */
function setOut(s: GameState): void {
  const ids = live(s);
  const edge = [{ x: -1, y: 4 }, { x: 15, y: 2 }, { x: 6, y: 13 }, { x: 3, y: -9 }];
  const roll = Math.random();
  const kind: TravellerKind = roll < 0.45 ? 'trader' : roll < 0.75 ? 'refugees' : 'lone';
  const fromF = Math.random() < 0.6 && ids.length ? pick(ids) : null;
  const from = fromF ? homeOf(fromF)! : pick(edge);
  let dest: FactionId | 'you' | 'away' = 'away';
  let to = pick(edge);
  const kindName = repOf(s).kind; // how kind your name is (reputation.ts)
  if (kind === 'refugees' && Math.random() < ROAD.TO_YOU * (1 + Math.max(0, kindName) / 20)) {
    dest = 'you';
    to = SITE_POS[s.site];
  } else {
    const towards = ids.filter((id) => id !== fromF);
    if (towards.length) {
      dest = pick(towards);
      to = homeOf(dest)!;
    }
  }
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  if (dist < 1) return;
  const people = kind === 'refugees' ? 3 + Math.floor(Math.random() * 4) : kind === 'trader' ? 1 + Math.floor(Math.random() * 2) : 1;
  const goods: Partial<Res> = kind === 'trader'
    ? { food: 20 + Math.floor(Math.random() * 25), materials: Math.floor(Math.random() * 20), ammo: Math.floor(Math.random() * 15) }
    : { food: people * 2 };
  (s.travellers ??= []).push({
    id: nextId++, kind, name: `${pick(FIRST)}${kind === 'refugees' ? "'s people" : kind === 'trader' ? ' the trader' : ''}`,
    from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, dest, start: s.time, hours: dist / ROAD.SPEED, people, goods,
    sick: kind !== 'trader' && maybeCarrying(s),
  });
}

/** A traveller comes straight past your gate (a market day, step 23c). */
export function travellerArrives(s: GameState, kind: TravellerKind): void {
  const b = SITE_POS[s.site];
  (s.travellers ??= []).push({
    id: nextId++, kind, name: `${pick(FIRST)}${kind === 'trader' ? ' the trader' : ''}`, from: { x: b.x - 1, y: b.y + 0.4 }, to: { x: b.x + 5, y: b.y + 0.4 },
    dest: 'away', start: s.time, hours: 6 / ROAD.SPEED, people: 1, met: true,
    goods: { food: 25 + Math.floor(Math.random() * 20), materials: Math.floor(Math.random() * 20), ammo: 8 + Math.floor(Math.random() * 10) },
  });
}

/** Every hour: people set out, pay the toll at the bridge, pass by you, and arrive. */
export function roadsTick(s: GameState, log: Log): void {
  const list = (s.travellers ??= []);
  nextId = Math.max(nextId, ...list.map((t) => t.id + 1));
  if (Math.random() < ROAD.PER_DAY / 24) setOut(s);
  const tolls = s.factions.tollmen;
  for (const t of [...list]) {
    const p = travellerPos(s, t);
    // The Tollmen toll the bridge
    const br = cityZone('bridge');
    if (!t.tolled && br && tolls && !tolls.gone && Math.hypot(p.x - br.x, p.y - br.y) < ROAD.BRIDGE_NEAR) {
      t.tolled = true;
      for (const k of Object.keys(t.goods) as ResourceId[]) {
        const n = Math.floor((t.goods[k] ?? 0) * ROAD.TOLL);
        t.goods[k] = (t.goods[k] ?? 0) - n;
        tolls.stock[k] += n;
      }
    }
    // They pass close to you
    if (!t.met && inSight(s, p) && Math.hypot(p.x - SITE_POS[s.site].x, p.y - SITE_POS[s.site].y) < 2.4) {
      t.met = true;
      const what = t.kind === 'trader' ? `${t.name}, with a loaded handcart` : t.kind === 'refugees' ? `${t.name}: ${t.people} people with bundles, kids among them` : `${t.name}, alone with a pack`;
      log(`🚶 On the road past your base: ${what}${t.dest === 'you' ? ', and they\'re coming to your gate' : t.dest !== 'away' ? (s.factions[t.dest].met ? `, heading for ${FACTIONS[t.dest].name}` : ', heading somewhere across town') : ', heading out of town'}. (Contacts)`);
    }
    if (s.time - t.start >= t.hours) arrive(s, t, log);
  }
}

function arrive(s: GameState, t: Traveller, log: Log): void {
  s.travellers = (s.travellers ?? []).filter((x) => x !== t);
  if (t.dest === 'away') return;
  if (t.dest === 'you') {
    // Refugees at your gate: room for them or not
    const room = Math.max(0, totalBeds(s) - s.survivors.length);
    const n = Math.min(room, t.people);
    for (let i = 0; i < n; i++) {
      const v = makeSurvivor(s);
      s.survivors.push(v);
      if (t.sick && i === 0) fallIll(s, v, ', which they brought in off the road', log);
    }
    if (n) moraleAll(s, W.JOINED);
    log(n ? `🚶 ${t.name} reached your gate: ${n} of them had beds to go to and stayed.${t.people > n ? ` ${t.people - n} went on, there was no room.` : ''}` : `🚶 ${t.name} reached your gate, saw you had no beds, and went on.`);
    return;
  }
  const f = s.factions[t.dest];
  if (f.gone) return;
  for (const k of Object.keys(t.goods) as ResourceId[]) f.stock[k] += t.goods[k] ?? 0;
  if (t.kind !== 'trader') f.people += t.people;
  if (t.sick) factionFalls(s, t.dest, log); // they brought the fever with them
  // Traders feed the market: the Ledger take their cut
  const L = s.factions.ledger;
  if (t.kind === 'trader' && L && !L.gone && t.dest !== 'ledger') L.stock.food += 2;
}

// ---------- What you can do ----------

export const onRoad = (s: GameState) => (s.travellers ?? []).filter((t) => t.met && t.dest !== 'you' && s.time - t.start < t.hours);

export function roadAction(s: GameState, id: number, what: 'buy' | 'sell' | 'take' | 'rob' | 'hunt', log: Log): void {
  const t = (s.travellers ?? []).find((x) => x.id === id);
  if (!t) return;
  if (what === 'hunt') {
    // Hunger's last step: not robbed, butchered
    const food = t.people * DARK.HUNT_FOOD + (t.goods.food ?? 0);
    s.res.food += food;
    s.travellers = (s.travellers ?? []).filter((x) => x !== t);
    for (const v of s.survivors) if (!v.away) v.ate = true;
    log(`🦴 ${t.name} never got where they were going. Your people came back with ${food} food, and didn't talk about it.`);
    darkAct(s, 'hunt', log, `They hunted ${t.name} on the road, for meat`);
    return;
  }
  if (what === 'buy') {
    // Your materials (or ammo) for their food
    const res: ResourceId = s.res.materials >= ROAD.DEAL * ROAD.PRICE ? 'materials' : 'ammo';
    const cost = Math.ceil(ROAD.DEAL * ROAD.PRICE);
    if ((t.goods.food ?? 0) < ROAD.DEAL || s.res[res] < cost) return;
    s.res[res] -= cost;
    t.goods[res] = (t.goods[res] ?? 0) + cost;
    t.goods.food = (t.goods.food ?? 0) - ROAD.DEAL;
    s.res.food += ROAD.DEAL;
    log(`🚶 ${t.name} sold you ${ROAD.DEAL} food for ${cost} ${res}.`);
    walk(s, 'coin', 0.5);
  } else if (what === 'sell') {
    // Your food for their ammo or materials
    const res: ResourceId = (t.goods.ammo ?? 0) >= 8 ? 'ammo' : 'materials';
    if ((t.goods[res] ?? 0) < 8 || s.res.food < ROAD.DEAL) return;
    s.res.food -= ROAD.DEAL;
    t.goods.food = (t.goods.food ?? 0) + ROAD.DEAL;
    t.goods[res] = (t.goods[res] ?? 0) - 8;
    s.res[res] += 8;
    log(`🚶 ${t.name} gave you 8 ${res} for ${ROAD.DEAL} food.`);
    walk(s, 'coin', 0.5);
  } else if (what === 'take') {
    const room = Math.max(0, totalBeds(s) - s.survivors.length);
    const n = Math.min(t.people, Math.max(1, room));
    for (let i = 0; i < n; i++) {
      const v = makeSurvivor(s);
      s.survivors.push(v);
      if (t.sick && i === 0) fallIll(s, v, ', which they brought in off the road', log);
    }
    s.res.food += t.goods.food ?? 0;
    moraleAll(s, W.JOINED);
    t.people -= n;
    if (t.people <= 0) s.travellers = (s.travellers ?? []).filter((x) => x !== t);
    deed(s, `You took in ${t.name} off the road.`, 2);
    walk(s, 'mercy');
    log(`🚶 ${n === 1 ? t.name.replace(/'s people$/, '') : `${n} of ${t.name}`} turned off the road and came in through your gate.`);
  } else {
    const got: string[] = [];
    for (const k of Object.keys(t.goods) as ResourceId[]) {
      const n = t.goods[k] ?? 0;
      if (n > 0) { s.res[k] += n; got.push(`${n} ${k}`); }
      t.goods[k] = 0;
    }
    s.travellers = (s.travellers ?? []).filter((x) => x !== t);
    darkAct(s, 'rob', log, `They robbed ${t.name} on the road`);
    if (t.dest !== 'away' && t.dest !== 'you' && !s.factions[t.dest].gone) {
      moodChange(s, t.dest, -8, null, false);
      if (s.factions[t.dest].met) newsOf(s, `${t.name} never reached ${FACTIONS[t.dest].name}: robbed on the road, near your place. They have a good idea who did it.`, log, t.dest);
    }
    log(`🚶 Your people stopped ${t.name} on the road and took ${got.join(', ') || 'what little they had'}.`);
  }
}

/** On the road: the Contacts sheet. */
export function roadHtml(s: GameState): string {
  const list = onRoad(s);
  if (!list.length) return '';
  return `<h3>On the road</h3>${list.map((t) => {
    const p = travellerPos(s, t);
    const goods = t.kind === 'trader' ? ` Carrying ${(Object.keys(t.goods) as ResourceId[]).filter((k) => (t.goods[k] ?? 0) > 0).map((k) => `${t.goods[k]} ${k}`).join(', ')}.` : '';
    const where = t.dest === 'away' ? 'heading out of town' : s.factions[t.dest as FactionId].met ? `heading for ${FACTIONS[t.dest as FactionId].name}` : 'heading somewhere across town';
    const near = inSight(s, p);
    return `<p>🚶 <b>${t.name}</b> <small class="hint">${t.kind === 'refugees' ? `${t.people} people, ` : ''}${where}.${goods}${t.sick && near ? ' Some of them are coughing.' : ''}${near ? '' : ' Out of sight now.'}</small></p>
      <div class="row wrap">
        ${t.kind === 'trader' ? `<button class="btn" data-action="road" data-id="${t.id}" data-what="buy" ${near && (t.goods.food ?? 0) >= ROAD.DEAL ? '' : 'disabled'}>Buy ${ROAD.DEAL} 🥫</button><button class="btn" data-action="road" data-id="${t.id}" data-what="sell" ${near && s.res.food >= ROAD.DEAL ? '' : 'disabled'}>Sell ${ROAD.DEAL} 🥫</button>` : `<button class="btn" data-action="road" data-id="${t.id}" data-what="take" ${near ? '' : 'disabled'}>Take them in</button>`}
        <button class="btn" data-action="road" data-id="${t.id}" data-what="rob" ${near ? '' : 'disabled'}>Rob them</button>
        ${s.res.food < s.survivors.length * 3 && t.kind !== 'trader' && near ? `<button class="btn" data-action="road" data-id="${t.id}" data-what="hunt">🦴 Hunt them</button>` : ''}
      </div>`;
  }).join('')}<p class="hint">Let them pass and they go on their way.</p>`;
}

/** Travellers on the map, only while you can see them. */
export function drawTravellers(ctx: CanvasRenderingContext2D, s: GameState, at: (x: number, y: number) => { x: number; y: number }, k: number, time: number): void {
  for (const t of s.travellers ?? []) {
    const p = travellerPos(s, t);
    if (!inSight(s, p)) continue;
    const q = at(p.x, p.y);
    const n = Math.min(4, t.people);
    for (let i = 0; i < n; i++) {
      const fx = q.x + i * 2.4 * k;
      const step = Math.floor(time * 3 + i) % 2;
      ctx.fillStyle = '#0c0b09';
      ctx.fillRect(fx - k - 0.5, q.y - 3 * k - 0.5, 2 * k + 1, 3 * k + 1);
      ctx.fillStyle = t.kind === 'trader' ? '#c8a060' : t.kind === 'refugees' ? '#9a9080' : '#7a8a9a';
      ctx.fillRect(fx - k, q.y - 3 * k, 2 * k, 2 * k);
      ctx.fillStyle = '#3a3630';
      ctx.fillRect(fx - k + (step ? 0 : k), q.y - k, k, k);
    }
    if (t.kind === 'trader') {
      ctx.fillStyle = '#5a4630';
      ctx.fillRect(q.x - 4 * k, q.y - 2 * k, 2.5 * k, 2 * k); // the handcart
    }
  }
}
