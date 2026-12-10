// Fake OpenID Connect provider for the UI tests, at http://localhost:5070.
// Client "kontama" with secret "s3cret". /authorize signs in the user set
// with POST /control at once (no page) and redirects back with a code;
// /token checks the client, the redirect URI and PKCE, and returns an ID
// token signed with RS256. POST /control also sets a fault for the next
// token: badsig, wrongaud, wrongiss, wrongnonce, expired, none, hs256,
// deny (the user cancels), or ok.
const http = require("http");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const PORT = 5070;
const ISSUER = `http://localhost:${PORT}`;
const CLIENT_ID = "kontama";
const CLIENT_SECRET = "s3cret";
const LOG = path.join(process.env.E2E_WORK || __dirname, "oidc-calls.log");

const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const other = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const KID = "test-key-1";
const jwk = { ...publicKey.export({ format: "jwk" }), kid: KID, use: "sig", alg: "RS256" };

let user = { sub: "u-1001", preferred_username: "alice", email: "alice@example.com", name: "Alice Example" };
let fault = "ok";
const codes = new Map();
const tokens = new Map();

const log = line => fs.appendFileSync(LOG, line + "\n");
const b64 = obj => Buffer.from(JSON.stringify(obj)).toString("base64url");

function sign(claims) {
  if (fault === "none") {
    return `${b64({ alg: "none", typ: "JWT" })}.${b64(claims)}.`;
  }
  if (fault === "hs256") {
    const head = b64({ alg: "HS256", typ: "JWT", kid: KID });
    const body = b64(claims);
    // Signed with the public key as an HMAC secret: the classic confusion attack
    const sig = crypto.createHmac("sha256", publicKey.export({ format: "pem", type: "spki" })).update(`${head}.${body}`).digest("base64url");
    return `${head}.${body}.${sig}`;
  }
  const head = b64({ alg: "RS256", typ: "JWT", kid: KID });
  const body = b64(claims);
  const key = fault === "badsig" ? other.privateKey : privateKey;
  const sig = crypto.sign("sha256", Buffer.from(`${head}.${body}`), key).toString("base64url");
  return `${head}.${body}.${sig}`;
}

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise(resolve => {
    let data = "";
    req.on("data", c => { data += c; });
    req.on("end", () => resolve(data));
  });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, ISSUER);
  log(`${req.method} ${url.pathname}`);

  if (url.pathname === "/.well-known/openid-configuration") {
    return json(res, 200, {
      issuer: ISSUER,
      authorization_endpoint: `${ISSUER}/authorize`,
      token_endpoint: `${ISSUER}/token`,
      jwks_uri: `${ISSUER}/jwks`,
      userinfo_endpoint: `${ISSUER}/userinfo`,
      token_endpoint_auth_methods_supported: [ "client_secret_basic" ],
      id_token_signing_alg_values_supported: [ "RS256" ],
      response_types_supported: [ "code" ],
      code_challenge_methods_supported: [ "S256" ],
    });
  }

  if (url.pathname === "/jwks") {
    return json(res, 200, { keys: [ jwk ] });
  }

  if (url.pathname === "/control" && req.method === "POST") {
    const body = JSON.parse(await readBody(req) || "{}");
    if (body.user) {
      user = body.user;
    }
    fault = body.fault || "ok";
    return json(res, 200, { ok: true });
  }

  if (url.pathname === "/authorize") {
    const q = Object.fromEntries(url.searchParams);
    log(`authorize ${JSON.stringify(q)}`);
    const back = new URL(q.redirect_uri);
    if (q.client_id !== CLIENT_ID || q.response_type !== "code" || q.code_challenge_method !== "S256" || !q.code_challenge || !q.nonce || !q.state || !(q.scope || "").split(" ").includes("openid")) {
      back.searchParams.set("error", "invalid_request");
      back.searchParams.set("state", q.state || "");
    } else if (fault === "deny") {
      back.searchParams.set("error", "access_denied");
      back.searchParams.set("error_description", "The user cancelled");
      back.searchParams.set("state", q.state);
    } else {
      const code = crypto.randomBytes(16).toString("hex");
      codes.set(code, { ...q, user: { ...user }, fault });
      back.searchParams.set("code", code);
      back.searchParams.set("state", q.state);
    }
    res.writeHead(302, { location: back.toString() });
    return res.end();
  }

  if (url.pathname === "/token" && req.method === "POST") {
    const form = new URLSearchParams(await readBody(req));
    const auth = Buffer.from(String(req.headers.authorization || "").replace(/^Basic /, ""), "base64").toString();
    log(`token auth=${auth.split(":")[0]} ${form.toString().replace(/code_verifier=[^&]+/, "code_verifier=…")}`);
    if (auth !== `${CLIENT_ID}:${CLIENT_SECRET}`) {
      return json(res, 401, { error: "invalid_client" });
    }
    const entry = codes.get(form.get("code"));
    codes.delete(form.get("code"));
    if (!entry || form.get("grant_type") !== "authorization_code" || form.get("redirect_uri") !== entry.redirect_uri) {
      return json(res, 400, { error: "invalid_grant" });
    }
    const challenge = crypto.createHash("sha256").update(form.get("code_verifier") || "").digest("base64url");
    if (challenge !== entry.code_challenge) {
      return json(res, 400, { error: "invalid_grant", error_description: "PKCE verification failed" });
    }
    const now = Math.floor(Date.now() / 1000);
    const f = entry.fault;
    const claims = {
      iss: f === "wrongiss" ? "http://evil.example" : ISSUER,
      aud: f === "wrongaud" ? "someone-else" : CLIENT_ID,
      sub: entry.user.sub,
      iat: now,
      exp: f === "expired" ? now - 3600 : now + 300,
      nonce: f === "wrongnonce" ? "not-the-nonce" : entry.nonce,
      preferred_username: entry.user.preferred_username,
      ...(entry.user.email ? { email: entry.user.email } : {}),
      ...("email_verified" in entry.user ? { email_verified: entry.user.email_verified } : {}),
      name: entry.user.name,
    };
    const saved = fault;
    fault = f;
    const idToken = sign(claims);
    fault = saved;
    const access = crypto.randomBytes(16).toString("hex");
    tokens.set(access, entry.user);
    return json(res, 200, { access_token: access, token_type: "Bearer", expires_in: 300, id_token: idToken });
  }

  if (url.pathname === "/userinfo") {
    const u = tokens.get(String(req.headers.authorization || "").replace(/^Bearer /, ""));
    return u ? json(res, 200, u) : json(res, 401, { error: "invalid_token" });
  }

  res.writeHead(404);
  res.end();
}).listen(PORT, () => console.log(`fake OIDC provider on ${ISSUER}`));
