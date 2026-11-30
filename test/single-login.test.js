const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const { spawn } = require("node:child_process");

async function freePort() {
    const server = net.createServer();
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    await new Promise(resolve => server.close(resolve));
    return port;
}

test("a signed-in account is unavailable in another browser or tab until signout", async () => {
    const root = path.join(__dirname, "..");
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), "kitchen-login-"));
    fs.mkdirSync(path.join(temp, "data"));
    fs.writeFileSync(path.join(temp, "data/users.json"), "{}");
    fs.writeFileSync(path.join(temp, "data/rankings.json"), "{}");
    for (const file of ["game_server.js", "game_logic.js"]) fs.copyFileSync(path.join(root, file), path.join(temp, file));
    fs.symlinkSync(path.join(root, "node_modules"), path.join(temp, "node_modules"), "dir");
    const port = await freePort();
    const child = spawn(process.execPath, ["game_server.js"], { cwd: temp, env: { ...process.env, PORT: String(port) } });
    const base = `http://127.0.0.1:${port}`;
    const request = async (route, tab, cookie, body) => {
        const response = await fetch(base + route, {
            method: body ? "POST" : "GET",
            headers: { "Content-Type": "application/json", "X-Tab-Id": tab, ...(cookie ? { Cookie: cookie } : {}) },
            body: body ? JSON.stringify(body) : undefined
        });
        return { json: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] || cookie };
    };
    try {
        let ready = false;
        for (let attempt = 0; attempt < 100; attempt++) {
            if (child.exitCode !== null) throw new Error("Game server exited before becoming ready");
            try { await fetch(base + "/"); ready = true; break; } catch { await new Promise(resolve => setTimeout(resolve, 25)); }
        }
        assert.ok(ready, "game server started");
        assert.equal((await request("/register", "tab-a", null, { username: "chef", name: "Chef", password: "secret" })).json.status, "success");
        const first = await request("/signin", "tab-a", null, { username: "chef", password: "secret" });
        assert.equal(first.json.status, "success");
        const otherBrowser = await request("/signin", "tab-b", null, { username: "chef", password: "secret" });
        assert.equal(otherBrowser.json.status, "error");
        assert.match(otherBrowser.json.error, /already signed in/i);
        const otherTab = await request("/validate", "tab-b", first.cookie);
        assert.equal(otherTab.json.status, "error");
        assert.equal((await request("/signout", "tab-b", first.cookie)).json.status, "error");
        assert.equal((await request("/validate", "tab-a", first.cookie)).json.status, "success");
        assert.equal((await request("/signout", "tab-a", first.cookie)).json.status, "success");
        assert.equal((await request("/signin", "tab-b", null, { username: "chef", password: "secret" })).json.status, "success");
    } finally {
        child.kill();
        fs.rmSync(temp, { recursive: true, force: true });
    }
});
