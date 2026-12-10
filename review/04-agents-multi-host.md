# 4. Multi-host agents

Files reviewed: `backend/agent-manager.ts`, `backend/agent-socket-handler.ts`,
`common/agent-socket.ts`, `backend/socket-handlers/agent-proxy-socket-handler.ts`,
`backend/socket-handlers/manage-agent-socket-handler.ts`, `backend/models/agent.ts`,
the role gate in `backend/kontama-server.ts`.

## Summary

The main host connects to each remote host as a socket.io client, logs in
with a stored account, and forwards events. The role check for the real
user happens on the main host, so the stored account usually has to be an
admin. The design works but stores remote admin passwords in plain text,
opens one remote login per browser tab, and trusts whatever the remote
sends back.

## Findings

### 4.1 Remote host passwords are stored in plain text — Medium

`AgentManager.add` (`agent-manager.ts:81`) stores `url`, `username` and
`password` as-is in the `agent` table. Because roles are enforced on the
main host only (see `permissions.ts` header), the stored account on each
remote host needs the highest role any user should have there — in
practice admin. Anyone who obtains `data/kontama.db` of the main host
(backup, volume snapshot, a path traversal anywhere) gets admin — i.e.
root through Docker — on every connected host.

**Fix:** use per-host API tokens (scoped, revocable) instead of passwords,
and/or encrypt the column with a key that is not stored in the same file.
Document that the database file is as sensitive as root on all hosts.

### 4.2 Every browser tab opens its own login to every remote host — Medium (bug)

There is one `AgentManager` per browser socket (`kontama-server.ts:300`),
and `connectAll` logs in to every remote host for each one. On the remote
host the login rate limiter is a single global bucket of 20 logins per
minute that also counts successful logins (see 1.2). With a few users and
tabs, or after a remote restart when every tab reconnects at once:

- remote hosts flip to "offline" for some tabs, and stay offline (a failed
  login is not retried until the socket reconnects);
- real users who sign in directly on that remote host get "Too frequently,
  try again later".

**Fix:** keep one shared, authenticated connection per remote host in the
main server and multiplex browser requests over it, or exempt
agent-to-agent logins from the limiter (for example with a token).

### 4.3 Remote hosts can inject events into the browser — Low/Medium

`client.on("agent", ...args => this.socket.emit("agent", ...args))`
(`agent-manager.ts:195`) forwards *everything* a remote host emits to the
user's browser, including the `endpoint` field inside the payload, which
the remote host sets itself. A compromised or malicious remote host can
send data that the UI attributes to another host (for example a fake
stack list for the local host, or fake "update available" information),
and can trigger any client-side handler for `agent` events.

**Fix:** on the main host, overwrite `payload.endpoint` with the endpoint
the connection belongs to before forwarding, and only forward known event
names.

### 4.4 Credentials can travel over plain HTTP — Low

Remote URLs are not validated: `http://` is accepted, so the stored admin
password of the remote host is sent in clear text on every connect, and
every Docker action passes unencrypted. Warn (or refuse) for `http://`
URLs that are not on a private network, and support certificate pinning
for self-signed remote hosts.

### 4.5 `test()` keeps going after `reject()` — Low (bug)

In `AgentManager.test` (`agent-manager.ts:29`), `reject(...)` for "Invalid
Kontama URL" and "URL already exists" is not followed by `return`, so a
socket.io client is still created and a login attempt is made (consuming a
remote rate-limit token). `add()` also doesn't check for an existing row
with the same endpoint, so the same host can be stored twice
(`getAgentList` then silently keeps only one).

### 4.6 Removing a host leaves other sessions connected — Low

`remove` (`agent-manager.ts:95`) only disconnects the *current* socket's
client. The other browsers are told to refresh via
`disconnectAllSocketClients`, which closes their sockets and thus their
managers — this works, but it also forcibly reloads every user's page on
any host change (`addAgent`, `updateAgent`, `removeAgent`), losing unsaved
work in the editor for all users.

### 4.7 `updateAgent` has no input validation — Low

`updateAgent` (`manage-agent-socket-handler.ts:158`) passes `name`
(actually the URL) and `updatedName` straight to the database without
checking types or length. A non-string name is stored as `[object
Object]` or fails on store with a confusing error.

### 4.8 The version check for old agents mostly doesn't run — Low

The `info` handler (`agent-manager.ts:199`) checks `res.version`, but the
first `info` a server sends is with `hideVersion = true`
(`kontama-server.ts:322`), so `version` is `undefined` and
`semver.satisfies(undefined, "< 1.4.0")` is false. The check only runs on
the second `info` after login, so incompatible agents are briefly shown
as online and receive the stored password before being rejected.

### 4.9 Errors from proxied calls are swallowed — Low

In `AgentProxySocketHandler` (`agent-proxy-socket-handler.ts:65`), errors
(e.g. "Socket client not connected for endpoint") are only logged; the
callback is never called. The UI waits forever (spinners that never stop)
when a remote host is down. Call the trailing callback with
`{ ok: false, msg }`.
