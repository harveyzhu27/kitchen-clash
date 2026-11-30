// Wires the page together
(function () {
    const $ = (id) => document.getElementById(id);

    async function loadRankings() {
        const json = await (await fetch("/rankings")).json();
        UI.renderRankings("lobby-rankings", json.rankings);
    }

    function enterLobby(user) {
        UI.setUser(user);
        UI.show("lobby-page");
        loadRankings();
        Socket.connect();
    }

    // ----- sign in / register / sign out -----
    $("signin-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const json = await Authentication.signin($("signin-username").value.trim(), $("signin-password").value);
        if (json.status === "success") { $("signin-message").textContent = ""; $("signin-form").reset(); enterLobby(json.user); }
        else $("signin-message").textContent = json.error;
    });

    $("register-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const msg = $("register-message");
        if ($("register-password").value !== $("register-confirm").value) {
            msg.textContent = "Passwords do not match."; return;
        }
        const json = await Authentication.register(
            $("register-username").value.trim(), $("register-name").value.trim(), $("register-password").value);
        if (json.status === "success") {
            msg.style.color = "green"; msg.textContent = "Registered! You can sign in now.";
            $("register-form").reset();
        } else { msg.style.color = ""; msg.textContent = json.error; }
    });

    $("signout-button").addEventListener("click", async () => {
        Socket.disconnect();
        await Authentication.signout();
        UI.setUser(null);
        UI.show("home-page");
    });

    // ----- lobby / game over buttons -----
    $("play-button").addEventListener("click", () => {
        Socket.emit($("play-button").textContent === "Cancel" ? "leave queue" : "join queue");
    });
    $("again-button").addEventListener("click", () => {
        UI.show("lobby-page"); loadRankings(); Socket.emit("join queue");
    });
    $("home-button").addEventListener("click", () => { UI.show("lobby-page"); loadRankings(); });
    $("finish-shift-button").addEventListener("click", () => Socket.emit("finish shift"));

    // ----- keyboard controls -----
    const keys = { up: false, down: false, left: false, right: false };
    const KEYMAP = { w: "up", arrowup: "up", s: "down", arrowdown: "down", a: "left", arrowleft: "left", d: "right", arrowright: "right" };
    let lastDir = "";

    function sendMove() {
        const dir = { x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0), y: (keys.down ? 1 : 0) - (keys.up ? 1 : 0) };
        const s = dir.x + "," + dir.y;
        if (s !== lastDir) { lastDir = s; Socket.emit("move", dir); }
    }

    document.addEventListener("keydown", (e) => {
        if (!Socket.inGame()) return;
        const k = e.key.toLowerCase();
        if (KEYMAP[k]) { keys[KEYMAP[k]] = true; sendMove(); e.preventDefault(); return; }
        if (e.repeat) return;
        if (k === "e") Socket.emit("interact");
        else if (k === " ") { Socket.playChop(); Socket.emit("chop"); e.preventDefault(); }
        else if (k === "c") Socket.emit("cheat");
    });
    document.addEventListener("keyup", (e) => {
        const k = e.key.toLowerCase();
        if (KEYMAP[k]) { keys[KEYMAP[k]] = false; sendMove(); }
    });
    window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; sendMove(); });

    // ----- already signed in? -----
    Authentication.validate().then(json => {
        if (json.status === "success") enterLobby(json.user);
        else {
            UI.show("home-page");
            if (json.error && json.error.includes("already signed in")) $("signin-message").textContent = json.error;
        }
    });
})();
