// Power (section 14.16, steps 24a-b). A Generator burns fuel for bright light all over the base at
// night, so everyone works at full speed in the dark, and later power for machines. It's loud, and
// its lights carry: the Hollows see and hear it from far off. When the fuel runs out, everything goes
// black at once.
//
// Fuel is its own stock (s.fuel), not one of the five resources. It's siphoned from cars and tanks
// on supply trips, and every place slowly runs dry; the Gas Station has a tank under the forecourt
// that's yours from day one, and the Truck Stop up north has one too, once you hold it.

import type { GameState } from './state';
import type { CityZone } from './city';
import { isNight } from './zones';

type Log = (msg: string) => void;

export const POWER = {
  BURN: 0.3, // fuel an hour, the generator running
  LIGHTS: 0.15, // and this much more while the floodlights are on, at night
  MACHINE: 0.05, // fuel an hour, each machine it powers
  WORKSHOP: 1.4, // a powered Workshop makes this much more
  RADIO: 1.5, // a powered radio reaches further
  FREEZER: 120, // food a running Freezer keeps from spoiling
  WIRE_FENCE: 40, // materials, to wire the fence
  WIRE_ALARM: 20, // materials, for the alarms
  WIRE_HOURS: 4,
  SHOCK: 4, // damage a second to a Hollow climbing or pushing on a wired fence
  FIRES: 4, // a running generator at night counts as this many fires to the Hollows (lights, noise)
  START: 40, // fuel at the Gas Station on day one
  LOW: 12, // a warning when it gets this low
  // Tanks under the forecourts: so much fuel, pumped by hand at so much a day
  TANKS: { gasstation: { holds: 400, pump: 8 }, 'truck-stop': { holds: 600, pump: 6 } } as Record<string, { holds: number; pump: number }>,
  // Fuel siphoned on a supply trip, by the kind of place; each place holds about three trips' worth
  SIPHON: { gasstation: 30, checkpoint: 22, crash: 12, warehouse: 14, quarry: 14, mall: 10, motel: 8, houses: 6, farmstead: 8, police: 8 } as Record<string, number>,
  SIPHON_ELSE: 3,
  SIPHON_TRIPS: 3,
};

export type GenMode = 'off' | 'night' | 'always';

/** The power setup, made on first use. */
export function power(s: GameState): NonNullable<GameState['power']> {
  return (s.power ??= { mode: 'night' });
}

export const fuel = (s: GameState) => s.fuel ?? 0;
export const hasGenerator = (s: GameState) => s.buildings.some((b) => b.built && b.type === 'generator');

/** Will it run tonight: built, switched on, fuel to burn, and you haven't gone quiet. */
export const runsTonight = (s: GameState) => hasGenerator(s) && power(s).mode !== 'off' && fuel(s) > 0 && !s.quiet;

/** Is the generator running right now. */
export function powered(s: GameState): boolean {
  const m = power(s).mode;
  return runsTonight(s) && (m === 'always' || isNight(s.time));
}

/** Lights all over the base at night. */
export const floodlit = (s: GameState) => powered(s) && isNight(s.time);

/** The machines drawing power: freezers, a Workshop or radio with someone at it, the wired fence and the alarms. */
function machines(s: GameState): number {
  const p = power(s);
  return s.buildings.filter((b) => b.built && (b.type === 'freezer' || ((b.type === 'workshop' || b.type === 'radio') && b.workers.length > 0))).length
    + (p.fence ? 1 : 0) + (p.alarm ? 1 : 0);
}

/** Fuel an hour the base burns right now. */
export const fuelBurn = (s: GameState) => (powered(s) ? POWER.BURN + (isNight(s.time) ? POWER.LIGHTS : 0) + POWER.MACHINE * machines(s) : 0);

/** How many fires the generator counts as tonight, to the Hollows: the lights carry, and the noise. */
export const generatorFires = (s: GameState) => (runsTonight(s) ? POWER.FIRES : 0);

/** Each hour: burn fuel, and the lights go out when it's gone. */
export function powerTick(s: GameState, dt: number, log: Log): void {
  const p = power(s);
  if (p.wiring && s.time >= p.wiring.at) {
    p[p.wiring.what] = true;
    log(p.wiring.what === 'fence' ? '⚡ The fence is wired. Anything that climbs it or leans on it gets a jolt, as long as the generator runs.' : '⚡ The alarms are up: sirens on the corners, and a tripwire round the fence.');
    p.wiring = undefined;
  }
  if (!powered(s)) return;
  const burn = fuelBurn(s);
  const before = fuel(s);
  s.fuel = Math.max(0, before - burn * dt);
  if (before > POWER.LOW && s.fuel <= POWER.LOW) log(`⛽ Fuel's getting low: about ${Math.floor(s.fuel / burn)} hours left in the generator.`);
  if (before > 0 && s.fuel <= 0) {
    log(isNight(s.time)
      ? '⛽ The generator coughed twice and died. Every light in the base went out at once, and the dark came right up to the windows.'
      : '⛽ The generator coughed and died: out of fuel.');
  }
}

/** A tank you can pump from: the one under your own forecourt, or one at a place you hold. */
function tanksOf(s: GameState): string[] {
  return Object.keys(POWER.TANKS).filter((id) => (id === s.site ? true : id !== 'gasstation' && !!s.city[id]?.claimed));
}

/** Once a day: the hand pumps. */
export function powerDay(s: GameState, log: Log): void {
  for (const id of tanksOf(s)) {
    const t = POWER.TANKS[id];
    const left = (s.tanks ??= {})[id] ?? t.holds;
    if (left <= 0) continue;
    const got = Math.min(left, t.pump);
    s.tanks[id] = left - got;
    s.fuel = fuel(s) + got;
    if (s.tanks[id] <= 0) log(id === s.site ? '⛽ The hand pump sucked air: the tank under the forecourt is dry.' : '⛽ The pump at the Truck Stop sucked air: its tank is dry.');
  }
}

/** Fuel a supply trip siphons from the cars and tanks at a place, as it leaves. Places run dry. */
export function siphon(s: GameState, z: CityZone, room = Infinity): number {
  const each = POWER.SIPHON[z.kind] ?? POWER.SIPHON_ELSE;
  const left = (s.siphoned ??= {})[z.id] ?? each * POWER.SIPHON_TRIPS;
  const got = Math.max(0, Math.min(left, room, Math.round(each * (0.6 + Math.random() * 0.8))));
  s.siphoned[z.id] = left - got;
  return got;
}

/** Switch between off, nights only, and always on. */
export function setGenerator(s: GameState, mode: GenMode, log: Log): void {
  const p = power(s);
  if (p.mode === mode) return;
  p.mode = mode;
  log(mode === 'off' ? '⚡ You shut the generator down. It\'s quiet, and dark.'
    : fuel(s) <= 0 ? '⚡ You pull the cord. Nothing: no fuel.'
    : mode === 'night' ? '⚡ The generator will run from dusk to dawn.'
    : '⚡ The generator chugs into life, and stays on day and night.');
}

/** Wire the fence, or put up alarms: materials and a few hours. */
export function wire(s: GameState, what: 'fence' | 'alarm', log: Log): void {
  const p = power(s);
  const cost = what === 'fence' ? POWER.WIRE_FENCE : POWER.WIRE_ALARM;
  if (p[what] || p.wiring || s.res.materials < cost || !hasGenerator(s)) return;
  s.res.materials -= cost;
  p.wiring = { what, at: s.time + POWER.WIRE_HOURS };
  log(what === 'fence' ? '⚡ Your people start stringing wire along the fence.' : '⚡ Your people start putting up sirens and a tripwire.');
}

// ---------- What power does ----------

/** A powered Workshop makes more. */
export const workshopPower = (s: GameState) => (powered(s) ? POWER.WORKSHOP : 1);
/** A powered radio reaches further. */
export const radioPower = (s: GameState) => (powered(s) ? POWER.RADIO : 1);
/** Food the Freezers keep from spoiling: as long as the generator's on with fuel (a freezer holds its cold through the day). */
export const freezerKeeps = (s: GameState) => (runsTonight(s) ? s.buildings.filter((b) => b.built && b.type === 'freezer').length * POWER.FREEZER : 0);
/** Alarms wake everyone the moment something touches the fence. */
export const alarmed = (s: GameState) => !!s.power?.alarm && runsTonight(s);
/** The fence bites. */
export const shocking = (s: GameState) => !!s.power?.fence && runsTonight(s);

/** On a Freezer's sheet. */
export function freezerHtml(s: GameState): string {
  const n = s.buildings.filter((b) => b.built && b.type === 'freezer').length;
  return !hasGenerator(s) ? '<p class="bad">No power: it\'s just a box. It needs a Generator.</p>'
    : runsTonight(s) ? `<p class="good">❄ Cold. ${n > 1 ? `Your ${n} freezers keep` : 'It keeps'} ${n * POWER.FREEZER} more food from going off.</p>`
    : '<p class="bad">No power: it\'s warming. The Generator is off or out of fuel.</p>';
}

// ---------- On the Generator's sheet ----------

export function generatorHtml(s: GameState): string {
  const p = power(s);
  const f = fuel(s);
  const perDay = (POWER.BURN + POWER.MACHINE * machines(s)) * (p.mode === 'always' ? 24 : 11) + POWER.LIGHTS * 11;
  const has = (t: string) => s.buildings.some((b) => b.built && b.type === t);
  const runs = [has('freezer') && 'the Freezer', has('workshop') && `the Workshop (+${Math.round((POWER.WORKSHOP - 1) * 100)}%)`, has('radio') && `the radio (+${Math.round((POWER.RADIO - 1) * 100)}%)`, p.fence && 'the wired fence', p.alarm && 'the alarms'].filter(Boolean);
  const btn = (what: 'fence' | 'alarm', label: string, cost: number) => (p[what] ? '' : `<button class="btn" data-action="wire" data-what="${what}" ${!p.wiring && s.res.materials >= cost ? '' : 'disabled'}>${label} (${cost} 🔩)</button>`);
  const state = p.mode === 'off' ? 'Switched off.'
    : f <= 0 ? '<span class="bad">Out of fuel.</span>'
    : s.quiet ? 'Off while you\'re keeping quiet.'
    : `${powered(s) ? 'Running' : 'Waiting for dusk'}: about ${Math.round(perDay)} fuel a day, so ${Math.floor((f / perDay) * 10) / 10} days left.`;
  const mode = (m: GenMode, label: string) => `<button class="btn small${p.mode === m ? ' primary' : ''}" data-action="generator" data-what="${m}">${label}</button>`;
  const tanks = tanksOf(s).map((id) => `${id === s.site ? 'The tank under your forecourt' : 'The Truck Stop\'s tank'}: ${Math.floor(s.tanks?.[id] ?? POWER.TANKS[id].holds)} fuel left, ${POWER.TANKS[id].pump} a day by hand.`);
  return `<p>⛽ <b>${Math.floor(f)}</b> fuel. ${state}</p>
    <p class="hint">At night it floodlights the whole base: everyone works at full speed in the dark. But it's loud, and the Hollows see the lights from far off: it draws them like ${POWER.FIRES} fires.</p>
    <div class="row">${mode('off', 'Off')}${mode('night', 'Nights only')}${mode('always', 'Day and night')}</div>
    <p class="hint">Powers ${runs.length ? runs.join(', ') : 'no machines yet'}. The Workshop and radio only while it runs: by day too, if it's on day and night.</p>
    ${p.wiring ? `<p class="hint">Wiring the ${p.wiring.what === 'fence' ? 'fence' : 'alarms'}…</p>` : ''}
    <div class="row">${btn('fence', 'Wire the fence', POWER.WIRE_FENCE)}${btn('alarm', 'Put up alarms', POWER.WIRE_ALARM)}</div>
    ${tanks.length ? `<p class="hint">${tanks.join(' ')}</p>` : ''}
    <p class="hint">Fuel is siphoned from cars and tanks on supply trips: most at gas stations, army posts and yards full of trucks. Every place runs dry in the end.</p>`;
}
