const http = require("http");
http.createServer((req, res) => {
  if (req.url.startsWith("/token")) { res.setHeader("content-type","application/json"); return res.end('{"token":"t"}'); }
  const m = req.url.match(/^\/v2\/(.+)\/manifests\/(.+)$/);
  if (!m) { res.statusCode = 404; return res.end(); }
  if (req.headers.authorization !== "Bearer t") {
    res.statusCode = 401;
    res.setHeader("www-authenticate", 'Bearer realm="http://localhost:5055/token",service="fake",scope="repository:' + m[1] + ':pull"');
    return res.end();
  }
  res.setHeader("docker-content-digest", m[1] === "nginx" ? "sha256:same" : "sha256:new");
  res.end();
}).listen(5055, () => console.log("registry up"));
