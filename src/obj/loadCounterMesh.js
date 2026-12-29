import { createModel } from "./modelLoader.js";

// Compatibility helper retained for older imports. Counter geometry is now
// sourced from the named `counter` object inside models.glb.
export function loadCounterMesh(config) {
  return createModel(config.model ?? "counter", {
    targetHeight: config.geometry.height,
  });
}
