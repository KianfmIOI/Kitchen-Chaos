# Changelog

## Update — menu, HUD, collision, and cooking improvements

- Split Chef 1 and Chef 2 customization into independent lil-gui panels. Chef 2's panel appears immediately to the right when 2-player mode is selected.
- Reduced the order board's width, padding, card height, and maximum height so it obscures less of the kitchen and plate station.
- Replaced order timer bars and numeric ingredient counts with a small clock icon whose color interpolates smoothly from green to orange to red.
- Restricted all GLB model loading to named objects inside `src/assets/models.glb`; standalone `counter.glb` and `bread.glb` overrides have been removed.
- Added player-to-player movement collision, with axis sliding when the full movement step would overlap the other chef.
- Reworked the menu accent palette around ember red, flame orange, and warm gold.
- Added an egg ingredient, an egg spawner, a boiling pot station, boiled-egg processing, and a recipe that uses a boiled egg.
- Added a small wooden cube-mesh cutting board to the chopping counter.
- Added an overcooking phase to the frying pan. Burger patties turn dark and become burnt if not collected after cooking; burnt patties cannot fulfil fried-burger recipe requirements.
- Updated documentation and the implementation log to reflect the new asset setup and controls.

## Previous update

- Added the Vite project wrapper, starting menu, player selection, countdown, order system, scoring, and local two-player support.
- Added procedural model fallbacks for missing GLB assets.
