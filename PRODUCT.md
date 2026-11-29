# Kitchen Clash

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Inferred from the game brief:** Two people who want to play a short cooperative cooking match together in their browsers. The primary audience and use setting have not been confirmed.

## Product Purpose

Kitchen Clash is a two-player cooperative cooking game. Players coordinate in one shared kitchen to prepare and serve timed orders, earn points through their own actions, and reach a team score target within a three-minute match.

## Positioning

The two chefs share a tight kitchen, order queue, timer, and team score. Each chef also earns individual contribution points. Success depends on dividing preparation and serving work while navigating around each other.

## Operating Context

Players register and sign in with accounts stored on the server. Signed-in players appear in an online lobby and can join a waiting queue to pair for a match. The home page explains recipes and controls. The gameplay screen shows the kitchen, orders, timers, score, and both chefs. The game-over screen reports the result and individual contributions; the lobby and game-over screens show all-time rankings.

## Capabilities and Constraints

- Matches have two players, last three minutes, and use a 150-point team target in the current implementation.
- The shared kitchen has bread, meat, and lettuce crates; chopping boards; stoves; plates; a serving window; and a trash bin.
- Recipes are salad (chopped lettuce), burger (bread and cooked meat), and deluxe burger (bread, chopped lettuce, and cooked meat). Meat must be chopped before cooking and can burn if left on the stove.
- WASD or arrow keys move; E interacts, plates, and serves; Space chops at a board; C toggles cheat mode. When a chef enables cheat mode, their chopping and cooking complete instantly, food does not burn, and order timers stop. The active state is shown to both players.
- Chopping, cooking, plating, serving, and burning change the acting player's contribution points. Their points combine into the team score. Results include each chef's stats, share, and MVP. Total contribution points across games feed server-stored rankings.
- The browser client uses HTML, CSS, JavaScript, and Canvas. The Node.js server uses Express and Socket.IO and owns gameplay state, accounts, matchmaking, and rankings. Chef positions and actions sync in real time.
- **Open:** The intended primary audience and deployment setting are not yet confirmed.

## Brand Commitments

The established product name is **Kitchen Clash**. No other enduring brand requirements have been confirmed.

## Evidence on Hand

- [README.md](README.md) describes setup, gameplay, controls, scoring, and file responsibilities.
- [game_logic.js](game_logic.js) defines the kitchen map, recipes, timers, scoring, and cheat behavior.
- [game_server.js](game_server.js) defines accounts, lobby pairing, Socket.IO events, and rankings storage.
- [public/index.html](public/index.html) contains the home, lobby, gameplay, and game-over screens.
- [data/users.json](data/users.json) and [data/rankings.json](data/rankings.json) are local server data, not evidence of a public audience or production deployment.

## Product Principles

- Make the next cooking action and the remaining order time easy to understand during play.
- Keep the team goal and each chef's contribution visible without obscuring the shared kitchen.
- Preserve the coordination challenge created by two chefs working in the same space.
- Show consequential game states, including burning, expiring orders, and cheat mode, clearly to both players.
