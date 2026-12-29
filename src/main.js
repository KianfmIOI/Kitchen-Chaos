import "./style.css";
import * as THREE from "three";
import GUI from "lil-gui";

import { settings } from "./config/settings.js";
import { kitchenSettings } from "./config/kitchenSettings.js";
import { orderSettings } from "./config/orderSettings.js";

import { createScene } from "./core/createScene.js";
import { createCamera } from "./core/createCamera.js";
import { createRenderer } from "./core/createRenderer.js";
import { createOrbitControls } from "./core/createOrbitControls.js";
import { createGround } from "./world/createGround.js";
import { createLights } from "./world/createLights.js";
import { createKitchen } from "./world/createKitchen.js";
import { createBoundingBox } from "./obj/createBoundingBox.js";
import { createPlayer } from "./obj/createPlayer.js";
import { preloadModels } from "./obj/modelLoader.js";

import { createPlayerMovement } from "./sys/createPlayerMovement.js";
import { createMovementCheck } from "./sys/createMovementCheck.js";
import { createPlayerAnimation } from "./sys/createPlayerAnimation.js";
import { createInteraction } from "./sys/createInteraction.js";
import { createHeartEffect } from "./sys/createHeartEffect.js";
import { createOrderManager } from "./sys/createOrderManager.js";
import { setupResizeHandler } from "./sys/resizeHandler.js";
import { createDebugGUI } from "./ui/createDebugGUI.js";
import { createOrderUI } from "./ui/createOrderUI.js";

const canvas = document.querySelector("#bg");
const scene = createScene(settings.scene);
const camera = createCamera(settings.camera);
const renderer = createRenderer(canvas, settings.renderer);
const controls = createOrbitControls(camera, renderer.domElement, settings.camera);
controls.enabled = false;

const ground = createGround(settings.ground);
scene.add(ground.group);
const boundingBox = createBoundingBox(scene, settings.movementArea);
const lights = createLights(scene, settings.lighting);

await preloadModels();
const kitchen = await createKitchen(kitchenSettings);
scene.add(kitchen.group);

// Two chefs share one kitchen and one order board, but keep separate hands and scores.
const playerOneConfig = { ...settings.player, position: [-1.15, 0, 0] };
const playerTwoConfig = {
  ...settings.player,
  position: [1.15, 0, 0],
  bodyColor: "#f59e0b",
  headColor: "#ffd18a",
};
const playerOne = createPlayer(playerOneConfig);
const playerTwo = createPlayer(playerTwoConfig);
playerOne.group.name = "Chef 1";
playerTwo.group.name = "Chef 2";
playerTwo.group.visible = false;
scene.add(playerOne.group, playerTwo.group);

const movementCheck = createMovementCheck({ bounds: settings.movementArea });
const movementOne = createPlayerMovement({
  object: playerOne.group,
  camera,
  config: settings.player,
  movementCheck,
  movementCircle: playerOne.movementCircle,
  otherPlayer: playerTwo.group,
});
const movementTwo = createPlayerMovement({
  object: playerTwo.group,
  camera,
  config: settings.player,
  movementCheck,
  movementCircle: playerTwo.movementCircle,
  otherPlayer: playerOne.group,
  keys: {
    forward: "Numpad8",
    backward: "Numpad5",
    left: "Numpad4",
    right: "Numpad6",
  },
});

const animationOne = createPlayerAnimation({
  head: playerOne.head,
  config: settings.player.animation,
  headBaseY: playerOne.headBaseY,
});
const animationTwo = createPlayerAnimation({
  head: playerTwo.head,
  config: settings.player.animation,
  headBaseY: playerTwo.headBaseY,
});

const orderUI = createOrderUI();
let latestPlateEvaluation = [];
const orderManager = createOrderManager(orderSettings, (orders) => {
  orderUI.renderOrders(orders, latestPlateEvaluation);
});
const scores = { 1: 0, 2: 0 };
orderUI.setScores(scores);

function handlePlateChange(evaluation) {
  latestPlateEvaluation = evaluation;
  orderUI.renderOrders(orderManager.getOrders(), latestPlateEvaluation);
}

function handleScore({ playerId, points }) {
  scores[playerId] += points;
  orderUI.setScores(scores);
}

const sharedInteractionOptions = {
  scene,
  interactables: kitchen.interactables,
  config: settings.interaction,
  orderManager,
  onPlateChange: handlePlateChange,
  onScore: handleScore,
  onToast: (message) => orderUI.showToast(message),
};

const interactionOne = createInteraction({
  ...sharedInteractionOptions,
  player: playerOne,
  playerMovement: movementOne,
  playerId: 1,
  interactKey: "KeyE",
  dropKey: "KeyQ",
});
const interactionTwo = createInteraction({
  ...sharedInteractionOptions,
  player: playerTwo,
  playerMovement: movementTwo,
  playerId: 2,
  interactKey: "Numpad0",
  dropKey: "NumpadDecimal",
});

const heartEffect = createHeartEffect({
  scene,
  player: playerOne.group,
  config: settings.heartEffect,
});

// Menu character customization uses independent panels so the second chef
// appears beside the first one when local co-op is selected.
const menu = document.querySelector("#menu");
const playerOneCustomization = document.querySelector("#playerOneCustomization");
const playerTwoCustomization = document.querySelector("#playerTwoCustomization");
const playerModeButtons = [...document.querySelectorAll("[data-player-count]")];

function createMenuColorPanel(container, title, player, colorSettings) {
  const gui = new GUI({ title, width: 252, autoPlace: false });
  gui.domElement.classList.add("menu-gui");
  container.appendChild(gui.domElement);
  gui.addColor(colorSettings, "bodyColor").name("Body color").onChange((value) => player.body.material.color.set(value));
  gui.addColor(colorSettings, "headColor").name("Head color").onChange((value) => player.head.material.color.set(value));
  return gui;
}

const menuGUIOne = createMenuColorPanel(
  playerOneCustomization,
  "CHEF 1",
  playerOne,
  settings.player,
);
const playerTwoColors = {
  bodyColor: playerTwoConfig.bodyColor,
  headColor: playerTwoConfig.headColor,
};
const menuGUITwo = createMenuColorPanel(
  playerTwoCustomization,
  "CHEF 2",
  playerTwo,
  playerTwoColors,
);

let playerCount = 1;
function setPlayerCount(count) {
  playerCount = count;
  playerTwo.group.visible = count === 2;
  playerTwoCustomization.classList.toggle("is-hidden", count !== 2);
  playerModeButtons.forEach((button) => {
    button.classList.toggle("selected", Number(button.dataset.playerCount) === count);
  });
  document.querySelector("#controlHint").textContent = count === 2
    ? "CHEF 1: WASD + E / Q     •     CHEF 2: NUMPAD 8 4 5 6 + 0 / ."
    : "MOVE: WASD     •     INTERACT: E     •     DROP: Q";
}
playerModeButtons.forEach((button) => {
  button.addEventListener("click", () => setPlayerCount(Number(button.dataset.playerCount)));
});
setPlayerCount(1);

const debugGUI = createDebugGUI({
  settings,
  camera,
  controls,
  ground,
  player: playerOne,
  bbox: boundingBox,
  kitchen,
  kitchenSettings,
  sun: lights.sun,
});
debugGUI.domElement.classList.add("debug-gui");
debugGUI.domElement.style.display = "none";

const removeResizeHandler = setupResizeHandler(
  camera,
  renderer,
  settings.renderer.maxPixelRatio,
);

let gameState = "menu";
let countdownRemaining = 3;
let goRemaining = 0;
const countdownElement = document.querySelector("#countdown");
const hud = document.querySelector("#hud");
const startButton = document.querySelector("#startButton");
const debugToggle = document.querySelector("#debugToggle");

function beginGame() {
  if (gameState !== "menu") return;
  gameState = "countdown";
  countdownRemaining = 3;
  menu.classList.add("hidden");
  hud.classList.add("active");
  countdownElement.classList.add("visible");
  countdownElement.textContent = "3";
  debugToggle.classList.add("visible");
}

startButton.addEventListener("click", beginGame);

debugToggle.addEventListener("click", () => {
  const visible = debugGUI.domElement.style.display !== "none";
  debugGUI.domElement.style.display = visible ? "none" : "block";
  debugToggle.textContent = visible ? "DEBUG" : "HIDE DEBUG";
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const delta = Math.min(clock.getDelta(), 0.05);
  let movingOne = false;
  let movingTwo = false;

  if (gameState === "countdown") {
    countdownRemaining -= delta;
    if (countdownRemaining > 0) {
      countdownElement.textContent = String(Math.ceil(countdownRemaining));
    } else {
      gameState = "playing";
      movementOne.setEnabled(true);
      interactionOne.setEnabled(true);
      if (playerCount === 2) {
        movementTwo.setEnabled(true);
        interactionTwo.setEnabled(true);
      }
      countdownElement.textContent = "GO!";
      goRemaining = 0.8;
    }
  } else if (gameState === "playing") {
    movingOne = movementOne.update(delta);
    if (playerCount === 2) movingTwo = movementTwo.update(delta);
    interactionOne.update(delta);
    if (playerCount === 2) interactionTwo.update(delta);
    orderManager.update(delta);
    orderUI.update(delta);
    if (goRemaining > 0) {
      goRemaining -= delta;
      if (goRemaining <= 0) countdownElement.classList.remove("visible");
    }
  }

  animationOne.update(delta, movingOne);
  animationTwo.update(delta, movingTwo);
  heartEffect.update(delta);
  renderer.render(scene, camera);
});

window.addEventListener("beforeunload", () => {
  renderer.setAnimationLoop(null);
  movementOne.dispose();
  movementTwo.dispose();
  interactionOne.dispose();
  interactionTwo.dispose();
  controls.dispose();
  menuGUIOne.destroy();
  menuGUITwo.destroy();
  debugGUI.destroy();
  renderer.dispose();
  heartEffect.dispose();
  removeResizeHandler();
  clock.stop();
}, { once: true });
