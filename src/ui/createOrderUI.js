import { itemSettings } from "../config/itemSettings.js";

function clamp(value, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

function mixColor(from, to, amount) {
  const t = clamp(amount);
  const channels = [0, 2, 4].map((offset) => {
    const a = Number.parseInt(from.slice(offset + 1, offset + 3), 16);
    const b = Number.parseInt(to.slice(offset + 1, offset + 3), 16);
    return Math.round(a + (b - a) * t);
  });
  return `rgb(${channels.join(", ")})`;
}

function getClockColor(ratio) {
  const value = clamp(ratio);
  if (value >= 0.5) return mixColor("#ffad52", "#62d99a", (value - 0.5) * 2);
  return mixColor("#ff5a60", "#ffad52", value * 2);
}

function formatAccessibleTime(seconds) {
  const value = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")} remaining`;
}

export function createOrderUI() {
  const board = document.querySelector("#orderCards");
  const scoreOne = document.querySelector("#scoreP1");
  const scoreTwo = document.querySelector("#scoreP2");
  const toast = document.querySelector("#gameToast");
  let toastRemaining = 0;

  function renderOrders(orders, plateEvaluation = []) {
    const evaluationById = new Map(
      plateEvaluation.map((entry) => [entry.orderId, entry.status]),
    );

    board.replaceChildren();
    for (const order of orders) {
      const status = evaluationById.get(order.id) ?? "none";
      const card = document.createElement("article");
      card.className = `order-card ${status !== "none" ? `order-${status}` : ""}`;

      const header = document.createElement("div");
      header.className = "order-header";
      const name = document.createElement("strong");
      name.textContent = order.name;

      const time = document.createElement("span");
      const ratio = order.remaining / order.duration;
      time.className = "order-time";
      time.style.color = getClockColor(ratio);
      time.setAttribute("aria-label", formatAccessibleTime(order.remaining));
      time.title = formatAccessibleTime(order.remaining);
      const clock = document.createElement("span");
      clock.className = "clock-icon";
      clock.setAttribute("aria-hidden", "true");
      time.append(clock);
      header.append(name, time);

      const ingredients = document.createElement("div");
      ingredients.className = "order-ingredients";
      for (const ingredient of order.ingredients) {
        const definition = itemSettings[ingredient.type];
        const chip = document.createElement("span");
        chip.className = "ingredient-chip";
        chip.title = `${definition.label}${ingredient.state ? ` (${ingredient.state})` : ""}`;
        const icon = document.createElement("span");
        icon.textContent = definition.icon;
        chip.append(icon);
        if (ingredient.state) {
          const state = document.createElement("small");
          state.textContent = ingredient.state.toUpperCase();
          chip.append(state);
        }
        ingredients.append(chip);
      }

      const footer = document.createElement("div");
      footer.className = "order-footer";
      const points = document.createElement("span");
      points.textContent = `${order.basePoints}+ PTS`;
      footer.append(points);

      card.append(header, ingredients, footer);
      board.append(card);
    }
  }

  function setScores(scores) {
    scoreOne.textContent = String(scores[1] ?? 0);
    scoreTwo.textContent = String(scores[2] ?? 0);
  }

  function showToast(message, duration = 1.8) {
    toast.textContent = message;
    toast.classList.add("visible");
    toastRemaining = duration;
  }

  function update(delta) {
    if (toastRemaining <= 0) return;
    toastRemaining = Math.max(0, toastRemaining - delta);
    if (toastRemaining === 0) toast.classList.remove("visible");
  }

  return { renderOrders, setScores, showToast, update };
}
