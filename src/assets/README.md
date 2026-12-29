Place the supplied shared model library and heart texture in this folder:

- models.glb
- heart.png

All 3D models are looked up by object name inside models.glb (see
`src/config/modelSettings.js`). The game does not load counter.glb or bread.glb
as separate overrides. If a named object is not present in the shared library,
a procedural fallback is used for that model.
