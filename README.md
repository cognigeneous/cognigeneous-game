# cognigeneous-game

A keyboard mining game for high school chemistry. You pilot a drill pod down through a small asteroid, pick up element ores, and bring them back to the surface base.

The on-screen title is the `GAME_TITLE` constant in `src/config.js`. It is a working title; the final name is not decided.

Ore identity lives in `src/data/elements.js`, so that list can be reviewed on its own. The base market sells ore from Base Storage for credits and sells a bigger fuel cell, a larger digger hold, more base energy, a faster solar rate, a drill bit, and a shield meter. The R&D bench makes ionic compounds from Base Storage. The smelter turns crude silicate into silicon and oxygen.

## How to play

Arrow keys or W A S D. The same keys do both jobs away from the pad. The sidebar keeps a short reminder of them:

- In open space the pod drives and flies freely. It is not locked to the grid.
- Left, right, or down, held against rock while the pod is on the ground, digs exactly one cell: the cell in that direction from the block the pod overlaps most. The pod slides into line with that cell and sits in its center when the bite finishes. Hard rock (diagonal stripes) takes longer. One bite never clears two cells. Left and right do not dig in the air, and they never dig while Up is held.
- Up thrusts. Climbing is quick. Falling is slow. The pod cannot dig upward.
- Sitting still and falling do not use fuel. Thrusters, sideways driving, and digging do. Plain gray rock uses a tenth of the usual dig fuel.
- Ore starts unidentified: a color, a shape that is different for each element, and a question mark. The first time you dig an element, it is identified and every cell of that element shows its symbol. Each ore block is 1 kmol. The hold starts at 25 kmol slots and can be upgraded to 35, 50, then 70. An ore that would not fit does not start the drill. Gray rock still digs; 25 gray blocks make 1 kmol of crude silicate, which does not take an ore slot.
- The asteroid is 120 rows deep. Common ores stay shallow. Lithium and oxygen sit in the middle bands. Zinc, fluorine, and bromine are deeper. Silver and iodine are the deepest and rarest. Silicon is not found as ore; the smelter makes it.
- The green PAD charges the pod from the base energy store. Solar panels refill that store at half a unit per second until you upgrade them. If the store is empty, the panels have to recharge it before the pod can fill up. Solar recharge, the smelter, and pad fuel and shield recharge keep running in the market, bench, table, and compound map, and they catch up after the tab was in the background.
- On the pad, press D to deposit the haul. Ore moves into Base Storage (100 kmol). Crude silicate goes to the smelter. If Base Storage is full, leftover ore stays in the pod.
- On the pad, press M or Enter to open the base market. Up and Down, or W and S, move through the list. Enter sells or buys. Esc closes the market. The market sells ore from Base Storage, not from the pod. Crafted compounds sell here too. Each upgrade has three levels.
- The smelter runs while you play. Every 4 kmol of crude silicate become 1 kmol silicon and 2 kmol oxygen, using base energy. It pauses at 50 base energy or below. Open the market with M, then Collect to move Si and O into Base Storage.
- On the pad, press B to open the R&D bench. The New Compound tab is the discovery bench: slot 1 is a metal, slot 2 is a nonmetal, and you type the name. After a correct name, Known Recipes can batch-craft that compound with Make 1, Make 5, or Make Max. Ingredients come from Base Storage. Iron is used as Fe²⁺. The bench shows Base Storage, including crafted compound blocks. Each compound takes one Base Storage slot.
- Hull starts at 100. A Shield upgrade adds a separate shield meter: 40, 80, then 130. Damage hits the shield first. The pad recharges the shield from base energy. Hull repair still costs credits.
- Credits, Base Storage, the smelter, discoveries, upgrades, and base energy are saved in this browser when you dock and when the market closes. New game, inside the market, clears that save after a confirm step. Ore still in the pod hold is not saved.
- At 0 fuel away from the pad, the pod is stranded. Press R to start another dive. R keeps credits, discoveries, upgrades, Base Storage, and the smelter.
- The map is built from a fixed seed. Reloading restores the save and rebuilds that same asteroid.

## Run locally

There is no build step and the game makes no network requests. ES modules need a static file server; opening the HTML file directly often fails, especially in Safari.

From this folder:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`. Any other static server is fine.

GitHub Pages can host the main branch from the repository root. Paths in the page are relative.

## Project structure

- `index.html` — page and canvas
- `src/main.js` — resize, frame loop, screen-reader updates
- `src/config.js` — working title, map size, and feel tuning
- `src/data/elements.js` — element symbol, US name, and depth band
- `src/world.js` — seeded map
- `src/game.js` — pod, fuel, cargo, and the base pad
- `src/hold.js` — kmol hold, Base Storage, and deposit
- `src/smelter.js` — crude silicate to silicon and oxygen
- `src/market.js` — selling, upgrades, and the saved game
- `src/draw.js` — canvas drawing
- `CREDITS.md` — palette credit and asset notes

## Accessibility

Play is keyboard-only, including the market. HUD text and market rows are drawn at 20px or larger. The selected market row says Selected and sits on a yellow bar. Dirt, hard rock, bedrock, the pad, and each unidentified ore use a different pattern, not color alone. Accent colors are the Okabe–Ito set. A live region repeats discoveries, cargo, the market row, depth, fuel warnings, and the stranded state.
