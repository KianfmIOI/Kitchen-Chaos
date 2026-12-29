import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelFiles } from "../config/modelSettings.js";

// Vite resolves files found in src/assets at build time. An empty assets
// folder is valid; missing files simply activate the procedural fallbacks.
const glbAssets = import.meta.glob("../assets/*.glb", {
  eager: true,
  query: "?url",
  import: "default",
});

const loader = new GLTFLoader();
const cache = new Map();
let loadingPromise = null;

function prepareModel(model, { targetHeight, targetSize } = {}) {
  model.updateMatrixWorld(true);
  const originalBox = new THREE.Box3().setFromObject(model);
  const originalSize = originalBox.getSize(new THREE.Vector3());
  const largest = Math.max(originalSize.x, originalSize.y, originalSize.z, 0.001);

  if (targetHeight && originalSize.y > 0) {
    model.scale.multiplyScalar(targetHeight / originalSize.y);
  } else if (targetSize) {
    model.scale.multiplyScalar(targetSize / largest);
  }

  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.y -= box.min.y;
  model.position.z -= center.z;

  model.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    if (Array.isArray(child.material)) {
      child.material = child.material.map((material) => material.clone());
    } else if (child.material) {
      child.material = child.material.clone();
    }
  });
  return model;
}

function makeMaterial(color, roughness = 0.78) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function makeMesh(geometry, color, y = 0) {
  const mesh = new THREE.Mesh(geometry, makeMaterial(color));
  mesh.position.y = y;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createFallback(key) {
  const group = new THREE.Group();
  group.name = `fallback_${key}`;
  switch (key) {
    case "counter":
      group.add(makeMesh(new THREE.BoxGeometry(2, 2, 2), 0xb87939, 1));
      group.add(makeMesh(new THREE.BoxGeometry(2.04, 0.12, 2.04), 0x4b5563, 1.95));
      break;
    case "fryingCounter":
      group.add(makeMesh(new THREE.BoxGeometry(2, 2, 2), 0x525b66, 1));
      group.add(makeMesh(new THREE.BoxGeometry(1.7, 0.1, 1.7), 0x282e36, 2.02));
      group.add(makeMesh(new THREE.CylinderGeometry(0.58, 0.58, 0.12, 32), 0x171b22, 2.14));
      break;
    case "trashBin":
      group.add(makeMesh(new THREE.CylinderGeometry(0.5, 0.72, 1.4, 24), 0x252b33, 0.7));
      group.add(makeMesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 24), 0x11151a, 1.42));
      break;
    case "plate":
      group.add(makeMesh(new THREE.CylinderGeometry(0.7, 0.62, 0.12, 40), 0xf2f2eb, 0.06));
      group.add(makeMesh(new THREE.TorusGeometry(0.57, 0.045, 8, 40), 0xd5d9de, 0.13));
      break;
    case "tomato":
      group.add(makeMesh(new THREE.SphereGeometry(0.42, 20, 16), 0xe94b3c, 0.42));
      break;
    case "tomatoChopped":
      for (let i = 0; i < 5; i++) {
        const piece = makeMesh(new THREE.BoxGeometry(0.19, 0.12, 0.19), 0xe94b3c, 0.07 + (i % 2) * 0.05);
        piece.position.x = (i % 3 - 1) * 0.2;
        piece.position.z = (Math.floor(i / 3) - 0.5) * 0.25;
        group.add(piece);
      }
      break;
    case "lettuce":
      group.add(makeMesh(new THREE.SphereGeometry(0.42, 18, 14), 0x65b94c, 0.42));
      break;
    case "lettuceChopped":
      // Placeholder until a "choppedLettuce" object is added to models.glb.
      group.add(makeMesh(new THREE.BoxGeometry(0.24, 0.12, 0.24), 0x79c957, 0.06));
      break;
    case "cheese":
      group.add(makeMesh(new THREE.BoxGeometry(0.58, 0.18, 0.58), 0xffd34e, 0.09));
      break;
    case "burger": {
      group.add(makeMesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 24), 0x704128, 0.12));
      group.add(makeMesh(new THREE.CylinderGeometry(0.4, 0.4, 0.17, 24), 0xc98a49, 0.285));
      break;
    }
    case "bread":
      group.add(makeMesh(new THREE.BoxGeometry(0.62, 0.18, 0.62), 0xd9a45f, 0.09));
      break;
    case "egg":
      group.add(makeMesh(new THREE.SphereGeometry(0.34, 24, 18), 0xf2e5c8, 0.34));
      break;
    case "boiledEgg":
      group.add(makeMesh(new THREE.SphereGeometry(0.34, 24, 18), 0xf6efdc, 0.34));
      group.add(makeMesh(new THREE.SphereGeometry(0.16, 20, 16), 0xffc94d, 0.36));
      break;
    default:
      group.add(makeMesh(new THREE.BoxGeometry(1, 1, 1), 0x8b96a8, 0.5));
  }
  return group;
}

async function loadAsset(url) {
  const gltf = await loader.loadAsync(url);
  return gltf.scene;
}

export async function preloadModels() {
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const combinedUrl = glbAssets["../assets/models.glb"];
    if (combinedUrl) {
      try {
        const library = await loadAsset(combinedUrl);
        library.updateMatrixWorld(true);
        for (const [key, objectName] of Object.entries(modelFiles)) {
          const source = library.getObjectByName(objectName);
          if (source) cache.set(key, source);
        }
      } catch (error) {
        console.warn("Could not load src/assets/models.glb; using fallback models.", error);
      }
    }

    // All GLB-backed objects come from the single models.glb library.
    // counter.glb and bread.glb are intentionally not loaded as overrides.

    const missing = Object.keys(modelFiles).filter((key) => !cache.has(key));
    if (missing.length) {
      console.info("Using placeholder models for:", missing.join(", "));
    }
  })();

  try {
    await loadingPromise;
  } catch (error) {
    loadingPromise = null;
    throw error;
  }
}

export function createModel(key, options = {}) {
  const source = cache.get(key);
  let model;
  if (source) {
    source.updateWorldMatrix(true, false);
    model = source.clone(true);
    // A named mesh may sit below transformed parents in the original GLB.
    // Preserve its world transform when it becomes the root of the instance.
    model.matrix.copy(source.matrixWorld);
    model.matrix.decompose(model.position, model.quaternion, model.scale);
    model.matrixAutoUpdate = true;
  } else {
    model = createFallback(key);
  }
  return new THREE.Group().add(prepareModel(model, options));
}
