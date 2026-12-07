// Tiny smart-HTTP git server over git http-backend; repos in ./repos. Basic auth required for paths under /private/ (token "secret-token")
const http = require("http"); const { spawn } = require("child_process"); const path = require("path");
http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname.startsWith("/private/")) {
    const auth = req.headers.authorization || "";
    const pass = Buffer.from(auth.replace(/^Basic /, ""), "base64").toString().split(":")[1];
    if (pass !== "secret-token") { res.writeHead(401, { "WWW-Authenticate": 'Basic realm="git"' }); return res.end(); }
  }
  const env = { ...process.env, GIT_PROJECT_ROOT: path.join(__dirname, "repos"), GIT_HTTP_EXPORT_ALL: "1",
    PATH_INFO: url.pathname, QUERY_STRING: url.search.slice(1), REQUEST_METHOD: req.method,
    CONTENT_TYPE: req.headers["content-type"] || "", REMOTE_USER: "x" };
  const p = spawn("git", ["http-backend"], { env });
  req.pipe(p.stdin);
  let buf = Buffer.alloc(0), headersDone = false;
  p.stdout.on("data", (d) => {
    if (headersDone) return res.write(d);
    buf = Buffer.concat([buf, d]); const i = buf.indexOf("\r\n\r\n"); if (i < 0) return;
    const head = buf.slice(0, i).toString(); let status = 200; const h = {};
    for (const line of head.split("\r\n")) { const [k, ...v] = line.split(":"); if (k.toLowerCase() === "status") status = parseInt(v.join(":")); else h[k] = v.join(":").trim(); }
    res.writeHead(status, h); headersDone = true; res.write(buf.slice(i + 4));
  });
  p.on("close", () => res.end());
}).listen(5050, () => console.log("git server on 5050"));
