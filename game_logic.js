// Kitchen Clash - server-side game simulation
// The server owns the game state. Clients only send input and draw snapshots.

const TILE = 48;

// Map legend:
//  ' ' floor      '#' counter (holds one item)
//  'B' bread crate   'M' meat crate   'L' lettuce crate   'P' plate stack
//  'C' chopping board   'S' stove   'W' serving window   'T' trash bin
const MAP = [
    "#B#M#L#P#####",
    "#           #",
    "C           S",
    "#   #####   #",
    "#   #####   #",
    "C           S",
    "#           #",
    "#           #",
    "###T#####W###"
];

const RECIPES = {
    "Salad": ["lettuce:chopped"],
    "Burger": ["bread", "meat:cooked"],
    "Deluxe Burger": ["bread", "lettuce:chopped", "meat:cooked"]
};

const SETTINGS = {
    duration: Number(process.env.GAME_DURATION) || 180,   // seconds per match
    target: 150,        // team score needed to win
    speed: 3.5,         // tiles per second
    orderTime: 60,      // seconds before an order expires
    orderEvery: 15,     // seconds between new orders
    maxOrders: 4,
    chopStep: 0.2,      // 5 presses of Space to chop
    cookTime: 5,        // seconds to cook meat
    burnTime: 8,        // seconds a cooked patty can sit before it burns
    points: { chop: 5, cook: 5, plate: 2, serve: 20, burn: -5 }
};

const HOLDERS = "#CS";          // tiles that can hold an item
const CRATES = { B: "bread", M: "meat", L: "lettuce" };

function ingredientKey(item) {
    return item.type === "bread" ? "bread" : item.type + ":" + item.state;
}
function plateable(item) {
    if (!item || item.kind !== "ing") return false;
    return ["bread", "lettuce:chopped", "meat:cooked"].includes(ingredientKey(item));
}
function sameSet(a, b) {
    if (a.length !== b.length) return false;
    const x = [...a].sort(), y = [...b].sort();
    return x.every((v, i) => v === y[i]);
}

class Game {
    constructor(id, players) {
        this.id = id;
        this.TILE = TILE;
        this.map = MAP;
        this.time = SETTINGS.duration;
        this.teamScore = 0;
        this.target = SETTINGS.target;
        this.over = false;
        this.orders = [];
        this.nextOrderId = 1;
        this.orderTimer = SETTINGS.orderEvery;
        this.ordersMissed = 0;
        this.messages = [];     // short toasts shown on clients

        // Items sitting on tiles: "r,c" -> item
        this.tiles = {};

        const spawns = [[2.5, 1.5], [10.5, 6.5]];
        const colors = ["#e4572e", "#2e86de"];
        this.players = players.map((p, i) => ({
            username: p.username,
            name: p.name,
            color: colors[i],
            x: spawns[i][0] * TILE,
            y: spawns[i][1] * TILE,
            dir: { x: 0, y: 0 },
            facing: { x: 0, y: 1 },
            holding: null,
            cheat: false,
            stats: { points: 0, chopped: 0, cooked: 0, plated: 0, served: 0, burnt: 0 }
        }));

        this.addOrder();
        this.addOrder();
    }

    // ---------- helpers ----------
    player(username) { return this.players.find(p => p.username === username); }
    anyCheat() { return this.players.some(p => p.cheat); }
    finishShift(username) {
        if (this.over || !this.player(username) || this.teamScore < this.target) return false;
        this.over = true;
        return true;
    }
    tileAt(r, c) {
        if (r < 0 || r >= MAP.length || c < 0 || c >= MAP[0].length) return "#";
        return MAP[r][c];
    }
    solid(px, py) {
        return this.tileAt(Math.floor(py / TILE), Math.floor(px / TILE)) !== " ";
    }
    award(p, kind) {
        const pts = SETTINGS.points[kind];
        p.stats.points += pts;
        this.teamScore += pts;
    }
    toast(text) {
        const last = this.messages.at(-1);
        if (last && last.text === text && Date.now() - last.t < 1000) {
            last.t = Date.now();
            return;
        }
        this.messages.push({ text, t: Date.now() });
        if (this.messages.length > 4) this.messages.shift();
    }
    addOrder() {
        const names = Object.keys(RECIPES);
        const name = names[Math.floor(Math.random() * names.length)];
        this.orders.push({ id: this.nextOrderId++, name, timeLeft: SETTINGS.orderTime, total: SETTINGS.orderTime });
    }
    // The tile the player is facing
    facingTile(p) {
        const tx = p.x + p.facing.x * TILE * 0.75;
        const ty = p.y + p.facing.y * TILE * 0.75;
        const r = Math.floor(ty / TILE), c = Math.floor(tx / TILE);
        return { r, c, type: this.tileAt(r, c), key: r + "," + c };
    }

    // ---------- input ----------
    setMove(username, dir) {
        const p = this.player(username);
        if (!p || !dir) return;
        const x = Math.sign(dir.x || 0), y = Math.sign(dir.y || 0);
        p.dir = { x, y };
        if (x || y) {
            // face along the dominant axis (4 directions)
            p.facing = Math.abs(x) >= Math.abs(y) && x ? { x, y: 0 } : { x: 0, y };
        }
    }

    toggleCheat(username) {
        const p = this.player(username);
        if (!p) return;
        const enabled = !this.anyCheat();
        for (const player of this.players) player.cheat = enabled;
        this.toast(`${p.name} turned cheat mode ${enabled ? "ON" : "OFF"}`);
    }

    // E key: pick up / put down / combine / use crate, plates, trash, window
    interact(username) {
        const p = this.player(username);
        if (!p || this.over) return;
        const t = this.facingTile(p);
        const held = p.holding;

        if (CRATES[t.type]) {
            if (!held) p.holding = { kind: "ing", type: CRATES[t.type], state: "raw", progress: 0 };
            else if (held.kind === "plate" && t.type === "B")
                this.addToPlate(p, held, { kind: "ing", type: "bread", state: "raw" });
            else if (held.kind === "plate" && t.type === "L")
                this.addToPlate(p, held, { kind: "ing", type: "lettuce", state: "raw" });
            else if (held.kind === "plate" && t.type === "M")
                this.toast("Chop and cook meat before adding it to a plate");
            else this.toast("Put down what you're holding before taking another ingredient");
            return;
        }
        if (t.type === "P") {
            if (!held) p.holding = { kind: "plate", contents: [] };
            else this.toast("Put down what you're holding before taking a plate");
            return;
        }
        if (t.type === "T") {
            if (held && held.kind === "plate") held.contents = [];
            else p.holding = null;
            return;
        }
        if (t.type === "W") {
            if (!held || held.kind !== "plate") this.toast("Put the dish on a plate before serving");
            else if (!held.contents.length) this.toast("Add ingredients before serving");
            else this.serve(p);
            return;
        }
        if (!HOLDERS.includes(t.type)) return;

        const onTile = this.tiles[t.key];
        if (!held && onTile) {                       // pick up
            p.holding = onTile;
            delete this.tiles[t.key];
        } else if (held && !onTile) {                // put down
            if (t.type === "S" && !(held.kind === "ing" && held.type === "meat" && held.state === "chopped")) {
                this.toast("Only chopped meat goes on the stove");
                return;
            }
            if (t.type === "C" && held.kind !== "ing") {
                this.toast("Only ingredients go on the chopping board");
                return;
            }
            if (t.type === "S") held.cookOwner = p.username;
            this.tiles[t.key] = held;
            p.holding = null;
        } else if (held && onTile) {                 // combine onto a plate
            if (held.kind === "plate" && onTile.kind === "ing") {
                if (this.addToPlate(p, held, onTile)) delete this.tiles[t.key];
            } else if (onTile.kind === "plate" && held.kind === "ing") {
                if (this.addToPlate(p, onTile, held)) p.holding = null;
            } else this.toast("Put ingredients on a plate to combine them");
        }
    }

    addToPlate(p, plate, item) {
        if (!plateable(item)) {
            if (item.type === "lettuce" && item.state === "raw")
                this.toast("Chop lettuce before adding it to a plate");
            else if (item.type === "meat" && item.state === "raw")
                this.toast("Chop and cook meat before adding it to a burger");
            else if (item.type === "meat" && item.state === "chopped")
                this.toast("Cook meat before adding it to a burger");
            else if (item.type === "meat" && item.state === "burnt")
                this.toast("Burnt meat can't go on a burger");
            return false;
        }
        const key = ingredientKey(item);
        if (plate.contents.includes(key)) {
            this.toast(`This plate already has ${item.type}`);
            return false;
        }
        if (plate.contents.length >= 3) {
            this.toast("This plate is full");
            return false;
        }
        plate.contents.push(key);
        p.stats.plated++;
        this.award(p, "plate");
        return true;
    }

    serve(p) {
        const plate = p.holding;
        const order = this.orders
            .filter(o => sameSet(RECIPES[o.name], plate.contents))
            .sort((a, b) => a.timeLeft - b.timeLeft)[0];
        if (!order) {
            this.toast("That dish doesn't match any order");
            return;
        }
        this.orders = this.orders.filter(o => o !== order);
        p.holding = null;
        p.stats.served++;
        this.award(p, "serve");
        this.toast(`${p.name} served a ${order.name}!`);
    }

    // Space key: chop the item on the board in front of you
    chop(username) {
        const p = this.player(username);
        if (!p || this.over) return;
        const t = this.facingTile(p);
        if (t.type !== "C") {
            this.toast("Face a chopping board to chop");
            return;
        }
        const item = this.tiles[t.key];
        if (!item || item.kind !== "ing") {
            this.toast("Put raw meat or lettuce on the chopping board first");
            return;
        }
        if (item.type === "bread") {
            this.toast("Bread doesn't need chopping");
            return;
        }
        if (item.state !== "raw") {
            this.toast("That ingredient is already prepared");
            return;
        }
        item.progress += p.cheat ? 1 : SETTINGS.chopStep;
        if (item.progress >= 1) {
            item.state = "chopped";
            item.progress = 0;
            p.stats.chopped++;
            this.award(p, "chop");
        }
    }

    // ---------- simulation ----------
    update(dt) {
        if (this.over) return;
        const cheat = this.anyCheat();

        // movement with tile collision (axis by axis)
        const r = TILE * 0.32;
        for (const p of this.players) {
            const len = Math.hypot(p.dir.x, p.dir.y) || 1;
            const step = SETTINGS.speed * TILE * dt;
            const nx = p.x + (p.dir.x / len) * step;
            const ny = p.y + (p.dir.y / len) * step;
            if (!this.blocked(nx, p.y, r)) p.x = nx;
            if (!this.blocked(p.x, ny, r)) p.y = ny;
        }
        // keep the two chefs from overlapping
        const [a, b] = this.players;
        const d = Math.hypot(a.x - b.x, a.y - b.y), min = r * 2;
        if (d > 0 && d < min) {
            const push = (min - d) / 2, ux = (a.x - b.x) / d, uy = (a.y - b.y) / d;
            if (!this.blocked(a.x + ux * push, a.y + uy * push, r)) { a.x += ux * push; a.y += uy * push; }
            if (!this.blocked(b.x - ux * push, b.y - uy * push, r)) { b.x -= ux * push; b.y -= uy * push; }
        }

        // stoves
        for (const [key, item] of Object.entries(this.tiles)) {
            const [row, col] = key.split(",").map(Number);
            if (MAP[row][col] !== "S" || item.kind !== "ing" || item.type !== "meat") continue;
            const owner = this.player(item.cookOwner) || this.players[0];
            if (item.state === "chopped") {
                item.progress += owner.cheat ? 1 : dt / SETTINGS.cookTime;
                if (item.progress >= 1) {
                    item.state = "cooked"; item.progress = 0;
                    owner.stats.cooked++; this.award(owner, "cook");
                }
            } else if (item.state === "cooked" && !cheat) {
                item.progress += dt / SETTINGS.burnTime;
                if (item.progress >= 1) {
                    item.state = "burnt"; item.progress = 0;
                    owner.stats.burnt++; this.award(owner, "burn");
                    this.toast("Something burnt on the stove!");
                }
            }
        }

        // orders (timers freeze while cheat mode is on)
        if (!cheat) {
            for (const o of this.orders) o.timeLeft -= dt;
            const expired = this.orders.filter(o => o.timeLeft <= 0);
            if (expired.length) {
                this.ordersMissed += expired.length;
                this.orders = this.orders.filter(o => o.timeLeft > 0);
                this.toast("An order expired!");
            }
        }
        this.orderTimer -= dt;
        if (this.orderTimer <= 0) {
            this.orderTimer = SETTINGS.orderEvery;
            if (this.orders.length < SETTINGS.maxOrders) this.addOrder();
        }
        if (this.orders.length === 0) this.addOrder();

        this.time -= dt;
        if (this.time <= 0) { this.time = 0; this.over = true; }
    }

    blocked(x, y, r) {
        return this.solid(x - r, y - r) || this.solid(x + r, y - r) ||
               this.solid(x - r, y + r) || this.solid(x + r, y + r);
    }

    snapshot() {
        return {
            time: this.time,
            teamScore: this.teamScore,
            target: this.target,
            orders: this.orders,
            ordersMissed: this.ordersMissed,
            cooking: Object.entries(this.tiles).some(([key, item]) => {
                const [row, col] = key.split(",").map(Number);
                return MAP[row][col] === "S" && item.kind === "ing" &&
                       item.type === "meat" && item.state === "chopped";
            }),
            tiles: this.tiles,
            messages: this.messages.filter(m => Date.now() - m.t < 2500).map(m => m.text),
            players: this.players.map(p => ({
                username: p.username, name: p.name, color: p.color,
                x: p.x, y: p.y, facing: p.facing, holding: p.holding,
                cheat: p.cheat, points: p.stats.points,
                served: p.stats.served
            }))
        };
    }

    results() {
        const total = this.players.reduce((s, p) => s + Math.max(0, p.stats.points), 0) || 1;
        const best = Math.max(...this.players.map(p => p.stats.points));
        return {
            win: this.teamScore >= this.target,
            teamScore: this.teamScore,
            target: this.target,
            ordersMissed: this.ordersMissed,
            players: this.players.map(p => ({
                username: p.username, name: p.name, ...p.stats,
                share: Math.round(Math.max(0, p.stats.points) / total * 100),
                mvp: p.stats.points === best && best > 0
            }))
        };
    }
}

module.exports = { Game, RECIPES, SETTINGS };
