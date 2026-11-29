// Illustrated kitchen. Game coordinates remain in the server's 48px tile grid.
const Renderer = (function () {
    let canvas, ctx, map, T;
    const TAU = Math.PI * 2;
    const names = { B: 'BREAD', M: 'MEAT', L: 'GREENS', P: 'PLATES', C: 'CHOP', S: 'STOVE', W: 'SERVE', T: 'TRASH' };
    const stations = { B: 'station-bread', M: 'station-meat', L: 'station-lettuce', P: 'station-plates', C: 'station-chop', S: 'station-stove', W: 'station-serve', T: 'station-trash' };
    const foods = ['bread-raw', 'lettuce-raw', 'lettuce-chopped', 'meat-raw', 'meat-chopped', 'meat-cooked', 'meat-burnt'];
    const plates = {
        '': 'plate-empty',
        'bread': 'plate-bread',
        'lettuce:chopped': 'plate-salad',
        'meat:cooked': 'plate-meat',
        'bread|lettuce:chopped': 'plate-bread-lettuce',
        'bread|meat:cooked': 'plate-burger',
        'lettuce:chopped|meat:cooked': 'plate-lettuce-meat',
        'bread|lettuce:chopped|meat:cooked': 'plate-deluxe-burger'
    };
    const sprites = {};

    for (const name of [...Object.values(stations), ...foods, ...Object.values(plates), 'chef-red', 'chef-blue']) {
        const img = new Image();
        img.src = `/assets/kitchen/${name}.svg`;
        sprites[name] = img;
    }
    function sprite(name, cx, cy, width) {
        const img = sprites[name];
        if (!img || !img.complete || !img.naturalWidth) return false;
        ctx.drawImage(img, cx - width / 2, cy - width / 2, width, width);
        return true;
    }

    function init(canvasEl, mapRows, tileSize) {
        canvas = canvasEl; map = mapRows; T = tileSize;
        const scale = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = map[0].length * T * scale;
        canvas.height = map.length * T * scale;
        canvas.style.width = `${map[0].length * T}px`;
        canvas.style.height = 'auto';
        ctx = canvas.getContext('2d');
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
    function rounded(x, y, w, h, radius, fill, stroke, line = 1) {
        ctx.beginPath(); ctx.roundRect(x, y, w, h, radius);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
    }
    function ellipse(x, y, rx, ry, fill, stroke, line = 1) {
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
    }
    function label(value, x, y, color = '#fff7e9') {
        ctx.font = '800 7px Outfit, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = color; ctx.fillText(value, x, y);
    }
    function icon(ch, x, y) {
        const cx = x + T / 2, cy = y + 18;
        if (ch === 'B') {
            rounded(cx - 14, cy - 8, 28, 19, 9, '#dda267', '#a75d34', 2);
            ctx.strokeStyle = '#f5d39a'; ctx.lineWidth = 2;
            for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 7 - 2, cy - 4); ctx.lineTo(cx + i * 7 + 1, cy + 1); ctx.stroke(); }
        } else if (ch === 'M') {
            ellipse(cx, cy + 1, 14, 11, '#db745c', '#9d433a', 2);
            ellipse(cx - 4, cy - 2, 5, 3, '#edaa91');
        } else if (ch === 'L') {
            for (const [dx, dy] of [[-7, 3], [6, 2], [0, -5]]) ellipse(cx + dx, cy + dy, 9, 7, '#79b269', '#438553', 1.5);
            ctx.strokeStyle = '#d2e7a3'; ctx.beginPath(); ctx.moveTo(cx, cy + 7); ctx.lineTo(cx, cy - 8); ctx.stroke();
        } else if (ch === 'P') {
            ellipse(cx, cy + 5, 15, 7, '#b9bab1', '#747b74', 1);
            ellipse(cx, cy + 1, 15, 7, '#fffdf3', '#b4b5ad', 2);
            ellipse(cx, cy + 1, 10, 4, null, '#e7e5da', 1.5);
        } else if (ch === 'C') {
            rounded(cx - 15, cy - 11, 30, 25, 5, '#e9ba75', '#a87342', 2);
            rounded(cx - 10, cy - 7, 20, 16, 2, '#f1d29e');
            ctx.strokeStyle = '#8b6448'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 4, cy - 5); ctx.lineTo(cx + 7, cy + 7); ctx.stroke();
            rounded(cx - 7, cy - 9, 6, 5, 2, '#fff7e7', '#8b6448');
        } else if (ch === 'S') {
            ellipse(cx, cy, 15, 15, '#323a3b', '#202829', 2);
            ellipse(cx, cy, 10, 10, '#454b49', '#ef9366', 2);
            ellipse(cx, cy, 5, 5, '#252c2d');
        } else if (ch === 'W') {
            rounded(cx - 19, cy - 10, 38, 23, 5, '#cce0ba', '#638966', 2);
            rounded(cx - 15, cy - 7, 30, 15, 3, '#f8f2d9');
            ctx.fillStyle = '#e39b5c'; ctx.fillRect(cx - 8, cy - 4, 16, 3);
        } else if (ch === 'T') {
            rounded(cx - 11, cy - 8, 22, 22, 3, '#657775', '#354849', 2);
            rounded(cx - 14, cy - 11, 28, 5, 2, '#465d5b');
            ctx.strokeStyle = '#b5c5ad'; ctx.beginPath(); ctx.moveTo(cx - 4, cy - 4); ctx.lineTo(cx - 4, cy + 8); ctx.moveTo(cx + 4, cy - 4); ctx.lineTo(cx + 4, cy + 8); ctx.stroke();
        }
    }
    function drawTiles() {
        const w = map[0].length * T, h = map.length * T;
        ctx.fillStyle = '#d4d9c9'; ctx.fillRect(0, 0, w, h);
        for (let r = 0; r < map.length; r++) for (let c = 0; c < map[r].length; c++) {
            const ch = map[r][c], x = c * T, y = r * T;
            ctx.fillStyle = (r + c) % 2 ? '#e8e9d9' : '#f0f0df'; ctx.fillRect(x, y, T, T);
            ctx.strokeStyle = '#d6dacb'; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, T - 1, T - 1);
            if (ch === ' ') {
                if ((r * 7 + c * 11) % 9 === 0) { ellipse(x + 9, y + 11, 1, 1, '#d8dbca'); ellipse(x + 14, y + 14, 1, 1, '#d8dbca'); }
                continue;
            }
            // Cabinets and counters share one visual base, keeping stations readable.
            rounded(x + 2, y + 5, T - 4, T - 7, 5, '#a77955', '#7e563d', 1.5);
            rounded(x + 2, y + 2, T - 4, T - 12, 5, ch === 'S' ? '#708080' : '#d5ae80', '#8b644a', 1.5);
            rounded(x + 5, y + 5, T - 10, T - 19, 3, ch === 'S' ? '#596a69' : '#e7c494');
            if (ch !== '#') {
                if (!sprite(stations[ch], x + T / 2, y + 20, 36)) icon(ch, x, y);
                label(names[ch], x + T / 2, y + T - 4);
            }
            else { ctx.fillStyle = '#bd9169'; ctx.fillRect(x + 14, y + 39, 20, 2); }
        }
    }
    function ingredient(type, state, cx, cy, size) {
        if (type === 'bread') {
            rounded(cx - size * .9, cy - size * .48, size * 1.8, size * 1.05, size * .45, '#d99652', '#a76438', 1.5);
            ellipse(cx, cy - size * .22, size * .7, size * .28, '#f4ca82');
            return;
        }
        if (type === 'lettuce') {
            const pieces = state === 'chopped' ? [[-5,-4],[4,-5],[-4,4],[5,3]] : [[-4,1],[4,0],[0,-4]];
            pieces.forEach(([dx,dy]) => ellipse(cx + dx * size / 11, cy + dy * size / 11, size * (state === 'chopped' ? .39 : .55), size * .42, '#5fa95d', '#328448', 1));
            return;
        }
        if (state === 'chopped') {
            for (const [dx,dy] of [[-5,-4],[4,-4],[-4,4],[5,4]]) rounded(cx + dx * size / 11 - 3, cy + dy * size / 11 - 3, 6, 6, 2, '#cf6657', '#974139');
        } else {
            ellipse(cx, cy, size * .9, size * .67, state === 'burnt' ? '#252727' : state === 'cooked' ? '#9b5d39' : '#d97366', state === 'burnt' ? '#0d1414' : '#8d4b37', 1.5);
            if (state === 'cooked') { ellipse(cx - size * .3, cy - size * .2, size * .27, size * .13, '#bc8050'); ellipse(cx + size * .35, cy + size * .15, size * .2, size * .1, '#bc8050'); }
            if (state === 'burnt') ellipse(cx - 3, cy - 2, 2, 1, '#62615b');
        }
    }
    function drawBurger(cx, cy, size, deluxe) {
        // Side view makes the finished sandwich legible even while carried.
        const w = size * 1.55;
        rounded(cx - w / 2, cy + size * .23, w, size * .37, size * .12, '#ca8546', '#965731', 1);
        rounded(cx - w * .53, cy + size * .04, w * 1.06, size * .25, size * .12, '#8d4b35', '#673b2b', 1);
        if (deluxe) {
            ctx.fillStyle = '#5b9b4f';
            ctx.beginPath();
            ctx.moveTo(cx - w * .55, cy + size * .02);
            for (let i = 0; i < 5; i++) ctx.lineTo(cx - w * .5 + i * w * .25, cy - size * (i % 2 ? .04 : .15));
            ctx.lineTo(cx + w * .55, cy + size * .02); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#e3aa5f';
        ctx.strokeStyle = '#a86637'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - w * .54, cy - size * .11);
        ctx.bezierCurveTo(cx - w * .47, cy - size * .83, cx + w * .47, cy - size * .83, cx + w * .54, cy - size * .11);
        ctx.quadraticCurveTo(cx, cy + size * .04, cx - w * .54, cy - size * .11);
        ctx.fill(); ctx.stroke();
        if (deluxe) {
            ellipse(cx - w * .53, cy - size * .01, size * .18, size * .09, '#62a14c', '#3e7c3b', .7);
            ellipse(cx + w * .53, cy - size * .01, size * .18, size * .09, '#62a14c', '#3e7c3b', .7);
        }
        ctx.fillStyle = '#f8df9b';
        for (const [dx, dy] of [[-.32,-.34],[-.08,-.48],[.21,-.4],[.38,-.23]]) {
            ellipse(cx + dx * size, cy + dy * size, size * .065, size * .035, '#f8df9b');
        }
    }
    function drawSalad(cx, cy, size) {
        ellipse(cx, cy + size * .26, size * .88, size * .46, '#d8e1ce', '#8da795', 1);
        for (const [dx, dy, angle] of [[-.45,-.19,-.5],[.28,-.28,.5],[0,-.43,0],[-.12,.08,.7],[.47,.02,-.5]]) {
            ctx.save(); ctx.translate(cx + dx * size, cy + dy * size); ctx.rotate(angle);
            ellipse(0, 0, size * .34, size * .22, '#66a75c', '#3d8249', .8);
            ctx.strokeStyle = '#a9d384'; ctx.lineWidth = .7;
            ctx.beginPath(); ctx.moveTo(-size * .2, 0); ctx.lineTo(size * .2, 0); ctx.stroke();
            ctx.restore();
        }
        ctx.strokeStyle = '#9bb5a3'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(cx, cy + size * .2, size * .9, size * .38, 0, 0, Math.PI); ctx.stroke();
    }
    function drawItem(item, cx, cy, size) {
        if (!item) return;
        ctx.save(); ctx.shadowColor = '#1b271f55'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
        if (item.kind === 'plate') {
            const contents = ['bread', 'lettuce:chopped', 'meat:cooked']
                .filter(key => item.contents.includes(key)).join('|');
            if (!sprite(plates[contents], cx, cy, size * 2.35)) {
                ellipse(cx, cy, size * 1.18, size * .85, '#f9f8ef', '#a8b3a9', 1.6);
                item.contents.forEach((key, i) => {
                    const [type, state] = key.split(':');
                    ingredient(type, state || 'raw', cx + (i - 1) * size * .35, cy, size * .52);
                });
            }
        } else if (!sprite(`${item.type}-${item.state}`, cx, cy, size * 2.15)) {
            ingredient(item.type, item.state, cx, cy, size);
        }
        ctx.restore();
        if (item.progress > 0) {
            rounded(cx - 16, cy - size - 11, 32, 6, 3, '#263027');
            rounded(cx - 15, cy - size - 10, 30 * Math.min(1, item.progress), 4, 2, item.state === 'cooked' ? '#f06c45' : '#83cd6b');
        }
    }
    function drawPlayer(p, isMe, index) {
        const x = p.x, y = p.y;
        if (!sprite(index === 0 ? 'chef-red' : 'chef-blue', x, y - 7, 44)) {
            ellipse(x, y + 13, 15, 5, '#293c3544');
            ellipse(x, y + 2, T * .32, T * .27, p.color, '#4f4a3e', 2);
            rounded(x - 8, y - 1, 16, 14, 5, '#fff9e9', '#dad5bf');
            ellipse(x, y - 9, 9, 8, '#eab78c', '#9a714f', 1);
            rounded(x - 12, y - 21, 24, 11, 5, '#fffdf4', '#bbc8bc', 1);
        }
        if (isMe) { ellipse(x, y + 1, T * .37, T * .34, null, '#f5c84e', 2.5); }
        if (p.holding) {
            const hx = x + p.facing.x * 17, hy = y + p.facing.y * 17;
            ellipse(hx, hy + 3, 10, 5, '#293c3544'); drawItem(p.holding, hx, hy, 12);
        }
        ctx.font = '800 10px Outfit, sans-serif'; ctx.textAlign = 'center';
        const title = p.name + (p.cheat ? ' ⚡' : '');
        const width = Math.min(130, ctx.measureText(title).width + 15);
        rounded(x - width / 2, y - 38, width, 14, 6, p.cheat ? '#ffe774' : '#fffdf4', '#7f8d79');
        ctx.fillStyle = '#263027'; ctx.fillText(title, x, y - 28);
    }
    function draw(state, myUsername) {
        if (!ctx) return;
        ctx.clearRect(0, 0, map[0].length * T, map.length * T);
        drawTiles();
        for (const [key, item] of Object.entries(state.tiles)) {
            const [r, c] = key.split(',').map(Number);
            drawItem(item, c * T + T / 2, r * T + T / 2 - 5, T * .32);
        }
        state.players.forEach((p, i) => drawPlayer(p, p.username === myUsername, i));
    }
    return { init, draw };
})();
