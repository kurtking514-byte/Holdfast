// Endings (step 26, sections 9 and 14.18). Four roads, none picked at the start: rebuild Kestrel
// Falls (five bars on the town screen), silence the Hum, answer North Light, or rule the city by
// force. They stack, and the game goes on after each. The factions are on the same roads: the
// Choir may walk north with the Hollows behind them, and Mercy Ward may get to the Hum first.
//
// What North Light really is (decided here, see section 13): an army quarantine camp up past the
// Guard's line, round a relay mast on the north line. The Guard drove the ones who heard the Hum
// up there, by the old orders. The Hum took the camp first. The people there never sleep; they
// keep the mast running and read the script into it, and the Hum's one low note rides under every
// word. "It is quieter here" is true, for them. Nobody set a trap: the mast is how the Hum carries.

import { BUILDINGS } from './data';
import { type GameState, type Survivor } from './state';
import { FACTIONS, FACTION_IDS, type FactionId, homeZone, moodOf, newsOf, walkAway } from './factions';
import { zonesFor } from './city';
import { HUM_NOTES } from './story';
import { plantOn } from './plant';
import { hears } from './hum';
import { netRates } from './sim';
import { needsPatch } from './siege';
import { alarmed } from './power';
import { canFight, kin, letter, rise } from './kin';
import { bury } from './history';
import { homecoming } from './life';
import { W, moraleAll } from './wellbeing';

type Log = (msg: string) => void;

export type EndId = 'rebuild' | 'silence' | 'north' | 'rule';
export const END_IDS: EndId[] = ['rebuild', 'silence', 'north', 'rule'];

export const ENDS = {
  LAND: 0.4, // the share of the places round town you hold, to rebuild
  PEOPLE: 24, // a town, not a camp
  MORALE: 65,
  FIGHTERS: 10,
  AMMO: 150,
  ROAD_FOOD: 4, // food each, for the walk north
  PARTY: 4, // the most who go north to the mast
  PARTY_AMMO: 40,
  PARTY_HOURS: 72, // there and back
  CHOIR_FROM: 35, // the earliest day the Choir may walk north
  CHOIR: 0.03,
  MERCY_FROM: 50,
  MERCY: 0.025,
};

export interface Party { ids: number[]; hours: number; ammo: number }
export interface Ends {
  done: Partial<Record<EndId, number>>; // the day each was reached
  shown?: EndId[]; // its epilogue has been seen
  silenced?: number; // the day the Hum went silent
  silencedBy?: 'you' | 'mercy';
  hordeHeld?: boolean; // a horde broke on your fence
  party?: Party | null; // your people on the way to the mast
  tries?: number; // parties that came back without doing it
  north?: number; // how many of your people went north at the end
  choirNorth?: number; // the day the Choir walked north
  mercyTried?: boolean;
}

export const ends = (s: GameState): Ends => (s.ends ??= { done: {} });
const dayOf = (s: GameState) => Math.floor(s.time / 24) + 1;
const home = (s: GameState) => s.survivors.filter((v) => !v.away && !v.hired && !v.lent);
const friendly = (s: GameState, id: FactionId) => { const m = moodOf(s.factions[id].score); return s.factions[id].met && !s.factions[id].gone && (m === 'Friendly' || m === 'Allied'); };
const holds = (s: GameState, zone: string) => !!s.city[zone]?.claimed;
export const humSilenced = (s: GameState) => s.ends?.silenced !== undefined;

// ---------- Rebuild Kestrel Falls: the five bars ----------

export interface Bar { id: string; name: string; v: number; text: string }

/** Who's still to win over: by name if you've met them. */
function toWin(s: GameState, fs: FactionId[]): string {
  const left = fs.filter((id) => !s.factions[id].gone && moodOf(s.factions[id].score) !== 'Allied');
  const named = left.filter((id) => s.factions[id].met).map((id) => FACTIONS[id].name).slice(0, 4);
  const unmet = left.filter((id) => !s.factions[id].met).length;
  return [...named, ...(unmet ? [`${unmet === 1 ? 'one group' : `${unmet} groups`} you haven't met`] : [])].join(', ');
}

export function bars(s: GameState): Bar[] {
  const all = zonesFor(s.site);
  const need = Math.ceil(all.length * ENDS.LAND);
  const held = all.filter((z) => holds(s, z.id)).length;
  // Self-sufficient: food, water, medicine and power of your own
  const net = netRates(s);
  const n = Math.max(1, s.survivors.length);
  const food = net.food >= 0 || s.res.food >= n * 6 * 10;
  const water = net.water >= -0.05;
  const medicine = s.buildings.some((b) => b.built && BUILDINGS[b.type].heals && b.workers.length);
  const power = (s.buildings.some((b) => b.built && b.type === 'generator') && (s.fuel ?? 0) > 0) || (plantOn(s) && friendly(s, 'grid'));
  const self = [food, water, medicine, power].filter(Boolean).length / 4;
  // People: many, and not just getting by
  const ppl = home(s);
  const avg = ppl.length ? ppl.reduce((a, v) => a + v.morale, 0) / ppl.length : 0;
  const people = Math.min(1, ppl.length / ENDS.PEOPLE) * 0.7 + Math.min(1, avg / ENDS.MORALE) * 0.3;
  // Peace: nobody at war with you; allied, joined or gone
  const fs = FACTION_IDS.filter((id) => !s.factions[id].gone || s.factions[id].met);
  const calm = fs.filter((id) => { const f = s.factions[id]; const m = moodOf(f.score); return f.gone || m === 'Allied'; }).length
    + fs.filter((id) => !s.factions[id].gone && moodOf(s.factions[id].score) === 'Friendly').length * 0.5;
  const peace = fs.length ? calm / fs.length : 1;
  // Safe: walls that hold off the biggest hordes
  const fighters = home(s).filter(canFight).length;
  const safeParts = [
    s.gaps.filter(needsPatch).length === 0,
    s.buildings.some((b) => b.built && b.type === 'tower'),
    alarmed(s) || s.buildings.some((b) => b.built && b.type === 'bells'),
    fighters >= ENDS.FIGHTERS,
    s.res.ammo >= ENDS.AMMO,
    !!s.ends?.hordeHeld,
  ];
  const safe = safeParts.filter(Boolean).length / safeParts.length;
  const miss = (pairs: [boolean, string][]) => pairs.filter(([ok]) => !ok).map(([, t]) => t);
  const selfMiss = miss([[food, 'food from your own fields'], [water, 'water of your own'], [medicine, 'a staffed Clinic'], [power, 'power (a Generator with fuel, or the Grid\'s plant and the Grid on your side)']]);
  const safeMiss = miss([[safeParts[0], 'no open gaps in the fence'], [safeParts[1], 'a Watchtower'], [safeParts[2], 'a Bell Line or the alarms'], [safeParts[3], `${ENDS.FIGHTERS} who can fight`], [safeParts[4], `${ENDS.AMMO} rounds in store`], [safeParts[5], 'a horde held at the fence']]);
  return [
    { id: 'land', name: 'Land', v: Math.min(1, held / need), text: `${held} of the ${need} places you'd need to hold (${Math.round(ENDS.LAND * 100)}% of the country round town).` },
    { id: 'self', name: 'Self-sufficient', v: self, text: selfMiss.length ? `Still needs: ${selfMiss.join(', ')}.` : 'Food, water, medicine and power of your own.' },
    { id: 'people', name: 'People', v: people, text: `${ppl.length} of ${ENDS.PEOPLE} people, morale ${Math.round(avg)} of ${ENDS.MORALE}.` },
    { id: 'peace', name: 'Peace', v: peace, text: peace >= 1 ? 'Nobody is at war with you: allies, or gone.' : `Every group allied with you, or gone (Friendly counts half). ${toWin(s, fs)} still to win over.` },
    { id: 'safe', name: 'Safe', v: safe, text: safeMiss.length ? `Still needs: ${safeMiss.join(', ')}.` : 'Walls that have broken a horde.' },
  ];
}

// ---------- Silence the Hum ----------

/** Mercy Ward's research: you know where it comes from. */
export function knowSource(s: GameState): boolean {
  const pages = HUM_NOTES.filter((n) => s.notes.includes(n.id)).length;
  return pages >= 2 || (friendly(s, 'mercy') && (s.factions.mercy.research ?? 0) >= 3);
}

/** The Grid's know-how: how the north line feeds the mast, and how to kill it for good. */
export const knowLine = (s: GameState) => friendly(s, 'grid') || s.factions.grid.gone || holds(s, 'plant') || (s.factions.grid.cuts ?? 0) >= 2;

/** A way past the Guard's line. */
export const wayNorth = (s: GameState) => !!s.northWay || friendly(s, 'guard') || (s.factions.guard.gone && !!s.guardCame);

/** Who'd go to the mast: the best who can fight, someone who hears the Hum first (they hear the way). */
export function partyFor(s: GameState): Survivor[] {
  const free = home(s).filter((v) => canFight(v) && v.injury < 3 && !(v.infected > 0));
  const score = (v: Survivor) => (hears(v) ? 50 : 0) + v.xp + (v.skill === 'shooter' ? 10 : v.skill === 'scout' ? 8 : 0) - (v.id === s.leader ? 30 : 0);
  return free.sort((a, b) => score(b) - score(a)).slice(0, ENDS.PARTY);
}

export function silenceGo(s: GameState, log: Log): void {
  const e = ends(s);
  if (e.party || humSilenced(s) || !knowSource(s) || !knowLine(s) || !wayNorth(s) || s.res.ammo < ENDS.PARTY_AMMO) return;
  const team = partyFor(s);
  if (team.length < 2) return;
  const ammo = Math.min(Math.floor(s.res.ammo), ENDS.PARTY_AMMO * 2);
  s.res.ammo -= ammo;
  for (const v of team) {
    v.away = true;
    v.watch = false;
    v.job = null;
    for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
  }
  e.party = { ids: team.map((v) => v.id), hours: ENDS.PARTY_HOURS, ammo };
  log(`🗼 ${team.map((v) => v.name).join(', ')} head north, past the Guard's line, to find the mast and kill it. Three days there and back, if it goes well.`);
}

function partyTick(s: GameState, dt: number, log: Log): void {
  const e = s.ends;
  const p = e?.party;
  if (!e || !p) return;
  p.hours -= dt;
  if (p.hours > 0) return;
  e.party = null;
  const team = s.survivors.filter((v) => p.ids.includes(v.id));
  for (const v of team) v.away = false;
  homecoming(s, team.map((v) => v.id));
  const hearer = team.some(hears);
  const chance = Math.min(0.9, 0.35 + 0.1 * team.length + (hearer ? 0.15 : 0) + (p.ammo >= ENDS.PARTY_AMMO * 2 ? 0.05 : 0) - (plantOn(s) ? 0.15 : 0) + 0.1 * (e.tries ?? 0));
  const ok = Math.random() < chance;
  const dead: Survivor[] = [];
  for (const v of team) if (Math.random() < (ok ? 0.12 : 0.3) && dead.length < team.length - 1) dead.push(v);
  for (const v of dead) {
    s.survivors = s.survivors.filter((o) => o !== v);
    for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
    bury(s, v.name, 'went north to the mast, and didn\'t come back');
    rise(s, v, 'north');
  }
  if (dead.length) moraleAll(s, W.FRIEND_FELL * dead.length);
  const back = team.filter((v) => !dead.includes(v)).map((v) => v.name);
  if (!ok) {
    e.tries = (e.tries ?? 0) + 1;
    log(`🗼 ${back.join(' and ')} came back from the north without doing it.${dead.length ? ` ${dead.map((v) => v.name).join(' and ')} didn't.` : ''} ${plantOn(s) ? 'The line was live: the Grid\'s plant is feeding it, and there were people guarding it who never blinked.' : 'There were too many of them round the mast, standing at their posts, humming, and they all turned at once.'} They know the way now. Next time.`);
    return;
  }
  silence(s, 'you', log);
  letter(s, 'The mast', `${back.join(', ')} told it at the fire. Past the Guard's line, a camp in the snow fence: army tents, a mast with rings round it, a sign that said NORTH LIGHT. People at every post, awake, humming the same note, reading the same words into a microphone over and over. Nobody stopped them. They cut the north line and burned the transformer under the mast, and the note stopped. The people at the posts sat down where they stood. One of them started crying.${dead.length ? ` ${dead.map((v) => v.name).join(' and ')} stayed up there.` : ''}`);
}

/** The Hum goes silent: by your hand or Mercy Ward's. */
function silence(s: GameState, by: 'you' | 'mercy', log: Log): void {
  const e = ends(s);
  if (humSilenced(s)) return;
  e.silenced = dayOf(s);
  e.silencedBy = by;
  if (by === 'you') e.done.silence = dayOf(s);
  for (const id of FACTION_IDS) s.factions[id].hum = [];
  const cured = s.survivors.filter(hears);
  for (const v of cured) { v.hum = undefined; v.humTurn = undefined; }
  for (const v of s.survivors) v.morale = Math.min(100, v.morale + 15);
  log(by === 'you'
    ? `🔕 The Hum has stopped. That night the Hollows at the edge of town stand about, lost, like they've forgotten something.${cured.length ? ` ${cured.map((v) => v.name).join(', ')} slept the whole night through.` : ''}`
    : `🔕 The Hum has stopped. Mercy Ward did it: their team found the mast up north.${cured.length ? ` ${cured.map((v) => v.name).join(', ')} slept the whole night through.` : ''}`);
}

// ---------- Answer North Light ----------

export const northSteps = (s: GameState) => ({
  station: holds(s, 'radio-station'),
  answered: !!s.kin?.northSeen,
  way: wayNorth(s),
  food: s.res.food >= s.survivors.length * ENDS.ROAD_FOOD,
});

/** With the radio station's transmitter, you can answer them straight back. */
export function callNorth(s: GameState, log: Log): void {
  const k = kin(s);
  if (k.northSeen || !holds(s, 'radio-station')) return;
  k.northSeen = true;
  letter(s, 'North Light', '"...Kestrel Falls. We hear you. Come north. Bring who you can. It is quieter here." The same voice, the same words, but it answered. Nobody at the station could say why it made their skin crawl.');
  log('📻 You answer North Light from the radio station\'s transmitter. After a long hiss, the voice comes back: "Kestrel Falls. We hear you. Come north." It\'s in the Journal.');
}

/** Lead them north: the ones who want to go. A few stay and keep the base, for the next ones who come. */
export function goNorth(s: GameState, log: Log): void {
  const e = ends(s);
  const st = northSteps(s);
  if (e.done.north || !st.station || !st.answered || !st.way || !st.food) return;
  const all = home(s);
  // Who stays: the ones with no family here and the least to go for, at least two if there are enough
  const stay = [...all].filter((v) => !v.age).sort((a, b) => (a.id === s.leader ? 1 : 0) - (b.id === s.leader ? 1 : 0) || Math.random() - 0.5).slice(0, all.length < 2 ? 0 : Math.max(all.length <= 3 ? 1 : 2, Math.round(all.length * 0.25))); // someone always stays to keep the base
  const go = all.filter((v) => !stay.includes(v));
  s.res.food -= go.length * ENDS.ROAD_FOOD;
  for (const v of go) {
    for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
  }
  s.survivors = s.survivors.filter((v) => !go.includes(v));
  e.north = go.length;
  e.done.north = dayOf(s);
  if (go.some((v) => v.id === s.leader)) s.leader = stay.find((v) => v.trait === 'leader')?.id ?? stay[0]?.id;
  log(`🧭 ${go.length} of your people walked out of the gate at dawn, north. ${stay.length ? `${stay.map((v) => v.name).join(', ')} stayed, to keep the base and the fire for whoever comes next.` : 'Nobody stayed.'}`);
}

// ---------- Rule the city ----------

/** A faction is crushed when it's gone, or you hold the place it called home. */
export const crushed = (s: GameState, id: FactionId) => s.factions[id].gone || holds(s, homeZone(id).id);

// ---------- Every day ----------

export function endsDay(s: GameState, log: Log): void {
  const e = ends(s);
  const day = dayOf(s);
  if (!e.done.rebuild && bars(s).every((b) => b.v >= 1)) {
    e.done.rebuild = day;
    log('🏘 Kestrel Falls is a town again.');
  }
  if (!e.done.rule && FACTION_IDS.every((id) => crushed(s, id))) {
    e.done.rule = day;
    log('⚔ Nobody in Kestrel Falls can stand against you now.');
  }
  // The Choir walk north with their chosen, ringing their bells, and the Hollows follow them
  const choir = s.factions.choir;
  if (!choir.gone && !e.choirNorth && !humSilenced(s) && day >= ENDS.CHOIR_FROM && (choir.hum?.length ?? 0) >= 2 && Math.random() < ENDS.CHOIR) {
    e.choirNorth = day;
    walkAway(s, 'choir', log);
    s.wild = Math.round(s.wild * 0.6);
    for (const h of s.hordes) h.size = Math.round(h.size * 0.5);
    newsOf(s, 'The Choir walked out of the church at dusk with their chosen, ringing their bells, north up the old highway. The Hollows followed them out of every street, hundreds of them. The town is quieter for it. Nobody knows where they were going. North.', log);
  }
  // Mercy Ward try for the mast themselves, once
  const mercy = s.factions.mercy;
  if (!mercy.gone && !e.mercyTried && !humSilenced(s) && day >= ENDS.MERCY_FROM && (mercy.research ?? 0) >= 3 && Math.random() < ENDS.MERCY) {
    e.mercyTried = true;
    if (Math.random() < 0.4) silence(s, 'mercy', log);
    else {
      for (let i = 0; i < 3 && mercy.people > 2; i++) mercy.people--;
      newsOf(s, 'Mercy Ward sent a team north with their director, to find where the Hum comes from. None of them came back.', log, 'mercy');
    }
  }
}

export function endsTick(s: GameState, dt: number, log: Log): void {
  partyTick(s, dt, log);
}

/** After a fight at the fence: a horde that broke on your walls counts for Safe. */
export function endsAfterAttack(s: GameState, held: boolean): void {
  if (held && s.attack?.horde) ends(s).hordeHeld = true;
}

/** An ending reached and not seen yet: its epilogue waits. */
export const endingDue = (s: GameState): EndId | null => s.endless ? null : END_IDS.find((id) => s.ends?.done[id] && !s.ends.shown?.includes(id)) ?? null;

export function partyLine(s: GameState): string {
  const p = s.ends?.party;
  return p ? `🗼 ${p.ids.length} gone north to the mast: back in ${Math.max(1, Math.ceil(p.hours))}h` : '';
}

// ---------- The town screen ----------

const tick = (ok: boolean) => (ok ? '✅' : '⬜');
const barHtml = (b: Bar) => `<p><b>${b.name}</b> <small class="hint">${Math.round(b.v * 100)}%</small></p><div class="xpbar"><i style="width:${Math.round(b.v * 100)}%"></i></div><p class="hint">${b.text}</p>`;

export function townHtml(s: GameState, ask: EndId | null): string {
  const e = s.ends;
  const done = END_IDS.filter((id) => e?.done[id]);
  const head = `<div class="sheet-head"><b>🏘 Kestrel Falls</b><button class="btn" data-action="close">✕</button></div>`;
  if (ask === 'north') {
    return `${head}<p><b>Lead them north?</b></p><p>Everyone who wants to go walks out at dawn, with ${ENDS.ROAD_FOOD} food each for the road. A few will stay to keep the base and the fire for whoever comes next, and you stay with them: the game goes on here.</p>
      <div class="row"><button class="btn primary" data-action="end-confirm" data-end="north">🧭 Go north</button><button class="btn" data-action="town">Not yet</button></div>`;
  }
  const rb = bars(s);
  const silenced = humSilenced(s);
  const src = knowSource(s);
  const line = knowLine(s);
  const way = wayNorth(s);
  const team = partyFor(s);
  const party = e?.party;
  const ns = northSteps(s);
  const crushedN = FACTION_IDS.filter((id) => crushed(s, id)).length;
  const others: string[] = [];
  if (e?.choirNorth) others.push(`🔔 The Choir walked north on day ${e.choirNorth}, and the Hollows followed them.`);
  if (e?.silencedBy === 'mercy') others.push(`✚ Mercy Ward silenced the Hum on day ${e.silenced}.`);
  else if (e?.mercyTried) others.push('✚ Mercy Ward sent a team north to find the Hum. None came back.');
  if (plantOn(s)) others.push('⚡ The Grid\'s plant is running: the north line is live, the Hum is louder, and the mast up north harder to kill.');
  return `${head}
    <p class="hint">Four roads to an ending. You don't pick one: the way you play leads you down them, and they stack. The game goes on after each.${done.length ? ` <b>${done.length} of 4 reached.</b>` : ''}</p>
    ${others.length ? `<p class="hint warn">${others.join(' ')}</p>` : ''}
    <p class="journal-head">${e?.done.rebuild ? '✅' : '🏘'} Rebuild Kestrel Falls</p>
    <p class="hint">Turn the town back into a home: every bar full.</p>
    ${rb.map(barHtml).join('')}
    <p class="journal-head">${e?.done.silence ? '✅' : silenced ? '🔕' : '〰'} Silence the Hum</p>
    ${silenced ? `<p class="good">The Hum is silent${e?.silencedBy === 'mercy' ? ' (Mercy Ward did it)' : ''}. Nobody new hears it, and the Hollows gather less.</p>` : `
    <p class="hint">${tick(src)} Where it comes from. <small>${src ? 'A mast in the north, with rings round it: Ward 3\'s patients all drew it.' : 'Mercy Ward\'s research: two of their Ward 3 pages, or Mercy Ward on your side once they\'ve learned enough.'}</small></p>
    <p class="hint">${tick(line)} How to kill it for good. <small>${line ? 'The dead north line feeds it: cut it and burn the transformer under the mast.' : 'The Grid know the north line: the Grid on your side, or their plant in your hands.'}</small></p>
    <p class="hint">${tick(way)} A way past the Guard's line. <small>${way ? 'You can get through.' : 'Someone who knows the crossing, the Guard on your side, or the Guard gone from it.'}</small></p>
    ${party ? `<p>🗼 ${party.ids.length} on the way to the mast: back in ${Math.max(1, Math.ceil(party.hours))} hours.</p>` : `<p class="hint">${tick(team.length >= 2 && s.res.ammo >= ENDS.PARTY_AMMO)} Up to ${ENDS.PARTY} to go, with ${ENDS.PARTY_AMMO} rounds or more. <small>${team.length ? `It would be ${team.map((v) => v.name).join(', ')}.` : 'Nobody fit to go.'}${team.some(hears) ? ' Someone who hears the Hum can follow it straight there.' : ''}</small></p>
    <div class="row"><button class="btn primary" data-action="silence-go" ${src && line && way && team.length >= 2 && s.res.ammo >= ENDS.PARTY_AMMO ? '' : 'disabled'}>🗼 Go north to the mast</button></div>`}`}
    <p class="journal-head">${e?.done.north ? '✅' : '🧭'} Answer North Light</p>
    ${e?.done.north ? `<p class="hint">${e.north} of your people went north on day ${e.done.north}.</p>` : `
    <p class="hint">${tick(ns.station)} Hold the Radio Station.</p>
    <p class="hint">${tick(ns.answered)} North Light answers you. <small>${ns.answered ? 'They know you\'re coming.' : 'A fire signal from the Watchtower three nights running, or an answer from the station\'s transmitter.'}</small></p>
    ${ns.station && !ns.answered ? '<div class="row"><button class="btn" data-action="call-north">📻 Answer them from the station</button></div>' : ''}
    <p class="hint">${tick(ns.way)} A way past the Guard's line.</p>
    <p class="hint">${tick(ns.food)} ${ENDS.ROAD_FOOD} food each for the road (${s.survivors.length * ENDS.ROAD_FOOD}).</p>
    <div class="row"><button class="btn primary" data-action="end-go" data-end="north" ${ns.station && ns.answered && ns.way && ns.food ? '' : 'disabled'}>🧭 Lead them north</button></div>`}
    <p class="journal-head">${e?.done.rule ? '✅' : '⚔'} Rule the city</p>
    <p class="hint">Crush every group: gone, or their home in your hands. ${crushedN} of ${FACTION_IDS.length}.</p>
    <div class="xpbar"><i style="width:${Math.round((crushedN / FACTION_IDS.length) * 100)}%"></i></div>
    <p class="hint">${FACTION_IDS.filter((id) => !crushed(s, id)).map((id) => s.factions[id].met ? FACTIONS[id].name : 'someone you haven\'t met').filter((n, i, a) => a.indexOf(n) === i).join(', ')}</p>`;
}

// ---------- The epilogues ----------

export function endingHtml(s: GameState, id: EndId): string {
  const e = ends(s);
  const silenced = humSilenced(s);
  const n = END_IDS.filter((x) => e.done[x]).length;
  const people = s.survivors.length;
  const title: Record<EndId, string> = { rebuild: '🏘 Kestrel Falls is a town again', silence: '🔕 The Hum is silent', north: '🧭 North Light', rule: '⚔ Kestrel Falls is yours' };
  const text: Record<EndId, string> = {
    rebuild: `There are fields where the parking lots were, and a school in the old library. ${people} people live here now. Not survive: live. Someone has started a list of birthdays. The Hollows still come at night, and the fence still holds. ${silenced ? 'And at night, it\'s quiet. Really quiet.' : 'Some nights, people still hear the Hum. Nobody talks about it at dinner.'}`,
    silence: `The note that was under everything is gone. People sleep through the night. The Hollows still walk, but they wander now, slow and lost, and they don't gather the way they did. ${e.silencedBy === 'you' ? `Your people did it, up north${(s.graves ?? []).some((g) => g.how?.includes('the mast')) ? ', and some of them didn\'t come home' : ''}.` : ''} Up at the camp under the dead mast, the people who stood at their posts are waking, one by one, as if from a long fever.`,
    north: silenced
      ? `${e.north} of your people walked north. Past the Guard's line they found the camp: NORTH LIGHT on a sign, a dead mast, and people waking up from something they can't describe. Your people stayed a week and helped. Then they all went on north together, into empty country with no Hum in it. A runner came back to tell you: there are fields up there, and nobody to fight for them.${e.choirNorth ? ' The Choir\'s bells hang on the camp gate. Of the Choir there was no sign.' : ''}`
      : `${e.north} of your people walked north. Past the Guard's line they found it: army tents, a mast with rings round it, a sign that said NORTH LIGHT. People at every post, awake, humming one low note, reading the same words into a microphone. "It is quieter here." It was, for them. Your people didn't stop. They went around it in the night, and on, into the empty country past it. A runner came back to tell you: it's quieter there. Really.${e.choirNorth ? ' The Choir were at the camp, standing at the posts with the rest, their bells at their feet.' : ''}`,
    rule: `Every group in Kestrel Falls is gone, or kneels. Your flag is on every roof that matters. The people who are left bring you what they grow, and don't meet your eye. It's safe, in its way. The Tollmen would have approved. ${silenced ? 'At least the nights are quiet.' : 'At night, the Hum is the only thing in town that doesn\'t answer to you.'}`,
  };
  return `<div class="sheet-head"><b>${title[id]}</b></div>
    <p>${text[id]}</p>
    <p class="hint">An ending: ${n} of 4 reached. They stack: ${n < 4 ? 'the others are still out there, and the best finish has more than one.' : 'you\'ve done everything there is to do. The town goes on.'} The game goes on too.</p>
    <div class="row"><button class="btn primary" data-action="end-seen" data-end="${id}">Keep playing</button><button class="btn" data-action="new-game">Start a new game</button></div>`;
}

export function endSeen(s: GameState, id: EndId): void {
  const e = ends(s);
  e.shown = [...new Set([...(e.shown ?? []), id])];
}
