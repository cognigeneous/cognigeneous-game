/** Working title only. The final name is not decided — change it here. */
export const GAME_TITLE = "Assay Pod";

export const TILE = 40;
export const MAP_W = 24;
export const MAP_H = 120;
export const SURFACE_ROW = 5;
export const MAP_SEED = 481516;

// The outpost sits on the surface. The pad is the landing strip beside it.
export const BASE_X0 = 4;
export const BASE_X1 = 7;
export const BASE_Y0 = 3;
export const BASE_Y1 = 6;
export const PAD_X0 = 7;
export const PAD_X1 = 12;

export const PLAYER_W = 22;
export const PLAYER_H = 30;

export const MAX_FUEL = 100;
// Digger hold is counted in kmol blocks. Rank 0 starts at 25.
export const HOLD_RANKS = [
  { cost: 0, kmol: 25 },
  { cost: 100, kmol: 35 },
  { cost: 250, kmol: 50 },
  { cost: 500, kmol: 70 },
];
export const BASE_HOLD_KMOL = 100;

// Low gravity, strong thrust. Fall speed is capped so landings stay gentle.
export const GRAVITY = 260;
export const DOWN_BOOST = 80;
export const MOVE_ACCEL = 5200;
export const MAX_RUN = 230;
export const THRUST = 2600;
export const MAX_FALL = 140;
export const MAX_RISE = 480;
export const GROUND_DRAG = 34;
export const AIR_DRAG = 18;

// Base battery and the orbital panels that trickle it back.
export const BASE_ENERGY_MAX = 600;
export const PAD_TRANSFER_RATE = 25;
export const SOLAR_RATE = 0.5;

// Later shop upgrades. airDrill lets Left/Right dig while airborne.
// The market does not sell this yet.
export const UPGRADES = {
  airDrill: false,
};

// Game prices, not chemistry. One dug block is one kilomole.
// Deeper elements pay more. One fuel-tank trip that makes it home
// sells for about 100 credits, which is the first upgrade.
export const MARKET_PRICES = {
  silicateBlock: 50,
  Al: 8,
  Fe: 10,
  Ca: 12,
  Na: 15,
  Mg: 14,
  K: 18,
  S: 20,
  Cl: 22,
  Li: 16,
  O: 12,
  Zn: 24,
  F: 26,
  Br: 30,
  Ag: 45,
  I: 40,
  Si: 14,
};

// Common ion charges. The R&D bench uses these. Fe is 2+ for now.
// Si is a metalloid and stays off the ionic bench.
export const ION_CHARGE = {
  Al: 3,
  Fe: 2,
  Ca: 2,
  Na: 1,
  Mg: 2,
  K: 1,
  S: -2,
  Cl: -1,
  Li: 1,
  O: -2,
  F: -1,
  Zn: 2,
  Br: -1,
  Ag: 1,
  I: -1,
  Si: null,
};

// Rank 0 is where a new game starts. The next three ranks are the shop.
export const FUEL_CELL_RANKS = [
  { cost: 0, fuel: MAX_FUEL },
  { cost: 100, fuel: 150 },
  { cost: 250, fuel: 210 },
  { cost: 500, fuel: 280 },
];

export const BASE_STORAGE_RANKS = [
  { cost: 0, energy: BASE_ENERGY_MAX },
  { cost: 100, energy: 1000 },
  { cost: 250, energy: 1500 },
  { cost: 500, energy: 2100 },
];

export const SOLAR_RANKS = [
  { cost: 0, rate: SOLAR_RATE },
  { cost: 100, rate: 1 },
  { cost: 250, rate: 1.6 },
  { cost: 500, rate: 2.5 },
];

// Rank 0 cannot dig basalt. Later ranks dig it and shorten every dig.
export const DRILL_RANKS = [
  { cost: 0, note: "cannot dig basalt" },
  { cost: 100, note: "digs basalt, 15% faster" },
  { cost: 250, note: "30% faster" },
  { cost: 500, note: "45% faster" },
];
export const DRILL_MULT = [1, 0.85, 0.7, 0.55];

export const SHIELD_RANKS = [
  { cost: 0, note: "full damage" },
  { cost: 100, note: "25% less damage" },
  { cost: 250, note: "45% less damage" },
  { cost: 500, note: "65% less damage" },
];
export const SHIELD_MULT = [1, 0.75, 0.55, 0.35];

export const ROCK_TIME = [0.4, 0.6, 0.85];
export const HULL_MAX = 100;
export const HULL_TOW = 30;
export const MAGMA_TOUCH = 5;
export const MAGMA_HIT = 24;
export const MAGMA_FLOW = 1.7;
export const IMPACT_SAFE = 110;

export const SAVE_VERSION = 3;
export const SAVE_KEY = "assay-pod-save";

export const MARKET_TITLE = 28;
export const MARKET_FONT = 22;
export const MARKET_LINE = 32;

export const MESSAGE_TIME = 3;
// How often the full-hold warning can appear while the player keeps digging.
export const HOLD_FULL_TOAST_GAP = 4;
export const HUD_TITLE = 28;
export const HUD_FONT = 20;
export const HUD_LINE = 28;
export const TOAST_FONT = 20;
export const TOAST_FONT_STRONG = 24;

// Per second. Sitting still and falling do not burn fuel.
export const MOVE_BURN = 3.2;
export const THRUST_BURN = 7;
export const DIG_BURN = 3.5;
// Plain gray rock spends this fraction of DIG_BURN. Ore and hard rock stay at 1.
export const ROCK_DIG_FUEL_MULT = 0.1;

// Seconds of contact to break one tile.
export const DIG_TIME = {
  dirt: 0.5,
  hard: 0.8,
  ore: 0.9,
};

// Gray rock only. 25 blocks make 1 kmol of crude silicate.
export const SILICATE_PER_ROCK = 0.04;

// Smelter: 4 crude silicate become 1 Si + 2 O. One kmol is slag.
export const SMELTER_BATCH = 4;
export const SMELTER_TIME = 4;
export const SMELTER_DRAW = 10;
export const SMELTER_FLOOR = 50;

export const FONT =
  'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

// Okabe–Ito accents, plus neutrals for sky, rock, and tunnels.
export const COLOR = {
  sky: "#0c1220",
  star: "#e6e6e6",
  void: "#3a332c",
  dirtA: "#e4e4e4",
  dirtB: "#d4d4d4",
  dirtC: "#ececec",
  dirtDot: "#3a3a3a",
  rockMid: "#8e8e8e",
  rockDeep: "#4e4e4e",
  basalt: "#2c2c2c",
  nickel: "#b0b0b0",
  magma: "#D55E00",
  magmaHot: "#E69F00",
  hull: "#D55E00",
  hard: "#3a3a3a",
  hardStripe: "#f2f2f2",
  bedrock: "#101010",
  hazard: "#F0E442",
  pad: "#009E73",
  padStripe: "#ffffff",
  base: "#0072B2",
  baseDoor: "#062844",
  window: "#F0E442",
  pod: "#0072B2",
  ink: "#111111",
  flame: "#E69F00",
  flameHot: "#F0E442",
  hud: "#12141a",
  hudLine: "#F0E442",
  text: "#ffffff",
  muted: "#d5d5d5",
  fuelOk: "#009E73",
  fuelMid: "#F0E442",
  fuelLow: "#D55E00",
  cargo: "#56B4E9",
  // Reddish purple. Distinct from the green/yellow/orange fuel bar and the sky-blue cargo bar.
  energy: "#CC79A7",
};

// Fill and ink for each element. A missing entry still draws the symbol.
export const ORE_STYLE = {
  Al: { fill: "#0072B2", ink: "#ffffff" },
  Fe: { fill: "#D55E00", ink: "#ffffff" },
  Ca: { fill: "#56B4E9", ink: "#000000" },
  Na: { fill: "#F0E442", ink: "#000000" },
  Mg: { fill: "#009E73", ink: "#ffffff" },
  K: { fill: "#E69F00", ink: "#000000" },
  S: { fill: "#CC79A7", ink: "#000000" },
  Cl: { fill: "#111111", ink: "#F0E442" },
  // Reused Okabe–Ito fills. The mark, not the color, tells these apart.
  Li: { fill: "#56B4E9", ink: "#000000" },
  O: { fill: "#F0E442", ink: "#000000" },
  F: { fill: "#009E73", ink: "#ffffff" },
  Zn: { fill: "#E69F00", ink: "#000000" },
  Br: { fill: "#D55E00", ink: "#ffffff" },
  Ag: { fill: "#0072B2", ink: "#ffffff" },
  I: { fill: "#CC79A7", ink: "#000000" },
  Si: { fill: "#0072B2", ink: "#F0E442" },
};
