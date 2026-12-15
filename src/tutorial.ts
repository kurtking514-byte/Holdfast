// The first-days guide: one goal at a time in a small card near the top, the button it wants
// glowing. Each goal checks itself off as soon as you've done it; the ✕ skips the rest.

import { GameState } from './state';

export interface TutorialView {
  onMap: boolean;
  fighting: boolean;
}

interface Goal {
  text: string;
  nudge?: string[]; // the buttons to make glow, as CSS selectors
  done: (s: GameState, v: TutorialView) => boolean;
  /** Only shown in a fight, or only outside one. */
  where?: 'fight' | 'base';
}

const has = (s: GameState, type: string, built = false) => s.buildings.some((b) => b.type === type && (!built || b.built));

const GOALS: Goal[] = [
  {
    text: 'Food first. Tap <b>🔨 Build</b>, pick a <b>Farm</b>, tap the ground, then <b>Build here</b>. Your idle people build it.',
    nudge: ['[data-action="open-build"]', '[data-action="pick"][data-type="farm"]', '[data-action="place-ok"]:not([disabled])'],
    done: (s) => has(s, 'farm'),
    where: 'base',
  },
  {
    text: 'When the Farm is finished, tap it and <b>Add worker</b>. Farmers grow 50% more. Each person eats 6 food a day.',
    nudge: ['[data-action="add-worker"]:not([disabled])'],
    done: (s) => s.buildings.some((b) => b.type === 'farm' && b.built && b.workers.length > 0),
    where: 'base',
  },
  {
    text: 'Building takes materials. Tap a pile of <b>rubble</b> and <b>⛏ Clear rubble</b>: idle people pick it apart for materials. Some buildings need <b>wood</b> too: tap a tree and <b>🪓 Cut it down</b>.',
    nudge: ['[data-action="clear"]'],
    done: (s) => s.debris.some((d) => d.marked) || s.res.materials >= 60,
    where: 'base',
  },
  {
    text: 'Build a <b>Radio Tower</b> and put someone on it. It finds new survivors, if you have beds. A <b>Shelter</b> adds beds.',
    nudge: ['[data-action="open-build"]', '[data-action="pick"][data-type="radio"]', '[data-action="place-ok"]:not([disabled])'],
    done: (s) => has(s, 'radio'),
    where: 'base',
  },
  {
    text: 'The town is out there. Tap <b>🗺 Map</b>.',
    nudge: ['[data-action="open-map"]'],
    done: (_s, v) => v.onMap,
    where: 'base',
  },
  {
    text: 'Tap a zone close to home and <b>Scout</b> it. One person sneaks over, counts the undead and comes back. No fight.',
    nudge: ['[data-action="scout"]:not([disabled])', '[data-action="set-out"]:not([disabled])'],
    done: (s) => s.trip?.kind === 'scout' || s.errand?.kind === 'scout' || Object.values(s.city).some((r) => r.scouted && !r.holder && !r.claimed),
    where: 'base',
  },
  {
    text: 'Pick a scouted zone with few undead and <b>Send a squad</b>: up to 4 people. They take a little ammo and materials. The base keeps working while they travel.',
    nudge: ['[data-action="send-squad"]:not([disabled])', '[data-action="set-out"]:not([disabled])'],
    done: (s, v) => s.trip?.kind === 'squad' || v.fighting,
    where: 'base',
  },
  {
    text: "Tap a survivor (or <b>All</b>), then tap the ground to move. Tap a Hollow to attack, a crate to search it. <b>Quiet</b> keeps it to knives. When you're done, walk back to where you came in and tap <b>Leave</b>.",
    nudge: ['[data-action="sel-all"]', '[data-action="leave"]:not([disabled])'],
    done: (_s, v) => !v.fighting,
    where: 'fight',
  },
  {
    text: 'Kill every Hollow in a zone, then tap it on the map and <b>Claim</b> it. A claimed zone sends supplies home every day.',
    nudge: ['[data-action="open-map"]', '[data-action="claim"]:not([disabled])'],
    done: (s) => Object.values(s.city).some((r) => r.claimed),
    where: 'base',
  },
];

export const TUTORIAL_DONE = -1;

/** The goal to show right now, or null (none left, skipped, or not the right screen for it). */
export function tutorialGoal(s: GameState, v: TutorialView): Goal | null {
  const g = s.tutorial >= 0 ? GOALS[s.tutorial] : undefined;
  if (!g) return null;
  if (g.where === 'fight' && !v.fighting) return null;
  if (g.where === 'base' && v.fighting) return null;
  return g;
}

/** Checks off every goal that's done, in order. Says something when the last one goes. */
export function advanceTutorial(s: GameState, v: TutorialView, log: (m: string) => void): void {
  while (s.tutorial >= 0 && s.tutorial < GOALS.length) {
    const g = GOALS[s.tutorial];
    // The fight goal can only be met by having been in a fight
    if (g.where === 'fight' && !v.fighting && !s.tutorialFought) return;
    if (!g.done(s, v)) return;
    s.tutorial++;
  }
  if (s.tutorial >= GOALS.length) {
    s.tutorial = TUTORIAL_DONE;
    log('That covers the basics. The rest you learn by holding on. Good luck.');
  }
}

export function tutorialHtml(g: Goal, n: number): string {
  return `<div class="guide-step">${n + 1}/${GOALS.length}</div><div class="guide-text">${g.text}</div><button class="guide-x" data-action="skip-tutorial" aria-label="Skip the tutorial">✕</button>`;
}
