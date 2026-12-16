# Holdfast: improvements to make

From a look over the game on Dec 16, 2026. Tick each one off when it's done.

## Bug
- [x] **"Welcome back" on a game that has barely started.** A day-1 game opened with "Welcome
  back" and "Last here ." with no time (a save with no saved time, e.g. from before step 27).
  Hide the time when it's unknown, and skip the page when nothing has happened yet.
  (`src/comfort.ts`, `src/main.ts`)

## Game design
1. [x] **Guidance after the tutorial.** The tutorial covers 9 goals; then come factions, spies,
   prisoners, laws, the Creed, gangs, bounties, the Pit, the Ledger, power and four endings
   with nothing saying "what now".
   - a goals card that keeps going: 2 or 3 soft goals drawn from the endings and current
     trouble;
   - a short explanation the first time each system shows up.
2. [x] **Important messages get lost.** Messages show 3 at a time for 4 seconds and all count
   the same. Urgent ones (someone at the gate, a horde coming, an attack) should stay until
   tapped, and there should be a message history (only the last 8 are kept now).
3. [ ] **Maybe too easy.** The bot's sensible player was never wiped in 16 story games of 32
   days; 7 of 8 endless games reached day 33. The bot takes no trips, so this is only a hint.
   Consider a difficulty choice.
4. [ ] **How long is one full game?** Still open in DESIGN.md section 13; it shapes pacing,
   story timing and balance.
5. [x] **Tileset licence** must be checked before any public release (ART_PLAN.md section 6).
   - Checked: we're allowed to use it. It's a free download, and its creator says to use it.

## Visuals
1. [x] **The ground is flat and the same everywhere:** dark dirt with the same tufts spread
   evenly. Add big soft patches of grass and mud, worn paths, puddles and scattered junk.
2. [x] **Emoji instead of pixel icons.** Every icon was an emoji (the top bar too), and emoji
   look different on every phone (one showed as a box). Make one pixel icon set and use
   it everywhere (ART_PLAN.md section 7, step 5).
   - First batch done (src/icons.ts): 87 icons, swapped in for the emoji wherever text goes on
     screen, about 89% of the emoji in the game. Left: 60 rare ones (🌊 ☣ 🧠 🗣 🎲 and others,
     mostly used once or twice), and the emoji drawn on the town map itself (faction marks).
   - Done: the other 60 are drawn too (147 icons in all), and the town map draws them on its
     place and group marks. Only plain symbols stay as text (✚ ⚑ ✓ ? ⏸ and arrows).
3. [ ] **The start looks empty:** zoomed out on a lone barn. Start closer, with a few lived-in
   touches (a campfire, a cart, a washing line).
4. [ ] **Undead types are hard to tell apart** (mostly recoloured copies). Give each its own
   shape: size, posture, outline. The Climber's pose is still missing.
5. [ ] **No title screen.** The game opens on a form. A moody title picture drawn in code: the
   barn at dusk, the radio mast's red light far off.
