// Weather and seasons (section 14.3, step 11a). One sky over the whole city: the same rain,
// heat, fog and winter hit your base, the factions and the Hollows, by the same rules.

import type { GameState } from './state';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type WeatherId = 'clear' | 'rain' | 'storm' | 'fog' | 'heat' | 'snow';

export const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_DAYS = 15; // a season lasts this many days; the game starts on the first day of spring

export interface Weather {
  kind: WeatherId;
  days: number; // how many days in a row it has been like this
}

export const SEASON_TEXT: Record<Season, { name: string; icon: string }> = {
  spring: { name: 'Spring', icon: '🌱' },
  summer: { name: 'Summer', icon: '🌻' },
  autumn: { name: 'Autumn', icon: '🍂' },
  winter: { name: 'Winter', icon: '❄' },
};

export const WEATHER_TEXT: Record<WeatherId, { name: string; icon: string; news: string }> = {
  clear: { name: 'Clear', icon: '🌤', news: 'The sky has cleared.' },
  rain: { name: 'Rain', icon: '🌧', news: 'Rain today. The Hollows hear less in it, and so do the people out there.' },
  storm: { name: 'Thunderstorm', icon: '⛈', news: 'A thunderstorm. Every crack of thunder sets the Hollows moving, all over the city.' },
  fog: { name: 'Fog', icon: '🌫', news: 'Thick fog today. Nobody sees far, the living or the dead.' },
  heat: { name: 'Heat', icon: '🥵', news: 'A heat wave. Food goes off faster, and the Hollows rot and stink.' },
  snow: { name: 'Snow', icon: '🌨', news: 'Snow is falling. The Hollows are slow in the cold.' },
};

/** How likely each kind of weather is, by season. */
const CHANCES: Record<Season, Partial<Record<WeatherId, number>>> = {
  spring: { clear: 4, rain: 3, storm: 1, fog: 2 },
  summer: { clear: 5, heat: 3, storm: 1.5, rain: 1, fog: 0.5 },
  autumn: { clear: 3, rain: 3, fog: 3, storm: 1 },
  winter: { clear: 3, snow: 4, fog: 2, rain: 0.5 },
};
const STAY = 0.45; // the chance today's weather simply carries on tomorrow (if the season allows it)

/** The season on a day (day 1 is the first day of spring). */
export function seasonOn(day: number): Season {
  return SEASONS[Math.floor((Math.max(1, day) - 1) / SEASON_DAYS) % SEASONS.length];
}
export const dayOf = (s: GameState) => Math.floor(s.time / 24) + 1;
export const seasonOf = (s: GameState) => seasonOn(dayOf(s));

export const newWeather = (): Weather => ({ kind: 'clear', days: 1 });

/** At midnight: tomorrow's weather. Returns true if it changed. */
export function rollWeather(s: GameState, day: number): boolean {
  const season = seasonOn(day);
  const odds = CHANCES[season];
  const was = s.weather.kind;
  if ((odds[was] ?? 0) > 0 && Math.random() < STAY * (was === 'storm' ? 0.4 : 1)) {
    s.weather.days++;
    return false;
  }
  let roll = Math.random() * Object.values(odds).reduce((a, b) => a + (b ?? 0), 0);
  let kind: WeatherId = 'clear';
  for (const [k, w] of Object.entries(odds)) {
    roll -= w ?? 0;
    if (roll <= 0) {
      kind = k as WeatherId;
      break;
    }
  }
  if (kind === was) {
    s.weather.days++;
    return false;
  }
  s.weather = { kind, days: 1 };
  return true;
}

// ---------- What it does ----------

const is = (s: GameState, ...k: WeatherId[]) => k.includes(s.weather.kind);
export const isWet = (s: GameState) => is(s, 'rain', 'storm');

/** Farms in the cold: winter cuts every harvest, yours and everyone's. */
export const FARM_WINTER = 0.4;
export function farmMult(s: GameState): number {
  return seasonOf(s) === 'winter' ? FARM_WINTER : 1;
}

/** How fast spare food goes off: twice as fast in a heat wave, half as fast in winter. */
export function spoilMult(s: GameState): number {
  return is(s, 'heat') ? 2 : seasonOf(s) === 'winter' ? 0.5 : 1;
}

/** In a fight: how the weather changes the Hollows' hearing, everyone's sight and their pace. */
export interface FightWeather { kind: WeatherId; hear: number; sight: number; speed: number; thunder: boolean }
export function fightWeather(s: GameState): FightWeather {
  const w = s.weather.kind;
  const winter = seasonOf(s) === 'winter';
  return {
    kind: w,
    hear: w === 'rain' ? 0.7 : w === 'storm' ? 0.8 : 1, // rain on the roofs drowns out footsteps
    sight: w === 'fog' ? -2.5 : w === 'snow' || w === 'storm' ? -1 : 0, // tiles: fog hides everyone
    speed: winter ? 0.85 : w === 'heat' ? 1.05 : 1,
    thunder: w === 'storm',
  };
}

/** For the clock: "🌱 Spring · 🌧". */
export function skyText(s: GameState): string {
  const season = SEASON_TEXT[seasonOf(s)];
  const w = WEATHER_TEXT[s.weather.kind];
  return `${season.icon} ${season.name} · ${w.icon}`;
}

/** Days until the next season. */
export const daysToNextSeason = (s: GameState) => SEASON_DAYS - ((dayOf(s) - 1) % SEASON_DAYS);
