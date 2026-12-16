// Outposts (section 14.14, step 22d). Post two or three people at a zone you've claimed: a
// lookout post that sees round it and warns of hordes, a farm, or a water pump. Trips that pass
// one rest there on the way, and the factions can't just walk into a zone with people in it.
// But an outpost is on its own: Hollows, gangs and factions that hate you come for it.

import type { GameState, Survivor } from './state';
import { type Log, FACTION_IDS, FACTIONS, moodOf, nameIn, homeZone } from './factions';
import { SITE_POS, cityZone, the } from './city';
import { reveal } from './fog';
import { dayOf } from './weather';
import { bury } from './history';
import { W, moraleAll } from './wellbeing';
import { gangs } from './gangs';
import { isSafehouse } from './uses';

export type OutpostKind = 'lookout' | 'farm' | 'pump';

export interface Outpost {
  kind: OutpostKind;
  ids: number[]; // who's posted there
  since: number; // day
  seen?: number[]; // hordes the lookout has already called in
}

export const OUTPOST = {
  COST: 20, // materials to build one
  PEOPLE: 2,
  MAX: 3,
  SEE: 2.4, // a lookout sees this far
  WARN: 3.2, // and calls in a horde this close
  FARM: 6, // food a day
  PUMP: 12, // water a day
  NEAR: 1.3, // a trip whose road passes this close rests there
  REST: 0.8, // ... and its legs are this much shorter
  HOLLOWS: 0.008, // a day: Hollows come at it, more with hordes about
  FACTION: 0.03, // a day, each Hostile faction close by
  GANG: 0.01, // a day, the Dogs or the Chainmen nearby
};

export const KINDS: Record<OutpostKind, { name: string; icon: string; text: string }> = {
  lookout: { name: 'Lookout post', icon: '🔭', text: 'sees all round it and warns you of hordes on the move' },
  farm: { name: 'Farm', icon: '🌾', text: `grows ${OUTPOST.FARM} food a day` },
  pump: { name: 'Water pump', icon: '💧', text: `sends ${OUTPOST.PUMP} water a day` },
};

export const outposts = (s: GameState) => (s.outposts ??= {});
const posted = (s: GameState, o: Outpost) => o.ids.map((id) => s.survivors.find((v) => v.id === id)).filter((v): v is Survivor => !!v);

/** Who could be posted: fit, at home, not your leader, not hired, not working a debt. */
function spare(s: GameState): Survivor[] {
  return s.survivors
    .filter((v) => !v.away && !v.hired && !v.age && v.id !== s.leader && v.injury < 3 && !(v.infected > 0))
    .sort((a, b) => (a.skill === 'farmer' || a.skill === 'shooter' ? 1 : 0) - (b.skill === 'farmer' || b.skill === 'shooter' ? 1 : 0));
}

export function canBuildOutpost(s: GameState, zone: string): string | null {
  const r = s.city[zone];
  if (!r?.claimed) return 'Claim it first.';
  if (outposts(s)[zone]) return 'There is one already.';
  if (Object.keys(outposts(s)).length >= OUTPOST.MAX) return `You can keep ${OUTPOST.MAX} outposts at most.`;
  if (s.res.materials < OUTPOST.COST) return `Needs ${OUTPOST.COST} materials.`;
  if (spare(s).length < OUTPOST.PEOPLE + 2) return `Needs ${OUTPOST.PEOPLE} people you can spare, and some left at home.`;
  return null;
}

export function buildOutpost(s: GameState, zone: string, kind: OutpostKind, log: Log): void {
  if (canBuildOutpost(s, zone)) return;
  // A farm wants a farmer, a lookout a scout, if there's one to spare
  const want = kind === 'farm' ? 'farmer' : kind === 'lookout' ? 'scout' : 'mechanic';
  const list = spare(s);
  const team = [...list.filter((v) => v.skill === want), ...list.filter((v) => v.skill !== want)].slice(0, OUTPOST.PEOPLE);
  s.res.materials -= OUTPOST.COST;
  for (const v of team) {
    v.away = true;
    v.post = zone;
    for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
  }
  outposts(s)[zone] = { kind, ids: team.map((v) => v.id), since: dayOf(s) };
  if (kind === 'lookout') reveal(s, cityZone(zone)!, OUTPOST.SEE);
  log(`${KINDS[kind].icon} ${team.map((v) => v.name).join(' and ')} went out to ${the(cityZone(zone)!.name)} with ${OUTPOST.COST} materials to build a ${KINDS[kind].name.toLowerCase()}.`);
}

export function bringHome(s: GameState, zone: string, log: Log | null): void {
  const o = outposts(s)[zone];
  if (!o) return;
  for (const v of posted(s, o)) {
    v.away = false;
    v.post = undefined;
  }
  delete outposts(s)[zone];
  log?.(`${KINDS[o.kind].icon} The outpost at ${the(cityZone(zone)!.name)} is empty: its people came home.`);
}

/** Can people at an outpost see this spot? */
export function outpostSees(s: GameState, p: { x: number; y: number }): boolean {
  for (const [zone, o] of Object.entries(s.outposts ?? {})) {
    const z = cityZone(zone);
    if (z && Math.hypot(z.x - p.x, z.y - p.y) <= (o.kind === 'lookout' ? OUTPOST.SEE : 1)) return true;
  }
  return false;
}

/** A trip whose road passes an outpost rests there: shorter legs. */
export function restStop(s: GameState, to: { x: number; y: number }): string | null {
  const b = SITE_POS[s.site];
  const len = Math.hypot(to.x - b.x, to.y - b.y);
  const safe = Object.keys(s.city).filter((z) => isSafehouse(s, z)); // a safehouse does the same (uses.ts)
  for (const zone of [...Object.keys(s.outposts ?? {}), ...safe]) {
    const z = cityZone(zone);
    if (!z || (z.x === to.x && z.y === to.y)) continue;
    // Distance from the outpost to the straight road, and it lies between base and the goal
    const t = ((z.x - b.x) * (to.x - b.x) + (z.y - b.y) * (to.y - b.y)) / (len * len || 1);
    if (t <= 0.15 || t >= 1) continue;
    const px = b.x + (to.x - b.x) * t, py = b.y + (to.y - b.y) * t;
    if (Math.hypot(z.x - px, z.y - py) <= OUTPOST.NEAR) return zone;
  }
  return null;
}

/** Once an hour: the lookout keeps watch. */
export function outpostsTick(s: GameState, log: Log): void {
  for (const [zone, o] of Object.entries(s.outposts ?? {})) {
    if (o.kind !== 'lookout') continue;
    const z = cityZone(zone)!;
    if (s.fog) reveal(s, z, OUTPOST.SEE);
    for (const h of s.hordes) {
      if ((o.seen ??= []).includes(h.id) || Math.hypot(h.x - z.x, h.y - z.y) > OUTPOST.WARN) continue;
      o.seen.push(h.id);
      h.seen = true;
      const where = h.target === 'base' ? 'and it is coming your way' : h.target ? `heading for ${the(cityZone(h.target)?.name ?? 'somewhere')}` : 'drifting';
      log(`🔭 The lookout at ${the(z.name)} saw a horde of about ${Math.round(h.size / 10) * 10}, ${where}.`);
    }
  }
}

/** Once a day: what they send home, and who comes for them. */
export function outpostsDay(s: GameState, log: Log): void {
  for (const [zone, o] of Object.entries(s.outposts ?? {})) {
    const z = cityZone(zone)!;
    const r = s.city[zone];
    const team = posted(s, o);
    // Lost the zone some other way (a fire, the Choir's bells): they come home
    if (!r?.claimed || !team.length) {
      bringHome(s, zone, log);
      continue;
    }
    if (o.kind === 'farm') s.res.food += OUTPOST.FARM;
    if (o.kind === 'pump') s.res.water += OUTPOST.PUMP;
    // Who comes for it
    const hordeNear = s.hordes.some((h) => Math.hypot(h.x - z.x, h.y - z.y) < 2.5);
    let foe: string | null = null;
    if (Math.random() < OUTPOST.HOLLOWS * (hordeNear ? 3 : 1) * (1 + z.danger / 4)) foe = 'Hollows';
    for (const id of FACTION_IDS) {
      const f = s.factions[id];
      if (foe || f.gone || moodOf(f.score) !== 'Hostile') continue;
      const h = homeZone(id);
      if (Math.hypot(h.x - z.x, h.y - z.y) < 5 && Math.random() < OUTPOST.FACTION * (id === 'tollmen' ? 1.5 : 1)) foe = id;
    }
    for (const gid of ['dogs', 'chainmen'] as const) {
      const g = gangs(s)[gid];
      const at = g.at ? cityZone(g.at) : null;
      if (!foe && !g.gone && at && Math.hypot(at.x - z.x, at.y - z.y) < 4 && Math.random() < OUTPOST.GANG) foe = gid;
    }
    if (foe) attacked(s, zone, o, team, foe, log);
  }
}

function attacked(s: GameState, zone: string, o: Outpost, team: Survivor[], foe: string, log: Log): void {
  const z = cityZone(zone)!;
  const who = foe === 'Hollows' ? 'Hollows' : foe === 'dogs' ? "Royce's Dogs" : foe === 'chainmen' ? 'the Chainmen' : nameIn(foe as never);
  const Who = who.charAt(0).toUpperCase() + who.slice(1);
  const hold = team.reduce((n, v) => n + (v.skill === 'shooter' ? 1.5 : 1) * (v.injury >= 4 ? 0.5 : 1) + (v.trait === 'tough' || v.trait === 'brave' ? 0.3 : 0), 0) + (o.kind === 'lookout' ? 0.5 : 0);
  const hit = foe === 'Hollows' ? 0.6 + z.danger * 0.3 : foe in FACTIONS ? 2.2 : 1.8;
  if (Math.random() < hold / (hold + hit)) {
    const v = team[Math.floor(Math.random() * team.length)];
    v.injury += 2;
    log(`${KINDS[o.kind].icon} ${Who} came at the outpost at ${the(z.name)} in the night. ${team.map((x) => x.name).join(' and ')} held it; ${v.name} took a knock.`);
    return;
  }
  // They lose it: one may not make it, the rest run home
  const dead = Math.random() < 0.4 ? team[Math.floor(Math.random() * team.length)] : null;
  if (dead) {
    s.survivors = s.survivors.filter((x) => x !== dead);
    bury(s, dead.name, 'died when an outpost was overrun');
    moraleAll(s, W.FRIEND_FELL);
  }
  bringHome(s, zone, null);
  s.city[zone].claimed = false;
  if (foe === 'Hollows') s.city[zone].undead += 4;
  log(`${KINDS[o.kind].icon} ${Who} overran the outpost at ${the(z.name)}.${dead ? ` ${dead.name} didn't make it.` : ''} The others ran home. It's not yours any more.`);
}

/** On the zone sheet. */
export function outpostHtml(s: GameState, zone: string): string {
  const r = s.city[zone];
  if (!r?.claimed) return '';
  const o = outposts(s)[zone];
  if (o) {
    const team = posted(s, o).map((v) => v.name).join(' and ');
    return `<p class="good">${KINDS[o.kind].icon} <b>${KINDS[o.kind].name}</b>: ${team} keep it, since day ${o.since}. It ${KINDS[o.kind].text}. Trips that pass it rest there.</p>
      <div class="row"><button class="btn" data-action="outpost" data-zone="${zone}" data-what="home">Bring them home</button></div>`;
  }
  const why = canBuildOutpost(s, zone);
  return `<p class="hint">An outpost: post ${OUTPOST.PEOPLE} people here (${OUTPOST.COST} 🔩). Trips that pass it rest there, and nobody walks in while they hold it. But it's on its own when something comes.</p>
    <div class="row wrap">${(Object.keys(KINDS) as OutpostKind[]).map((k) => `<button class="btn" data-action="outpost" data-zone="${zone}" data-what="${k}" ${why ? 'disabled' : ''} title="${KINDS[k].text}">${KINDS[k].icon} ${KINDS[k].name}</button>`).join('')}</div>
    ${why ? `<p class="hint">${why}</p>` : ''}`;
}

/** The map: a little post with a flag at each outpost. */
export function drawOutposts(ctx: CanvasRenderingContext2D, s: GameState, at: (x: number, y: number) => { x: number; y: number }, k: number, time: number): void {
  for (const [zone, o] of Object.entries(s.outposts ?? {})) {
    const z = cityZone(zone);
    if (!z) continue;
    const q = at(z.x, z.y);
    const x = q.x + 7 * k, y = q.y - 2 * k;
    ctx.fillStyle = '#0c0b09';
    ctx.fillRect(x - 0.5, y - 9 * k - 0.5, k + 1, 9 * k + 1);
    ctx.fillStyle = '#6a5a44';
    ctx.fillRect(x, y - 9 * k, k, 9 * k);
    const wave = Math.floor(time * 3) % 2;
    ctx.fillStyle = o.kind === 'lookout' ? '#d8c070' : o.kind === 'farm' ? '#8aa860' : '#70a0c0';
    ctx.fillRect(x + k, y - 9 * k, 3 * k, 2 * k - (wave ? 0 : k * 0.5));
  }
}
