# Kitchen Chaos — Three.js co-op cooking prototype

This is a Vite + Three.js project with modular gameplay systems, local co-op, timed orders, cooking stations, and a character-customization menu.

## Run the game

1. Extract the `KitchenChaos` folder anywhere on your computer.
2. Open a terminal in the extracted `KitchenChaos` folder (the folder containing `package.json`).
3. Run `npm install`.
4. Run `npm run dev`.
5. Open the local URL printed by Vite (normally `http://localhost:5173`).

To create a production build, run `npm run build`. Vite writes it to `dist/`.

## Add your assets

Copy the supplied files into **`KitchenChaos/src/assets/`**:

- `models.glb` — the single GLB model library used by the game.
- `heart.png` — optional texture for the existing heart effect (press `L`).

All 3D model objects are searched for by name inside `models.glb`; see `src/config/modelSettings.js` for the expected names. `counter.glb` and `bread.glb` are not loaded as separate overrides. If a requested named object is absent from `models.glb`, the game uses a procedural placeholder for it.

## Controls

**Player 1**
- Move: `W`, `A`, `S`, `D`
- Interact / pick up / use counter: `E`
- Drop held ingredient: `Q`

**Player 2 (select 2 Players on the menu)**
- Move: Numpad `8`, `4`, `5`, `6`
- Interact: Numpad `0`
- Drop held ingredient: Numpad `.` (`NumpadDecimal`)

The players cannot move through one another. The second player gets a separate color-customization panel to the right of Chef 1's panel.

## Cooking loop

Collect tomatoes and lettuce and use the chopping counter. Put raw burger patties on the frying pan; they cook after a short wait, but will burn and turn dark if left on the pan too long. Collect eggs from the egg spawner and boil them in the pot. Place all the required prepared ingredients on the plate and interact with the plate again to deliver a matching recipe. Burnt burger patties do not satisfy fried-burger orders.

The compact order board uses a small clock icon that smoothly changes from green to orange to red as time runs out. Partial and complete plate matches highlight compatible orders. Completed orders award points based on recipe difficulty and remaining time.

## Where to tune things

- `src/config/settings.js`: player speed, interaction range, cooking/boiling/burning durations, lighting, and movement boundaries.
- `src/config/kitchenSettings.js`: counter layout and counter interaction volumes.
- `src/config/itemSettings.js`: ingredient names, icons, tags, and fallback colors.
- `src/config/orderSettings.js`: recipes, recipe timers, and base points.
- `src/config/modelSettings.js`: object names inside `models.glb`.

This is same-keyboard local co-op, not online/network multiplayer. Chopping is currently instant; frying and boiling are timed.
