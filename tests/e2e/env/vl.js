// Call one agent event as the test admin and print the answer:
//   node vl.js gitRepoList
// Logins are rate limited (20 a minute): when the limit is hit, wait and try
// again, so a run with many logins in a row doesn't hang here.
const { io } = require("socket.io-client");
const [ ev, ...args ] = process.argv.slice(2).map(a => { try { return JSON.parse(a); } catch { return a; } });
const s = io("http://localhost:5001", { transports: [ "websocket" ] });
const giveUp = setTimeout(() => { console.error("vl.js: no answer within 90 s"); process.exit(1); }, 90000);
const login = () => s.emit("login", { username: "admin", password: "Sh0tsPassw0rd!x", token: "" }, res => {
    if (!res?.ok) {
        setTimeout(login, 5000);
        return;
    }
    s.emit("agent", "", ev, ...args, r => {
        clearTimeout(giveUp);
        console.log(JSON.stringify(r, null, 1));
        process.exit(0);
    });
});
s.on("connect", login);
