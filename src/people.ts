// Every survivor's own look: picked from parts when they join, then drawn pixel by pixel by
// the game itself (no tileset needed). Frames come in the same order as the tileset's walking
// character: 0-2 facing down, 3-5 facing left (flip for right), 6-8 facing up.

import { SKILLS, SkillId } from './data';
import { Img, Rgb, canvasOf, gradeSurvivor } from './art';

export type Melee = 'knife' | 'bat' | 'pipe' | 'machete' | 'crowbar';

export interface Look {
  build: number; // 0 skinny, 1 average, 2 broad
  skin: number;
  hair: number; // style, see HAIR
  hairColor: number;
  face: number; // see FACE
  top: number; // style, see TOPS
  topColor: number;
  pants: number;
  weapon: Melee;
}

const SKIN = ['#f0c8a4', '#dba67c', '#b97c54', '#8c5a3a', '#5f3d27'];
const HAIR_COLOR = ['#1c1814', '#3e2a1c', '#6e4a2c', '#a87c44', '#d6c48e', '#8c8a86', '#9a3a22'];
const HAIR = ['buzz', 'short', 'long', 'ponytail', 'bald', 'mohawk', 'cap', 'beanie', 'bandana'] as const;
const FACE = ['none', 'none', 'beard', 'glasses', 'scar', 'eyepatch', 'bandage', 'stubble'] as const;
const TOPS = ['tshirt', 'hoodie', 'jacket', 'overalls', 'vest', 'flannel'] as const;
const TOP_COLOR = ['#7a3a32', '#3c5a7a', '#4e6a3a', '#8a7444', '#5a4a6a', '#3a3a3a', '#9a6a3a', '#6a7a7a', '#a8a090'];
const PANTS = ['#34486a', '#6a5e44', '#26262a', '#55544e', '#4a3828'];
const MELEE: Melee[] = ['knife', 'bat', 'pipe', 'machete', 'crowbar'];

export const TOP_NAMES: Record<(typeof TOPS)[number], string> = {
  tshirt: 'T-shirt', hoodie: 'Hoodie', jacket: 'Jacket', overalls: 'Overalls', vest: 'Vest', flannel: 'Flannel shirt',
};

/** A random look. Pass a seeded random source to get the same look every time. */
export function randomLook(rnd: () => number = Math.random): Look {
  const pick = (n: number) => Math.floor(rnd() * n);
  return {
    build: pick(3),
    skin: pick(SKIN.length),
    hair: pick(HAIR.length),
    hairColor: pick(HAIR_COLOR.length),
    face: pick(FACE.length),
    top: pick(TOPS.length),
    topColor: pick(TOP_COLOR.length),
    pants: pick(PANTS.length),
    weapon: MELEE[pick(MELEE.length)],
  };
}

/** A few words about how someone looks, for the panels. */
export function lookText(l: Look): string {
  const hair = HAIR[l.hair % HAIR.length];
  const face = FACE[l.face % FACE.length];
  const bits = [TOP_NAMES[TOPS[l.top % TOPS.length]].toLowerCase()];
  if (face !== 'none') bits.push(face === 'stubble' ? 'stubble' : face);
  if (hair === 'cap' || hair === 'beanie' || hair === 'bandana') bits.push(hair);
  return `${bits.join(', ')} · carries a ${l.weapon}`;
}

// ---------- The body templates ----------
// o outline, h hair, s skin, e eye, t top, a arm (sleeve or bare), k skill armband, p trousers,
// b boots, . empty. Each frame is 14 wide and 17 tall; legs are swapped in for walking.

const W = 14;
const H = 17;

const DOWN_HEAD = [
  '....oooooo....',
  '...ohhhhhho...',
  '...ohhhhhho...',
  '...osssssso...',
  '...osesseso...',
  '...osssssso...',
  '....oossoo....',
];
const DOWN_BODY = [
  '..otttttttto..',
  '.oattttttttao.',
  '.okttttttttao.',
  '.oattttttttao.',
  '.osttttttttso.',
  '..oppppppppo..',
];
const DOWN_LEGS = [
  ['..opppoopppo..', '..opppoopppo..', '..obbboobbbo..', '..oooo..oooo..'],
  ['..opppoopppo..', '..obbboopppo..', '..oooo.obbbo..', '.......oooo...'],
  ['..opppoopppo..', '..opppoobbbo..', '..obbbo.oooo..', '..oooo........'],
];
const UP_HEAD = [
  '....oooooo....',
  '...ohhhhhho...',
  '...ohhhhhho...',
  '...ohhhhhho...',
  '...ohhhhhho...',
  '...ohhhhhho...',
  '....oossoo....',
];
const SIDE_HEAD = [
  '....ooooo.....',
  '...ohhhhho....',
  '..ohhhhhhho...',
  '..osshhhhho...',
  '..oesshhhho...',
  '..ossssssho...',
  '...ossso......',
];
const SIDE_BODY = [
  '...ottttto....',
  '...ottatto....',
  '...ottktto....',
  '...ottatto....',
  '...ottstto....',
  '...opppppo....',
];
const SIDE_LEGS = [
  ['...opppppo....', '...opppppo....', '...obbbbbo....', '...ooooooo....'],
  ['..oppo.oppo...', '..oppo.oppo...', '..obbo.obbo...', '..oooo.oooo...'],
  ['...oppopo.....', '...oppopo.....', '...obbobo.....', '...oooooo.....'],
];

type Dir = 'down' | 'side' | 'up';
type Grid = (string | null)[][];

const OUTLINE = '#0e0d0b';
const EYE = '#16120e';
const BOOTS = '#2a241e';

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function frameGrid(dir: Dir, step: number, l: Look, skill: SkillId, gun: boolean): Grid {
  const head = dir === 'down' ? DOWN_HEAD : dir === 'up' ? UP_HEAD : SIDE_HEAD;
  const body = dir === 'side' ? SIDE_BODY : DOWN_BODY;
  const legs = (dir === 'side' ? SIDE_LEGS : DOWN_LEGS)[step];
  const rows = [...head, ...body, ...legs];
  const top = TOPS[l.top % TOPS.length];
  const hair = HAIR[l.hair % HAIR.length];
  const face = FACE[l.face % FACE.length];
  const skin = SKIN[l.skin % SKIN.length];
  const hairCol = HAIR_COLOR[l.hairColor % HAIR_COLOR.length];
  const topCol = TOP_COLOR[l.topColor % TOP_COLOR.length];
  const pants = PANTS[l.pants % PANTS.length];
  const hatCol = shade(TOP_COLOR[(l.topColor + 3) % TOP_COLOR.length], 0.9);
  const bareArms = top === 'tshirt' || top === 'vest';
  const shirtUnder = top === 'overalls' ? '#b8b0a0' : top === 'vest' ? topCol : topCol;
  const torso = top === 'vest' ? '#3a3e36' : top === 'overalls' ? shade(topCol, 0.85) : topCol;

  const g: Grid = rows.map((r) => [...r].map((ch) => {
    switch (ch) {
      case 'o': return OUTLINE;
      case 'h': return hair === 'bald' ? skin : hairCol;
      case 's': return skin;
      case 'e': return EYE;
      case 't': return torso;
      case 'a': return bareArms ? skin : shirtUnder;
      case 'k': return SKILLS[skill].color;
      case 'p': return top === 'overalls' ? shade(topCol, 0.85) : pants;
      case 'b': return BOOTS;
      default: return null;
    }
  }));
  const set = (x: number, y: number, c: string | null) => {
    if (y >= 0 && y < H && x >= 0 && x < W) g[y][x] = c;
  };
  const get = (x: number, y: number) => (y >= 0 && y < H && x >= 0 && x < W ? g[y][x] : null);

  // Body build: skinny people lose the outer torso column, broad ones get a wider chest.
  if (dir !== 'side') {
    if (l.build === 0) for (const y of [8, 9, 10]) { set(3, y, OUTLINE); set(10, y, OUTLINE); }
    if (l.build === 2) for (const y of [7]) { set(1, y, OUTLINE); set(12, y, OUTLINE); set(2, y, torso); set(11, y, torso); }
  }

  // ----- The top -----
  const torsoRows = dir === 'side' ? [7, 8, 9, 10, 11] : [7, 8, 9, 10, 11];
  const tx0 = dir === 'side' ? 4 : 3;
  const tx1 = dir === 'side' ? 8 : 10;
  const isTorso = (x: number, y: number) => get(x, y) === torso && torsoRows.includes(y) && x >= tx0 && x <= tx1;
  if (top === 'tshirt' && dir !== 'side') { set(2, 8, torso); set(11, 8, torso); } // short sleeves
  if (top === 'tshirt' && dir === 'side') set(6, 8, torso);
  if (top === 'flannel') {
    for (const y of torsoRows) for (let x = tx0; x <= tx1; x++) if (isTorso(x, y) && (x + y) % 2) set(x, y, shade(torso, 0.72));
  }
  if (top === 'jacket' && dir === 'down') {
    for (const y of [7, 8, 9, 10, 11]) { set(6, y, '#c8c0b0'); set(7, y, '#c8c0b0'); }
    set(6, 7, shade(torso, 0.8)); set(7, 7, shade(torso, 0.8));
  }
  if (top === 'hoodie') {
    if (dir === 'down') { set(4, 6, torso); set(9, 6, torso); set(5, 10, shade(torso, 0.75)); set(6, 10, shade(torso, 0.75)); set(7, 10, shade(torso, 0.75)); set(8, 10, shade(torso, 0.75)); }
    if (dir === 'up') for (const x of [4, 5, 6, 7, 8, 9]) set(x, 6, torso);
    if (dir === 'side') { set(8, 6, torso); set(9, 5, torso); }
  }
  if (top === 'overalls') {
    // A light shirt on top, the overall's bib and straps over it
    for (const y of [7, 8]) for (let x = tx0; x <= tx1; x++) if (get(x, y) === torso) set(x, y, shirtUnder);
    if (dir === 'down') { set(4, 7, torso); set(9, 7, torso); set(4, 8, torso); set(9, 8, torso); set(6, 9, '#c8b060'); }
    if (dir === 'up') { set(5, 7, torso); set(8, 7, torso); set(5, 8, torso); set(8, 8, torso); }
    if (dir === 'side') { set(6, 7, torso); set(5, 8, torso); }
  }
  if (top === 'vest') {
    // A dark padded vest over a shirt: the shirt shows at the collar
    if (dir === 'down') { set(6, 7, topCol); set(7, 7, topCol); set(6, 8, topCol); }
    for (const y of torsoRows) for (let x = tx0; x <= tx1; x++) if (isTorso(x, y) && y === 9) set(x, y, shade(torso, 1.25));
  }
  if (dir === 'up') for (const y of [8, 9, 10]) if (get(6, y) === torso) set(6, y, shade(torso, 0.85)); // back seam

  // ----- Hair and hats -----
  if (dir !== 'up') {
    if (hair === 'long') {
      if (dir === 'down') for (const y of [3, 4, 5]) { set(4, y, hairCol); set(9, y, hairCol); }
      else for (const y of [3, 4, 5]) { set(8, y, hairCol); set(9, y, hairCol); }
    }
    if (hair === 'mohawk') {
      if (dir === 'down') { for (const x of [4, 5, 8, 9]) { set(x, 1, skin); set(x, 2, skin); } }
      else { for (const x of [4, 5, 6]) set(x, 2, skin); set(4, 1, skin); }
    }
  } else {
    if (hair === 'long') for (const y of [6, 7]) for (const x of [5, 6, 7, 8]) set(x, y, hairCol);
    if (hair === 'ponytail') { set(6, 6, hairCol); set(7, 6, hairCol); set(6, 7, hairCol); set(7, 7, hairCol); set(7, 8, hairCol); }
    if (hair === 'mohawk') for (const y of [1, 2, 3, 4, 5]) { set(4, y, skin); set(5, y, skin); set(8, y, skin); set(9, y, skin); }
  }
  if (hair === 'ponytail' && dir === 'side') { set(10, 3, hairCol); set(11, 4, hairCol); set(11, 5, hairCol); set(12, 5, OUTLINE); set(10, 2, OUTLINE); }
  if (hair === 'cap' || hair === 'beanie' || hair === 'bandana') {
    const band = hair === 'bandana' ? '#8a2a22' : hatCol;
    const rowsHat = hair === 'bandana' ? [2] : [1, 2];
    for (const y of rowsHat) for (let x = 0; x < W; x++) if (get(x, y) === hairCol || get(x, y) === skin) set(x, y, band);
    if (hair === 'beanie') for (let x = 0; x < W; x++) if (get(x, 2) === band) set(x, 2, shade(band, 1.3));
    if (hair === 'cap' && dir === 'down') for (let x = 4; x <= 9; x++) set(x, 3, shade(band, 0.7));
    if (hair === 'cap' && dir === 'side') { set(1, 3, shade(band, 0.7)); set(2, 3, shade(band, 0.7)); set(0, 3, OUTLINE); }
  }

  // ----- Face details -----
  if (dir === 'down') {
    if (face === 'beard') { for (let x = 4; x <= 9; x++) set(x, 5, hairCol); set(5, 6, hairCol); set(6, 6, hairCol); set(7, 6, hairCol); set(8, 6, hairCol); }
    if (face === 'stubble') for (let x = 5; x <= 8; x++) set(x, 5, shade(skin, 0.78));
    if (face === 'glasses') { set(4, 4, '#3a3a3a'); set(6, 4, '#3a3a3a'); set(7, 4, '#3a3a3a'); set(9, 4, '#3a3a3a'); }
    if (face === 'scar') { set(8, 3, '#c46a5a'); set(9, 4, '#c46a5a'); set(8, 5, '#c46a5a'); }
    if (face === 'eyepatch') { set(5, 4, '#0a0a0a'); set(4, 3, '#0a0a0a'); set(6, 3, '#0a0a0a'); }
    if (face === 'bandage') { for (let x = 4; x <= 9; x++) set(x, 2, '#e8e2d4'); set(8, 2, '#b04a3a'); }
  } else if (dir === 'side') {
    if (face === 'beard') { for (const x of [3, 4, 5, 6, 7]) set(x, 5, hairCol); set(4, 6, hairCol); set(5, 6, hairCol); }
    if (face === 'stubble') for (const x of [3, 4, 5]) set(x, 5, shade(skin, 0.78));
    if (face === 'glasses') { set(2, 4, '#3a3a3a'); set(4, 4, '#3a3a3a'); }
    if (face === 'scar') { set(4, 3, '#c46a5a'); set(5, 4, '#c46a5a'); }
    if (face === 'eyepatch') { set(3, 4, '#0a0a0a'); set(4, 3, '#0a0a0a'); set(5, 3, '#0a0a0a'); }
    if (face === 'bandage') for (const x of [3, 4, 5, 6, 7, 8, 9]) if (get(x, 2) !== OUTLINE) set(x, 2, '#e8e2d4');
  } else if (face === 'bandage') for (let x = 4; x <= 9; x++) set(x, 2, '#e8e2d4');

  // ----- The weapon in hand -----
  drawWeapon(g, dir, gun ? 'pistol' : l.weapon);
  return g;
}

const STEEL = '#9a9c98';
const STEEL_DARK = '#5a5c58';
const WOOD = '#8a6440';
const GRIP = '#2a2622';

/** The weapon sits in the right hand: screen-left when facing down, in front when facing left. */
function drawWeapon(g: Grid, dir: Dir, w: Melee | 'pistol'): void {
  const set = (x: number, y: number, c: string) => {
    if (y >= 0 && y < H && x >= 0 && x < W) g[y][x] = c;
  };
  if (dir === 'down') {
    // Hand at (2,11): weapons hang down or rest up against the shoulder
    if (w === 'knife') { set(1, 12, GRIP); set(1, 13, STEEL); set(1, 14, STEEL); }
    if (w === 'machete') { set(1, 12, GRIP); for (const y of [13, 14, 15]) set(1, y, STEEL); set(0, 15, STEEL_DARK); }
    if (w === 'bat') { for (const y of [6, 7, 8, 9, 10]) set(1, y, WOOD); set(0, 6, WOOD); set(0, 7, WOOD); set(1, 11, GRIP); }
    if (w === 'pipe') for (const y of [7, 8, 9, 10, 11]) set(1, y, STEEL_DARK);
    if (w === 'crowbar') { set(1, 12, '#7a2a22'); set(1, 13, '#7a2a22'); set(1, 14, '#7a2a22'); set(0, 14, '#7a2a22'); }
    if (w === 'pistol') { set(1, 11, GRIP); set(1, 12, STEEL_DARK); }
  } else if (dir === 'side') {
    // Hand at (6,11), facing left: hold it out in front
    if (w === 'knife') { set(3, 11, STEEL); set(2, 11, STEEL); }
    if (w === 'machete') { for (const x of [1, 2, 3]) set(x, 11, STEEL); set(1, 10, STEEL_DARK); }
    if (w === 'bat') { set(4, 10, WOOD); set(3, 9, WOOD); set(2, 8, WOOD); set(1, 7, WOOD); set(2, 7, WOOD); }
    if (w === 'pipe') { set(4, 10, STEEL_DARK); set(3, 9, STEEL_DARK); set(2, 8, STEEL_DARK); }
    if (w === 'crowbar') { set(3, 11, '#7a2a22'); set(2, 11, '#7a2a22'); set(1, 10, '#7a2a22'); }
    if (w === 'pistol') { set(3, 10, STEEL_DARK); set(2, 10, STEEL_DARK); set(4, 11, GRIP); }
  } else {
    // Facing away: the weapon shows past the right side
    if (w === 'bat') for (const y of [6, 7, 8, 9, 10]) set(12, y, WOOD);
    else if (w === 'pipe') for (const y of [7, 8, 9, 10]) set(12, y, STEEL_DARK);
    else if (w === 'machete') for (const y of [12, 13, 14]) set(12, y, STEEL);
    else set(12, 12, w === 'pistol' ? STEEL_DARK : STEEL);
  }
}

// ---------- Making the frames ----------

const cache = new Map<string, Img[]>();

/** The nine walking frames for this look, graded like the rest of the game's people. */
export function personFrames(l: Look, skill: SkillId, gun = false): Img[] {
  const key = `${l.build}.${l.skin}.${l.hair}.${l.hairColor}.${l.face}.${l.top}.${l.topColor}.${l.pants}.${l.weapon}|${skill}|${gun}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const frames: Img[] = [];
  for (const dir of ['down', 'side', 'up'] as Dir[]) {
    for (let step = 0; step < 3; step++) frames.push(paint(frameGrid(dir, step, l, skill, gun)));
  }
  cache.set(key, frames);
  return frames;
}

function paint(g: Grid): HTMLCanvasElement {
  const [c, x] = canvasOf(W, H);
  const img = x.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let i = 0; i < W; i++) {
      const col = g[y][i];
      if (!col) continue;
      const n = parseInt(col.slice(1), 16);
      const [r, gg, b]: Rgb = col === OUTLINE ? [14, 13, 11] : gradeSurvivor((n >> 16) & 255, (n >> 8) & 255, n & 255);
      const k = (y * W + i) * 4;
      img.data[k] = r;
      img.data[k + 1] = gg;
      img.data[k + 2] = b;
      img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** A small picture of someone (facing down) as a data URL, for cards in the panels. */
const portraits = new Map<string, string>();
export function portraitUrl(l: Look, skill: SkillId): string {
  const key = JSON.stringify(l) + skill;
  const hit = portraits.get(key);
  if (hit) return hit;
  const im = personFrames(l, skill)[0];
  const [c, x] = canvasOf(W * 3, H * 3);
  x.imageSmoothingEnabled = false;
  x.drawImage(im, 0, 0, W * 3, H * 3);
  const url = c.toDataURL();
  portraits.set(key, url);
  return url;
}
