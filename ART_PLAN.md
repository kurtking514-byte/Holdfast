# Holdfast Art Plan

How the game looks, which art it uses, and how we change that art so it becomes ours.

**Decided (Dec 10, 2026): gritty pixel art.** Chunky pixels, smooth movement, moody lighting.
The live sample is `/preview.html`. Two save points exist on GitHub: the cute version
(commit `1fac8c6`) and the gritty one (commit `0286376`).

---

## 1. The view and the scale

**Angled top-down view (also called 3/4 view):** you look down at the ground but see the
front walls of buildings and the front of characters, like Stardew Valley. This is how the
Zombie Apocalypse Tileset is drawn, so all its pieces fit together.

| Thing | Size |
|---|---|
| One art tile | 16 × 16 art pixels |
| One map tile in the game | 32 × 32 art pixels (2 × 2 art tiles) |
| A survivor or undead | about 14 art pixels tall (half a map tile) |
| Small building (1 × 1 map tile) | 32 × 32, a house front with a flat roof |
| Command Post (3 × 3 map tiles) | the red barn, 80 × 89 |

**How the pixels stay sharp but the motion stays smooth:**
- Every art pixel is drawn as a whole number of screen pixels (2, 3, 4...). Zooming snaps
  between these steps, so pixels never turn blurry or uneven.
- Characters and the camera move in steps smaller than one art pixel, so walking and
  panning glide instead of jumping.
- Polish comes from things drawn by the game on top of the art: shadows, light, smoke,
  dust, bobbing walks and the day-night cycle.

---

## 2. The gritty treatment (what makes the art ours)

The tileset's own colors are warm and friendly. We change them in code when the game loads,
so the original files stay untouched:

| Change | What it does |
|---|---|
| **Color grade** | Drains about 40% of the color, darkens a little, and pushes everything toward a cold, sickly green |
| **Survivors stay readable** | Survivors get a lighter grade and a shirt color by skill, so you can spot them against the dirt and the undead |
| **Red eyes** | Undead get red eyes that glow in the dark, so you see pairs of red dots coming at night |
| **Blood and grime** | Blood pools along the fence where the dead press, drag trails, splatter on hits |
| **Lighting** | Washed-out day, blood-orange dusk, cold night that is still readable on a phone. Fires, windows, lamps and flashlights cast warm light |
| **Atmosphere** | Low fog that thickens at night, falling ash, light film grain, dark screen edges |
| **Failing things** | Lamps that stutter, flies over bodies, crows that circle |

The color numbers live in one function (`grade` in the code), so the whole mood can be tuned
in one place.

---

## 3. What each thing in the game looks like

### Base buildings

| Building | Size | Look |
|---|---|---|
| Command Post | 3 × 3 | The red barn, with glowing windows at night |
| Shelter | 1 × 1 | Small house, pale walls, bedrolls by the door |
| Farm | 2 × 2 | Crop rows that grow while it's staffed and wilt when it isn't, with a scarecrow |
| Kitchen | 1 × 1 | Small house, cream walls, chimney with smoke and firelight |
| Workshop | 1 × 1 | Small house, rust-brown walls, tires and planks |
| Armory | 1 × 1 | Small house, dark olive walls, ammo boxes |
| Radio Tower | 1 × 1 | Small house, grey walls, a mast on the roof with a blinking red light |

Small houses are built by the game from the tileset's house pieces (roof edge, wall, door),
then tinted per building and decorated with props.

**Buildings under construction** rise from the ground as work progresses, with wooden
scaffolding around them. **Rubble** is a pile of rocks, planks and junk.

### Survivors
The tileset's walking character (front, side and back views), with the shirt recolored by
skill: green farmers, orange mechanics, blue scouts, red builders.

### Undead (when combat is built)

| Type | Made from |
|---|---|
| Shambler | Skinny zombie |
| Runner | Kid zombie, sped up, with motion streaks |
| Brute | Big zombie, heavy shadow, screen shakes when it hits walls |
| Bloater / Spitter | Turret zombie (it has a vomit attack) |
| Screamer | Skinny zombie with a pale tint and sound rings |
| Crawler | Sitting zombie sprite, low and dark |
| Climber | Skinny zombie in a climbing pose on fences (needs drawing) |
| Alpha | Big zombie, larger, with a glowing outline |

The tileset also has **hurt versions** of every character (the "Damaged" frames), which we
use for hit reactions.

### The map around the base
Dirt ground, flowers, trees, bushes, a road with wrecked cars, a gas station, a graveyard,
bodies with flies, barrels that explode. All from the tileset.

### Menus and icons
- **Tileset items** (gas can, medkit, ammo, walkie-talkie, weapons): resource and loot icons.
- **Raven Fantasy Icons** (pixel): now a good match in style. Use the ones that fit a
  modern setting (food, bandages, tools) for the inventory.
- **Gun packs** (pixel, side view): armory and loadout screens. Never on the map.

### Not used
Kenney packs (flat vector, doesn't match pixel art), Tiny Swords, MiniWorld, FreeKnight,
Character Customizer (fantasy or the wrong view). Thug and Survivor with Bike are angled
pixel art at a bigger size; maybe later for portraits or story pictures.

---

## 4. Survivor portraits (like Rebuild's cards)

A small pixel portrait generator built into the game: layers for face, skin tone, hair,
beard, scars and clothes, mixed at random so everyone looks different. Drawn in the same
gritty palette. An artist can redraw the layers later without changing anything else.

---

## 5. What I can do myself, and what needs an artist

**I can do in code:** recolor and tint, combine tileset pieces into new buildings, make
bigger or smaller variants, add outlines, shadows, eyes, blood, light, smoke, fire, fog and
all the effects, and draw simple new pixel shapes (rubble, scaffolding, crates, masts).

**Needs an artist (or you in a pixel editor like Aseprite or Piskel):** brand-new
characters or poses (the climber, attack animations for every undead type), detailed
portraits, a title screen.

---

## 6. Licenses, the repository, and setting up the art

The Zombie Apocalypse Tileset came without a license file. **Checked (Dec 16, 2026): we are
allowed to use it.** It is a free download, and its creator says to use it. Its files still stay
out of the GitHub repository (using the art in the game is not the same as handing out the
raw pack). They live in `public/art-local/`, which git ignores.

**This means a fresh copy of the repository has no art.** The game then falls back to its
simple graphics (boxes and dots) and still works. To set up the art on a computer:

1. Unzip `Zombie Apocalypse Tileset.zip` anywhere.
2. Run, from the project folder:

   ```powershell
   powershell -ExecutionPolicy Bypass -File tools/copy-art.ps1 -Tileset "<the unzipped 'Zombie Apocalypse Tileset' folder>"
   ```

The script copies the sprites the game uses into `public/art-local/zat/`, rebuilds the barns
and houses from the reference sheet, and writes a `manifest.json` list.

| Pack | Released game? | In the repository? |
|---|---|---|
| Zombie Apocalypse Tileset | Yes: a free download, and its creator says to use it | **No** |
| Raven icons, gun packs | Usually yes, check each store page. One gun folder is named "Commission": make sure you have the right to use it | **No** |
| Our own code that draws effects, rubble, scaffolding | Yes | Yes |

We'll keep a `CREDITS.md` listing every pack and artist.

---

## 7. Order of work

1. **Done:** the animated pixel preview, then the gritty version.
2. **Now:** swap the boxes and dots in the base screen for the pixel art (buildings,
   survivors, rubble, ground, fence, lighting, weather).
3. With combat: the undead types, hit reactions, blood, explosions.
4. With the survivor screen: the portrait generator.
5. **Done:** icons for resources and the menus, replacing the emoji (src/icons.ts).
6. **Done:** the tileset's license. We may use it: it is a free download, and its creator says to use it.
