// Talks to the account endpoints on the server
const Authentication = (function () {
    let user = null;
    const getUser = () => user;
    const tabId = sessionStorage.getItem("kitchen-clash-tab") || crypto.randomUUID();
    sessionStorage.setItem("kitchen-clash-tab", tabId);
    const headers = { "X-Tab-Id": tabId };
    const getTabId = () => tabId;
    const clearUser = () => { user = null; };

    async function post(url, body) {
        const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...headers },
            body: JSON.stringify(body)
        });
        return res.json();
    }

    async function signin(username, password) {
        const json = await post("/signin", { username, password });
        if (json.status === "success") user = json.user;
        return json;
    }

    async function validate() {
        const json = await (await fetch("/validate", { headers })).json();
        user = json.status === "success" ? json.user : null;
        return json;
    }

    async function signout() {
        await fetch("/signout", { headers });
        user = null;
    }

    const register = (username, name, password) => post("/register", { username, name, password });

    return { getUser, getTabId, clearUser, signin, validate, signout, register };
})();
