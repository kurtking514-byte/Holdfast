// Base laws and rituals (section 14.15, step 23c). A rule board: one rule for each kind of trouble
// inside your walls, applied when it happens. Laws your Creed holds as fair cost nothing; laws
// that clash with it hurt. Harsh laws scare off spies; kind ones bring more people to the gate.
// Rituals, one for each belief you hold, lift your people and draw them together. And the Creed
// shows on the map: strangers can tell what kind of place it is.

import type { GameState, Survivor } from './state';
import { type Log, moodChange, moodOf } from './factions';
import { SITE_POS } from './city';
import { dayOf } from './weather';
import { bury } from './history';
import { deed } from './reputation';
import { W, moraleAll } from './wellbeing';
import { type Path, PATH_IDS, darkAct, holds } from './dark';
import { PATHS, mainPath } from './creed';
import { travellerArrives } from './roads';

export type Trouble = 'thief' | 'hearer' | 'fight';
export interface Laws { thief: number; hearer: number; fight: number } // the chosen rule (index into LAWS[t])

export const LAWS: Record<Trouble, { name: string; icon: string; rules: { name: string; harsh: number; fair?: Path }[] }> = {
  thief: { name: 'A thief', icon: '🥫', rules: [{ name: 'Warned', harsh: 0 }, { name: 'Put to labour', harsh: 1, fair: 'iron' }, { name: 'Sent away', harsh: 1 }, { name: 'Killed', harsh: 2, fair: 'iron' }] },
  hearer: { name: 'Someone who hears the Hum', icon: '🎧', rules: [{ name: 'Kept and watched', harsh: 0 }, { name: 'Handed to Mercy Ward', harsh: 0, fair: 'mercy' }, { name: 'Sent away', harsh: 1 }, { name: 'Burned', harsh: 2, fair: 'faith' }] },
  fight: { name: 'A fight between your people', icon: '👊', rules: [{ name: 'Left alone', harsh: 0 }, { name: 'Settled by the leader', harsh: 0 }, { name: 'Settled in a fight', harsh: 1, fair: 'iron' }] },
};

export const LAW = {
  THIEF: 0.04, // a day, someone low steals
  FIGHT: 0.035, // a day, two low people come to blows
  CLASH: -6, // morale, a harsh law carried out under Mercy, or one nobody believes in
  SPY_HARSH: 0.6, // spies planted, with harsh laws
  WALK_KIND: 1.15, // walk-ins, with kind laws
  RITUAL_DAYS: 7,
};

export const lawsOf = (s: GameState) => (s.laws ??= { thief: 0, hearer: 0, fight: 1 });
const harshness = (s: GameState) => (Object.keys(LAWS) as Trouble[]).reduce((n, t) => n + LAWS[t].rules[lawsOf(s)[t]].harsh, 0);
export const lawSpies = (s: GameState) => (harshness(s) >= 3 ? LAW.SPY_HARSH : 1);
export const lawWalkIns = (s: GameState) => (harshness(s) === 0 ? LAW.WALK_KIND : 1);

/** Carrying out a law: fair by your Creed costs nothing, harsh under Mercy hurts. */
function carried(s: GameState, t: Trouble): void {
  const r = LAWS[t].rules[lawsOf(s)[t]];
  if (!r.harsh) return;
  if (r.fair && holds(s, r.fair) && !holds(s, 'mercy')) return;
  moraleAll(s, LAW.CLASH * r.harsh * (holds(s, 'mercy') ? 1.5 : 1));
}

function gone(s: GameState, v: Survivor): void {
  s.survivors = s.survivors.filter((x) => x !== v);
  for (const b of s.buildings) b.workers = b.workers.filter((w) => w !== v.id);
}

/** Someone just started hearing the Hum (hum.ts): the law says what happens. */
export function lawOnHearer(s: GameState, v: Survivor, log: Log): void {
  const rule = lawsOf(s).hearer;
  if (rule === 0 || v.id === s.leader) return;
  if (rule === 1) {
    const m = s.factions.mercy;
    if (m.gone || !m.met || moodOf(m.score) === 'Hostile') return; // nobody to hand them to: kept
    gone(s, v);
    m.people++;
    moodChange(s, 'mercy', 4, null, false);
    log(`🎧 By your law, ${v.name} was walked to Mercy Ward's gate. "Ward 3 will look after them."`);
  } else if (rule === 2) {
    gone(s, v);
    log(`🎧 By your law, ${v.name} was given a pack and sent out of the gate. They didn't argue.`);
  } else {
    gone(s, v);
    bury(s, v.name, 'burned at dusk, by your law');
    log(`🔥 By your law, ${v.name} was burned at dusk. The fire carried the smell over the whole yard.`);
    darkAct(s, 'burn', log, `They burned ${v.name}, who heard the Hum`);
    return;
  }
  carried(s, 'hearer');
}

/** Once a day: trouble inside the walls, and the law. */
export function lawsDay(s: GameState, log: Log): void {
  const home = s.survivors.filter((v) => !v.away && v.id !== s.leader && !v.hired);
  const low = home.filter((v) => v.morale < W.LOW).sort((a, b) => a.morale - b.morale);
  const law = lawsOf(s);
  if (low.length && Math.random() < LAW.THIEF * (holds(s, 'mercy', 2) ? 0.5 : 1)) {
    const v = low[0];
    const took = Math.min(8, Math.floor(s.res.food * 0.05));
    if (took >= 2) {
      const rule = LAWS.thief.rules[law.thief].name.toLowerCase();
      if (law.thief === 0) {
        v.morale = Math.min(100, v.morale + 5);
        log(`🥫 ${v.name} was caught with ${took} food under their bunk. They were warned, and they put it back.`);
      } else if (law.thief === 1) {
        v.morale = Math.max(0, v.morale - 8);
        log(`🥫 ${v.name} was caught stealing food, and ${rule}: digging latrines for a week.`);
      } else if (law.thief === 2) {
        gone(s, v);
        log(`🥫 ${v.name} was caught stealing food, and ${rule}. The gate closed behind them.`);
      } else {
        gone(s, v);
        bury(s, v.name, 'killed for stealing food, by your law');
        deed(s, `They killed one of their own for stealing food.`, -4, 5);
        log(`🥫 ${v.name} was caught stealing food, and killed for it, by your law. Everyone was made to watch.`);
      }
      carried(s, 'thief');
    }
  }
  if (low.length >= 2 && Math.random() < LAW.FIGHT) {
    const [a, b] = low;
    if (law.fight === 0) {
      a.morale = Math.max(0, a.morale - 4);
      b.morale = Math.max(0, b.morale - 4);
      log(`👊 ${a.name} and ${b.name} came to blows over nothing. Nobody stepped in. It's still not over.`);
    } else if (law.fight === 1 && s.leader) {
      a.morale = Math.min(100, a.morale + 4);
      b.morale = Math.min(100, b.morale + 4);
      log(`👊 ${a.name} and ${b.name} came to blows. Your leader sat them down until it was settled.`);
    } else {
      const loser = Math.random() < 0.5 ? a : b;
      loser.injury += 2;
      a.morale = Math.min(100, a.morale + 6);
      b.morale = Math.min(100, b.morale + 6);
      log(`👊 ${a.name} and ${b.name} settled it in a ring of everyone else. ${loser.name} lost, and shook on it.`);
      carried(s, 'fight');
    }
  }
}

export function setLaw(s: GameState, t: Trouble, rule: number): void {
  if (LAWS[t].rules[rule]) lawsOf(s)[t] = rule;
}

// ---------- Rituals ----------

export const RITUALS: Record<Path, { name: string; text: string; lift: number }> = {
  faith: { name: 'A burning', text: '10 🪵. Loud and bright: the Hollows see it too.', lift: 12 },
  iron: { name: 'A fight night', text: 'Someone gets hurt.', lift: 10 },
  coin: { name: 'A market day', text: 'A trader comes by your gate.', lift: 6 },
  hunger: { name: 'A feast', text: '2 🥫 each, of whatever there is.', lift: 12 },
  mercy: { name: 'A shared meal', text: '1 🥫 each, open to strangers.', lift: 8 },
};

export function canRitual(s: GameState, p: Path): boolean {
  if (!holds(s, p) || dayOf(s) - (s.ritualDay ?? -99) < LAW.RITUAL_DAYS) return false;
  if (p === 'faith') return s.res.wood >= 10;
  if (p === 'hunger') return s.res.food >= s.survivors.length * 2;
  if (p === 'mercy') return s.res.food >= s.survivors.length;
  return true;
}

export function ritual(s: GameState, p: Path, log: Log): void {
  if (!canRitual(s, p)) return;
  s.ritualDay = dayOf(s);
  const torn = p !== 'mercy' && holds(s, 'mercy');
  const lift = RITUALS[p].lift * (torn ? 0.5 : 1);
  moraleAll(s, lift);
  if (p === 'faith') {
    s.res.wood -= 10;
    s.wild += 4; // the light draws them in from the streets
    log(`🔥 The pyre went up at dusk: Hollow bodies, old clothes, and everyone's sins said out loud. Your people stood close to the heat. Out in the streets, things turned towards the light.`);
  } else if (p === 'iron') {
    const here = s.survivors.filter((x) => !x.away);
    const v = here[Math.floor(Math.random() * here.length)];
    if (v) v.injury += 2;
    log(`🪨 A fight night inside the walls. ${v ? `${v.name} went down in the third bout and got up grinning.` : ''} Everyone shouted themselves hoarse.`);
  } else if (p === 'coin') {
    travellerArrives(s, 'trader');
    log(`⚖ A market day at your gate: tables out, prices chalked on boards. A trader with a handcart came up the road to see what's what.`);
  } else if (p === 'hunger') {
    s.res.food -= s.survivors.length * 2;
    log(`🦴 A feast. Nobody asked what was in the pot, and everyone ate until they couldn't.`);
  } else {
    s.res.food -= s.survivors.length;
    deed(s, 'They share their table with anyone who comes.', 2);
    log(`🤲 A shared meal in the yard, with the gate open. A few faces nobody knew sat down too, and were fed.`);
  }
}

/** In Contacts: the rule board and the rituals. */
export function lawsHtml(s: GameState): string {
  const law = lawsOf(s);
  const board = (Object.keys(LAWS) as Trouble[]).map((t) => `<p>${LAWS[t].icon} <b>${LAWS[t].name}</b>: <span class="row wrap" style="display:inline-flex">${LAWS[t].rules.map((r, i) => `<button class="btn tiny${law[t] === i ? ' primary' : ''}" data-action="law" data-trouble="${t}" data-rule="${i}">${r.name}</button>`).join('')}</span></p>`).join('');
  const held = PATH_IDS.filter((p) => holds(s, p));
  const rituals = held.length
    ? `<div class="row wrap">${held.map((p) => `<button class="btn" data-action="ritual" data-path="${p}" ${canRitual(s, p) ? '' : 'disabled'} title="${RITUALS[p].text}">${PATHS[p].icon} ${RITUALS[p].name}</button>`).join('')}</div><p class="hint">A ritual lifts everyone who believes, once a week. ${held.map((p) => `${RITUALS[p].name}: ${RITUALS[p].text}`).join(' ')}</p>`
    : '';
  return `<h3>Your laws</h3>${board}<p class="hint">${harshness(s) >= 3 ? 'Harsh laws: spies think twice about coming here.' : harshness(s) === 0 ? 'Kind laws: word gets round, and more people come to your gate.' : 'Laws your Creed holds as fair cost nothing; harsh ones under Mercy hurt.'}</p>${rituals}`;
}

/** The Creed on the map: a mark beside your base, so strangers can tell what kind of place it is. */
export function drawCreedMark(ctx: CanvasRenderingContext2D, s: GameState, at: (x: number, y: number) => { x: number; y: number }, k: number, time: number): void {
  const p = mainPath(s);
  if (!p) return;
  const b = SITE_POS[s.site];
  const q = at(b.x, b.y);
  const x = q.x - 9 * k, y = q.y + 2 * k;
  ctx.fillStyle = '#0c0b09';
  if (p === 'faith') {
    // a pyre: stacked logs and a flicker
    ctx.fillRect(x - 3 * k, y - k, 6 * k, 2 * k);
    ctx.fillStyle = `rgba(255,${150 + Math.floor(60 * Math.sin(time * 9))},60,0.9)`;
    ctx.fillRect(x - k, y - 4 * k, 2 * k, 3 * k);
  } else if (p === 'iron') {
    // a fighting ring: a square of posts
    ctx.strokeStyle = '#6a6a6a';
    ctx.lineWidth = Math.max(1, k * 0.6);
    ctx.strokeRect(x - 3 * k, y - 3 * k, 6 * k, 4 * k);
  } else if (p === 'coin') {
    // market stalls with awnings
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i ? '#a07a3a' : '#8a5a3a';
      ctx.fillRect(x - 4 * k + i * 4.5 * k, y - 3 * k, 3.5 * k, 1.5 * k);
      ctx.fillStyle = '#3a3026';
      ctx.fillRect(x - 4 * k + i * 4.5 * k, y - 1.5 * k, 3.5 * k, 2 * k);
    }
  } else if (p === 'hunger') {
    // smoking racks
    ctx.fillStyle = '#4a3a2a';
    ctx.fillRect(x - 3 * k, y - 3 * k, 6 * k, k);
    ctx.fillRect(x - 3 * k, y - 3 * k, k, 4 * k);
    ctx.fillRect(x + 2 * k, y - 3 * k, k, 4 * k);
    ctx.fillStyle = 'rgba(160,150,140,0.5)';
    ctx.fillRect(x - k, y - 6 * k - (Math.floor(time * 2) % 2) * k, 2 * k, 2 * k);
  } else {
    // a healer's tent with a pale cross
    ctx.fillStyle = '#d8d0c0';
    ctx.beginPath();
    ctx.moveTo(x - 4 * k, y + k);
    ctx.lineTo(x, y - 4 * k);
    ctx.lineTo(x + 4 * k, y + k);
    ctx.fill();
    ctx.fillStyle = '#a04040';
    ctx.fillRect(x - 0.5 * k, y - 2 * k, k, 2.5 * k);
    ctx.fillRect(x - 1.25 * k, y - 1.25 * k, 2.5 * k, k);
  }
}
