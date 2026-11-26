// Talks to the account endpoints on the server
const Authentication = (function () {
    let user = null;
    const getUser = () => user;

    async function post(url, body) {
        const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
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
        const json = await (await fetch("/validate")).json();
        user = json.status === "success" ? json.user : null;
        return json;
    }

    async function signout() {
        await fetch("/signout");
        user = null;
    }

    const register = (username, name, password) => post("/register", { username, name, password });

    return { getUser, signin, validate, signout, register };
})();
