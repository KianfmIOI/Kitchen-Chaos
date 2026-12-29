import * as THREE from "three";

const imageAssets = import.meta.glob("../assets/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});

function createFallbackHeartTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  context.fillStyle = "#ff4f79";
  context.beginPath();
  context.moveTo(64, 112);
  context.bezierCurveTo(8, 76, 15, 24, 45, 28);
  context.bezierCurveTo(56, 29, 63, 39, 64, 48);
  context.bezierCurveTo(72, 22, 111, 21, 118, 52);
  context.bezierCurveTo(124, 80, 91, 101, 64, 112);
  context.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createHeartEffect({ scene, player, config }) {
  const heartUrl = imageAssets["../assets/heart.png"];
  const texture = heartUrl
    ? new THREE.TextureLoader().load(heartUrl)
    : createFallbackHeartTexture();
  const activeHearts = [];

  function spawnHeart() {
    if (!config.enabled) return;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    const heart = new THREE.Sprite(material);
    heart.scale.set(config.width, config.height, 1);
    const position = new THREE.Vector3();
    player.getWorldPosition(position);
    heart.position.set(position.x, position.y + config.spawnHeight, position.z);
    scene.add(heart);
    activeHearts.push({ sprite: heart, startY: heart.position.y, elapsed: 0 });
  }

  function isTyping(target) {
    return target instanceof HTMLElement && (
      target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
    );
  }

  function onKeyDown(event) {
    if (event.code !== config.key || event.repeat || isTyping(event.target)) return;
    spawnHeart();
  }
  window.addEventListener("keydown", onKeyDown);

  function update(delta) {
    for (let i = activeHearts.length - 1; i >= 0; i--) {
      const entry = activeHearts[i];
      entry.elapsed += delta;
      const progress = Math.min(entry.elapsed / config.duration, 1);
      entry.sprite.position.y = entry.startY + config.riseHeight * progress;
      entry.sprite.material.opacity = 1 - progress;
      if (progress >= 1) {
        scene.remove(entry.sprite);
        entry.sprite.material.dispose();
        activeHearts.splice(i, 1);
      }
    }
  }

  function dispose() {
    window.removeEventListener("keydown", onKeyDown);
    for (const entry of activeHearts) {
      scene.remove(entry.sprite);
      entry.sprite.material.dispose();
    }
    activeHearts.length = 0;
    texture.dispose();
  }

  return { update, dispose };
}
