// Draws the kitchen and everything in it on the canvas
const Renderer = (function () {
    let canvas, ctx, map, T;

    const TILE_STYLE = {
        "#": { fill: "#b9875a", label: "" },
        "B": { fill: "#d9a65b", label: "BREAD" },
        "M": { fill: "#c0504d", label: "MEAT" },
        "L": { fill: "#6aa84f", label: "LETTUCE" },
        "P": { fill: "#e8e8e8", label: "PLATES" },
        "C": { fill: "#deb887", label: "CHOP" },
        "S": { fill: "#555555", label: "STOVE" },
        "W": { fill: "#f1c232", label: "SERVE" },
        "T": { fill: "#444444", label: "TRASH" }
    };

    function init(canvasEl, mapRows, tileSize) {
        canvas = canvasEl; map = mapRows; T = tileSize;
        canvas.width = map[0].length * T;
        canvas.height = map.length * T;
        ctx = canvas.getContext("2d");
    }

    function drawTiles() {
        for (let r = 0; r < map.length; r++) {
            for (let c = 0; c < map[r].length; c++) {
                const ch = map[r][c], x = c * T, y = r * T;
                if (ch === " ") {
                    ctx.fillStyle = (r + c) % 2 ? "#f4e4c9" : "#efdcbc";
                    ctx.fillRect(x, y, T, T);
                    continue;
                }
                const s = TILE_STYLE[ch];
                ctx.fillStyle = s.fill;
                ctx.fillRect(x, y, T, T);
                ctx.strokeStyle = "rgba(0,0,0,.25)";
                ctx.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
                if (ch === "S") {             // burner ring
                    ctx.strokeStyle = "#e06666"; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.arc(x + T / 2, y + T / 2, T * 0.3, 0, Math.PI * 2); ctx.stroke();
                    ctx.lineWidth = 1;
                }
                if (ch === "C") {             // cutting board
                    ctx.fillStyle = "#f5deb3";
                    ctx.fillRect(x + 6, y + 8, T - 12, T - 16);
                }
                if (s.label) {
                    ctx.fillStyle = ch === "P" || ch === "W" ? "#333" : "white";
                    ctx.font = "bold 9px sans-serif";
                    ctx.textAlign = "center";
                    ctx.fillText(s.label, x + T / 2, y + T - 3);
                }
            }
        }
    }

    const ING_COLOR = {
        bread:   { raw: "#e0b46b" },
        lettuce: { raw: "#7bc96f", chopped: "#4f9a43" },
        meat:    { raw: "#e06666", chopped: "#cc4444", cooked: "#7a4a26", burnt: "#222" }
    };
    const PLATE_COLOR = { "bread": "#e0b46b", "lettuce:chopped": "#4f9a43", "meat:cooked": "#7a4a26" };

    function drawItem(item, cx, cy, size) {
        if (!item) return;
        if (item.kind === "plate") {
            ctx.fillStyle = "white"; ctx.strokeStyle = "#999";
            ctx.beginPath(); ctx.arc(cx, cy, size, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            item.contents.forEach((k, i) => {
                const a = (i / Math.max(1, item.contents.length)) * Math.PI * 2;
                const off = item.contents.length > 1 ? size * 0.4 : 0;
                ctx.fillStyle = PLATE_COLOR[k];
                ctx.beginPath(); ctx.arc(cx + Math.cos(a) * off, cy + Math.sin(a) * off, size * 0.38, 0, Math.PI * 2); ctx.fill();
            });
            return;
        }
        ctx.fillStyle = ING_COLOR[item.type][item.state];
        if (item.state === "raw") {
            ctx.beginPath(); ctx.arc(cx, cy, size * 0.75, 0, Math.PI * 2); ctx.fill();
        } else {                          // chopped / cooked look like little pieces or a patty
            if (item.type === "meat" && item.state !== "chopped") {
                ctx.beginPath(); ctx.ellipse(cx, cy, size * 0.8, size * 0.5, 0, 0, Math.PI * 2); ctx.fill();
            } else {
                for (const [dx, dy] of [[-.4, -.3], [.35, -.35], [0, .35], [-.4, .35], [.4, .3]]) {
                    ctx.fillRect(cx + dx * size - 3, cy + dy * size - 3, 6, 6);
                }
            }
        }
        // progress bar (chopping or cooking)
        if (item.progress > 0) {
            const danger = item.state === "cooked";
            ctx.fillStyle = "rgba(0,0,0,.5)";
            ctx.fillRect(cx - 16, cy - size - 10, 32, 5);
            ctx.fillStyle = danger ? "#ff3b30" : "#4cd964";
            ctx.fillRect(cx - 16, cy - size - 10, 32 * Math.min(1, item.progress), 5);
        }
    }

    function drawPlayer(p, isMe) {
        // body
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, T * 0.32, 0, Math.PI * 2); ctx.fill();
        // chef hat
        ctx.fillStyle = "white";
        ctx.beginPath(); ctx.arc(p.x, p.y, T * 0.17, 0, Math.PI * 2); ctx.fill();
        if (isMe) {
            ctx.strokeStyle = "#222"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(p.x, p.y, T * 0.32, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
        }
        // facing marker
        ctx.fillStyle = "#222";
        ctx.beginPath(); ctx.arc(p.x + p.facing.x * T * 0.26, p.y + p.facing.y * T * 0.26, 3, 0, Math.PI * 2); ctx.fill();
        // held item in front of the chef
        drawItem(p.holding, p.x + p.facing.x * T * 0.42, p.y + p.facing.y * T * 0.42, T * 0.18);
        // name
        ctx.fillStyle = "#222"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(p.name + (p.cheat ? " ★" : ""), p.x, p.y - T * 0.42);
    }

    function draw(state, myUsername) {
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawTiles();
        for (const [key, item] of Object.entries(state.tiles)) {
            const [r, c] = key.split(",").map(Number);
            drawItem(item, c * T + T / 2, r * T + T / 2 - 3, T * 0.24);
        }
        state.players.forEach(p => drawPlayer(p, p.username === myUsername));
    }

    return { init, draw };
})();
