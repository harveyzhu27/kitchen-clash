# Kitchen Clash

Two-player co-op cooking game (Node.js + Express + Socket.IO + HTML canvas).

## Run it
```
npm install
npm start
```
Open http://localhost:8000 in two different browsers, or a normal window plus an incognito one, so each player has their own session. Register two accounts, sign in, and click **Find a partner** in both.

## Files
| File | What it does |
|---|---|
| `game_server.js` | Express server: `/register`, `/signin`, `/validate`, `/signout`, `/rankings`; Socket.IO lobby, matchmaking, 30 Hz game loop |
| `game_logic.js` | The `Game` class: map, recipes, movement and collision, interact/chop, stoves, orders, scoring, results. Tweak `SETTINGS` here |
| `public/index.html` | Home, lobby, game and game over pages |
| `public/scripts/authentication.js` | Calls the account endpoints |
| `public/scripts/socket.js` | Socket.IO events (lobby, game start, state, game over) |
| `public/scripts/renderer.js` | Draws the kitchen, items and chefs on the canvas |
| `public/scripts/ui.js` | Page switching, HUD, orders, results, rankings |
| `public/scripts/main.js` | Forms, buttons and keyboard controls |
| `data/users.json`, `data/rankings.json` | Saved accounts (argon2 hashed passwords) and all-time rankings |

## Gameplay
- Meat: crate → chopping board (press Space 5×) → stove (cooks in 5 s, burns 8 s later)
- Lettuce: crate → chopping board (press Space 5×) → plate
- Plate: take a plate, then press E at counters, the stove, or the bread crate to add ingredients. Serve at the yellow window.
- Recipes: Salad (lettuce), Burger (bread + meat), Deluxe Burger (bread + lettuce + meat)
- Points: chop +5, cook +5, plate +2, serve +20, burn −5. The team wins at 150 points within 3 minutes.
- Cheat (C): instant chopping and cooking, no burning, order timers frozen.
