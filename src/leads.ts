// Leads (step 24e): notes that point to something hidden, and calls for help on the radio.
//
// A note found in one place can say where something was put away in another: "under the dock of
// the last cabin". Bring the note home and the place goes on the map with a red cross; the next
// squad or scout who goes there brings it home, if nobody found it first. Whoever holds the
// place now may dig it up before you, and a place already picked over may have been cleaned out.
//
// With the radio staffed you now and then hear someone trapped somewhere in the city: a day to
// get to them. The factions hear the same call, and the nearest of them may go too. Get a squad
// there first, fight your way in and out, and they walk home with you. Too late, and the radio
// goes quiet, or you hear later who took them in.

import { BUILDINGS, SKILLS, type ResourceId } from './data';
import { GameState, Survivor, Trip, makeSurvivor } from './state';
import { cityZone, the, zonesFor, type CityZone } from './city';
import { FACTIONS, FACTION_IDS, type FactionId } from './factions';
import { noteById } from './story';
import { reveal, TOLD_SEE } from './fog';
import { travelHours } from './river';
import { moraleAll, W } from './wellbeing';

type Log = (msg: string) => void;

export const LEADS = {
  GONE_PICKED: 0.4, // a place picked over before you came: the stash may be gone too
  HOLDER_FINDS: 0.08, // each day a faction holds the place, the chance they dig it up
  CALL_DAY: 4, // no calls before this day
  CALL_CHANCE: 0.14, // each day with the radio staffed and no call going
  CALL_HOURS: 24, // a day to get there
  CALL_FAR: 12, // calls only from places your people can reach in time
  RIVAL_CHANCE: 0.55, // the nearest faction goes too
  RIVAL_FAR: 14, // ...if it's this close to them (hours)
  RIVAL_FAILS: 0.3, // the Hollows drive them off, and the call goes on
};

/** What a note says is hidden, and where. */
export interface LeadDef {
  zone: string;
  where: string;
  res?: Partial<Record<ResourceId, number>>;
  fuel?: number;
  morale?: number;
  found: string;
}

/** A note you've read that points somewhere. */
export interface Lead { note: string; zone: string; gone?: boolean }

/** Someone on the radio, trapped. */
export interface Rescue {
  zone: string;
  until: number; // game hour the call ends
  v: Survivor; // who they are, if you get to them
  rival?: { id: FactionId; at: number } | null; // a faction on its way too
}

// ---------- Notes that lead somewhere ----------

/** A note's lead, if it has one (story.ts notes with `lead`). */
const leadOf = (noteId: string): LeadDef | undefined => noteById(noteId)?.lead;

/** A note just came home: if it points somewhere, the place goes on the map. */
export function leadFrom(s: GameState, noteId: string, log: Log): void {
  const d = leadOf(noteId);
  const z = d ? cityZone(d.zone) : undefined;
  if (!d || !z || !zonesFor(s.site).includes(z)) return;
  s.leads ??= [];
  if (s.leads.some((l) => l.note === noteId)) return;
  s.leads.push({ note: noteId, zone: z.id });
  if (s.fog) reveal(s, z, TOLD_SEE);
  log(`🗺 "${noteById(noteId)?.title}" says something was hidden at ${the(z.name)}: ${d.where}. It's marked on your map.`);
}

/** For the map and a zone's panel: a note's lead waiting here. */
export function leadAt(s: GameState, zone: string): { where: string; who: string } | null {
  const l = s.leads?.find((x) => x.zone === zone);
  const d = l ? leadOf(l.note) : undefined;
  return l && d ? { where: d.where, who: `"${noteById(l.note)?.title}"` } : null;
}

/** People got to the place: they look where the note said. */
export function leadsHome(s: GameState, zone: string, names: string[], log: Log): void {
  const here = (s.leads ?? []).filter((l) => l.zone === zone);
  if (!here.length) return;
  s.leads = (s.leads ?? []).filter((l) => l.zone !== zone);
  const who = names.length ? names.join(' and ') : 'They';
  for (const l of here) {
    const d = leadOf(l.note);
    if (!d) continue;
    const picked = s.city[zone]?.picked && Math.random() < LEADS.GONE_PICKED;
    if (l.gone || picked) {
      log(`🗺 ${who} looked ${d.where}, like the note said. Someone got there first: it was dug out and empty.`);
      continue;
    }
    collect(s, d);
    log(`🗺 ${who} looked where the note said, and it was there: ${d.found}`);
  }
}

function collect(s: GameState, d: LeadDef): void {
  for (const [k, n] of Object.entries(d.res ?? {})) s.res[k as ResourceId] += n ?? 0;
  if (d.fuel) s.fuel = (s.fuel ?? 0) + d.fuel;
  if (d.morale) moraleAll(s, d.morale);
}

/** For the Journal: where the notes say things are hidden. */
export function leadsText(s: GameState): string {
  return (s.leads ?? [])
    .map((l) => {
      const d = leadOf(l.note);
      const z = cityZone(l.zone);
      return d && z ? `<p class="hint warn">🗺 ${noteById(l.note)?.title}: something hidden at ${the(z.name)}, ${d.where}. Send a squad or a scout.</p>` : '';
    })
    .join('');
}

// ---------- Calls for help ----------

/** A staffed radio hears them. */
const radioOn = (s: GameState) => s.buildings.some((b) => b.built && BUILDINGS[b.type].recruit && b.workers.length > 0);

/** Is your squad there now, in the middle of getting them out? Then nothing else happens yet. */
const squadThere = (s: GameState, r: Rescue) => s.trip?.kind === 'squad' && s.trip.zone === r.zone && s.trip.phase === 'out' && s.trip.hours <= 0;

/** Every day: a call may come in; factions dig up stashes in places they hold; your own places give theirs up. */
export function leadsDay(s: GameState, log: Log): void {
  // Places that are yours now: your people there find what the note said
  for (const l of [...(s.leads ?? [])]) {
    const r = s.city[l.zone];
    if (r?.claimed) leadsHome(s, l.zone, [`Your people at ${the(cityZone(l.zone)?.name ?? '')}`], log);
    else if (r?.holder && Math.random() < LEADS.HOLDER_FINDS) l.gone = true; // you won't know till you look
  }
  // A call on the radio
  const day = Math.floor(s.time / 24) + 1;
  if (s.rescue || day < LEADS.CALL_DAY || !radioOn(s) || Math.random() > LEADS.CALL_CHANCE) return;
  const near = zonesFor(s.site).filter((z) => {
    const r = s.city[z.id];
    return r && !r.claimed && !r.holder && r.undead > 0 && travelHours(s, z) <= LEADS.CALL_FAR;
  });
  const z = near[Math.floor(Math.random() * near.length)];
  if (!z) return;
  const v = makeSurvivor(s);
  s.rescue = { zone: z.id, until: s.time + LEADS.CALL_HOURS, v, rival: rival(s, z) };
  log(`📻 A call on the radio: ${v.name}, a ${SKILLS[v.skill].name.toLowerCase()}, is trapped at ${the(z.name)} with the Hollows all round. They can hold out about a day. Send a squad.`);
}

/** The nearest faction that hears the same call, and when they'd get there. */
function rival(s: GameState, z: CityZone): Rescue['rival'] {
  let best: { id: FactionId; d: number } | null = null;
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    const home = cityZone(FACTIONS[id].home);
    if (f.gone || !home) continue;
    const d = Math.hypot(home.x - z.x, home.y - z.y);
    if (d <= LEADS.RIVAL_FAR && (!best || d < best.d)) best = { id, d };
  }
  if (!best || Math.random() > LEADS.RIVAL_CHANCE) return null;
  // They talk it over first, then go: somewhere between a few hours and most of the day
  return { id: best.id, at: s.time + 3 + best.d + Math.random() * 12 };
}

/** Every hour: someone else gets there, or the call runs out. */
export function rescueTick(s: GameState, log: Log): void {
  const r = s.rescue;
  if (!r || squadThere(s, r)) return;
  const z = cityZone(r.zone);
  const place = the(z?.name ?? '');
  if (r.rival && s.time >= r.rival.at && r.rival.at < r.until) {
    const id = r.rival.id;
    const f = s.factions[id];
    if (Math.random() < LEADS.RIVAL_FAILS) {
      r.rival = null;
      log(`📻 Gunfire on the radio from ${place}: ${f.met ? FACTIONS[id].name : 'somebody'} tried to get in and were driven off. ${r.v.name} is still there.`);
      return;
    }
    s.rescue = null;
    log(f.met
      ? `📻 ${FACTIONS[id].name} got to ${place} first and took ${r.v.name} in.`
      : `📻 The voice from ${place} is back on the radio, thanking someone. Somebody else got there first.`);
    return;
  }
  if (s.time >= r.until) {
    s.rescue = null;
    log(`📻 The call from ${place} has gone quiet. Nobody got to ${r.v.name} in time.`);
  }
}

/** The squad fought its way in and out: whoever was trapped there comes home with them. */
export function rescueFound(s: GameState, t: Trip, log: Log): void {
  const r = s.rescue;
  if (!r || t.zone !== r.zone || s.time > r.until) return;
  s.rescue = null;
  const v = r.v;
  v.away = true;
  s.survivors.push(v);
  t.ids.push(v.id);
  moraleAll(s, W.JOINED);
  log(`📻 They found ${v.name} barricaded in at ${the(cityZone(r.zone)?.name ?? '')}, alive. ${v.name} is coming home with them.`);
}

/** For a zone's panel and the bottom bar: someone trapped here, and how long they have. */
export function rescueAt(s: GameState, zone: string): string {
  const r = s.rescue;
  if (!r || r.zone !== zone) return '';
  const h = Math.max(1, Math.ceil(r.until - s.time));
  return `📻 ${r.v.name} is trapped here, ${h} hour${h > 1 ? 's' : ''} left. Send a squad to get them out.`;
}

/** For the bottom bar: the call, in a few words. */
export function rescueLine(s: GameState): string {
  const r = s.rescue;
  if (!r) return '';
  const h = Math.max(1, Math.ceil(r.until - s.time));
  return `📻 ${r.v.name} trapped at ${the(cityZone(r.zone)?.name ?? '')}: ${h}h`;
}
