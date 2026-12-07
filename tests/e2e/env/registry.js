// Fake registries for the image update check and registry logins.
//   localhost:5055: token auth like Docker Hub. Anonymous tokens read everything
//                   but private/*, which needs the login reguser / regpass.
//   localhost:5056: Basic auth, login reguser / regpass for everything.
const http = require("http");
const LOGIN = "Basic " + Buffer.from("reguser:regpass").toString("base64");

const digestOf = (repo) => repo === "nginx" ? "sha256:same" : "sha256:new";

// Threat feeds for the Security page (HOUTAMA_KEV_URL / HOUTAMA_EPSS_URL)
const KEV = {
  vulnerabilities: [
    { cveID: "CVE-2026-1001", dateAdded: "2026-11-01", dueDate: "2026-11-22", knownRansomwareCampaignUse: "Known" },
    { cveID: "CVE-2025-2000", dateAdded: "2026-12-01", dueDate: "2099-12-22", knownRansomwareCampaignUse: "Unknown" },
    { cveID: "CVE-2019-0001", dateAdded: "2019-01-01", dueDate: "2019-02-01", knownRansomwareCampaignUse: "Unknown" },
  ],
};
const EPSS = { "CVE-2026-1001": "0.94", "CVE-2026-1002": "0.32", "CVE-2026-1003": "0.002", "CVE-2025-2001": "0.15" };
const feedLog = (line) => require("fs").appendFileSync(require("path").join(process.env.E2E_WORK ?? __dirname, "feed-calls.log"), line + "\n");

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost:5055");
  if (url.pathname === "/kev.json") {
    feedLog("kev");
    res.setHeader("content-type", "application/json");
    return res.end(JSON.stringify(KEV));
  }
  if (url.pathname === "/epss") {
    const cves = (url.searchParams.get("cve") ?? "").split(",").filter(Boolean);
    feedLog("epss " + cves.length);
    res.setHeader("content-type", "application/json");
    return res.end(JSON.stringify({ data: cves.filter(c => EPSS[c]).map(c => ({ cve: c, epss: EPSS[c], percentile: "0.9" })) }));
  }
  if (url.pathname === "/token") {
    const scope = url.searchParams.get("scope") ?? "";
    const auth = req.headers.authorization;
    if (auth && auth !== LOGIN) { res.statusCode = 401; return res.end('{"details":"incorrect username or password"}'); }
    if (!auth && (scope.includes("private/") || scope === "")) { res.statusCode = 401; return res.end('{"details":"login required"}'); }
    res.setHeader("content-type", "application/json");
    return res.end(JSON.stringify({ token: auth ? "p" : "t" }));
  }
  const bearer = req.headers.authorization;
  if (url.pathname === "/v2/") {
    if (bearer === "Bearer p") { return res.end("{}"); }
    res.statusCode = 401;
    res.setHeader("www-authenticate", 'Bearer realm="http://localhost:5055/token",service="fake"');
    return res.end();
  }
  const m = url.pathname.match(/^\/v2\/(.+)\/manifests\/(.+)$/);
  if (!m) { res.statusCode = 404; return res.end(); }
  const ok = m[1].startsWith("private/") ? bearer === "Bearer p" : (bearer === "Bearer t" || bearer === "Bearer p");
  if (!ok) {
    res.statusCode = 401;
    res.setHeader("www-authenticate", 'Bearer realm="http://localhost:5055/token",service="fake",scope="repository:' + m[1] + ':pull"');
    return res.end();
  }
  res.setHeader("docker-content-digest", digestOf(m[1]));
  res.end();
}).listen(5055, () => console.log("registry up"));

http.createServer((req, res) => {
  if (req.headers.authorization !== LOGIN) {
    res.statusCode = 401;
    res.setHeader("www-authenticate", 'Basic realm="fake"');
    return res.end();
  }
  const m = req.url.match(/^\/v2\/(.+)\/manifests\/(.+)$/);
  if (req.url === "/v2/") { return res.end("{}"); }
  if (!m) { res.statusCode = 404; return res.end(); }
  res.setHeader("docker-content-digest", "sha256:new");
  res.end();
}).listen(5056, () => console.log("basic registry up"));
