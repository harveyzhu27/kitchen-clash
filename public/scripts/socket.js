// Socket.IO connection: lobby updates, game state and input
const Socket = (function () {
    let socket = null;
    let latest = null;
    let looping = false;
    let previousServed = null;
    let previousOrdersMissed = null;
    let simmering = false;
    const sounds = {
        chop: new Audio("assets/sounds/chop.wav"),
        serve: new Audio("assets/sounds/serve.wav"),
        simmer: new Audio("assets/sounds/grilling-meat.mp3"),
        error: new Audio("assets/sounds/order-expired.mp3")
    };
    for (const sound of Object.values(sounds)) {
        sound.preload = "auto";
        sound.volume = 0.45;
    }
    sounds.simmer.loop = true;
    sounds.simmer.volume = 0.22;
    sounds.error.volume = 0.315;

    function playSound(sound) {
        sound.currentTime = 0;
        sound.play().catch(() => {});
    }

    function setSimmering(cooking) {
        if (cooking === simmering) return;
        simmering = cooking;
        if (cooking) playSound(sounds.simmer);
        else {
            sounds.simmer.pause();
            sounds.simmer.currentTime = 0;
        }
    }

    function connect() {
        socket = io({ auth: { tabId: Authentication.getTabId() } });
        const me = () => Authentication.getUser() && Authentication.getUser().username;

        socket.on("connect", () => socket.emit("get lobby"));
        socket.on("session error", (message) => {
            Authentication.clearUser();
            UI.setUser(null);
            UI.show("home-page");
            document.getElementById("signin-message").textContent = message;
        });
        socket.on("disconnect", () => setSimmering(false));
        socket.on("lobby", (list) => UI.renderLobby(list, me()));

        socket.on("game start", ({ map, tile }) => {
            Renderer.init(document.getElementById("game-canvas"), map, tile);
            latest = null;
            previousServed = null;
            previousOrdersMissed = null;
            setSimmering(false);
            document.getElementById("finish-shift").classList.add("hidden");
            UI.show("game-page");
        });

        socket.on("state", (state) => {
            latest = state;
            UI.renderHUD(state);
            setSimmering(state.cooking);
            if (previousOrdersMissed !== null && state.ordersMissed > previousOrdersMissed) {
                playSound(sounds.error);
            }
            previousOrdersMissed = state.ordersMissed;
            const mine = state.players.find(p => p.username === me());
            if (mine) {
                if (previousServed !== null && mine.served > previousServed) playSound(sounds.serve);
                previousServed = mine.served;
            }
            UI.setCheat(state.players.some(p => p.cheat), mine && mine.cheat);
        });

        socket.on("game over", (results) => {
            latest = null;
            previousServed = null;
            previousOrdersMissed = null;
            setSimmering(false);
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
        setSimmering(false);
        if (socket) socket.disconnect();
        socket = null;
    }

    const emit = (event, data) => socket && socket.emit(event, data);
    const inGame = () => latest !== null;
    const playChop = () => playSound(sounds.chop);

    return { connect, disconnect, emit, inGame, playChop };
})();
