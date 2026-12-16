// First-time explanations: the first time something new turns up (another group, a horde, a
// prisoner, a price on a head...), the card near the top says in a line or two what it is and
// where to find it. One at a time, after the first-days guide, gone with "Got it".

import { FACTION_IDS } from './factions';
import { ready } from './creed';
import { PATH_IDS } from './dark';
import { isSick } from './sickness';
import { GameState } from './state';

interface Tip {
  id: string;
  icon: string;
  title: string;
  text: string;
  seen: (s: GameState) => boolean;
}

const TIPS: Tip[] = [
  {
    id: 'faction', icon: '👥', title: 'Other groups',
    text: 'Other survivors hold parts of town, with their own wants. How they feel about you goes up with trade and help, and down with raids and refusals. See them all under 👥 Contacts on the map.',
    seen: (s) => FACTION_IDS.some((id) => s.factions[id].met),
  },
  {
    id: 'horde', icon: '🧟', title: 'Hordes',
    text: 'Big packs of Hollows drift across the map. They don\'t know where you are: noise, fires and light draw them. 🤫 Go quiet (no fires, no trips) to let one pass, and keep wood in store so the fence can be boarded up if it comes.',
    seen: (s) => s.hordes.some((h) => h.seen),
  },
  {
    id: 'attack', icon: '🌙', title: 'Night attacks',
    text: 'Hollows come for the fence in the dark. They get in where it\'s weak: idle people board up the gaps if there\'s wood. When they come, take command yourself, or let your people hold it.',
    seen: (s) => !!s.attack,
  },
  {
    id: 'prisoner', icon: '⛓', title: 'Prisoners',
    text: 'Someone is tied up at your base. They need a bed and food, and they\'ll try to escape. Question them, trade them back, put them to work or let them go, under 👥 Contacts. Every choice changes how people see you.',
    seen: (s) => !!s.prisoners?.length,
  },
  {
    id: 'held', icon: '⛓', title: 'One of yours is held',
    text: 'A group has one of your people in a cell. Pay for them, or send a squad to break them out, under 👥 Contacts.',
    seen: (s) => !!s.heldBy?.length,
  },
  {
    id: 'bounty', icon: '🎯', title: 'Bounties',
    text: 'Anyone can put a price on anyone\'s head. Alive pays more than dead, other hunters go after the same target, and targets hear about it. The board is under 👥 Contacts.',
    seen: (s) => !!s.bounties?.length,
  },
  {
    id: 'spy', icon: '🕵', title: 'Spies',
    text: 'Spies go both ways: yours can live with a group and report by radio, and theirs can join you as a newcomer. A night watch or a manned Watchtower can catch them.',
    seen: (s) => !!s.spyCase || !!s.spies?.length,
  },
  {
    id: 'creed', icon: '📜', title: 'Your Creed',
    text: 'What your people keep doing becomes what they believe. Once a belief is held, the things it makes normal stop hurting morale, and the groups who believe the same like you better. Decide under 👥 Contacts.',
    seen: (s) => PATH_IDS.some((p) => ready(s, p)),
  },
  {
    id: 'sick', icon: '🤒', title: 'Sickness',
    text: 'A fever spreads between people who live close. A Clinic, medics and a sick tent (under 👥 Contacts) keep it down. Thirst, cold nights and too few beds start it.',
    seen: (s) => s.survivors.some(isSick),
  },
  {
    id: 'power', icon: '⚡', title: 'Power',
    text: 'The Generator lights the base so everyone works at full speed at night. It burns fuel, which trips bring home from cars and tanks, and its noise and light carry far: the Hollows notice.',
    seen: (s) => s.buildings.some((b) => b.type === 'generator' && b.built),
  },
  {
    id: 'outpost', icon: '🏕', title: 'Outposts',
    text: 'People posted at a place you hold watch it, warn of hordes and give trips somewhere to rest. But they\'re on their own out there.',
    seen: (s) => Object.keys(s.outposts ?? {}).length > 0,
  },
  {
    id: 'debt', icon: '⚖', title: 'Debts',
    text: 'The Ledger keep a book, and they collect. Pay before the day it\'s due, or their collectors come to the gate and take it from your stores.',
    seen: (s) => !!s.debts?.length,
  },
];

/** The first thing new you haven't been told about, or null. */
export function tipNow(s: GameState): Tip | null {
  // A game saved before these existed: what's already happened needs no telling
  if (!s.explained) s.explained = TIPS.filter((t) => t.seen(s)).map((t) => t.id);
  return TIPS.find((t) => !s.explained!.includes(t.id) && t.seen(s)) ?? null;
}

export function tipHtml(t: Tip): string {
  return `<div class="guide-step">${t.icon}</div><div class="guide-text"><b>${t.title}.</b> ${t.text}</div><button class="btn small" data-action="tip-ok" data-tip="${t.id}">Got it</button>`;
}
