// Ingredient metadata used by the kitchen, recipes, and order UI.
export const itemSettings = {
  tomato: {
    label: "Tomato",
    icon: "🍅",
    color: 0xe94b3c,
    size: 0.5,
    tags: { raw: true, choppable: true },
  },
  lettuce: {
    label: "Lettuce",
    icon: "🥬",
    color: 0x65b94c,
    size: 0.55,
    tags: { raw: true, choppable: true },
  },
  cheese: {
    label: "Cheese",
    icon: "🧀",
    color: 0xffd34e,
    size: 0.48,
    tags: { raw: true },
  },
  burger: {
    label: "Burger patty",
    icon: "🍔",
    color: 0x87502e,
    size: 0.56,
    tags: { raw: true, fryable: true },
  },
  bread: {
    label: "Bread",
    icon: "🍞",
    color: 0xd9a45f,
    size: 0.55,
    tags: { raw: true },
  },
  egg: {
    label: "Egg",
    icon: "🥚",
    color: 0xf2e5c8,
    size: 0.48,
    tags: { raw: true, boilable: true },
  },
};
