// Goals after the first-days guide: a small card near the top with what matters most right now,
// and a page with up to three. Trouble at the base comes first; then the next step on the road
// to an ending that's closest. Nothing is checked off or rewarded: it's advice, the way someone
// at the base would put it, and it changes as things change.

import { BUILDINGS } from './data';
import { bars, ENDS, humSilenced, knowLine, knowSource, northSteps, wayNorth } from './endings';
import { PATCH_WOOD, needsPatch } from './siege';
import { netRates } from './sim';
import { GameState, totalBeds } from './state';
import { TUTORIAL_DONE } from './tutorial';

export interface Goal {
  icon: string;
  text: string; // what to do
  why: string; // why it matters now
  urgent?: boolean;
}

const built = (s: GameState, type: string) => s.buildings.some((b) => b.type === type && b.built);
const staffed = (s: GameState, type: string) => s.buildings.some((b) => b.type === type && b.built && b.workers.length > 0);
const planned = (s: GameState, type: string) => s.buildings.some((b) => b.type === type);

/** Trouble at the base, most pressing first. */
function trouble(s: GameState): Goal[] {
  const out: Goal[] = [];
  const net = netRates(s);
  const home = s.survivors.filter((v) => !v.away);
  const hoursLeft = (id: 'food' | 'water') => (net[id] < -0.05 ? s.res[id] / -net[id] : Infinity);
  const food = hoursLeft('food');
  if (food < 48) {
    out.push({
      icon: '🥫', urgent: food < 24,
      text: !planned(s, 'farm') ? 'Build a Farm' : !staffed(s, 'farm') ? 'Put a worker on a Farm' : 'Grow more food: another Farm, or a Kitchen beside one',
      why: `Food runs out in about ${Math.max(1, Math.round(food))} hours.`,
    });
  }
  const water = hoursLeft('water');
  if (water < 48) {
    out.push({
      icon: '💧', urgent: water < 24,
      text: planned(s, 'barrel') ? 'Build another Rain Barrel, or a Well' : 'Build a Rain Barrel',
      why: `Water runs out in about ${Math.max(1, Math.round(water))} hours.`,
    });
  }
  if (s.hordes.some((h) => h.told === 'base')) {
    out.push({ icon: '🧟', urgent: true, text: 'Get ready for the horde, or 🤫 Go quiet', why: 'A horde is heading your way.' });
  }
  // Idle hands board up the fence by themselves, if there's wood and someone free
  const gaps = s.gaps.filter(needsPatch).length;
  const free = home.some((v) => v.job === null && !v.age);
  if (gaps && s.res.wood < PATCH_WOOD) out.push({ icon: '🚧', text: 'Get wood: cut down a tree', why: `${gaps} weak spot${gaps > 1 ? 's' : ''} in the fence, and no wood to board ${gaps > 1 ? 'them' : 'it'} up.` });
  else if (gaps && !free) out.push({ icon: '🚧', text: 'Free someone up from a job', why: `${gaps} weak spot${gaps > 1 ? 's' : ''} in the fence, and nobody idle to board ${gaps > 1 ? 'them' : 'it'} up.` });
  const hurt = home.filter((v) => v.injury > 0).length;
  if (hurt && !staffed(s, 'clinic')) {
    out.push({ icon: '🩹', text: planned(s, 'clinic') ? 'Put a worker in the Clinic' : 'Build a Clinic', why: `${hurt} hurt, and nobody to treat them.` });
  }
  const beds = totalBeds(s);
  if (s.survivors.length >= beds && !s.buildings.some((b) => b.type === 'shelter' && !b.built)) {
    out.push({ icon: '🛏', text: 'Build a Shelter', why: 'Every bed is taken, so nobody new can join you.' });
  }
  const idle = home.filter((v) => v.job === null && !v.age).length;
  const busy = s.buildings.some((b) => !b.built && BUILDINGS[b.type].buildable) || s.debris.some((d) => d.marked);
  if (idle >= 2 && !busy) out.push({ icon: '👥', text: `Give ${idle} idle people a job`, why: 'Tap a building and Add worker, or build something new.' });
  return out;
}

/** The next steps on the roads to the endings, nearest road first. */
function roads(s: GameState): Goal[] {
  if (s.endless) return [];
  const e = s.ends;
  const out: { g: Goal; near: number }[] = [];
  // Rebuild: the emptiest bar that can be filled by building or claiming
  if (!e?.done.rebuild) {
    const rb = bars(s);
    const near = rb.reduce((a, b) => a + b.v, 0) / rb.length;
    const pick = rb.filter((b) => b.v < 1 && b.id !== 'peace').sort((a, b) => a.v - b.v)[0];
    if (pick) {
      const text = pick.id === 'land' ? 'Claim more places on the map'
        : pick.id === 'self' ? (!staffed(s, 'clinic') ? 'Build and staff a Clinic' : !built(s, 'generator') ? 'Get power: a Generator, with fuel' : 'Grow and gather enough to live on')
        : pick.id === 'people' ? 'Take in more people, and keep them happy'
        : !built(s, 'tower') ? 'Build a Watchtower' : !built(s, 'bells') ? 'Build a Bell Line' : `Build up your defence: ${ENDS.FIGHTERS} fighters, ${ENDS.AMMO} rounds`;
      out.push({ g: { icon: '🏘', text, why: `Rebuild Kestrel Falls: ${pick.text}` }, near });
    }
  }
  // Silence the Hum
  if (!e?.done.silence && !humSilenced(s)) {
    const steps = [knowSource(s), knowLine(s), wayNorth(s)];
    const near = steps.filter(Boolean).length / 4;
    const text = !steps[0] ? 'Find out where the Hum comes from: Mercy Ward knows'
      : !steps[1] ? 'Learn how to kill it: the Grid know the north line'
      : !steps[2] ? 'Find a way past the Guard\'s line'
      : 'Send up to four north to the mast (Town)';
    out.push({ g: { icon: '〰', text, why: 'Silence the Hum.' }, near });
  }
  // Answer North Light
  if (!e?.done.north) {
    const ns = northSteps(s);
    // Food for the road is easy: only the hard steps count toward how near this road is
    const near = [ns.station, ns.answered, ns.way].filter(Boolean).length / 4;
    const text = !ns.station ? 'Take and hold the Radio Station'
      : !ns.answered ? 'Get North Light to answer you (Town)'
      : !ns.way ? 'Find a way past the Guard\'s line'
      : !ns.food ? `Store ${ENDS.ROAD_FOOD} food each for the road`
      : 'Lead them north (Town)';
    out.push({ g: { icon: '🧭', text, why: 'Answer North Light.' }, near });
  }
  return out.sort((a, b) => b.near - a.near).map((x) => x.g);
}

let cache: { at: number; t: number; list: Goal[] } | null = null;

/** Up to three goals, trouble first. Worked out at most once a second. */
export function goals(s: GameState, now = performance.now()): Goal[] {
  if (cache && now - cache.at < 1000 && cache.t === s.time) return cache.list;
  const list = [...trouble(s), ...roads(s)].slice(0, 3);
  cache = { at: now, t: s.time, list };
  return list;
}

/** Whether the goals card shows: after the guide, and not turned off. */
export const goalsShown = (s: GameState) => s.tutorial === TUTORIAL_DONE && !s.goalsOff;

/** The card near the top: the first goal. */
export function goalCardHtml(g: Goal, more: number): string {
  return `<div class="guide-step${g.urgent ? ' urgent' : ''}">${g.icon}</div><button class="guide-text goal-open" data-action="goals"><b>${g.text}</b><small> · ${g.why}</small>${more ? ` <small class="more">+${more}</small>` : ''}</button><button class="guide-x" data-action="goals-off" aria-label="Hide the goals">✕</button>`;
}

/** The goals page. */
export function goalsHtml(s: GameState): string {
  const list = goals(s, 0);
  const rows = list.map((g) => `<div class="note${g.urgent ? ' urgent' : ''}"><b>${g.icon} ${g.text}</b><p>${g.why}</p></div>`).join('');
  return `<div class="sheet-head"><b>🎯 What now</b><button class="x" data-action="close" aria-label="Close">✕</button></div>
    <p class="hint">What matters most right now, as your people see it: trouble at the base first, then the next step toward an ending.</p>
    ${rows || '<p class="hint">Nothing pressing. Look at the town\'s roads to an ending, or go out and find something.</p>'}
    <div class="row">${s.endless ? '' : '<button class="btn" data-action="town">🏘 The roads to an ending</button>'}<button class="btn" data-action="close">Close</button></div>`;
}
