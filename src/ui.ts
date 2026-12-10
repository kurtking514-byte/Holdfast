// Builds the HTML for the panels on top of the map. These functions only
// produce text; main.ts puts it on the page and handles the button taps.

import { BUILDINGS, BuildingId, CLEAR_HOURS, CONCRETE_FARM_MULT, RADIO_HOURS, RESOURCES, ResourceId, SITES, SKILLS, SiteId } from './data';
import {
  Building, Debris, GameState, bedsOf, buildingName, canAfford, costText, mostlyConcrete, rectOf, siteOf, totalBeds,
} from './state';
import { buildingRates, isHungry, netRates, siteKeyBuilding, siteKeyDebris } from './sim';
import { Z } from './zones';
import { ZoneState, canLeave } from './zone';
import { CLAIM_COST, CityZone, LOOT_TEXT, cityZone, incomeText, the, travelHours } from './city';
import { BROADCASTS, noteById } from './story';
import { portraitUrl } from './people';
import { Survivor } from './state';

const pct = (mult: number) => `${Math.round(Math.abs(mult - 1) * 100)}%`;

const rate = (r: number) => `${r >= 0 ? '+' : ''}${r.toFixed(1)}/h`;
const dot = (color: string) => `<span class="dot" style="background:${color}"></span>`;
const head = (title: string) =>
  `<div class="sheet-head"><b>${title}</b><button class="x" data-action="close" aria-label="Close">✕</button></div>`;

export function clockText(s: GameState): string {
  const day = Math.floor(s.time / 24) + 1;
  const h = Math.floor(s.time % 24);
  const m = Math.floor(((s.time % 1) * 60) / 10) * 10;
  const night = h >= 19 || h < 6;
  return `${night ? '🌙' : '☀️'} Day ${day} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function topBarHtml(s: GameState): string {
  const net = netRates(s);
  const res = RESOURCES.map((r) => {
    const n = net[r.id];
    const cls = n < -0.05 ? 'neg' : n > 0.05 ? 'pos' : '';
    const warn = r.id === 'food' && isHungry(s) ? ' warn' : '';
    return `<span class="res${warn}" title="${r.name}">${r.icon} ${Math.floor(s.res[r.id])}<small class="${cls}">${rate(n)}</small></span>`;
  }).join('');
  const idle = s.survivors.filter((v) => v.job === null && !v.away).length;
  const people = `<span class="res" title="Survivors / beds">👥 ${s.survivors.length}/${totalBeds(s)}<small>${idle} idle</small></span>`;
  return `<div class="clock">${clockText(s)}</div><div class="res-row">${res}${people}</div>`;
}

export function buildMenuHtml(s: GameState): string {
  const cards = Object.values(BUILDINGS)
    .filter((d) => d.buildable)
    .map((d) => {
      const ok = canAfford(s, d.cost);
      return `<button class="card" data-action="pick" data-type="${d.id}" ${ok ? '' : 'disabled'}>
        <span class="swatch" style="background:${d.color}">${d.label}</span>
        <span class="card-body">
          <b>${d.name}</b> <small>${d.w}×${d.h}</small>
          <span class="cost">${costText(d.cost)}</span>
          <span class="desc">${d.desc}</span>
        </span>
      </button>`;
    })
    .join('');
  return `${head('Build')}<div class="cards">${cards}</div>`;
}

/** onConcrete: for a farm at the chosen spot, whether it would sit mostly on concrete. */
export function placeHtml(type: BuildingId, chosen: boolean, ok: boolean, onConcrete = false): string {
  const d = BUILDINGS[type];
  const msg = !chosen
    ? 'Tap the map where you want it.'
    : ok
      ? 'Looks good. Tap elsewhere to move it.'
      : 'Can\'t build there: something is in the way.';
  const ground = chosen && ok && type === 'farm'
    ? onConcrete
      ? `<p class="bad">On concrete: raised beds, ${pct(CONCRETE_FARM_MULT)} less food. Soil is better.</p>`
      : '<p class="good">✓ On soil.</p>'
    : '';
  return `${head(`Place ${d.name} (${d.w}×${d.h})`)}
    <p class="hint">${msg}</p>${ground}
    <div class="row">
      <button class="btn primary" data-action="place-ok" ${chosen && ok ? '' : 'disabled'}>✓ Build here</button>
      <button class="btn" data-action="close">Cancel</button>
    </div>`;
}

export function buildingHtml(s: GameState, b: Building): string {
  const d = BUILDINGS[b.type];
  let html = head(buildingName(s, b));

  if (!b.built) {
    const builders = s.survivors.filter((v) => v.site === siteKeyBuilding(b)).length;
    const pct = Math.floor((b.progress / d.buildHours) * 100);
    html += `<p>Under construction: <b>${pct}%</b></p>
      <p class="hint">${builders ? `${builders} idle survivor${builders > 1 ? 's are' : ' is'} building it.` : 'Waiting for an idle survivor to come and build it.'}</p>
      <div class="row"><button class="btn danger" data-action="demolish">Cancel (full refund)</button></div>`;
    return html;
  }

  html += `<p class="hint">${b.type === 'hq' ? siteOf(s).hq.desc : d.desc}</p>`;
  if (bedsOf(s, b)) html += `<p>🛏 Beds: <b>${bedsOf(s, b)}</b></p>`;

  if (d.workers > 0) {
    const slots: string[] = [];
    for (let i = 0; i < d.workers; i++) {
      const v = s.survivors.find((x) => x.id === b.workers[i]);
      if (v) {
        const match = d.skill === v.skill ? ' <span class="good">★ +50%</span>' : '';
        slots.push(`<li>${dot(SKILLS[v.skill].color)}${v.name} <small>${SKILLS[v.skill].name}</small>${match}</li>`);
      } else {
        slots.push('<li class="empty">Empty job</li>');
      }
    }
    const idle = s.survivors.some((v) => v.job === null && !v.away);
    const full = b.workers.length >= d.workers;
    html += `<ul class="slots">${slots.join('')}</ul>
      <div class="row">
        <button class="btn primary" data-action="add-worker" ${full || !idle ? 'disabled' : ''}>＋ Add worker</button>
        <button class="btn" data-action="remove-worker" ${b.workers.length ? '' : 'disabled'}>− Remove</button>
      </div>`;
    if (!idle && !full) html += '<p class="hint">No idle survivors. Free someone up, or find more with a Radio Tower.</p>';
    if (d.skill) html += `<p class="hint">Best worker: ${dot(SKILLS[d.skill].color)}${SKILLS[d.skill].name} (+50%)</p>`;
  }

  if (d.produces) {
    const r = buildingRates(s, b);
    const out = RESOURCES.find((x) => x.id === d.produces!.res)!;
    let line = `Making <b>${r.out.toFixed(1)} ${out.name.toLowerCase()}</b>/hour`;
    if (d.consumes) {
      const inp = RESOURCES.find((x) => x.id === d.consumes!.res)!;
      line += `, using ${r.inp.toFixed(1)} ${inp.name.toLowerCase()}/hour`;
    }
    html += `<p>${line}</p>`;
    if (isHungry(s)) html += '<p class="bad">No food: working at half speed.</p>';
  }

  if (d.bonus) {
    html += hasBonusLine(buildingRates(s, b).bonus, d.bonus.text);
  }

  if (b.type === 'farm') {
    if (siteOf(s).farmMult > 1) html += `<p class="good">✓ Rich soil: +${pct(siteOf(s).farmMult)}</p>`;
    if (mostlyConcrete(s, rectOf(b))) html += `<p class="bad">On concrete (raised beds): −${pct(CONCRETE_FARM_MULT)}</p>`;
  }

  if (d.recruit) {
    const free = totalBeds(s) > s.survivors.length;
    let status: string;
    if (!b.workers.length) status = 'Needs an operator to call for survivors.';
    else if (!free) status = '<span class="bad">No free beds. Build a Shelter.</span>';
    else status = `Next survivor: <b>${Math.floor((s.radioTimer / RADIO_HOURS) * 100)}%</b>`;
    html += `<p>${status}</p>`;
  }

  if (b.type === 'hq') {
    const list = s.survivors
      .map((v) => {
        const job = v.job !== null ? BUILDINGS[s.buildings.find((x) => x.id === v.job)!.type].name : v.site ? 'Building' : 'Idle';
        return `<li>${dot(SKILLS[v.skill].color)}${v.name} <small>${SKILLS[v.skill].name}</small><span class="job">${job}</span></li>`;
      })
      .join('');
    html += `<p><b>Survivors</b></p><ul class="slots">${list}</ul>`;
  } else {
    html += `<div class="row"><button class="btn danger" data-action="demolish">Tear down (get back 50%)</button></div>`;
  }
  return html;
}

function hasBonusLine(active: boolean, text: string): string {
  return active ? `<p class="good">✓ ${text}</p>` : `<p class="hint">Tip: ${text}</p>`;
}

export function debrisHtml(s: GameState, deb: Debris): string {
  let html = head('Rubble');
  html += `<p class="hint">Blocks building. Idle survivors can clear it in about ${CLEAR_HOURS} hours, and you get ${siteOf(s).clearReward} materials back.</p>`;
  if (deb.marked) {
    const working = s.survivors.some((v) => v.site === siteKeyDebris(deb.x, deb.y));
    html += `<p>Clearing: <b>${Math.floor((deb.progress / CLEAR_HOURS) * 100)}%</b> ${working ? '' : '<span class="hint">(waiting for an idle survivor)</span>'}</p>
      <div class="row"><button class="btn" data-action="unclear">Stop clearing</button></div>`;
  } else {
    html += `<div class="row"><button class="btn primary" data-action="clear">⛏ Clear rubble</button></div>`;
  }
  return html;
}

/** The starting-site picker. thumbs: pictures of each site's main building, when the art is loaded. */
export function siteHtml(thumbs: Partial<Record<SiteId, string>>, canClose: boolean): string {
  const list = (cls: string, items: string[]) => (items.length ? `<ul class="${cls}">${items.map((i) => `<li>${i}</li>`).join('')}</ul>` : '');
  const cards = Object.values(SITES)
    .map((site) => {
      const pic = thumbs[site.id] ? `<img class="site-thumb" src="${thumbs[site.id]}" alt="">` : '<span class="site-thumb"></span>';
      return `<button class="site-card" data-action="pick-site" data-site="${site.id}">
        ${pic}
        <span class="site-body">
          <span class="site-title"><b>${site.name}</b><span class="tag ${site.difficulty.toLowerCase()}">${site.difficulty}</span></span>
          <span class="desc">${site.tagline}</span>
          ${list('pros', site.pros)}${list('cons', site.cons)}
          <span class="later-head">When the undead come</span>${list('later', site.later)}
        </span>
      </button>`;
    })
    .join('');
  const title = canClose ? head('Choose a new holdout') : '<div class="sheet-head"><b>Choose your holdout</b></div>';
  return `${title}<p class="hint">The world has ended. Where will your survivors make their stand? Each place plays differently.</p>
    <div class="sites">${cards}</div>`;
}

/** Shown when nobody is left at the base: the game is lost. */
export function fallenHtml(s: GameState): string {
  const days = Math.floor(s.time / 24) + 1;
  return `<div class="sheet-head"><b>Your base has fallen</b></div>
    <p class="hint">Nobody is left. Your survivors held out for ${days} day${days === 1 ? '' : 's'} before the last of them was gone.</p>
    <div class="row"><button class="btn primary" data-action="start-over">Start again</button></div>`;
}

export function menuHtml(): string {
  return `${head('Menu')}
    <div class="help">
      <p><b>How to play</b></p>
      <ul>
        <li>Tap <b>Build</b>, pick a building, tap the map, then <b>Build here</b>.</li>
        <li><b>Idle</b> survivors build new buildings and clear rubble on their own.</li>
        <li>Tap a finished building and <b>Add worker</b> to make it produce.</li>
        <li>Each survivor eats 6 food a day. With no food, everyone slows down, and people leave.</li>
        <li>Matching skills work 50% better. Some buildings get a bonus next to others.</li>
        <li><b>Map</b> shows the town. Tap a zone to <b>scout</b> it (one survivor, no fight) or <b>send a squad</b> of up to 4. They travel while the base keeps working.</li>
        <li>Zones remember: the undead you kill stay dead and searched crates stay empty. Clear a zone, then <b>claim</b> it to get supplies from it every day.</li>
        <li>In a fight: tap a survivor (or <b>All</b>), then tap the ground to move, a shambler to attack, a door to open or close it, a crate or shelf to search it.</li>
        <li>Shamblers follow noise. <b>Quiet</b> means knives only; <b>Loud</b> means guns, which every shambler nearby hears.</li>
        <li>Drag to move the map, pinch to zoom. ⏸ pauses the game, and you can give orders while paused.</li>
      </ul>
    </div>
    <div class="row">
      <button class="btn" data-action="journal">📓 Journal</button>
      <button class="btn danger" data-action="new-game">Start a new game</button>
      <button class="btn" data-action="close">Back</button>
    </div>`;
}

// ---------- The city map ----------

const face = (v: { look: Survivor['look']; skill: Survivor['skill'] }) => `<img class="face" src="${portraitUrl(v.look, v.skill)}" alt="">`;

/** Where the trip is, in a few words, or '' when nobody is out. */
export function tripText(s: GameState): string {
  const t = s.trip;
  if (!t) return '';
  const z = cityZone(t.zone);
  const h = Math.ceil(t.hours);
  if (t.kind === 'scout') return `🧭 Scouting ${the(z?.name ?? '')}: back in ${h}h`;
  if (t.phase === 'out') return h > 0 ? `🧭 Squad on the way to ${the(z?.name ?? '')}: ${h}h` : `⚔ Squad at ${the(z?.name ?? '')}`;
  return `🧭 Squad coming home from ${the(z?.name ?? '')}: ${h}h`;
}

/** The bottom bar at the base and on the map. */
export function bottomBarHtml(s: GameState, onMap: boolean): string {
  const trip = tripText(s);
  const status = trip ? `<div class="trip">${trip}</div>` : '';
  return onMap
    ? `${status}<button class="btn primary big" data-action="open-base">🏠 Base</button><button class="btn big" data-action="journal">📓 Journal</button>`
    : `${status}<button class="btn primary big" data-action="open-build">🔨 Build</button><button class="btn big" data-action="open-map">🗺 Map</button>`;
}

const skulls = (n: number) => '☠'.repeat(n);

/** A zone's panel on the map. */
export function zoneHtml(s: GameState, z: CityZone): string {
  const r = s.city[z.id];
  const hours = travelHours(s.site, z);
  const busy = !!s.trip;
  const homeIdle = s.survivors.filter((v) => !v.away);
  const there = s.trip && s.trip.zone === z.id;
  let state: string;
  if (r.claimed) state = `<p class="good">⚑ Claimed. Sends home ${incomeText(z.income)}.</p>`;
  else if (r.undead === 0) state = `<p class="good">✓ Cleared. No undead left, for now.</p>`;
  else if (r.scouted) state = `<p>⚠ Danger ${skulls(z.danger)} · <b>${r.undead}</b> undead inside<br>🎒 ${LOOT_TEXT[z.loot]}</p>`;
  else state = `<p>⚠ Danger: ? <small class="hint">(not scouted)</small><br>🎒 Might hold: ${z.guess}</p>`;
  const searched = r.searched.length ? `<p class="hint">${r.searched.length} crates and shelves already searched.</p>` : '';
  const claimRow = !r.claimed && r.undead === 0
    ? `<p class="hint">Claim it to get ${incomeText(z.income)}. Unclaimed zones fill up with undead again.</p>
       <div class="row"><button class="btn primary" data-action="claim" data-zone="${z.id}" ${s.res.materials >= CLAIM_COST ? '' : 'disabled'}>⚑ Claim (${CLAIM_COST} 🪵)</button></div>`
    : '';
  const why = busy ? `<p class="hint">${there ? 'Your people are on this trip now.' : 'Someone is already out. One trip at a time for now.'}</p>` : '';
  const scoutOk = !busy && !r.scouted && r.undead > 0 && homeIdle.length > 0;
  const squadOk = !busy && homeIdle.length > 0 && (!r.claimed || r.undead > 0);
  return `${head(z.name)}
    <p class="hint">${z.desc}</p>
    ${state}${searched}
    <p class="hint">🚶 ${hours} hour${hours > 1 ? 's' : ''} away, each way.</p>
    ${claimRow}${why}
    <div class="row">
      ${r.scouted || r.undead === 0 ? '' : `<button class="btn" data-action="scout" data-zone="${z.id}" ${scoutOk ? '' : 'disabled'}>🔭 Scout</button>`}
      ${r.claimed ? '' : `<button class="btn${r.undead > 0 ? ' primary' : ''}" data-action="send-squad" data-zone="${z.id}" ${squadOk ? '' : 'disabled'}>⚔ Send a squad</button>`}
      <button class="btn" data-action="close">Close</button>
    </div>`;
}

/** Choosing who goes on a trip to a zone. */
export function squadHtml(s: GameState, z: CityZone, picked: number[]): string {
  const rows = s.survivors
    .filter((v) => !v.away)
    .map((v) => {
      const on = picked.includes(v.id);
      const job = v.job !== null ? s.buildings.find((b) => b.id === v.job) : undefined;
      const doing = job ? `works at the ${buildingName(s, job)}` : 'idle';
      const full = !on && picked.length >= Z.MAX_SQUAD;
      return `<li><button class="pick-row${on ? ' on' : ''}" data-action="squad-toggle" data-id="${v.id}" ${full ? 'disabled' : ''}>
        <span class="check">${on ? '✓' : ''}</span>${face(v)}<b>${v.name}</b><small>${SKILLS[v.skill].name}</small>
        <span class="job">${doing}</span></button></li>`;
    })
    .join('');
  const ammoEach = Math.min(Z.AMMO_PACK, Math.floor(s.res.ammo / Math.max(1, picked.length)));
  const mats = Math.min(Z.MATERIALS_PACK, Math.floor(s.res.materials));
  const hours = travelHours(s.site, z);
  return `${head(`Squad to ${the(z.name)}`)}
    <p><b>Who goes?</b> <small class="hint">(up to ${Z.MAX_SQUAD}; they leave their jobs)</small></p>
    <ul class="slots picks">${rows}</ul>
    <p class="hint">They pack ${ammoEach} rounds each and ${mats} materials for barricades. ${hours} hour${hours > 1 ? 's' : ''} there and ${hours} back; the base keeps working meanwhile, and waits while they fight.</p>
    <div class="row">
      <button class="btn primary" data-action="set-out" ${picked.length ? '' : 'disabled'}>Set out (${picked.length})</button>
      <button class="btn" data-action="close">Cancel</button>
    </div>`;
}

/** Notes found and radio messages heard. */
export function journalHtml(s: GameState): string {
  const notes = s.notes
    .map((id) => noteById(id))
    .filter(Boolean)
    .reverse()
    .map((n) => `<div class="note"><b>${n!.title}</b><p>${n!.text}</p></div>`)
    .join('');
  const heard = Math.min(s.broadcasts, BROADCASTS.length);
  const radio = BROADCASTS.slice(0, heard)
    .map((m, i) => `<div class="note radio"><b>📻 Radio, message ${i + 1}${i === BROADCASTS.length - 1 && s.broadcasts > heard ? ' (still repeating)' : ''}</b><p>${m}</p></div>`)
    .reverse()
    .join('');
  const empty = !notes && !radio
    ? '<p class="hint">Nothing yet. Search crates and shelves in zones for notes, and staff a Radio Tower to listen.</p>'
    : '';
  return `${head('Journal')}${empty}${radio}${notes}
    <div class="row"><button class="btn" data-action="close">Close</button></div>`;
}

const ICON: Record<ResourceId, string> = { food: '🥫', materials: '🪵', ammo: '🎯' };
const lootText = (r: Record<ResourceId, number>) =>
  (Object.keys(r) as ResourceId[]).filter((k) => r[k]).map((k) => `${ICON[k]} ${r[k]}`).join('  ') || 'nothing yet';

/** The top bar during a fight. */
export function fightTopHtml(z: ZoneState): string {
  const alarm = z.alarm ? ' <span class="res warn">🚨 Alarm</span>' : '';
  return `<div class="clock">${z.def.name} · ${z.zombies.length} undead left</div>
    <div class="res-row"><span class="res">🎒 ${lootText(z.found)}</span><span class="res">💀 ${z.kills}</span>${alarm}</div>`;
}

/** The squad cards and order buttons at the bottom during a fight. */
export function fightBarHtml(z: ZoneState, barricadeMode: boolean): string {
  const cards = z.squad
    .map((f) => {
      const on = z.selected.has(f.id);
      const hp = Math.max(0, f.hp / Z.SURVIVOR_HP);
      const doing = f.order ? ORDER_WORD[f.order.kind] : '';
      return `<button class="unit${on ? ' on' : ''}" data-action="sel" data-id="${f.id}">
        <span class="unit-name">${face(f)}${f.name}</span>
        <span class="hp"><span style="width:${Math.round(hp * 100)}%;background:${hp > 0.4 ? '#8fd16a' : '#e6463c'}"></span></span>
        <small>🎯${f.ammo}${doing ? ` · ${doing}` : ''}</small>
      </button>`;
    })
    .join('');
  const quiet = z.stance === 'quiet';
  const leave = canLeave(z);
  const tip = barricadeMode ? `<div class="fight-tip">Tap a doorway or open ground to barricade it (${Z.BARRICADE_COST} 🪵).</div>` : '';
  return `${tip}<div class="fight">
    <div class="units">${cards}</div>
    <div class="orders">
      <button class="btn" data-action="sel-all">All</button>
      <button class="btn${quiet ? '' : ' loud'}" data-action="stance">${quiet ? '🔪 Quiet' : '🔫 Loud'}</button>
      <button class="btn${barricadeMode ? ' primary' : ''}" data-action="barricade" ${z.materials >= Z.BARRICADE_COST || barricadeMode ? '' : 'disabled'}>🧱 ${z.materials}</button>
      <button class="btn" data-action="fall-back">↩ Fall back</button>
      <button class="btn${leave ? ' primary' : ''}" data-action="leave" ${leave ? '' : 'disabled'}>Leave</button>
    </div>
  </div>`;
}

const ORDER_WORD: Record<string, string> = {
  move: 'moving', attack: 'attacking', door: 'to the door', search: 'searching', alarm: 'to the car', barricade: 'building',
};

/** What happened, shown when the fight ends. */
export function resultHtml(z: ZoneState): string {
  const wiped = z.result === 'wiped';
  const back = z.squad.map((f) => f.name).join(', ');
  const lost = z.fallen.map((f) => f.name).join(', ');
  const ammo = z.squad.reduce((n, f) => n + f.ammo, 0);
  return `<div class="sheet-head"><b>${wiped ? "The squad is lost" : "Leaving " + the(z.def.name)}</b></div>
    ${wiped ? '<p class="bad">Nobody made it out. Everything they carried is gone.</p>' : `<p class="good">Made it out: ${back}</p>`}
    ${lost ? `<p class="bad">Fallen: ${lost}</p>` : ''}
    ${wiped ? '' : `<p>Found: ${lootText(z.found)}</p><p class="hint">Also carrying home: 🎯 ${ammo} unused rounds, 🪵 ${z.materials} materials.</p>`}
    <p>💀 Undead put down: ${z.kills}</p>
    ${!wiped && z.notesFound.length ? `<p>📓 Notes: ${z.notesFound.map((id) => `"${noteById(id)?.title}"`).join(', ')}</p>` : ''}
    ${!wiped ? '<p class="hint">They head home now. The loot arrives when they do.</p>' : ''}
    ${z.zombies.length === 0 ? `<p class="good">✓ ${the(z.def.name, true)} is cleared. Claim it from the map.</p>` : `<p class="hint">${z.zombies.length} undead are still in there. They'll still be there next time.</p>`}
    <div class="row"><button class="btn primary" data-action="fight-done">Continue</button></div>`;
}
