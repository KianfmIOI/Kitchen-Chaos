// `state` is optional. Ingredients without a state can be served as-is.
export const orderSettings = {
  maxActiveOrders: 3,
  replacementDelay: 1.25,
  recipes: [
    {
      id: "garden-toast",
      name: "Garden Toast",
      duration: 72,
      basePoints: 100,
      ingredients: [
        { type: "bread" },
        { type: "tomato", state: "chopped" },
        { type: "lettuce", state: "chopped" },
        { type: "cheese" },
      ],
    },
    {
      id: "classic-burger",
      name: "Classic Burger",
      duration: 82,
      basePoints: 120,
      ingredients: [
        { type: "bread" },
        { type: "burger", state: "cooked" },
        { type: "cheese" },
        { type: "tomato", state: "chopped" },
        { type: "lettuce", state: "chopped" },
      ],
    },
    {
      id: "cheese-stack",
      name: "Cheese Stack",
      duration: 62,
      basePoints: 110,
      ingredients: [
        { type: "bread" },
        { type: "burger", state: "cooked" },
        { type: "cheese" },
        { type: "cheese" },
      ],
    },
    {
      id: "fresh-sandwich",
      name: "Fresh Sandwich",
      duration: 68,
      basePoints: 95,
      ingredients: [
        { type: "bread" },
        { type: "tomato", state: "chopped" },
        { type: "lettuce", state: "chopped" },
        { type: "cheese" },
      ],
    },
    {
      id: "morning-melt",
      name: "Morning Melt",
      duration: 76,
      basePoints: 115,
      ingredients: [
        { type: "bread" },
        { type: "egg", state: "boiled" },
        { type: "cheese" },
        { type: "tomato", state: "chopped" },
      ],
    },
    {
      id: "double-burger",
      name: "Double Burger",
      duration: 92,
      basePoints: 145,
      ingredients: [
        { type: "bread" },
        { type: "burger", state: "cooked" },
        { type: "burger", state: "cooked" },
        { type: "cheese" },
        { type: "tomato", state: "chopped" },
      ],
    },
  ],
};
