// Kitchen Clash - game server
// Express (accounts + sessions) + Socket.IO (lobby + real-time game)

const express = require("express");
const session = require("express-session");
const argon2 = require("argon2");
const fs = require("fs");
const path = require("path");
const { createServer } = require("http");
const { Server } = require("socket.io");
const { Game } = require("./game_logic");

const app = express();
app.use(express.static("public"));
app.use(express.json());

const gameSession = session({
    secret: "kitchen-clash",
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: { maxAge: 300000 * 12 }
});
app.use(gameSession);

// ---------- Small JSON "database" helpers ----------
const USERS_FILE = path.join(__dirname, "data", "users.json");
const RANKINGS_FILE = path.join(__dirname, "data", "rankings.json");

function readJSON(file) {
    try { return JSON.parse(fs.readFileSync(file, "utf-8")); }
    catch (e) { return {}; }
}
function writeJSON(file, obj) {
    fs.writeFileSync(file, JSON.stringify(obj, null, "  "));
}
function containWordCharsOnly(text) {
    return /^\w+$/.test(text);
}

// ---------- Account endpoints ----------
const activeTabs = new Map(); // username -> tab ID
const SIGNED_IN_ELSEWHERE = "This user is already signed in on a different tab or browser.";
const tabId = req => req.get("X-Tab-Id");

app.post("/register", async (req, res) => {
    const { username, name, password } = req.body || {};
    const users = readJSON(USERS_FILE);

    if (!username || !name || !password) {
        return res.json({ status: "error", error: "Username, name and password cannot be empty." });
    }
    if (!containWordCharsOnly(username)) {
        return res.json({ status: "error", error: "Username can only contain letters, numbers or underscores." });
    }
    if (username in users) {
        return res.json({ status: "error", error: "Username already exists." });
    }

    const hash = await argon2.hash(password);
    users[username] = { name, password: hash };
    writeJSON(USERS_FILE, users);
    res.json({ status: "success" });
});

app.post("/signin", async (req, res) => {
    const { username, password } = req.body || {};
    const users = readJSON(USERS_FILE);

    if (!(username in users) || !(await argon2.verify(users[username].password, password || ""))) {
        return res.json({ status: "error", error: "Incorrect username or password." });
    }
    const tab = tabId(req);
    if (!tab) return res.json({ status: "error", error: "Please reload the page and try again." });
    if (activeTabs.has(username) && activeTabs.get(username) !== tab) {
        return res.json({ status: "error", error: SIGNED_IN_ELSEWHERE });
    }
    activeTabs.set(username, tab);
    const user = { username, name: users[username].name };
    req.session.user = user;
    res.json({ status: "success", user });
});

app.get("/validate", (req, res) => {
    if (!req.session.user) return res.json({ status: "error", error: "You have not signed in." });
    const username = req.session.user.username;
    const tab = tabId(req);
    if (!tab || (activeTabs.has(username) && activeTabs.get(username) !== tab)) {
        return res.json({ status: "error", error: SIGNED_IN_ELSEWHERE });
    }
    activeTabs.set(username, tab);
    res.json({ status: "success", user: req.session.user });
});

app.get("/signout", (req, res) => {
    const username = req.session.user?.username;
    if (username && activeTabs.has(username) && activeTabs.get(username) !== tabId(req)) {
        return res.json({ status: "error", error: SIGNED_IN_ELSEWHERE });
    }
    if (username && activeTabs.get(username) === tabId(req)) activeTabs.delete(username);
    delete req.session.user;
    res.json({ status: "success" });
});

app.get("/rankings", (req, res) => {
    res.json({ status: "success", rankings: getRankings() });
});

function getRankings() {
    const r = readJSON(RANKINGS_FILE);
    return Object.entries(r)
        .map(([username, s]) => ({ username, ...s }))
        .sort((a, b) => b.totalPoints - a.totalPoints)
        .slice(0, 10);
}

function recordResults(results) {
    const r = readJSON(RANKINGS_FILE);
    for (const p of results.players) {
        const s = r[p.username] || { name: p.name, games: 0, wins: 0, totalPoints: 0, bestPoints: 0, mvps: 0 };
        s.name = p.name;
        s.games += 1;
        if (results.win) s.wins += 1;
        s.totalPoints += p.points;
        s.bestPoints = Math.max(s.bestPoints, p.points);
        if (p.mvp) s.mvps += 1;
        r[p.username] = s;
    }
    writeJSON(RANKINGS_FILE, r);
}

// ---------- Socket.IO ----------
const httpServer = createServer(app);
const io = new Server(httpServer);
io.use((socket, next) => gameSession(socket.request, {}, next));

// username -> { name, socketId, status: "idle" | "waiting" | "playing" }
const online = {};
const waiting = [];          // usernames waiting for a partner
const games = {};            // gameId -> Game
let nextGameId = 1;

function lobbyList() {
    return Object.entries(online).map(([username, o]) => ({ username, name: o.name, status: o.status }));
}
function broadcastLobby() {
    io.emit("lobby", lobbyList());
}
function removeFromWaiting(username) {
    const i = waiting.indexOf(username);
    if (i >= 0) waiting.splice(i, 1);
}

function startGame(u1, u2) {
    const id = "game" + nextGameId++;
    const players = [u1, u2].map(u => ({ username: u, name: online[u].name }));
    const game = new Game(id, players);
    games[id] = game;

    for (const u of [u1, u2]) {
        online[u].status = "playing";
        online[u].gameId = id;
        const s = io.sockets.sockets.get(online[u].socketId);
        if (s) s.join(id);
    }
    io.to(id).emit("game start", { map: game.map, tile: game.TILE, players });

    game.interval = setInterval(() => {
        game.update(1 / 30);
        io.to(id).emit("state", game.snapshot());
        if (game.over) finishGame(id, null);
    }, 1000 / 30);
    broadcastLobby();
}

function finishGame(id, quitter) {
    const game = games[id];
    if (!game) return;
    clearInterval(game.interval);
    delete games[id];

    const results = game.results();
    if (quitter) results.quitter = quitter;
    else recordResults(results);
    results.rankings = getRankings();

    io.to(id).emit("game over", results);
    for (const p of game.players) {
        if (online[p.username]) {
            online[p.username].status = "idle";
            delete online[p.username].gameId;
        }
        const s = online[p.username] && io.sockets.sockets.get(online[p.username].socketId);
        if (s) s.leave(id);
    }
    broadcastLobby();
}

io.on("connection", (socket) => {
    const user = socket.request.session.user;
    if (!user) return socket.disconnect();
    const { username } = user;
    const tab = socket.handshake.auth?.tabId;
    if (!tab || (activeTabs.has(username) && activeTabs.get(username) !== tab)) {
        socket.emit("session error", SIGNED_IN_ELSEWHERE);
        return socket.disconnect(true);
    }
    activeTabs.set(username, tab);

    const previous = online[username];
    online[username] = previous && previous.tabId === tab
        ? { ...previous, socketId: socket.id }
        : { name: user.name, tabId: tab, socketId: socket.id, status: "idle" };
    if (previous && previous.socketId !== socket.id) {
        const old = io.sockets.sockets.get(previous.socketId);
        if (old) old.disconnect();
    }
    if (online[username].gameId) {
        const game = games[online[username].gameId];
        if (game) {
            socket.join(game.id);
            socket.emit("game start", { map: game.map, tile: game.TILE, players: game.players });
            socket.emit("state", game.snapshot());
        }
    }
    broadcastLobby();

    socket.on("get lobby", () => socket.emit("lobby", lobbyList()));

    socket.on("join queue", () => {
        const me = online[username];
        if (!me || me.status !== "idle") return;
        me.status = "waiting";
        waiting.push(username);
        if (waiting.length >= 2) {
            const a = waiting.shift(), b = waiting.shift();
            startGame(a, b);
        } else broadcastLobby();
    });

    socket.on("leave queue", () => {
        const me = online[username];
        if (!me || me.status !== "waiting") return;
        removeFromWaiting(username);
        me.status = "idle";
        broadcastLobby();
    });

    // In-game input
    const withGame = (fn) => (...args) => {
        const me = online[username];
        const game = me && me.gameId && games[me.gameId];
        if (game) fn(game, ...args);
    };
    socket.on("move", withGame((game, dir) => game.setMove(username, dir)));
    socket.on("interact", withGame((game) => game.interact(username)));
    socket.on("chop", withGame((game) => game.chop(username)));
    socket.on("cheat", withGame((game) => game.toggleCheat(username)));
    socket.on("finish shift", withGame((game) => {
        if (game.finishShift(username)) finishGame(game.id, null);
    }));

    socket.on("disconnect", () => {
        const me = online[username];
        if (!me || me.socketId !== socket.id) return;
        removeFromWaiting(username);
        if (me.gameId) finishGame(me.gameId, user.name);
        delete online[username];
        if (activeTabs.get(username) === tab) activeTabs.delete(username);
        broadcastLobby();
    });
});

const PORT = process.env.PORT || 8000;
httpServer.listen(PORT, () => {
    console.log(`Kitchen Clash running at http://localhost:${PORT}`);
});
