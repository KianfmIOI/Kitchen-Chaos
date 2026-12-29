import * as THREE from "three";

const DEFAULT_KEYS = {
  forward: "KeyW",
  backward: "KeyS",
  left: "KeyA",
  right: "KeyD",
};

export function createPlayerMovement({
  object,
  camera,
  config,
  movementCheck,
  movementCircle,
  otherPlayer = null,
  collisionDistance = config.bodyRadius * 2,
  keys: keyMap = DEFAULT_KEYS,
}) {
  const pressed = new Set();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();
  const nextPosition = new THREE.Vector3();
  let targetAngle = object.rotation.y;
  let enabled = false;

  const movementCodes = new Set(Object.values(keyMap));

  function isTyping(target) {
    return target instanceof HTMLElement && (
      target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
    );
  }

  function onKeyDown(event) {
    if (!enabled || isTyping(event.target)) return;
    if (movementCodes.has(event.code)) {
      pressed.add(event.code);
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    pressed.delete(event.code);
  }

  function onBlur() {
    pressed.clear();
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  function update(delta) {
    if (!enabled) return false;
    const forwardInput = Number(pressed.has(keyMap.forward)) - Number(pressed.has(keyMap.backward));
    const rightInput = Number(pressed.has(keyMap.right)) - Number(pressed.has(keyMap.left));
    let isMoving = false;

    if (forwardInput !== 0 || rightInput !== 0) {
      camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() > 0.000001) {
        forward.normalize();
        right.crossVectors(forward, worldUp).normalize();
        direction.set(0, 0, 0)
          .addScaledVector(forward, forwardInput)
          .addScaledVector(right, rightInput);

        if (direction.lengthSq() > 0) {
          direction.normalize();
          targetAngle = Math.atan2(direction.x, direction.z);
          nextPosition.copy(object.position).addScaledVector(direction, config.speed * delta);
          const allowed = movementCheck.canMove({ playerPos: nextPosition, movementCircle });

          const collidesWithOtherPlayer = (candidate) => {
            if (!otherPlayer?.visible) return false;
            const dx = candidate.x - otherPlayer.position.x;
            const dz = candidate.z - otherPlayer.position.z;
            return dx * dx + dz * dz < collisionDistance * collisionDistance;
          };

          if (allowed.x && allowed.z && !collidesWithOtherPlayer(nextPosition)) {
            object.position.x = nextPosition.x;
            object.position.z = nextPosition.z;
            isMoving = true;
          } else {
            const candidateX = object.position.clone();
            candidateX.x = nextPosition.x;
            if (allowed.x && !collidesWithOtherPlayer(candidateX)) {
              object.position.x = candidateX.x;
              isMoving = true;
            }
            const candidateZ = object.position.clone();
            candidateZ.z = nextPosition.z;
            if (allowed.z && !collidesWithOtherPlayer(candidateZ)) {
              object.position.z = candidateZ.z;
              isMoving = true;
            }
          }
        }
      }
    }

    const difference = Math.atan2(
      Math.sin(targetAngle - object.rotation.y),
      Math.cos(targetAngle - object.rotation.y),
    );
    object.rotation.y += difference * (1 - Math.exp(-config.rotationSpeed * delta));
    return isMoving;
  }

  function getFacingDirection() {
    return new THREE.Vector3(Math.sin(object.rotation.y), 0, Math.cos(object.rotation.y));
  }

  function setEnabled(value) {
    enabled = value;
    pressed.clear();
  }

  function dispose() {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onBlur);
    pressed.clear();
  }

  return { update, dispose, getFacingDirection, setEnabled };
}
