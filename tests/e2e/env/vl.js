const { io } = require("socket.io-client");
const [ ev, ...args ] = process.argv.slice(2).map(a => { try { return JSON.parse(a); } catch { return a; } });
const s = io("http://localhost:5001", { transports: ["websocket"] });
s.on("connect", () => s.emit("login", { username: "admin", password: "Sh0tsPassw0rd!x", token: "" }, () =>
  s.emit("agent", "", ev, ...args, r => { console.log(JSON.stringify(r, null, 1)); process.exit(0); })));
