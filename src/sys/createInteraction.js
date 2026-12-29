import * as THREE from "three";
import {
  createKitchenItem,
  PLATE_Y,
  PAN_SURFACE_Y,
  BOILING_SURFACE_Y,
} from "../world/createKitchen.js";
import { createModel } from "../obj/modelLoader.js";
import { ITEM_MODEL_SIZE } from "../config/modelSettings.js";

const PROCESSED_MODELS = {
  tomato: "tomatoChopped",
  lettuce: "lettuceChopped",
  egg: "boiledEgg",
};

export function createInteraction({
  scene,
  player,
  playerMovement,
  interactables,
  config,
  orderManager,
  playerId = 1,
  interactKey = "KeyE",
  dropKey = "KeyQ",
  onPlateChange = () => {},
  onScore = () => {},
  onToast = () => {},
}) {
  let heldItem = null;
  let heldPlate = null;
  let enabled = false;
  const fryingItems = new Map();
  const boilingItems = new Map();
  const raycaster = new THREE.Raycaster();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const targetDirection = new THREE.Vector3();
  const rayOrigin = new THREE.Vector3();
  const targetMeshes = [];
  const rayHeights = [0.35, 0.8, 1.25];
  const spreadAngles = [-Math.PI / 10, 0, Math.PI / 10];

  function isTyping(target) {
    return (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
    );
  }

  function refreshTargets() {
    targetMeshes.length = 0;
    for (const object of interactables) {
      if (object?.isObject3D) targetMeshes.push(object);
    }
  }

  function findTarget() {
    refreshTargets();
    const origin = player.group.position;
    const forward = playerMovement.getFacingDirection();
    let best = null;
    let bestDistance = config.pickUpRange;

    for (const height of rayHeights) {
      rayOrigin.set(origin.x, origin.y + height, origin.z);
      for (const angle of spreadAngles) {
        targetDirection
          .copy(forward)
          .applyAxisAngle(worldUp, angle)
          .normalize();
        raycaster.set(rayOrigin, targetDirection);
        raycaster.near = 0;
        raycaster.far = config.pickUpRange;
        const hits = raycaster.intersectObjects(targetMeshes, false);
        for (const hit of hits) {
          const object = hit.object;
          const counter = object.userData.counter;
          const item = object.userData.itemRoot;
          if (!counter && !item) continue;
          if (hit.distance < bestDistance) {
            bestDistance = hit.distance;
            best = counter
              ? { kind: "counter", counter }
              : { kind: "item", item };
          }
        }
      }
    }
    return best;
  }

  function removeInteractables(root) {
    root.traverse((child) => {
      if (child.isMesh) interactables.delete(child);
    });
  }

  function addInteractables(root) {
    root.traverse((child) => {
      if (!child.isMesh) return;
      child.userData.itemRoot = root;
      interactables.add(child);
    });
  }

  function removeItemLabel(item) {
    const label = item.userData.label;
    if (!label) return;
    item.remove(label);
    label.material?.map?.dispose();
    label.material?.dispose();
    item.userData.label = null;
  }

  function updateItemLabel(item) {
    const label = item.userData.label;
    if (!label) return;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const context = canvas.getContext("2d");
    context.fillStyle = "rgba(15,20,30,.9)";
    context.beginPath();
    context.roundRect(4, 4, 504, 120, 18);
    context.fill();
    context.strokeStyle = "rgba(255,255,255,.9)";
    context.lineWidth = 5;
    context.stroke();
    context.fillStyle = "#fff";
    context.font = "bold 42px Arial";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(item.userData.displayName, 256, 64, 470);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const oldTexture = label.material.map;
    label.material.map = texture;
    label.material.needsUpdate = true;
    oldTexture?.dispose();
  }

  function setItemModel(item, modelKey) {
    const oldModel = item.userData.model;
    if (!oldModel) return;
    item.remove(oldModel);
    const targetSize = modelKey === "lettuceChopped" ? 0.28 : ITEM_MODEL_SIZE;
    const model = createModel(modelKey, { targetSize });
    item.add(model);
    model.traverse((child) => {
      if (child.isMesh) child.userData.itemRoot = item;
    });
    item.userData.model = model;
  }

  function darkenBurntBurger(item) {
    item.userData.burnt = true;
    item.userData.displayName = "Burnt burger";
    item.userData.tags.push("burnt");
    item.userData.model?.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const darken = (material) => {
        material.color?.set(0x211916);
        if (material.emissive) material.emissive.set(0x160503);
        material.roughness = 0.96;
        material.needsUpdate = true;
      };
      if (Array.isArray(child.material)) child.material.forEach(darken);
      else darken(child.material);
    });
    updateItemLabel(item);
  }

  function pickUp(item) {
    if (heldItem || heldPlate || !item) return false;

    const fryingCounter = item.userData.fryingCounter;
    if (fryingCounter) {
      if (fryingCounter.userData.fryingItem === item)
        fryingCounter.userData.fryingItem = null;
      const progress = fryingCounter.userData.cookProgress;
      if (progress) progress.sprite.visible = false;
      fryingItems.delete(item);
      item.userData.fryingCounter = null;
    }

    const boilingCounter = item.userData.boilingCounter;
    if (boilingCounter) {
      if (boilingCounter.userData.boilingItem === item)
        boilingCounter.userData.boilingItem = null;
      const progress = boilingCounter.userData.boilProgress;
      if (progress) progress.sprite.visible = false;
      boilingItems.delete(item);
      item.userData.boilingCounter = null;
    }

    removeInteractables(item);
    heldItem = item;
    scene.attach(item);
    item.rotation.set(0, 0, 0);
    return true;
  }

  function discardItem(item) {
    removeInteractables(item);
    if (item.parent) item.parent.remove(item);
    removeItemLabel(item);
  }

  function returnHeldPlateToCounter({ discardContents = false } = {}) {
    if (!heldPlate) return false;

    const { group, counter } = heldPlate;
    if (discardContents) {
      const items = counter.userData.plateItems;
      for (const item of [...items]) discardItem(item);
      items.length = 0;
      onPlateChange([], []);
    }

    counter.attach(group);
    group.position.set(0, PLATE_Y, 0);
    group.rotation.set(0, 0, 0);
    heldPlate = null;
    updatePlateState(counter);
    return true;
  }

  function dropHeldItem() {
    if (heldPlate) {
      returnHeldPlateToCounter();
      onToast("Plate returned to the serving counter");
      return;
    }
    if (!heldItem) return;
    const direction = playerMovement.getFacingDirection();
    heldItem.position
      .copy(player.group.position)
      .addScaledVector(direction, 1.1);
    heldItem.position.y = 0;
    heldItem.rotation.set(0, 0, 0);
    addInteractables(heldItem);
    heldItem = null;
  }

  function canChop(item) {
    return (
      ["tomato", "lettuce"].includes(item.userData.itemType) &&
      !item.userData.chopped
    );
  }

  function canFry(item) {
    return (
      item.userData.itemType === "burger" &&
      !item.userData.cooked &&
      !item.userData.cooking &&
      !item.userData.burnt
    );
  }

  function canBoil(item) {
    return (
      item.userData.itemType === "egg" &&
      !item.userData.boiled &&
      !item.userData.boiling
    );
  }

  function updatePlateState(counter) {
    const items = counter.userData.plateItems;
    const evaluation = orderManager.evaluatePlate(items);
    onPlateChange(evaluation, items);
    return evaluation;
  }

  function pickUpPlate(counter) {
    if (heldItem || heldPlate) return false;
    const plateGroup = counter.userData.plateGroup;
    if (!plateGroup || plateGroup.parent !== counter) {
      onToast("The plate is already being carried");
      return false;
    }
    if (!counter.userData.plateItems.length) {
      onToast("The plate is empty");
      return false;
    }

    heldPlate = { group: plateGroup, counter };
    scene.attach(plateGroup);
    plateGroup.rotation.set(0, player.group.rotation.y, 0);
    onToast("Plate picked up — take it to the trash");
    return true;
  }

  function placeOnPlate(counter) {
    const plateGroup = counter.userData.plateGroup;
    const item = heldItem;
    removeItemLabel(item);
    removeInteractables(item);
    plateGroup.attach(item);
    const itemIndex = counter.userData.plateItems.length;
    item.position.set(
      Math.cos(itemIndex * 1.7) * Math.min(0.35, itemIndex * 0.055),
      0.18 + Math.floor(itemIndex / 3) * 0.16,
      Math.sin(itemIndex * 1.7) * Math.min(0.35, itemIndex * 0.055),
    );
    item.rotation.set(0, itemIndex * 0.4, 0);
    counter.userData.plateItems.push(item);
    heldItem = null;

    // Validate immediately after every placement. A complete recipe is
    // delivered automatically; partial matches stay highlighted on the board.
    const evaluation = updatePlateState(counter);
    const completed = evaluation.some((entry) => entry.status === "ready");
    if (completed) {
      deliverPlate(counter);
    } else if (
      evaluation.length &&
      evaluation.every((entry) => entry.status === "none")
    ) {
      onToast("No active order matches this plate — take it to the trash");
    } else {
      onToast(`${item.userData.displayName} added to plate`);
    }
  }

  function deliverPlate(counter) {
    const items = counter.userData.plateItems;
    const result = orderManager.deliver(items);
    if (!result) return;

    for (const item of items) discardItem(item);
    items.length = 0;
    onPlateChange([], []);
    onScore({ playerId, ...result });
    onToast(`${result.order.name} delivered! +${result.points} points`);
  }

  function startCooking(counter, item) {
    item.userData.cooking = true;
    item.userData.cooked = false;
    item.userData.burnt = false;
    item.userData.cookRemaining = config.cookDuration;
    item.userData.cookDuration = config.cookDuration;
    item.userData.burnRemaining = config.burnDuration ?? 5.5;
    item.userData.displayName = "Cooking burger";
    updateItemLabel(item);
    removeInteractables(item);
    counter.attach(item);
    item.position.set(0, PAN_SURFACE_Y, 0);
    item.rotation.set(0, 0, 0);
    item.userData.fryingCounter = counter;
    counter.userData.fryingItem = item;
    fryingItems.set(item, counter);
    heldItem = null;
    drawStationProgress(counter, item, "frying");
    onToast("Burger is frying — collect it when ready, or it will burn");
  }

  function startBoiling(counter, item) {
    item.userData.boiling = true;
    item.userData.boiled = false;
    item.userData.boilRemaining = config.boilDuration ?? 4.5;
    item.userData.boilDuration = config.boilDuration ?? 4.5;
    item.userData.displayName = "Boiling egg";
    updateItemLabel(item);
    removeInteractables(item);
    counter.attach(item);
    item.position.set(0, BOILING_SURFACE_Y, 0);
    item.rotation.set(0, 0, 0);
    item.userData.boilingCounter = counter;
    counter.userData.boilingItem = item;
    boilingItems.set(item, counter);
    heldItem = null;
    drawStationProgress(counter, item, "boiling");
    onToast("Egg is boiling...");
  }

  function processChopping(item) {
    item.userData.chopped = true;
    if (!item.userData.tags.includes("chopped"))
      item.userData.tags.push("chopped");
    item.userData.displayName = `Chopped ${item.userData.itemType}`;
    const processedModel = PROCESSED_MODELS[item.userData.itemType];
    if (processedModel) setItemModel(item, processedModel);
    updateItemLabel(item);
    onToast(`${item.userData.displayName} is ready`);
  }

  function interactWithCounter(counter) {
    const type = counter.userData.type;

    if (type === "spawner") {
      if (heldItem || heldPlate) {
        onToast(
          "Your hands are full — place the ingredient or return the plate first",
        );
        return;
      }
      const forward = playerMovement.getFacingDirection();
      const position = player.group.position
        .clone()
        .addScaledVector(forward, 1.1);
      position.y = 0;
      const item = createKitchenItem(
        scene,
        interactables,
        counter.userData.item,
        position,
      );
      pickUp(item);
      return;
    }

    if (type === "trash") {
      if (heldPlate) {
        returnHeldPlateToCounter({ discardContents: true });
        onToast("Wrong ingredients thrown away — plate is clean");
      } else if (heldItem) {
        discardItem(heldItem);
        heldItem = null;
        onToast("Ingredient discarded");
      }
      return;
    }

    if (type === "plate") {
      if (heldPlate) {
        if (heldPlate.counter === counter) {
          returnHeldPlateToCounter();
          onToast("Plate returned to the serving counter");
        } else {
          onToast(
            "Return the carried plate to its serving counter or take it to the trash",
          );
        }
      } else if (heldItem) {
        if (counter.userData.plateGroup?.parent !== counter) {
          onToast("The plate is currently being carried");
          return;
        }
        placeOnPlate(counter);
      } else {
        pickUpPlate(counter);
      }
      return;
    }

    if (heldPlate) {
      onToast(
        "Take the plate to the trash, or return it to the serving counter",
      );
      return;
    }

    if (type === "chopping" && heldItem) {
      if (canChop(heldItem)) processChopping(heldItem);
      else onToast("This ingredient does not need chopping");
      return;
    }

    if (type === "frying") {
      if (heldItem && canFry(heldItem)) {
        if (counter.userData.fryingItem) {
          onToast("The pan is already occupied");
          return;
        }
        startCooking(counter, heldItem);
      } else if (heldItem) {
        onToast("Only a raw burger patty can go in the pan");
      } else if (
        counter.userData.fryingItem?.userData.cooked ||
        counter.userData.fryingItem?.userData.burnt
      ) {
        pickUp(counter.userData.fryingItem);
      }
      return;
    }

    if (type === "boiling") {
      if (heldItem && canBoil(heldItem)) {
        if (counter.userData.boilingItem) {
          onToast("The pot is already occupied");
          return;
        }
        startBoiling(counter, heldItem);
      } else if (heldItem) {
        onToast("Only a raw egg can go in the boiling pot");
      } else if (counter.userData.boilingItem?.userData.boiled) {
        pickUp(counter.userData.boilingItem);
      } else if (counter.userData.boilingItem) {
        onToast("The egg is still boiling");
      }
    }
  }

  function onKeyDown(event) {
    if (!enabled || event.repeat || isTyping(event.target)) return;
    if (event.code === dropKey) {
      event.preventDefault();
      dropHeldItem();
      return;
    }
    if (event.code !== interactKey) return;
    event.preventDefault();
    const target = findTarget();
    if (!target) return;
    if (target.kind === "counter") interactWithCounter(target.counter);
    else if (!heldItem && !heldPlate) pickUp(target.item);
  }

  window.addEventListener("keydown", onKeyDown);

  function drawStationProgress(counter, item, station) {
    const progress =
      station === "frying"
        ? counter.userData.cookProgress
        : counter.userData.boilProgress;
    if (!progress) return;

    const { canvas, texture, sprite } = progress;
    const context = canvas.getContext("2d");
    let ratio = 0;
    let message = "";
    let color = "#ffad52";

    if (station === "frying") {
      if (item.userData.burnt) {
        ratio = 1;
        message = "BURNT — BIN IT";
        color = "#71322d";
      } else if (item.userData.cooked) {
        ratio = 1 - item.userData.burnRemaining / item.userData.burnDuration;
        message = "READY — PICK UP";
        color = "#62d99a";
      } else {
        ratio = 1 - item.userData.cookRemaining / item.userData.cookDuration;
        message = "FRYING";
      }
    } else {
      ratio = item.userData.boiled
        ? 1
        : 1 - item.userData.boilRemaining / item.userData.boilDuration;
      message = item.userData.boiled ? "BOILED — PICK UP" : "BOILING";
      color = item.userData.boiled ? "#62d99a" : "#ffad52";
    }

    ratio = Math.max(0, Math.min(1, ratio));
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "rgba(15,20,30,.92)";
    context.beginPath();
    context.roundRect(4, 4, 504, 92, 18);
    context.fill();
    context.fillStyle = "#555";
    context.beginPath();
    context.roundRect(20, 38, 472, 34, 12);
    context.fill();
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(20, 38, 472 * ratio, 34, 12);
    context.fill();
    context.fillStyle = "#fff";
    context.font = "bold 27px Arial";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(message, 256, 20);
    texture.needsUpdate = true;
    sprite.visible = true;
  }

  function update(delta) {
    if (!enabled) return;
    const direction = playerMovement.getFacingDirection();
    if (heldItem) {
      heldItem.position
        .copy(player.group.position)
        .addScaledVector(direction, config.holdDistance);
      heldItem.position.y = config.holdHeight;
    }
    if (heldPlate) {
      heldPlate.group.position
        .copy(player.group.position)
        .addScaledVector(direction, 1.8);
      heldPlate.group.position.y = 1.15;
      heldPlate.group.rotation.set(0, player.group.rotation.y, 0);
    }

    for (const [item, fryingCounter] of fryingItems) {
      if (fryingCounter.userData.fryingItem !== item) {
        fryingItems.delete(item);
        continue;
      }

      if (!item.userData.cooked && !item.userData.burnt) {
        item.userData.cookRemaining = Math.max(
          0,
          item.userData.cookRemaining - delta,
        );
        if (item.userData.cookRemaining <= 0) {
          item.userData.cooking = false;
          item.userData.cooked = true;
          if (!item.userData.tags.includes("cooked"))
            item.userData.tags.push("cooked");
          item.userData.displayName = "Fried burger";
          updateItemLabel(item);
          onToast("Burger ready — collect it before it burns!");
        }
      } else if (item.userData.cooked && !item.userData.burnt) {
        item.userData.burnRemaining = Math.max(
          0,
          item.userData.burnRemaining - delta,
        );
        if (item.userData.burnRemaining <= 0) {
          darkenBurntBurger(item);
          onToast("Oh no! The burger burned. Throw it away.");
        }
      }
      drawStationProgress(fryingCounter, item, "frying");
    }

    for (const [item, boilingCounter] of boilingItems) {
      if (boilingCounter.userData.boilingItem !== item) {
        boilingItems.delete(item);
        continue;
      }
      if (!item.userData.boiled) {
        item.userData.boilRemaining = Math.max(
          0,
          item.userData.boilRemaining - delta,
        );
        if (item.userData.boilRemaining <= 0) {
          item.userData.boiling = false;
          item.userData.boiled = true;
          if (!item.userData.tags.includes("boiled"))
            item.userData.tags.push("boiled");
          item.userData.displayName = "Boiled egg";
          const boiledModel = PROCESSED_MODELS.egg;
          if (boiledModel) setItemModel(item, boiledModel);
          updateItemLabel(item);
          boilingItems.delete(item);
          onToast("Boiled egg ready — collect it from the pot");
        }
      }
      drawStationProgress(boilingCounter, item, "boiling");
    }
  }

  function setEnabled(value) {
    enabled = value;
  }

  function dispose() {
    window.removeEventListener("keydown", onKeyDown);
  }

  return {
    update,
    dispose,
    setEnabled,
    getHeldObject: () => heldItem ?? heldPlate?.group ?? null,
  };
}
