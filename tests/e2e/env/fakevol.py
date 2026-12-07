import os
import json, sys
F = os.environ["E2E_WORK"] + "/volumes.jsonl"
USED = {"nextcloud_nextcloud-data", "nextcloud_db", "paperless_data", "jellyfin_config", "portainer_data"}
rows = [json.loads(l) for l in open(F) if l.strip()]
def save(rs): open(F, "w").write("".join(json.dumps(r) + "\n" for r in rs))
a = sys.argv[1:]
cmd = a[0]
if cmd == "ls":
    names = [r["Name"] for r in rows]
    if "--filter" in a:
        f = a[a.index("--filter") + 1].replace("name=^", "").rstrip("$")
        names = [n for n in names if n == f]
    print("\n".join(names))
elif cmd == "inspect":
    out = [{"Name": r["Name"], "Driver": "local", "Labels": r["Labels"], "CreatedAt": r["CreatedAt"], "Mountpoint": "/var/lib/docker/volumes/%s/_data" % r["Name"], "Scope": "local", "Options": None} for r in rows if r["Name"] in a[1:]]
    print(json.dumps(out))
elif cmd == "df":
    print(json.dumps({"Volumes": [{"Name": r["Name"], "Size": r["Size"], "Links": 1} for r in rows]}))
elif cmd == "create":
    rows.append({"Name": a[1], "Labels": {}, "CreatedAt": "2026-12-05T12:00:00Z", "Size": "0B"}); save(rows); print(a[1])
elif cmd == "rm":
    n = a[1]
    if n not in [r["Name"] for r in rows]:
        sys.stderr.write("Error response from daemon: get %s: no such volume\n" % n); sys.exit(1)
    if n in USED:
        sys.stderr.write("Error response from daemon: remove %s: volume is in use - [abc123]\n" % n); sys.exit(1)
    save([r for r in rows if r["Name"] != n]); print(n)
