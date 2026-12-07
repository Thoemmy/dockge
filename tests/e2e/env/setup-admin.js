// Create the test admin on a fresh server (the suites log in with it)
const { io } = require("socket.io-client");
const s = io("http://localhost:5001", { transports: [ "websocket" ] });
const done = (code, msg) => {
    console.log(msg);
    process.exit(code);
};
setTimeout(() => done(1, "setup-admin: no answer from the server"), 20000);
s.on("connect", () => s.emit("setup", "admin", "Sh0tsPassw0rd!x", res => {
    done(res.ok ? 0 : 1, res.ok ? "admin created" : `setup-admin: ${res.msg}`);
}));
