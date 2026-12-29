function hasState(item, state) {
  if (!state) return true;
  if (state === "chopped") return item.userData.chopped === true;
  if (state === "cooked") return item.userData.cooked === true && item.userData.burnt !== true;
  if (state === "boiled") return item.userData.boiled === true;
  return false;
}

function matchPlateToOrder(plateItems, order) {
  if (!plateItems.length || plateItems.length > order.ingredients.length) {
    return { status: "none", matched: 0 };
  }

  const usedRequirements = new Set();
  let matched = 0;
  for (const item of plateItems) {
    const requirementIndex = order.ingredients.findIndex((requirement, index) => {
      return (
        !usedRequirements.has(index) &&
        requirement.type === item.userData.itemType &&
        hasState(item, requirement.state)
      );
    });
    if (requirementIndex < 0) return { status: "none", matched };
    usedRequirements.add(requirementIndex);
    matched += 1;
  }

  return {
    status: matched === order.ingredients.length ? "ready" : "partial",
    matched,
  };
}

export function createOrderManager(config, onChange = () => {}) {
  let nextId = 1;
  let replacementWait = 0;
  const activeOrders = [];
  let elapsedSinceUIUpdate = 0;

  function createOrder() {
    const recipe = config.recipes[Math.floor(Math.random() * config.recipes.length)];
    return {
      ...recipe,
      id: nextId++,
      ingredients: recipe.ingredients.map((ingredient) => ({ ...ingredient })),
      remaining: recipe.duration,
      createdAt: performance.now(),
    };
  }

  function notify() {
    onChange(activeOrders);
  }

  function fillOrders() {
    while (activeOrders.length < config.maxActiveOrders) {
      activeOrders.push(createOrder());
    }
    notify();
  }

  function update(delta) {
    if (replacementWait > 0) {
      replacementWait = Math.max(0, replacementWait - delta);
      if (replacementWait === 0) fillOrders();
    }

    let changed = false;
    for (let i = activeOrders.length - 1; i >= 0; i--) {
      const order = activeOrders[i];
      order.remaining = Math.max(0, order.remaining - delta);
      if (order.remaining <= 0) {
        activeOrders.splice(i, 1);
        replacementWait = Math.max(replacementWait, config.replacementDelay);
        changed = true;
      }
    }

    elapsedSinceUIUpdate += delta;
    if (changed || elapsedSinceUIUpdate >= 0.2) {
      elapsedSinceUIUpdate = 0;
      notify();
    }
  }

  function evaluatePlate(plateItems) {
    if (!plateItems.length) return [];
    return activeOrders.map((order) => ({
      orderId: order.id,
      ...matchPlateToOrder(plateItems, order),
    }));
  }

  function deliver(plateItems) {
    const readyOrder = activeOrders.find(
      (order) => matchPlateToOrder(plateItems, order).status === "ready",
    );
    if (!readyOrder) return null;

    const ingredientDifficulty = readyOrder.ingredients.length * 20;
    // Shorter recipe windows add difficulty even when ingredient counts match.
    const timePressureDifficulty = Math.max(0, Math.round((100 - readyOrder.duration) * 1.25));
    const difficultyBonus = ingredientDifficulty + timePressureDifficulty;
    const speedBonus = Math.round(
      (readyOrder.remaining / readyOrder.duration) * 140,
    );
    const points = readyOrder.basePoints + difficultyBonus + speedBonus;
    const result = {
      order: readyOrder,
      points,
      speedBonus,
      difficultyBonus,
      ingredientDifficulty,
      timePressureDifficulty,
    };
    const index = activeOrders.findIndex((order) => order.id === readyOrder.id);
    activeOrders.splice(index, 1);
    replacementWait = Math.max(replacementWait, config.replacementDelay);
    notify();
    return result;
  }

  fillOrders();
  return {
    update,
    evaluatePlate,
    deliver,
    getOrders: () => activeOrders,
  };
}
