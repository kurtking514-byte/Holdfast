# Holdfast

A real-time survival strategy game for phones. Build and run a walled settlement up close, send
groups out onto a city map to take it back from the undead, and keep your people alive through
hunger, weather, sickness and the hordes.

## Running it

```
npm install
npm run dev
```

Then open the address Vite prints. `npm run build` makes a finished copy in `dist/`.

## How a game goes

1. **Build:** grow the base to make food, water, materials, ammo and medicine.
2. **Scout and send:** look at the city map and send groups into zones.
3. **Fight:** groups fight the undead in real time; you give orders, they carry them out.
4. **Claim:** cleared zones give resources, survivors or new blueprints.
5. **Survive:** the horde grows and comes for your walls. Back to step 1, stronger.

Time always flows, but you can pause at any moment to think and give orders.

## Where things are

- `src/` holds the game: `sim.ts` runs the world, `state.ts` holds it, `ui.ts` and the
  `render-*.ts` files draw it.
- `src/preview/bot.ts` plays the base on its own for testing (`runBase`).
- `public/` holds the icons, the app manifest and the offline worker.
- `tools/` holds small helper scripts (Android icons, copying art).
- `DESIGN.md`, `ART_PLAN.md` and `IMPROVEMENTS.md` are the plans.

## Checking changes

- `npm run typecheck` checks the code for type errors.
- `runBase(site, days)` in `src/preview/bot.ts` plays a base for a number of days and reports
  how it went.

## Android

`npm run android` builds the game and copies it into the Android project in `android/`.
