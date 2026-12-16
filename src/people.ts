// Every survivor's own look: picked from parts when they join, then drawn pixel by pixel by
// the game itself (no tileset needed), in every pose they need: walking, standing, swinging,
// shooting and working, each facing down, sideways (drawn facing left) and up.

import { SKILLS, SkillId } from './data';
import { Img, Rgb, canvasOf, gradeSurvivor } from './art';
import type { BackId, BodyId, GunId, HeadId } from './gear';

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
  outfit?: Outfit; // a faction's uniform, worn over everything else
  // Gear (see gear.ts)
  gun?: GunId;
  head?: HeadId | null;
  body?: BodyId | null;
  back?: BackId | null;
}

/** Faction uniforms: Tollmen scrap armour, Choir robes, Mercy Ward scrubs, Grid hi-vis and hard hats. */
export type Outfit = 'scrap' | 'robe' | 'scrubs' | 'hivis' | 'suit' | 'ash' | 'army' | 'farm' | 'prison' | 'watch';

/** A member of a faction: their own face and build, in the faction's uniform. */
export function factionLook(outfit: Outfit, rnd: () => number = Math.random): Look {
  const l = randomLook(rnd);
  l.outfit = outfit;
  const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];
  if (outfit === 'scrap') {
    l.hair = pick([0, 5, 8, 4]); // buzz, mohawk, bandana, bald
    l.face = pick([4, 7, 2, 5]);
    l.weapon = pick<Melee>(['pipe', 'crowbar', 'bat']);
  } else if (outfit === 'robe' || outfit === 'ash') {
    l.hair = pick([0, 1, 2, 3, 4]); // no hats under the hood
    l.face = pick([0, 1, 6]);
    l.weapon = 'knife';
  } else if (outfit === 'scrubs') {
    l.hair = pick([1, 2, 3, 0]);
    l.face = pick([0, 3]);
    l.weapon = pick<Melee>(['knife', 'pipe']);
  } else if (outfit === 'army') {
    l.hair = 6; // a helmet, drawn like a cap
    l.face = pick([0, 4, 5]);
    l.weapon = 'knife';
  } else if (outfit === 'farm') {
    l.hair = 6; // a feed-store cap
    l.face = pick([0, 2, 7]);
    l.weapon = pick<Melee>(['machete', 'pipe']);
  } else if (outfit === 'prison') {
    l.hair = pick([0, 4, 0, 8]); // buzz, bald, a bandana
    l.face = pick([2, 4, 7, 0]);
    l.weapon = pick<Melee>(['bat', 'pipe', 'knife']);
  } else if (outfit === 'watch') {
    l.hair = pick([1, 3, 6, 7]);
    l.face = pick([0, 1, 3]);
    l.weapon = pick<Melee>(['bat', 'knife']);
  } else if (outfit === 'suit') {
    l.hair = pick([0, 1, 3, 4]); // shop clothes and suits
    l.face = pick([0, 1, 3, 7]);
    l.weapon = pick<Melee>(['bat', 'pipe']);
  } else {
    l.hair = 6; // the hard hat is drawn like a cap
    l.weapon = pick<Melee>(['crowbar', 'pipe']);
  }
  return l;
}

const SKIN = ['#f0c8a4', '#dba67c', '#b97c54', '#8c5a3a', '#5f3d27'];
const HAIR_COLOR = ['#1c1814', '#3e2a1c', '#6e4a2c', '#a87c44', '#d6c48e', '#8c8a86', '#9a3a22'];
const HAIR = ['buzz', 'short', 'long', 'ponytail', 'bald', 'mohawk', 'cap', 'beanie', 'bandana'] as const;
const FACE = ['none', 'none', 'beard', 'glasses', 'scar', 'eyepatch', 'bandage', 'stubble'] as const;
const TOPS = ['tshirt', 'hoodie', 'jacket', 'overalls', 'vest', 'flannel'] as const;
const TOP_COLOR = ['#7a3a32', '#3c5a7a', '#4e6a3a', '#8a7444', '#5a4a6a', '#3a3a3a', '#9a6a3a', '#6a7a7a', '#a8a090'];
const PANTS = ['#34486a', '#6a5e44', '#26262a', '#55544e', '#4a3828'];
const MELEE: Melee[] = ['knife', 'bat', 'pipe', 'machete', 'crowbar'];

/** The parts of a look you can change on the start screen, and how many of each there are. */
export const LOOK_PARTS: { key: Exclude<keyof Look, 'outfit' | 'gun' | 'head' | 'body' | 'back'>; name: string; n: number }[] = [
  { key: 'build', name: 'Build', n: 3 },
  { key: 'skin', name: 'Skin', n: SKIN.length },
  { key: 'hair', name: 'Hair', n: HAIR.length },
  { key: 'hairColor', name: 'Hair colour', n: HAIR_COLOR.length },
  { key: 'face', name: 'Face', n: FACE.length },
  { key: 'top', name: 'Top', n: TOPS.length },
  { key: 'topColor', name: 'Top colour', n: TOP_COLOR.length },
  { key: 'pants', name: 'Trousers', n: PANTS.length },
  { key: 'weapon', name: 'Weapon', n: MELEE.length },
];

/** Steps one part of a look to the next (or previous) choice. */
export function stepLook(l: Look, key: (typeof LOOK_PARTS)[number]['key'], dir: number): void {
  if (key === 'weapon') {
    l.weapon = MELEE[(MELEE.indexOf(l.weapon) + dir + MELEE.length) % MELEE.length];
    return;
  }
  const n = LOOK_PARTS.find((p) => p.key === key)!.n;
  l[key] = ((l[key] as number) + dir + n) % n;
  if (key === 'face' && l.face === 1) l.face = (1 + dir + n) % n; // the second clean face looks just like the first
}

/** What one part of a look is, in words, for the start screen. */
export function partText(l: Look, key: (typeof LOOK_PARTS)[number]['key']): string {
  if (key === 'weapon') return l.weapon.charAt(0).toUpperCase() + l.weapon.slice(1);
  if (key === 'build') return ['Skinny', 'Average', 'Broad'][l.build];
  if (key === 'hair') return HAIR_NAMES[HAIR[l.hair % HAIR.length]];
  if (key === 'face') return FACE_NAMES[FACE[l.face % FACE.length]];
  if (key === 'top') return TOP_NAMES[TOPS[l.top % TOPS.length]];
  return `${(l[key] as number) + 1}`;
}

/** The colour behind a colour part, for a swatch. */
export function partColor(l: Look, key: (typeof LOOK_PARTS)[number]['key']): string | null {
  if (key === 'skin') return SKIN[l.skin % SKIN.length];
  if (key === 'hairColor') return HAIR_COLOR[l.hairColor % HAIR_COLOR.length];
  if (key === 'topColor') return TOP_COLOR[l.topColor % TOP_COLOR.length];
  if (key === 'pants') return PANTS[l.pants % PANTS.length];
  return null;
}

const HAIR_NAMES: Record<(typeof HAIR)[number], string> = {
  buzz: 'Buzz cut', short: 'Short', long: 'Long', ponytail: 'Ponytail', bald: 'Bald', mohawk: 'Mohawk', cap: 'Cap', beanie: 'Beanie', bandana: 'Bandana',
};
const FACE_NAMES: Record<(typeof FACE)[number], string> = {
  none: 'Clean', beard: 'Beard', glasses: 'Glasses', scar: 'Scar', eyepatch: 'Eyepatch', bandage: 'Bandage', stubble: 'Stubble',
};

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


// ---------- Drawing ----------
// Parts are laid out on a 14x17 grid (head rows 0-6, body 7-12, legs 13-16) and placed on a
// 16x20 canvas, with room around them for a raised weapon and the walking bounce.

export type Dir = 'down' | 'side' | 'up';
export type Pose = 'walk' | 'idle' | 'melee' | 'shoot' | 'work';
export type PersonSprites = Record<Dir, Record<Pose, Img[]>>;

const CW = 16;
const CH = 20;
const OX = 1;
const OY = 3;

const DOWN_HEAD = [
  '....oooooo....',
  '...ohhhhhho...',
  '...ohhhhhho...',
  '...osssssso...',
  '...osesseso...',
  '...osssssso...',
  '....oossoo....',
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
const FRONT_TORSO = [
  '..otttttttto..',
  '..otttttttto..',
  '..otttttttto..',
  '..otttttttto..',
  '..otttttttto..',
  '..oppppppppo..',
];
const SIDE_TORSO = [
  '...ottttto....',
  '...ottttto....',
  '...ottttto....',
  '...ottttto....',
  '...ottttto....',
  '...opppppo....',
];
const BLANK = '..............';
const FRONT_LEGS = {
  stand: ['..opppoopppo..', '..opppoopppo..', '..obbboobbbo..', '..oooo..oooo..'],
  liftL: ['..opppoopppo..', '..obbboopppo..', '..oooo.obbbo..', '........oooo..'],
  liftR: ['..opppoopppo..', '..opppoobbbo..', '..obbbo.oooo..', '..oooo........'],
  crouch: [BLANK, BLANK, '.obbbo..obbbo.', '.ooooo..ooooo.'],
};
const SIDE_LEGS = {
  stand: ['...opppppo....', '...opppppo....', '...obbbbbo....', '...ooooooo....'],
  apart: ['...opppppo....', '..oppooppo....', '.obbo..obbo...', '.oooo..oooo...'],
  pass: ['...opppppo....', '..obpppo......', '...obbbo......', '...ooooo......'],
  crouch: [BLANK, BLANK, '..obbbbbo.....', '..ooooooo.....'],
};

type Arm = 'rest' | 'fwd' | 'back' | 'raise' | 'strike' | 'aim' | 'recoil' | 'workUp' | 'workDown';
type Weapon = Melee | GunId;
const isGun = (w: Weapon) => w === 'pistol' || w === 'shotgun' || w === 'rifle';
interface Spec { by: number; headBy?: number; legs: string[]; main: Arm; off: Arm; weapon: Weapon | null }

const OUTLINE = '#0e0d0b';
const EYE = '#16120e';
const BOOTS = '#2a241e';
const STEEL = '#9a9c98';
const STEEL_DARK = '#5a5c58';
const WOOD = '#8a6440';
const RED_BAR = '#7a2a22';
const GUN = '#3a3a38';
const FLASH = '#ffe08a';
const FLASH2 = '#ff9a3a';

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

type Px = (string | null)[][];
const blank = (w: number, h: number): Px => Array.from({ length: h }, () => Array<string | null>(w).fill(null));

/** The colors of one person. */
interface Palette {
  skin: string; hair: string; torso: string; sleeve: string; pants: string; hat: string; skill: string;
  top: (typeof TOPS)[number]; hairStyle: (typeof HAIR)[number]; face: (typeof FACE)[number]; topCol: string; under: string;
  outfit?: Outfit;
  head?: HeadId | null;
  body?: BodyId | null;
  back?: BackId | null;
}

function paletteOf(l: Look, skill: SkillId, band?: string): Palette {
  const top = TOPS[l.top % TOPS.length];
  const topCol = TOP_COLOR[l.topColor % TOP_COLOR.length];
  const skin = SKIN[l.skin % SKIN.length];
  const under = top === 'overalls' ? '#b8b0a0' : topCol;
  const torso = top === 'vest' ? '#3a3e36' : top === 'overalls' ? shade(topCol, 0.85) : topCol;
  const p: Palette = {
    skin, top, topCol, under, torso,
    hair: HAIR_COLOR[l.hairColor % HAIR_COLOR.length],
    sleeve: top === 'tshirt' || top === 'vest' ? skin : under,
    pants: top === 'overalls' ? shade(topCol, 0.85) : PANTS[l.pants % PANTS.length],
    hat: shade(TOP_COLOR[(l.topColor + 3) % TOP_COLOR.length], 0.9),
    skill: band ?? SKILLS[skill].color,
    hairStyle: HAIR[l.hair % HAIR.length],
    face: FACE[l.face % FACE.length],
    outfit: l.outfit,
    head: l.outfit ? null : l.head,
    body: l.outfit ? null : l.body,
    back: l.outfit ? null : l.back,
  };
  // Clothes from gear
  if (p.body === 'hoodie') Object.assign(p, { top: 'hoodie', torso: '#2c2e32', topCol: '#2c2e32', sleeve: '#2c2e32', under: '#2c2e32' });
  if (p.body === 'overalls') Object.assign(p, { top: 'overalls', topCol: '#3c5a7a', torso: shade('#3c5a7a', 0.85), pants: shade('#3c5a7a', 0.85), under: '#b8b0a0', sleeve: '#b8b0a0' });
  if (p.body === 'policevest') Object.assign(p, { top: 'vest', torso: '#262c40', topCol: '#262c40' });
  if (p.body === 'riotarmour') Object.assign(p, { top: 'jacket', torso: '#24262a', topCol: '#24262a', sleeve: '#2e3034', under: '#2e3034', pants: '#232427' });
  if (p.body === 'hazmat') Object.assign(p, { top: 'jacket', torso: '#c9a832', topCol: '#c9a832', sleeve: '#b8982c', pants: '#b8982c', under: '#c9a832' });
  if (p.body === 'scrubs') Object.assign(p, { top: 'jacket', torso: '#3f8a82', topCol: '#3f8a82', sleeve: '#3f8a82', pants: '#3a7a72', under: '#3f8a82' });
  // Uniforms replace the everyday clothes
  if (l.outfit === 'scrap') Object.assign(p, { top: 'vest', torso: '#5e5446', topCol: '#7a6a54', sleeve: '#4a4038', pants: '#3a3530' });
  if (l.outfit === 'ash') Object.assign(p, { top: 'hoodie', torso: '#3a3430', topCol: '#3a3430', sleeve: '#3a3430', pants: '#2e2a26', under: '#3a3430' }); // Choir robes, blackened with soot
  if (l.outfit === 'robe') Object.assign(p, { top: 'hoodie', torso: '#77766c', topCol: '#77766c', sleeve: '#77766c', pants: '#6a695f', under: '#77766c' });
  if (l.outfit === 'scrubs') Object.assign(p, { top: 'jacket', torso: '#3f8a82', topCol: '#3f8a82', sleeve: '#3f8a82', pants: '#3a7a72', under: '#3f8a82' });
  if (l.outfit === 'suit') Object.assign(p, { top: 'jacket', torso: '#3c3e44', topCol: '#3c3e44', sleeve: '#3c3e44', pants: '#2a2b30', under: '#d0ccc0' });
  if (l.outfit === 'farm') Object.assign(p, { top: 'overalls', torso: '#3f4d68', topCol: '#4a5a7a', sleeve: '#8a4a3a', pants: '#3f4d68', under: '#8a4a3a', hat: '#a88a50', hairStyle: 'cap' }); // overalls over flannel
  if (l.outfit === 'prison') Object.assign(p, { top: 'jacket', torso: '#c86a2a', topCol: '#c86a2a', sleeve: '#c86a2a', pants: '#b05c22', under: '#c86a2a' }); // prison orange
  if (l.outfit === 'watch') Object.assign(p, { top: 'jacket', torso: '#5a4a3a', topCol: '#5a4a3a', sleeve: '#5a4a3a', pants: '#34486a', under: '#a8a090' }); // town clothes, a work jacket
  if (l.outfit === 'army') Object.assign(p, { top: 'jacket', torso: '#5a6240', topCol: '#5a6240', sleeve: '#5a6240', pants: '#4a5034', under: '#4a5034', hat: '#4e5636', hairStyle: 'cap' });
  if (l.outfit === 'hivis') Object.assign(p, { top: 'tshirt', torso: '#d8742a', topCol: '#d8742a', sleeve: '#4a4a46', pants: '#3a3e4a', hat: '#e0c040', hairStyle: 'cap' });
  return p;
}

function fromTemplate(rows: string[], p: Palette): Px {
  return rows.map((r) => [...r].map((ch) => {
    switch (ch) {
      case 'o': return OUTLINE;
      case 'h': return p.hairStyle === 'bald' ? p.skin : p.hair;
      case 's': return p.skin;
      case 'e': return EYE;
      case 't': return p.torso;
      case 'p': return p.pants;
      case 'b': return BOOTS;
      default: return null;
    }
  }));
}

/** The head with its hair or hat and face details, in head rows 0-6. */
function headOf(dir: Dir, p: Palette): Px {
  const g = fromTemplate(dir === 'down' ? DOWN_HEAD : dir === 'up' ? UP_HEAD : SIDE_HEAD, p);
  const set = (x: number, y: number, c: string) => { if (g[y] && x >= 0 && x < 14) g[y][x] = c; };
  const get = (x: number, y: number) => g[y]?.[x] ?? null;
  const { skin, hair, hairStyle, face, torso } = p;
  if (dir !== 'up') {
    if (hairStyle === 'long') {
      if (dir === 'down') for (const y of [3, 4, 5]) { set(4, y, hair); set(9, y, hair); }
      else for (const y of [3, 4, 5]) { set(8, y, hair); set(9, y, hair); }
    }
    if (hairStyle === 'mohawk') {
      if (dir === 'down') for (const x of [4, 5, 8, 9]) { set(x, 1, skin); set(x, 2, skin); }
      else { for (const x of [4, 5, 6]) set(x, 2, skin); set(4, 1, skin); }
    }
  } else {
    if (hairStyle === 'long') for (const x of [5, 6, 7, 8]) set(x, 6, hair);
    if (hairStyle === 'ponytail') { set(6, 6, hair); set(7, 6, hair); }
    if (hairStyle === 'mohawk') for (const y of [1, 2, 3, 4, 5]) { set(4, y, skin); set(5, y, skin); set(8, y, skin); set(9, y, skin); }
  }
  if (hairStyle === 'ponytail' && dir === 'side') { set(10, 3, hair); set(11, 4, hair); set(11, 5, hair); set(12, 5, OUTLINE); set(10, 2, OUTLINE); }
  if (hairStyle === 'cap' || hairStyle === 'beanie' || hairStyle === 'bandana') {
    const band = hairStyle === 'bandana' ? '#8a2a22' : p.hat;
    for (const y of hairStyle === 'bandana' ? [2] : [1, 2]) for (let x = 0; x < 14; x++) if (get(x, y) === hair || get(x, y) === skin) set(x, y, band);
    if (hairStyle === 'beanie') for (let x = 0; x < 14; x++) if (get(x, 2) === band) set(x, 2, shade(band, 1.3));
    if (hairStyle === 'cap' && dir === 'down') for (let x = 4; x <= 9; x++) set(x, 3, shade(band, 0.7));
    if (hairStyle === 'cap' && dir === 'side') { set(1, 3, shade(band, 0.7)); set(2, 3, shade(band, 0.7)); set(0, 3, OUTLINE); }
  }
  if (dir === 'down') {
    if (face === 'beard') { for (let x = 4; x <= 9; x++) set(x, 5, hair); for (let x = 5; x <= 8; x++) set(x, 6, hair); }
    if (face === 'stubble') for (let x = 5; x <= 8; x++) set(x, 5, shade(skin, 0.78));
    if (face === 'glasses') for (const x of [4, 6, 7, 9]) set(x, 4, '#3a3a3a');
    if (face === 'scar') { set(8, 3, '#c46a5a'); set(9, 4, '#c46a5a'); set(8, 5, '#c46a5a'); }
    if (face === 'eyepatch') { set(5, 4, '#0a0a0a'); set(4, 3, '#0a0a0a'); set(6, 3, '#0a0a0a'); }
    if (face === 'bandage') { for (let x = 4; x <= 9; x++) set(x, 2, '#e8e2d4'); set(8, 2, '#b04a3a'); }
  } else if (dir === 'side') {
    if (face === 'beard') { for (const x of [3, 4, 5, 6, 7]) set(x, 5, hair); set(4, 6, hair); set(5, 6, hair); }
    if (face === 'stubble') for (const x of [3, 4, 5]) set(x, 5, shade(skin, 0.78));
    if (face === 'glasses') { set(2, 4, '#3a3a3a'); set(4, 4, '#3a3a3a'); }
    if (face === 'scar') { set(4, 3, '#c46a5a'); set(5, 4, '#c46a5a'); }
    if (face === 'eyepatch') { set(3, 4, '#0a0a0a'); set(4, 3, '#0a0a0a'); set(5, 3, '#0a0a0a'); }
    if (face === 'bandage') for (const x of [3, 4, 5, 6, 7, 8, 9]) if (get(x, 2) !== OUTLINE) set(x, 2, '#e8e2d4');
  } else if (face === 'bandage') for (let x = 4; x <= 9; x++) set(x, 2, '#e8e2d4');
  // A hoodie's hood shows around the neck
  if (p.top === 'hoodie') {
    if (dir === 'down') { set(4, 6, torso); set(9, 6, torso); }
    if (dir === 'up') for (const x of [4, 5, 6, 7, 8, 9]) set(x, 6, torso);
    if (dir === 'side') { set(8, 6, torso); set(9, 5, torso); }
  }
  // Uniform details on the head
  if (p.outfit === 'robe' || p.outfit === 'ash') {
    // The hood is up: it covers the hair
    const hood = shade(torso, 0.9);
    for (let y = 1; y <= 5; y++) for (let x = 0; x < 14; x++) if (g[y][x] === p.hair || (y <= 2 && g[y][x] === skin)) set(x, y, hood);
  }
  // Gear on the head
  if (p.head === 'hood') {
    const hood = '#26262a';
    for (let y = 1; y <= 5; y++) for (let x = 0; x < 14; x++) if (g[y][x] === p.hair || g[y][x] === p.hat || ((y <= 2 || dir === 'up') && g[y][x] === skin)) set(x, y, hood);
  }
  if (p.head === 'bikehelmet' || p.head === 'riothelmet') {
    const shell = p.head === 'bikehelmet' ? '#b8402a' : '#2a2c30';
    for (const y of [1, 2]) for (let x = 0; x < 14; x++) {
      const c = get(x, y);
      if (c && c !== OUTLINE && c !== EYE) set(x, y, shell);
    }
    for (let x = 0; x < 14; x++) if (get(x, 1) === shell) { set(x, 1, shade(shell, 1.35)); break; } // a glint
    if (p.head === 'bikehelmet') for (let x = 0; x < 14; x++) if (get(x, 2) === shell && x % 3 === 0) set(x, 2, '#1c1a18'); // vents
    if (p.head === 'riothelmet' && dir !== 'up') {
      // The visor over the eyes
      const visor = '#7a98a8';
      for (let x = 0; x < 14; x++) if (get(x, 3) === skin || get(x, 3) === p.hair) set(x, 3, visor);
      for (let x = 0; x < 14; x++) if (get(x, 4) === EYE) set(x, 4, shade(visor, 0.6));
    }
  }
  if (p.outfit === 'scrubs') {
    const mask = '#d4e2de';
    if (dir === 'down') for (let x = 4; x <= 9; x++) set(x, 5, mask);
    if (dir === 'side') for (const x of [2, 3, 4, 5]) set(x, 5, mask);
  }
  return g;
}

/** The body (rows 7-12 as rows 0-5) with the outfit's details. */
function torsoOf(dir: Dir, p: Palette, build: number): Px {
  const g = fromTemplate(dir === 'side' ? SIDE_TORSO : FRONT_TORSO, p);
  const set = (x: number, y: number, c: string) => { if (g[y] && x >= 0 && x < 14) g[y][x] = c; };
  const isT = (x: number, y: number) => g[y]?.[x] === p.torso && y < 5;
  const [x0, x1] = dir === 'side' ? [4, 8] : [3, 10];
  if (dir !== 'side') {
    if (build === 0) for (const y of [1, 2, 3]) { set(3, y, OUTLINE); set(10, y, OUTLINE); }
    if (build === 2) { set(1, 0, OUTLINE); set(12, 0, OUTLINE); set(2, 0, p.torso); set(11, 0, p.torso); }
  }
  const { top, torso } = p;
  if (top === 'flannel') for (let y = 0; y < 5; y++) for (let x = x0; x <= x1; x++) if (isT(x, y) && (x + y) % 2) set(x, y, shade(torso, 0.72));
  if (top === 'jacket' && dir === 'down' && !p.outfit) { for (let y = 1; y < 5; y++) { set(6, y, '#c8c0b0'); set(7, y, '#c8c0b0'); } }
  if (top === 'hoodie' && dir === 'down') for (const x of [5, 6, 7, 8]) set(x, 3, shade(torso, 0.75));
  if (top === 'overalls') {
    for (const y of [0, 1]) for (let x = x0; x <= x1; x++) if (isT(x, y)) set(x, y, p.under);
    if (dir === 'down') { set(4, 0, torso); set(9, 0, torso); set(4, 1, torso); set(9, 1, torso); set(6, 2, '#c8b060'); }
    if (dir === 'up') { set(5, 0, torso); set(8, 0, torso); set(5, 1, torso); set(8, 1, torso); }
    if (dir === 'side') { set(6, 0, torso); set(5, 1, torso); }
  }
  if (top === 'vest') {
    if (dir === 'down') { set(6, 0, p.topCol); set(7, 0, p.topCol); set(6, 1, p.topCol); }
    for (let x = x0; x <= x1; x++) if (isT(x, 2)) set(x, 2, shade(torso, 1.25));
  }
  if (dir === 'up') for (const y of [1, 2, 3]) if (isT(6, y)) set(6, y, shade(torso, 0.85)); // the back seam
  // Uniform details on the body
  if (p.outfit === 'scrap') {
    // Plates cut from road signs, and a tyre for a belt
    for (let y = 0; y < 4; y++) for (let x = x0; x <= x1; x++) if (isT(x, y) && (x + 2 * y) % 4 === 0) set(x, y, '#8c8c82');
    if (isT(x0 + 1, 1)) set(x0 + 1, 1, '#9a3a2a');
    if (isT(x0 + 2, 1)) set(x0 + 2, 1, '#9a3a2a');
    for (let x = x0; x <= x1; x++) if (isT(x, 4)) set(x, 4, '#262422');
  }
  if (p.outfit === 'suit') for (let x = x0; x <= x1; x++) if (isT(x, 1) && (x === x0 || x === x1)) set(x, 1, '#8c8c88'); // grey armbands
  if (p.outfit === 'hivis') for (const y of [2, 3]) for (let x = x0; x <= x1; x++) if (isT(x, y) && y === 2) set(x, y, '#ece27a');
  if (p.outfit === 'robe') for (let x = x0; x <= x1; x++) if (isT(x, 4)) set(x, 4, '#b8a070'); // a rope belt
  if (p.outfit === 'ash') for (let x = x0; x <= x1; x++) if (isT(x, 4)) set(x, 4, '#c04a20'); // a red cord where the rope was
  if (p.outfit === 'scrubs' && dir === 'down') { set(6, 0, p.skin); set(7, 0, p.skin); }
  // Gear on the body
  if (p.body === 'policevest') for (let x = x0; x <= x1; x++) if (isT(x, 1) && (dir === 'up' || x % 2)) set(x, 1, '#c8c49a');
  if (p.body === 'riotarmour') {
    for (let y = 0; y < 4; y++) for (let x = x0; x <= x1; x++) if (isT(x, y) && (x + y) % 3 === 0) set(x, y, '#3e4248');
    if (dir !== 'side') { set(x0, 0, '#4a4e54'); set(x1, 0, '#4a4e54'); }
  }
  if (p.body === 'scrubs' && dir === 'down') { set(6, 0, p.skin); set(7, 0, p.skin); }
  if (p.body === 'hazmat') for (let x = x0; x <= x1; x++) if (isT(x, 3)) set(x, 3, '#2a2a2a'); // taped seam at the waist
  return g;
}

/** Points along a weapon, from next to the hand outward. */
function weaponLine(x: number, y: number, dx: number, dy: number, n: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) pts.push([x + dx * i, y + dy * i]);
  return pts;
}

const WEAPON_LEN: Record<Weapon, number> = { knife: 2, machete: 3, crowbar: 3, pipe: 4, bat: 4, pistol: 2, shotgun: 4, rifle: 5 };
const WEAPON_COL: Record<Weapon, string> = { knife: STEEL, machete: STEEL, crowbar: RED_BAR, pipe: STEEL_DARK, bat: WOOD, pistol: GUN, shotgun: GUN, rifle: GUN };

/** Draws one full frame. */
function frame(dir: Dir, spec: Spec, p: Palette, build: number): Px {
  const g = blank(CW, CH);
  const set = (x: number, y: number, c: string | null) => {
    const X = x + OX;
    const Y = y + OY;
    if (c && X >= 0 && Y >= 0 && X < CW && Y < CH) g[Y][X] = c;
  };
  const stamp = (part: Px, y0: number) => part.forEach((row, y) => row.forEach((c, x) => set(x, y0 + y, c)));
  const by = spec.by;
  const front = dir !== 'side';

  // Legs, then the body on top (a bounce lifts it, a crouch drops it over the legs)
  stamp(fromTemplate(spec.legs, p), 13);
  const torso = torsoOf(dir, p, build);
  stamp(torso, 7 + by);
  if (by < 0) stamp([torso[5]], 12); // fill the gap at the hips
  // A backpack: the whole pack from behind, a bump from the side, straps from the front
  if (p.back === 'backpack') {
    const bag = '#5e4a2e';
    const y0 = 8 + by;
    if (dir === 'up') {
      for (let y = y0 - 1; y <= y0 + 3; y++) for (let x = 4; x <= 9; x++) set(x, y, x === 4 || x === 9 || y === y0 - 1 || y === y0 + 3 ? OUTLINE : bag);
      set(5, y0 + 1, shade(bag, 1.3));
      set(8, y0 + 1, shade(bag, 1.3));
    } else if (dir === 'side') {
      for (let y = y0 - 1; y <= y0 + 3; y++) { set(9, y, bag); set(10, y, OUTLINE); }
      set(9, y0 - 1, OUTLINE);
    } else {
      set(4, y0 - 1, '#3e301e');
      set(9, y0 - 1, '#3e301e');
      set(4, y0, '#3e301e');
      set(9, y0, '#3e301e');
    }
  }
  if (spec.legs === FRONT_LEGS.crouch) { set(1, 14, OUTLINE); set(2, 14, p.pants); set(11, 14, p.pants); set(12, 14, OUTLINE); }
  if (spec.legs === SIDE_LEGS.crouch) { set(1, 14, OUTLINE); set(2, 14, p.pants); set(3, 14, p.pants); }

  // Arms. Facing down the weapon hand is on screen-left; facing up it's on screen-right.
  const armColor = (i: number) => (i === 0 && p.top === 'tshirt' ? p.torso : p.sleeve);
  const frontArm = (x: number, arm: Arm, band: boolean): [number, number] => {
    const out = x < 7 ? -1 : 1;
    const ox = x + out;
    const dy = arm === 'fwd' ? -1 : arm === 'back' ? 1 : 0;
    if (arm === 'raise') {
      const t = 4 + by;
      for (let i = 0; i < 3; i++) set(x, t + 1 + i, armColor(2 - i));
      set(x, t, p.skin);
      for (let i = -1; i < 4; i++) set(ox, t + i, OUTLINE);
      set(x, t - 1, OUTLINE);
      return [x, t];
    }
    if (arm === 'workUp' || arm === 'workDown') {
      const t = 8 + by;
      set(x, t, armColor(0));
      set(x, t + 1, band ? p.skill : armColor(1));
      const hy = t + (arm === 'workUp' ? 1 : 3);
      set(x - out, hy, p.skin);
      set(x - out, hy + 1, OUTLINE);
      for (let i = -1; i < 3; i++) set(ox, t + i, OUTLINE);
      set(x, t + 2, OUTLINE);
      return [x - out, hy];
    }
    const t = 8 + by + (arm === 'recoil' ? -1 : dy);
    const len = arm === 'aim' || arm === 'recoil' ? 4 : 3;
    for (let i = 0; i < len; i++) set(x, t + i, i === 1 && band ? p.skill : armColor(i));
    let hx = x;
    let hy = t + len;
    if (arm === 'strike') { hx = x - out; hy = t + len + 1; set(x, t + len, armColor(2)); }
    set(hx, hy, p.skin);
    for (let i = -1; i <= len; i++) set(ox, t + i, OUTLINE);
    set(x, t - 1, OUTLINE);
    if (hx === x) set(x, hy + 1, OUTLINE);
    return [hx, hy];
  };
  const sideArm = (arm: Arm): [number, number] => {
    // Shoulder at (6,8); the path to the hand depends on the pose
    const paths: Record<Arm, [number, number][]> = {
      rest: [[6, 8], [6, 9], [6, 10], [6, 11]],
      fwd: [[6, 8], [6, 9], [5, 10], [4, 11]],
      back: [[6, 8], [6, 9], [7, 10], [8, 11]],
      raise: [[6, 8], [7, 7], [7, 6], [8, 5]],
      strike: [[6, 8], [5, 9], [4, 9], [3, 9], [2, 9]],
      aim: [[6, 8], [5, 9], [4, 9], [3, 9], [2, 9]],
      recoil: [[6, 8], [5, 8], [4, 8], [3, 8]],
      workUp: [[6, 9], [5, 10], [4, 10], [3, 10]],
      workDown: [[6, 9], [5, 10], [4, 11], [3, 12]],
    };
    const path = paths[arm];
    const sleeve = p.sleeve === p.torso ? shade(p.sleeve, 0.78) : p.sleeve;
    path.forEach(([x, y], i) => {
      const last = i === path.length - 1;
      set(x, y + by, last ? p.skin : i === 1 ? p.skill : i === 0 && p.top === 'tshirt' ? p.torso : sleeve);
    });
    const [hx, hy] = path[path.length - 1];
    set(hx, hy + by + 1, OUTLINE);
    return [hx, hy + by];
  };

  let hand: [number, number];
  let out = -1; // which way is "away from the body" for the weapon hand
  if (dir === 'down') {
    frontArm(12, spec.off, false);
    stamp(headOf(dir, p), by + (spec.headBy ?? 0));
    hand = frontArm(1, spec.main, true);
  } else if (dir === 'up') {
    frontArm(1, spec.off, true);
    stamp(headOf(dir, p), by + (spec.headBy ?? 0));
    hand = frontArm(12, spec.main, false);
    out = 1;
  } else {
    stamp(headOf(dir, p), by + (spec.headBy ?? 0));
    hand = sideArm(spec.main);
  }

  // The weapon in hand
  const w = spec.weapon;
  if (w) {
    const [hx, hy] = hand;
    const n = WEAPON_LEN[w];
    const long = w === 'bat' || w === 'pipe';
    let pts: [number, number][] = [];
    const arm = spec.main;
    if (front) {
      if (arm === 'raise') pts = weaponLine(hx, hy - 1, 0, -1, n);
      else if (arm === 'strike') pts = weaponLine(hx + out, hy + 1, out, 1, n);
      else if (isGun(w)) pts = weaponLine(hx, hy + 1, 0, 1, Math.min(n, 3));
      else if (long) pts = weaponLine(hx + out, hy + 1, 0, -1, n + 1);
      else pts = weaponLine(hx, hy + 1, 0, 1, n);
    } else if (arm === 'raise') pts = weaponLine(hx + 1, hy - 1, 1, -1, n);
    else if (arm === 'strike' || arm === 'aim' || arm === 'recoil' || isGun(w) || !long) pts = weaponLine(hx - 1, hy, -1, 0, n);
    else pts = weaponLine(hx - 1, hy - 1, -1, -1, n - 1);
    pts.forEach(([x, y], i) => set(x, y, w === 'rifle' && i < 2 ? WOOD : WEAPON_COL[w]));
    if (w === 'bat' && pts.length > 1) {
      // The thick end of the bat
      const [x, y] = pts[pts.length - 1];
      const [px, py] = pts[pts.length - 2];
      const dx = x - px;
      const dy = y - py;
      set(x + (dy !== 0 ? (front ? -out : 1) : 0), y + (dx !== 0 ? 1 : 0), WOOD);
    }
    if (w === 'crowbar' && pts.length) {
      const [x, y] = pts[pts.length - 1];
      set(x + (front ? -out : 0), y + (front ? 0 : 1), RED_BAR);
    }
    if (arm === 'recoil' && pts.length) {
      const [x, y] = pts[pts.length - 1];
      const [px, py] = pts.length > 1 ? pts[pts.length - 2] : [hx, hy];
      set(x + (x - px), y + (y - py), FLASH);
      set(x + 2 * (x - px), y + 2 * (y - py), FLASH2);
    }
  }
  return g;
}

/** Every frame of every pose, for one facing. */
function poses(dir: Dir, l: Look, p: Palette, gun: boolean): Record<Pose, Px[]> {
  const L = dir === 'side' ? SIDE_LEGS : FRONT_LEGS;
  const side = dir === 'side';
  const firearm: Weapon = l.outfit ? 'pistol' : l.gun ?? 'pistol';
  const carry: Weapon = gun ? firearm : l.weapon;
  const walkLegs = side ? [SIDE_LEGS.apart, SIDE_LEGS.pass, SIDE_LEGS.apart, SIDE_LEGS.pass] : [FRONT_LEGS.liftR, FRONT_LEGS.stand, FRONT_LEGS.liftL, FRONT_LEGS.stand];
  const swing: [Arm, Arm][] = [['fwd', 'back'], ['rest', 'rest'], ['back', 'fwd'], ['rest', 'rest']];
  const f = (s: Spec) => frame(dir, s, p, l.build);
  return {
    walk: walkLegs.map((legs, i) => f({ by: i % 2 ? -1 : 0, legs, main: swing[i][0], off: swing[i][1], weapon: carry })),
    idle: [
      f({ by: 0, legs: L.stand, main: 'rest', off: 'rest', weapon: carry }),
      f({ by: 0, headBy: 1, legs: L.stand, main: 'rest', off: 'rest', weapon: carry }),
    ],
    melee: [
      f({ by: 0, legs: L.stand, main: 'raise', off: 'rest', weapon: l.weapon }),
      f({ by: 1, legs: L.stand, main: 'strike', off: 'back', weapon: l.weapon }),
    ],
    shoot: [
      f({ by: 0, legs: L.stand, main: 'aim', off: 'rest', weapon: firearm }),
      f({ by: 0, legs: L.stand, main: 'recoil', off: 'rest', weapon: firearm }),
    ],
    work: [
      f({ by: 2, legs: L.crouch, main: 'workUp', off: 'workDown', weapon: null }),
      f({ by: 2, legs: L.crouch, main: 'workDown', off: 'workUp', weapon: null }),
    ],
  };
}

const cache = new Map<string, PersonSprites>();

/** All of someone's frames, graded like the rest of the game's people. `gun`: carrying a pistol. */
export function personSprites(l: Look, skill: SkillId, gun = false, band?: string): PersonSprites {
  const key = `${l.build}.${l.skin}.${l.hair}.${l.hairColor}.${l.face}.${l.top}.${l.topColor}.${l.pants}.${l.weapon}.${l.outfit ?? ''}.${l.gun ?? ''}.${l.head ?? ''}.${l.body ?? ''}.${l.back ?? ''}|${skill}|${gun}|${band ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const p = paletteOf(l, skill, band);
  const out = {} as PersonSprites;
  for (const dir of ['down', 'side', 'up'] as Dir[]) {
    const ps = poses(dir, l, p, gun);
    out[dir] = {} as Record<Pose, Img[]>;
    for (const k of Object.keys(ps) as Pose[]) out[dir][k] = ps[k].map(paint);
  }
  cache.set(key, out);
  return out;
}

/** One frame of a pose; i counts up (it wraps around). */
export function personFrame(sp: PersonSprites, dir: Dir, pose: Pose, i: number): Img {
  const a = sp[dir][pose];
  return a[((Math.floor(i) % a.length) + a.length) % a.length];
}

function paint(g: Px): HTMLCanvasElement {
  const [c, x] = canvasOf(CW, CH);
  const img = x.createImageData(CW, CH);
  for (let y = 0; y < CH; y++) {
    for (let i = 0; i < CW; i++) {
      const col = g[y][i];
      if (!col) continue;
      const n = parseInt(col.slice(1), 16);
      const keep = col === OUTLINE || col === FLASH || col === FLASH2;
      const [r, gg, b]: Rgb = keep ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : gradeSurvivor((n >> 16) & 255, (n >> 8) & 255, n & 255);
      const k = (y * CW + i) * 4;
      img.data[k] = r;
      img.data[k + 1] = gg;
      img.data[k + 2] = b;
      img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** Someone head to toe (facing down, standing), scaled up, for the start screen. */
export function fullUrl(l: Look, skill: SkillId, scale = 6): string {
  const im = personSprites(l, skill).down.idle[0];
  const [c, x] = canvasOf(CW * scale, CH * scale);
  x.imageSmoothingEnabled = false;
  x.drawImage(im, 0, 0, CW, CH, 0, 0, CW * scale, CH * scale);
  return c.toDataURL();
}

/** A small picture of someone (facing down) as a data URL, for cards in the panels. */
const portraits = new Map<string, string>();
export function portraitUrl(l: Look, skill: SkillId): string {
  const key = JSON.stringify(l) + skill;
  const hit = portraits.get(key);
  if (hit) return hit;
  const im = personSprites(l, skill).down.idle[0];
  // Just the head and shoulders
  const [c, x] = canvasOf(14 * 3, 17 * 3);
  x.imageSmoothingEnabled = false;
  x.drawImage(im, OX, OY, 14, 17, 0, 0, 14 * 3, 17 * 3);
  const url = c.toDataURL();
  portraits.set(key, url);
  return url;
}
