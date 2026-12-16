/**
 * Vaniga Valagam 2027 — Centralized Motion Tokens
 * Calibrated for Emerald Spatial Commerce across Expressive, Medium, Restrained & Critical tiers.
 */

export const DURATION = {
  instant: 0.08,
  press: 0.1,
  icon: 0.14,
  hover: 0.2,
  dropdown: 0.2,
  tabs: 0.24,
  modal: 0.28,
  drawer: 0.32,
  sidebar: 0.28,
  page: 0.3,
  gallery: 0.35,
  chart: 0.6,
  reveal: 0.7,
  hero: 0.9,
  showcase: 1.1,
  stagger: 0.055,
};

export const EASE = {
  standard: [0.2, 0, 0, 1],
  entrance: [0.16, 1, 0.3, 1],
  exit: [0.4, 0, 1, 1],
};

export const SPRING = {
  tactile: { type: "spring", stiffness: 460, damping: 32, mass: 0.7 },
  panel: { type: "spring", stiffness: 360, damping: 32, mass: 0.85 },
  gentle: { type: "spring", stiffness: 260, damping: 28, mass: 0.9 },
};

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.15,
};
