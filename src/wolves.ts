// Lone wolves and unique wanderers (section 14.13, step 21c). A few special people belong to
// nobody. Each turns up once a game, with a story, a skill or a secret. Some are wanted by a
// faction: take them in and that faction may find out; hand them over and they're grateful.
// The Watcher doesn't come to you: he sits on a water tower over a market road and shoots anyone
// who comes close. The Ash Woman burns camps while the Kindled are around.

import type { GameState, Survivor } from './state';
import { makeSurvivor, totalBeds } from './state';
import type { SkillId } from './data';
import type { TraitId } from './traits';
import { FACTIONS, type FactionId, type Log, MARKET_ROADS, moodChange, newsOf } from './factions';
import { cityZone, the } from './city';
import { dayOf } from './weather';
import { deed } from './reputation';
import { W, moraleAll } from './wellbeing';
import { bury } from './history';
import { keyPeople } from './leaders';

export type WolfId = 'lou' | 'hale' | 'pike' | 'sleepdoc' | 'voice' | 'kid' | 'fighter';

interface WolfDef {
  name: string;
  title: string;
  skill: SkillId;
  trait: TraitId;
  wanted?: FactionId; // who wants them
  from: number; // the earliest day
  text: string;
  can?: (s: GameState) => boolean;
}

export const WOLVES: Record<WolfId, WolfDef> = {
  lou: {
    name: 'Lucky Lou Ferris', title: '🎲 A gambler at the gate', skill: 'scout', trait: 'lucky', wanted: 'tollmen', from: 10,
    text: 'A thin man in a good coat, grinning like it\'s all a joke. "Lou Ferris. Lucky Lou. You may have heard the Tollmen want a word with me. I may have had a hand in how a few fights in the Pit came out, and I may have left with the pot. I\'m quiet, I\'m quick, and I\'m very good at not being found."',
  },
  hale: {
    name: '"Doc" Hale', title: '💉 An orderly at the gate', skill: 'medic', trait: 'quiet', wanted: 'mercy', from: 14,
    text: 'A soft-spoken man in a stained orderly\'s smock. "I worked Ward 3. I can set a bone and stitch a wound as well as any doctor." Later you hear why Mercy Ward want him: the patients who heard the Hum, the ones he called hopeless, died in their sleep on his shifts. He calls it mercy.',
  },
  pike: {
    name: 'Corporal Ansel Pike', title: '🪖 A deserter at the gate', skill: 'shooter', trait: 'brave', wanted: 'guard', from: 1,
    can: (s) => !!s.guardCame && !s.factions.guard.gone,
    text: 'A young corporal, his rifle\'s serial filed off. "Lieutenant Kell will want me back. I carried the orders off the helicopter, the ones from the north, and I read them. I know why they closed the road. I know what the officers flew up to. Let me in and I\'ll tell you. Or hand me back. I won\'t blame you."',
  },
  sleepdoc: {
    name: 'Dr. Ilse Marten', title: '🛏 A doctor at the gate', skill: 'medic', trait: 'nightowl', from: 6,
    text: 'A tall woman with a clinic badge still on her coat. "I ran the sleep clinic. The first ones who heard it were my patients: insomniacs, all of them. The night before it started, every one of them slept. The first good night\'s sleep in years. Then they woke up and they could hear it." She can\'t make it stop. She knows how to make it slower.',
  },
  voice: {
    name: 'Wren Adair', title: '📻 A voice you know', skill: 'scout', trait: 'quiet', from: 30,
    text: 'You know her voice before she says her name: it\'s the one on the radio. "North Light is open. Come north." She laughs, not happily. "I read what came down the wire. A script, every morning, from somewhere north. I never saw who sent it. Then the words started changing on their own, a little each day, and I ran." She doesn\'t know if North Light is real. She knows she didn\'t write it.',
  },
  kid: {
    name: 'Pip', title: '🎧 A kid at the gate', skill: 'scout', trait: 'quick', from: 8,
    text: 'A kid of about ten with a dog-eared comic, alone. "I hear it. The humming. Everyone\'s scared of it but it\'s not scary. It\'s just... far away. Like someone singing in another house." Pip has heard it for weeks and is still themself. Whoever hears it hears what the Hollows hear.',
  },
  fighter: {
    name: 'Big Marta Kowal', title: '🪨 A fighter on the road', skill: 'shooter', trait: 'tough', from: 18,
    text: 'The Pit\'s most famous fighter, walking between fight nights with a bedroll and a bad knee. She looks over your fence, your people, your guns. "I\'ve fought for the Tollmen\'s cans long enough. I\'d fight for somewhere worth keeping. Is this it?"',
  },
};

export const WOLF = {
  CHANCE: 0.06, // a day, from day 6: one of them turns up
  FOUND_OUT: 0.04, // a day: whoever wants someone you took in finds out
  WATCHER: 0.7, // games with the Watcher on a water tower
  ASH: 0.04, // a day: the Ash Woman burns somebody's stores
};

export interface Wolves {
  met: WolfId[];
  watcher?: { zone: string; gone?: boolean };
  ash?: boolean; // the Ash Woman is caught or dead
  taken?: WolfId[]; // handed over, caught or dead: nobody's to hunt any more
}

export function wolves(s: GameState): Wolves {
  if (!s.wolves) {
    s.wolves = { met: [] };
    if (Math.random() < WOLF.WATCHER) {
      const roads = MARKET_ROADS.filter((z) => s.city[z] && !s.city[z].claimed);
      if (roads.length) s.wolves.watcher = { zone: roads[Math.floor(Math.random() * roads.length)] };
    }
  }
  return s.wolves;
}

/** One of them at your gate. */
function arrive(s: GameState, id: WolfId, log: Log): void {
  const d = WOLVES[id];
  const v = makeSurvivor(s, d.skill);
  v.name = d.name;
  v.trait = d.trait;
  if (id === 'kid') { v.hum = 0; v.humCalm = true; }
  wolves(s).met.push(id);
  s.stranger = { v, how: 'came up the road', wolf: id };
  log(`🚶 ${d.title.replace(/^\S+\s/, '')}: ${d.name}.`);
}

/** Once a day: a wanderer may come; people who want someone you took in may find out. */
export function wolvesDay(s: GameState, log: Log): void {
  const w = wolves(s);
  const day = dayOf(s);
  if (!s.stranger && !s.event && day >= 6 && Math.random() < WOLF.CHANCE) {
    const can = (Object.keys(WOLVES) as WolfId[]).filter((id) => !w.met.includes(id) && day >= WOLVES[id].from && (WOLVES[id].can?.(s) ?? true));
    if (can.length) arrive(s, can[Math.floor(Math.random() * can.length)], log);
  }
  for (const v of s.survivors) {
    if (!v.wanted || v.wantedKnown || s.factions[v.wanted].gone) continue;
    if (Math.random() < WOLF.FOUND_OUT) {
      v.wantedKnown = true;
      moodChange(s, v.wanted, -20, null, false);
      newsOf(s, `${FACTIONS[v.wanted].name} know ${v.name} is with you. They want them, and they won't forget you have them.`, log, v.wanted);
    }
  }
  // The Ash Woman burns camps while the Kindled are around and she isn't leading them
  const k = s.factions.kindled;
  if (!w.ash && k && !k.gone && keyPeople(s).kindled.name !== 'the Ash Woman' && Math.random() < WOLF.ASH) {
    const targets = (['choir', 'mercy'] as FactionId[]).filter((f) => !s.factions[f].gone);
    const t = targets[Math.floor(Math.random() * targets.length)];
    if (t) {
      const burned = Math.floor(s.factions[t].stock.food * 0.15);
      s.factions[t].stock.food -= burned;
      newsOf(s, `A fire in the night at ${the(cityZone(FACTIONS[t].home)?.name ?? 'their place')}: ${burned} food of ${FACTIONS[t].name}'s burned. Someone saw a woman with ash on her face walking away from it.`, log, t);
    }
  }
}

/** What you can do with the one at your gate. */
export function wolfChoices(s: GameState, id: WolfId): { label: string; hint: string; ok: boolean }[] {
  const d = WOLVES[id];
  const bed = totalBeds(s) > s.survivors.length;
  const out = [{ label: `Take ${id === 'kid' ? 'them' : d.name.split(' ')[0].replace(/"/g, '')} in`, hint: `${bed ? '' : 'No free bed: they\'d sleep on the floor. '}${d.wanted ? `${FACTIONS[d.wanted].name} want them, and may find out they're with you.` : 'They\'d stay.'}`, ok: true }];
  if (d.wanted && !s.factions[d.wanted].gone) out.push({ label: `Hand them to ${FACTIONS[d.wanted].name}`, hint: `${FACTIONS[d.wanted].name} would be grateful.`, ok: true });
  if (id === 'hale' && s.factions.kindled && !s.factions.kindled.gone && s.factions.kindled.met) out.push({ label: 'Send him to the Kindled', hint: 'The Kindled would hide him. Mercy Ward would hate you for it.', ok: true });
  if (id === 'kid' && !s.factions.choir.gone && s.factions.choir.met) out.push({ label: 'Take them to the Choir', hint: 'The Choir would look after a child who hears it, gently.', ok: true });
  out.push({ label: 'Send them on', hint: 'They\'ll walk on down the road.', ok: true });
  return out;
}

export function answerWolf(s: GameState, choice: number, log: Log): void {
  const st = s.stranger;
  if (!st?.wolf) return;
  const id = st.wolf;
  const d = WOLVES[id];
  const label = wolfChoices(s, id)[choice]?.label ?? '';
  s.stranger = null;
  const v = st.v;
  if (label.startsWith('Take') && !label.includes('Choir')) {
    if (d.wanted) v.wanted = d.wanted;
    s.survivors.push(v);
    moraleAll(s, W.JOINED);
    if (id === 'pike') {
      s.northWay = true;
      if (!s.notes.includes('guard-truth')) s.notes.push('guard-truth');
      keyPeople(s).guard.heir = 'Sergeant Ilka Moss';
      log('🪖 Pike talks until the fire burns down. The orders are in your Journal, and he knows a way north the patrols don\'t watch.');
    } else if (id === 'sleepdoc') {
      const h = s.survivors.find((x) => x.hum !== undefined && !x.humSlow && !x.humCalm);
      if (h) h.humSlow = true;
      log(`🛏 Dr. Marten is in.${h ? ` She sits up all night with ${h.name}, and in the morning their eyes are clearer: the Hum is slower with them now.` : ' If anyone here ever hears the Hum, she can slow it.'}`);
    } else if (id === 'voice') {
      s.rumours.push({ day: dayOf(s), text: 'Wren Adair read the North Light broadcast: a script that came down the wire from the north each morning. She never saw who sent it, and near the end the words were changing on their own.' });
      log('📻 Wren is in. What she told you is in the Journal.');
    } else log(`🚶 ${d.name} is in.`);
    deed(s, `You took in ${d.name}.`, id === 'hale' ? -2 : 2);
  } else if (label.startsWith('Hand')) {
    const f = d.wanted!;
    (wolves(s).taken ??= []).push(id);
    moodChange(s, f, id === 'pike' ? 20 : 15, null, false);
    const reward = id === 'pike' ? 'ammo' : id === 'lou' ? 'ammo' : 'food';
    s.res[reward] += 20;
    log(`${FACTIONS[f].icon} You walked ${d.name} over to ${FACTIONS[f].name}. They paid 20 ${reward} and didn't say what happens next.`);
    if (id === 'hale') deed(s, 'You handed "Doc" Hale over to Mercy Ward.', 3);
  } else if (label.startsWith('Send him to the Kindled')) {
    moodChange(s, 'kindled', 10, null, false);
    moodChange(s, 'mercy', -10, null, false);
    log('🔥 The Kindled took "Doc" Hale in like a saint. Mercy Ward heard about it by nightfall.');
  } else if (label.includes('Choir')) {
    moodChange(s, 'choir', 10, null, false);
    s.factions.choir.people++;
    log('🕯 The Choir took Pip in. They sing with the kid every evening; the kid hums along.');
  } else {
    log(`🚶 ${d.name} walked on down the road.`);
    if (id === 'kid') deed(s, 'You sent a child away from your gate alone.', -5);
  }
}

// ---------- The Watcher ----------

/** A squad or scout goes to the Watcher's zone: he shoots one of them. */
export function watcherShoots(s: GameState, zone: string, people: Survivor[], log: Log): void {
  const w = wolves(s).watcher;
  if (!w || w.gone || w.zone !== zone || !people.length) return;
  const v = people[Math.floor(Math.random() * people.length)];
  v.injury += 6;
  log(`🎯 A shot from the water tower over ${the(cityZone(zone)!.name)}. ${v.name} went down hurt, and the rest dragged them out of sight. The Watcher.`);
}

export function watcherText(s: GameState, zone: string): string {
  const w = wolves(s).watcher;
  if (!w || w.gone || w.zone !== zone) return '';
  return '<p class="bad">🎯 <b>The Watcher</b> sits on the water tower over the road here and shoots anyone who comes close. The market road is closed while he\'s up there, and the Ledger want him gone.</p>'
    + `<div class="row"><button class="btn" data-action="watcher" data-how="talk">Talk him down</button><button class="btn" data-action="watcher" data-how="shoot" ${s.survivors.some((v) => !v.away && v.skill === 'shooter' && v.injury < 3) ? '' : 'disabled'}>🎯 Shoot him off it</button></div>`;
}

export function watcherBlocks(s: GameState): boolean {
  const w = s.wolves?.watcher;
  return !!w && !w.gone;
}

export function dealWithWatcher(s: GameState, how: 'talk' | 'shoot', log: Log): void {
  const w = wolves(s).watcher;
  if (!w || w.gone) return;
  const home = s.survivors.filter((v) => !v.away && v.injury < 3 && !v.hired);
  const v = how === 'shoot' ? home.find((x) => x.skill === 'shooter') : (home.find((x) => x.trait === 'brave' || x.trait === 'leader') ?? home[0]);
  if (!v) return;
  const ok = Math.random() < (how === 'shoot' ? 0.55 : 0.45);
  if (!ok) {
    if (how === 'shoot' && Math.random() < 0.35) {
      s.survivors = s.survivors.filter((x) => x !== v);
      for (const b of s.buildings) b.workers = b.workers.filter((x) => x !== v.id);
      bury(s, v.name, 'killed by a lone wolf');
      moraleAll(s, W.FRIEND_FELL);
      log(`🎯 ${v.name} went up the road with a rifle and the Watcher shot first. They're dead.`);
    } else {
      v.injury += 5;
      log(`🎯 ${v.name} ${how === 'talk' ? 'called up to the tower and got a bullet past their ear, then one in the leg' : 'traded shots with the tower and came home bleeding'}. The Watcher is still up there.`);
    }
    return;
  }
  w.gone = true;
  moodChange(s, 'ledger', 12, null, false);
  if (how === 'shoot') {
    s.res.food += 20;
    log(`🎯 ${v.name} put a round through the Watcher from the rooftop across the road. Up on the tower they found a girl, chained, who had turned long ago. The Ledger paid 20 food: the market road is open.`);
    deed(s, 'Your people shot the Watcher off the water tower.', 0, 4);
  } else {
    const m = makeSurvivor(s, 'shooter');
    m.name = 'Abner Voight';
    m.trait = 'quiet';
    const room = totalBeds(s) > s.survivors.length;
    if (room) s.survivors.push(m);
    log(`🤝 ${v.name} stood under the tower with empty hands and talked for an hour. Abner Voight came down at last. His daughter turned in the first week; he kept her chained up there, and couldn't let her go, or anyone near her. He let your people put her to rest.${room ? ' He asked to come back with them, and you had a bed.' : ' He walked off north alone.'} The market road is open.`);
    deed(s, 'You talked the Watcher down from the water tower.', 4, 4);
  }
}
