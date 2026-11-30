// Page switching and DOM updates
const UI = (function () {
    const RECIPES = {
        "Salad": "chopped lettuce",
        "Burger": "bread + cooked meat",
        "Deluxe Burger": "bread + lettuce + meat"
    };
    const ORDER_ICON = { "Burger": "burger", "Salad": "salad", "Deluxe Burger": "deluxe" };
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    function show(page) {
        for (const p of ["home-page", "lobby-page", "game-page", "gameover-page"]) {
            $(p).classList.toggle("hidden", p !== page);
        }
    }

    function setUser(user) {
        $("user-panel").classList.toggle("hidden", !user);
        $("user-name").textContent = user ? user.name : "";
    }

    function renderLobby(list, me) {
        $("online-list").innerHTML = list.map(u =>
            `<li><span>${esc(u.name)}${u.username === me ? " (you)" : ""}</span>
             <span class="status ${u.status}">${u.status}</span></li>`).join("");
        const mine = list.find(u => u.username === me);
        const waiting = mine && mine.status === "waiting";
        $("play-button").textContent = waiting ? "Cancel" : "Find a partner";
        $("queue-status").textContent = waiting ? "Waiting for another chef to join..." : "";
    }

    function renderRankings(tbodyId, rankings) {
        $(tbodyId).innerHTML = rankings.length ? rankings.map((r, i) =>
            `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.totalPoints}</td><td>${r.bestPoints}</td>
             <td>${r.wins}</td><td>${r.games}</td></tr>`).join("")
            : `<tr><td colspan="6">No games played yet</td></tr>`;
    }

    function renderHUD(state) {
        const t = Math.ceil(state.time);
        $("hud-time").textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
        $("hud-score").textContent = `Team ${state.teamScore} / ${state.target}`;
        $("finish-shift").classList.toggle("hidden", state.teamScore < state.target);
        $("hud-players").innerHTML = state.players.map(p =>
            `<span style="color:${p.color}">${esc(p.name)}: ${p.points}</span>`).join("");
        $("orders").innerHTML = state.orders.map(o =>
            `<div class="order"><div class="order-title"><b>${o.name}</b><span class="order-art ${ORDER_ICON[o.name]}" aria-hidden="true"></span></div><div class="need">${RECIPES[o.name]}</div>
             <div class="bar"><div style="width:${Math.max(0, o.timeLeft / o.total * 100)}%;
             background:${o.timeLeft < 15 ? "#e74c3c" : "#4caf50"}"></div></div></div>`).join("");
        $("toasts").innerHTML = state.messages.map(m => `<div>${esc(m)}</div>`).join("<br>");
    }

    function setCheat(on, mine) {
        $("cheat-label").classList.toggle("hidden", !on);
        $("cheat-banner").classList.toggle("hidden", !on);
        $("game-page").classList.toggle("cheat-active", !!on);
        $("cheat-banner").lastElementChild.innerHTML = mine ? "<kbd>C</kbd> to turn off" : "Teammate activated";
    }

    function renderGameOver(r) {
        if (r.quitter) {
            $("result-title").textContent = "Game ended";
            $("result-sub").textContent = `${r.quitter} left the game. This match wasn't recorded.`;
        } else {
            $("result-title").textContent = r.win ? "You win!" : "You lose";
            $("result-sub").textContent = `Team score ${r.teamScore} / ${r.target} · Orders missed: ${r.ordersMissed}`;
        }
        $("result-stats").innerHTML = r.players.map(p =>
            `<tr><td>${esc(p.name)}${p.mvp ? " 🏆 MVP" : ""}</td><td>${p.points}</td><td>${p.share}%</td>
             <td>${p.chopped}</td><td>${p.cooked}</td><td>${p.plated}</td><td>${p.served}</td><td>${p.burnt}</td></tr>`).join("");
        renderRankings("gameover-rankings", r.rankings);
    }

    return { show, setUser, renderLobby, renderRankings, renderHUD, setCheat, renderGameOver };
})();
