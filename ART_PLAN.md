# Holdfast Art Plan

How the game will look, and how each art pack you collected gets used and changed.

> **Update (Dec 10, 2026): we switched to pixel art.** The main style is now the
> **Zombie Apocalypse Tileset** (pixel art, angled top-down view, like Stardew Valley),
> with smooth movement, lighting and effects. See the live preview at `/preview.html`.
> The view and style sections below describe the earlier flat-vector idea and will be
> rewritten. The license notes (section 7) still apply: the tileset has no license file,
> so its art stays in `public/art-local/`, which git ignores.

---

## 1. The view: straight top-down (bird's-eye)

**Decision: the camera looks straight down from above**, like the Kenney packs, everywhere
in the game: the base, the fights and the city map.

Why:
- **It's best for strategy.** You see exactly where every survivor, undead, door and wall is.
  Nothing hides behind a building, which matters when you plan choke points and lures.
- **It's easy on a phone.** Tapping a spot on the ground is precise when the view is flat.
- **Turning is free.** A straight-down sprite only needs to be rotated to face any direction.
  Angled views (like the Thug pack) need 8 separate drawings for 8 directions.
- **It matches the packs with the best license.** Kenney is straight top-down and free for anything.

The three screens all use the same view, just at different zoom:

| Screen | Zoom | What you see |
|---|---|---|
| Fight | Close | One street or building interior: survivors, undead, doors, furniture, barrels |
| Base | Medium | Your walled camp: building roofs, farms, fences, sandbags, survivors walking |
| City map | Far | Whole blocks as roofs and roads, with colored overlays and icons for zone state |

---

## 2. One main style: flat vector, recolored to "Holdfast dusk"

**Decision: the Kenney flat vector style is the main look.** Every pack that doesn't match
it is either reshaped to fit or kept out of the game.

Kenney's own colors are bright and cheerful (green grass, orange outlines). We change that
so the art becomes ours:

| Change | What it does |
|---|---|
| **Palette swap** | Swap Kenney's colors for a Holdfast palette: dusty greens, rust, concrete grey, dried-blood red, amber light |
| **Darker outlines** | Kenney's bright orange wall outlines become dark charcoal or rust |
| **Grime layer** | Dirt, cracks, blood stains and moss drawn over tiles and buildings |
| **Night lighting** | The map darkens at night and buildings, flashlights and fire cast warm light |
| **Undead variants** | New undead types made from the base zombie (see section 4) |

The Holdfast palette (a starting point we can tune):

| Use | Color |
|---|---|
| Ground (grass, dirt) | `#4a5a3c`, `#6b5d45` |
| Concrete, roads | `#5c5f5a`, `#3e413d` |
| Wood, barricades | `#7a5a3a` |
| Outlines | `#1f2220` |
| Survivor accent | `#e0a43a` (amber) |
| Undead skin | `#7d8f6a` (sick green-grey) |
| Danger, blood | `#9a2f24` |
| Held zone | `#3d7a70` (teal) |

---

## 3. How each pack is used

### Main packs (in the game)

**Kenney Top-Down Shooter** (CC0: free for anything, no credit needed)
- **Survivors:** the man, woman, old man, soldier and survivor characters become your survivors.
  Recolor clothes per survivor so everyone looks different.
- **Undead:** the zombie character is the base for all undead types (section 4).
- **Fight maps:** walls, floors, doors, windows, furniture and kitchens build the inside of
  houses, the hospital, the school and so on.
- **Changes:** palette swap, darker outlines, grime, blood.

**Kenney Top-Down Tanks Redux** (CC0)
- **Defenses:** sandbag walls, barricades, crates, barrels.
- **Environment:** roads for the base and the city map, trees, oil spills (the fuel spill
  you can set on fire), explosions, smoke, tire tracks.
- **Later:** the tank turrets can become a late-game **mounted gun** on your walls.
- **Skip:** the tanks themselves (they don't fit a survival setting).
- **Changes:** palette swap, rust and dirt on metal, burnt versions of crates and barricades.

### Used for ideas only (not in the game)

**Zombie Apocalypse Tileset** (pixel art, angled view)
- Its art can't go in directly: it's pixel art and drawn at an angle, so it clashes with the
  flat top-down style.
- **Use it as a checklist and inspiration:** it shows exactly which things a zombie farm game
  needs. We'll make our own flat versions of its best ideas: crop rows at different growth
  stages, a windmill, a scarecrow, a gas station, corpses with flies, crows, a vomiting zombie.

### Used only in menus (maybe)

**Raven Fantasy Icons** (pixel)
- Pixel icons next to flat art will look a little off, so these are a **fallback**.
- **Better choice:** flat icons from **game-icons.net** (free with credit) or **Kenney's
  Game Icons** (CC0). Both can be recolored to the palette.
- If we keep any Raven icons, only for loot items in the inventory, like food and medicine.

**Gun packs (Guns V1.00, Guns Update V1.01, Pistol)** (pixel, side view)
- Only usable in menus: loadout, armory, loot pop-ups. Never on the map.
- **Better choice:** Kenney's **Weapon Pack** (CC0, flat, side view) matches the main style.
- **Check first:** one folder is named "Commission". Make sure you have the right to use it.

### Not used (wrong style or setting)

| Pack | Why not |
|---|---|
| Tiny Swords | Cute medieval fantasy |
| MiniWorld Sprites | Tiny fantasy pixel art |
| FreeEnvironment | Pixel art; Kenney trees recolored do the same job |
| FreeKnight | Side view, made for platform games |
| Thug / Survivor with Bike | Angled pixel art; needs 8 drawings per animation |
| Character Customizer | Tiny chibi pixel art |

These were all still worth collecting: they helped us find what the game needs.

---

## 4. Making the undead types

Kenney has one zombie. We build the rest from it, plus effects drawn by the game itself:

| Type | How we make it |
|---|---|
| **Shambler** | The base zombie, recolored to sick green-grey, with torn clothes |
| **Runner** | Smaller (80%), thinner, leans forward, leaves motion streaks when it runs |
| **Brute** | Bigger (140%), darker, with a heavy shadow; screen shakes a little when it hits walls |
| **Screamer** | Pale purple tint; rings spread out from it when it screams |
| **Crawler** | Flattened and low, darker, only seen up close or in light |
| **Bloater** | Swollen round body, green, a gas cloud when it pops |
| **Climber** | Long arms (stretched), clings to fences in a climbing pose |
| **Alpha** | Bigger, with a glowing outline; nearby undead get a faint matching glow |

Later, when the game is fun and we know which types matter most, an artist can draw
proper versions of each.

---

## 5. Survivor portraits (like Rebuild's cards)

No pack has portraits that match. **Plan: a portrait generator built into the game.**
- Each portrait is made of layers: face shape, skin tone, hair, beard, glasses, scars,
  clothes, background color.
- The game mixes them randomly, so every survivor gets a unique face.
- Drawn in the same flat style and palette as the map.
- I can build this in code. An artist can later redraw the layers to make them nicer,
  without changing anything else.

---

## 6. What I can change myself, and what needs an artist

**I can do (with scripts and code):**
- Recolor whole packs to the Holdfast palette (the SVG files make this clean).
- Make bigger, smaller, darker or tinted versions of sprites.
- Add outlines, shadows, grime and blood layers.
- Combine parts into new things (crates + barrels + sandbags into barricades).
- Draw simple new flat shapes: crop rows, simple buildings, roofs, icons.
- Build the portrait generator.
- Effects drawn by the game: light, night, smoke, fire, sound rings, blood splats.

**Needs an artist (or you in a drawing program like GIMP or Inkscape):**
- Brand-new characters or poses that don't exist in any pack.
- Walking animations. Kenney characters are single poses; at first we fake walking with a
  small bob and sway, which looks fine in top-down.
- Detailed illustrations, like a title screen or story pictures.

---

## 7. Licenses and the GitHub repository

| Pack | Can we use it in a released game? | Can its files go in the repository? |
|---|---|---|
| Kenney packs | Yes, anything | Yes (CC0) |
| game-icons.net | Yes, with credit | Yes, with credit |
| Raven icons, Tiny Swords, gun packs, others | Usually, check each store page | **No.** These licenses forbid sharing the original files |

**Important:** if your GitHub repository is public, the paid or restricted packs must not
be uploaded to it, because that counts as sharing them. Only the Kenney packs (and our own
changed versions, where the license allows) go in the repository. The other packs stay on
your computer in a folder git ignores.

We'll keep a `CREDITS.md` file listing every pack and artist, which is good practice even
when credit isn't required.

---

## 8. Order of work

1. **Copy the Kenney packs into the project** (`assets/kenney/`) with their license files.
2. **Write the recolor script** that turns Kenney's colors into the Holdfast palette, and
   produce the first recolored set.
3. **Swap the dots and letters in the base screen** for real art: buildings as roofs,
   survivors as characters, fences and sandbags as walls, rubble as debris.
4. **Make the undead variants** (section 4) once combat is built.
5. **Build the portrait generator** with the survivor screen.
6. **Find flat icons** for resources and the UI, and replace the emoji in the top bar.
