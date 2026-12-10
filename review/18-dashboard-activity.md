# 18 — Dashboard, activity log, host overview, version check

**Files reviewed:** `backend/agent-socket-handlers/dashboard-socket-handler.ts`,
`backend/activity.ts`, `backend/host-overview.ts`, `backend/check-version.ts`, `backend/mask.ts`
(and its use in the audit/server log).

These are read-mostly features, so the risks are smaller. The activity queries are
parameterized (including `LIKE … ESCAPE '!'` for search), limits are clamped, ranges are checked
against a whitelist, and the server log page is admin-only.

---

## 18.1 Activity log keeps only the last 2000 entries, so a noisy stack pushes out overrides — Low/Medium

`recordActivity()` deletes everything older than the newest 2000 rows. Enforcement overrides
(`enforce_override`), enforcement blocks, failed jobs and Git deploys are recorded **only** here.
A crash-looping stack produces an `exited` entry on every RUNNING→EXITED change that
`watchStackStatuses` notices, so after a busy week the trail of who deployed a blocked image
anyway can be gone. Viewers can also read all of it (`activityList`/`activityPage` are viewer
events), including job and Git error texts that are **not** run through `maskSecrets()` (unlike
the audit and server logs).

**Fix:** keep security-relevant actions (`enforce_*`, `git_*`, job failures) in the audit log as
well, or give them their own retention. Run `maskSecrets()` over `detail` before storing it.
Consider retention by age instead of count.

## 18.2 CPU % is measured since the *previous caller*, not over a fixed window — Low (bug)

`cpuPercent()` keeps one module-wide `lastSample`. Every `hostOverview` call (each open
dashboard, each agent connection) measures from whatever the last call was. With two dashboards
open, one polling right after the other, the interval can be a few milliseconds, and the result
jumps between 0 % and 100 %. With nobody watching for a while, the first value is the average
over hours.

**Fix:** sample on a server-side timer (e.g. every 5 s) and return the latest value, or keep a
small ring buffer and average over the last N seconds.

## 18.3 Container labels are split on commas, so values can spoof the project — Low

`parseLabels()` splits the `Labels` string from `docker ps --format json` on `,`. Label values
often contain commas (Traefik rules such as ``Host(`a`) || Host(`b`)``, middleware lists, JSON).
Such values break the parsing, and a value like `x,com.docker.compose.project=other` makes a
container show up under **another stack** on the dashboard and in the "exited" detection
(`activity.ts` uses `listContainers()` for exit codes). Anyone who can edit a compose file can do
this, so the impact is confusion, not privilege.

**Fix:** use `docker ps --format '{{json .}}'` together with `docker inspect` labels (a real map),
or read only the two compose labels with `--format '{{.Label "com.docker.compose.project"}}'`.

## 18.4 `maskSecrets()` misses common secret shapes — Low

The key=value rule only knows `password|passwd|pwd|token|secret|api[_-]?key` and requires the
`=`/`:` to follow *immediately*:
- `AWS_SECRET_ACCESS_KEY=…`, `PRIVATE_KEY=…`, `CLIENT_SECRET_VALUE=…`, `DB_PASS=…`,
  `credentials=…` are not masked (`SECRET` is followed by `_ACCESS_KEY`, not `=`).
- Values stop at whitespace, so `password: "correct horse battery"` becomes
  `password: "***horse battery"`.
- Basic-auth headers (`Authorization: Basic dXNlcjpwYXNz`) and private key blocks
  (`-----BEGIN … PRIVATE KEY-----`) are not covered.

See also 2.8 for the over/under-eager env-key masking.

**Fix:** match key names that *contain* `pass|secret|token|key|credential|auth` followed by
optional `[A-Z_]*` and then `=`/`:`, mask quoted values up to the closing quote, and add
`Basic\s+[A-Za-z0-9+/=]+` and PEM private-key blocks. Unit tests with real-world samples help.

## 18.5 Every dashboard poll runs `docker ps -a` — Low (performance)

`hostOverview` and `containerHealth` run docker CLI processes on each call, per client and per
agent, and are open to viewers. Many open dashboards (or a TV kiosk plus a few users) mean
several process spawns per second on the Docker daemon. This isn't dangerous, but on small
hosts (Raspberry Pi, NAS) it is visible CPU load caused by the monitoring tool itself.

**Fix:** cache the overview for a few seconds server-side and share it across sockets (as the
stack list already does).

## 18.6 Version check has no timeout — Info

`check-version.ts` calls `fetch(CHECK_URL)` with no `AbortSignal`. It isn't awaited at startup,
so it doesn't block anything, but behind a black-holing firewall each check hangs until
undici's default timeouts. `TEST_CHECK_VERSION=1` adds a fake `1000.0.0` release, which is
harmless but makes a test hook reachable through an environment variable in production builds.
Add `signal: AbortSignal.timeout(15_000)`.
