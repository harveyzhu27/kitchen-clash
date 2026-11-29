// Socket.IO connection: lobby updates, game state and input
const Socket = (function () {
    let socket = null;
    let latest = null;
    let looping = false;

    function connect() {
        socket = io();
        const me = () => Authentication.getUser() && Authentication.getUser().username;

        socket.on("connect", () => socket.emit("get lobby"));
        socket.on("lobby", (list) => UI.renderLobby(list, me()));

        socket.on("game start", ({ map, tile }) => {
            Renderer.init(document.getElementById("game-canvas"), map, tile);
            latest = null;
            UI.show("game-page");
        });

        socket.on("state", (state) => {
            latest = state;
            UI.renderHUD(state);
            const mine = state.players.find(p => p.username === me());
            UI.setCheat(state.players.some(p => p.cheat), mine && mine.cheat);
        });

        socket.on("game over", (results) => {
            latest = null;
            UI.renderGameOver(results);
            UI.show("gameover-page");
        });

        // draw at the browser's frame rate using the newest snapshot
        if (looping) return;
        looping = true;
        (function loop() {
            if (latest) Renderer.draw(latest, me());
            requestAnimationFrame(loop);
        })();
    }

    function disconnect() {
        if (socket) socket.disconnect();
        socket = null;
    }

    const emit = (event, data) => socket && socket.emit(event, data);
    const inGame = () => latest !== null;

    return { connect, disconnect, emit, inGame };
})();
