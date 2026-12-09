// Builds the HTML for the panels on top of the map. These functions only
// produce text; main.ts puts it on the page and handles the button taps.

import { BUILDINGS, BuildingId, CLEAR_HOURS, CLEAR_REWARD, RADIO_HOURS, RESOURCES, SKILLS } from './data';
import { Building, Debris, GameState, canAfford, costText, totalBeds } from './state';
import { buildingRates, isHungry, netRates, siteKeyBuilding, siteKeyDebris } from './sim';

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
  const idle = s.survivors.filter((v) => v.job === null).length;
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

export function placeHtml(type: BuildingId, chosen: boolean, ok: boolean): string {
  const d = BUILDINGS[type];
  const msg = !chosen
    ? 'Tap the map where you want it.'
    : ok
      ? 'Looks good. Tap elsewhere to move it.'
      : 'Can\'t build there: something is in the way.';
  return `${head(`Place ${d.name} (${d.w}×${d.h})`)}
    <p class="hint">${msg}</p>
    <div class="row">
      <button class="btn primary" data-action="place-ok" ${chosen && ok ? '' : 'disabled'}>✓ Build here</button>
      <button class="btn" data-action="close">Cancel</button>
    </div>`;
}

export function buildingHtml(s: GameState, b: Building): string {
  const d = BUILDINGS[b.type];
  let html = head(d.name);

  if (!b.built) {
    const builders = s.survivors.filter((v) => v.site === siteKeyBuilding(b)).length;
    const pct = Math.floor((b.progress / d.buildHours) * 100);
    html += `<p>Under construction: <b>${pct}%</b></p>
      <p class="hint">${builders ? `${builders} idle survivor${builders > 1 ? 's are' : ' is'} building it.` : 'Waiting for an idle survivor to come and build it.'}</p>
      <div class="row"><button class="btn danger" data-action="demolish">Cancel (full refund)</button></div>`;
    return html;
  }

  html += `<p class="hint">${d.desc}</p>`;
  if (d.beds) html += `<p>🛏 Beds: <b>${d.beds}</b></p>`;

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
    const idle = s.survivors.some((v) => v.job === null);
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
  html += `<p class="hint">Blocks building. Idle survivors can clear it in about ${CLEAR_HOURS} hours, and you get ${CLEAR_REWARD} materials back.</p>`;
  if (deb.marked) {
    const working = s.survivors.some((v) => v.site === siteKeyDebris(deb.x, deb.y));
    html += `<p>Clearing: <b>${Math.floor((deb.progress / CLEAR_HOURS) * 100)}%</b> ${working ? '' : '<span class="hint">(waiting for an idle survivor)</span>'}</p>
      <div class="row"><button class="btn" data-action="unclear">Stop clearing</button></div>`;
  } else {
    html += `<div class="row"><button class="btn primary" data-action="clear">⛏ Clear rubble</button></div>`;
  }
  return html;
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
        <li>Drag to move the map, pinch to zoom. ⏸ pauses the game.</li>
      </ul>
    </div>
    <div class="row">
      <button class="btn danger" data-action="new-game">Start a new game</button>
      <button class="btn" data-action="close">Back</button>
    </div>`;
}
