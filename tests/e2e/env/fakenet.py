import os
import json, sys, time
F = os.environ["E2E_WORK"] + "/networks.jsonl"
# Networks some container is attached to (see fakebin/docker inspect)
USED = {"bridge", "proxy", "nextcloud_default", "demo_default", "jellyfin_default", "paperless_default"}
rows = [json.loads(l) for l in open(F) if l.strip()]
def save(rs): open(F, "w").write("".join(json.dumps(r) + "\n" for r in rs))
a = sys.argv[1:]
cmd = a[0]
def find(n): return next((r for r in rows if r["Name"] == n or r["Id"].startswith(n)), None)
if cmd == "ls":
    print("\n".join(r["Id"][:12] for r in rows))
elif cmd == "inspect":
    out = []
    for n in a[1:]:
        r = find(n)
        if r: out.append({"Name": r["Name"], "Id": r["Id"], "Created": r["Created"], "Scope": "local", "Driver": r["Driver"], "EnableIPv6": False,
                          "IPAM": {"Driver": "default", "Config": r.get("IPAM", [])}, "Internal": r.get("Internal", False), "Attachable": r.get("Attachable", False),
                          "Containers": {}, "Labels": r.get("Labels", {})})
    print(json.dumps(out))
elif cmd == "create":
    name = a[-1]
    if find(name):
        sys.stderr.write("Error response from daemon: network with name %s already exists\n" % name); sys.exit(1)
    cfg = {}
    if "--subnet" in a: cfg["Subnet"] = a[a.index("--subnet") + 1]
    if "--gateway" in a: cfg["Gateway"] = a[a.index("--gateway") + 1]
    rows.append({"Name": name, "Id": ("%064x" % int(time.time() * 1000))[-64:], "Created": "2026-12-06T08:00:00Z", "Driver": a[a.index("--driver") + 1] if "--driver" in a else "bridge",
                 "IPAM": [cfg] if cfg else [{"Subnet": "172.40.0.0/16", "Gateway": "172.40.0.1"}], "Internal": "--internal" in a, "Attachable": "--attachable" in a, "Labels": {}})
    save(rows); print(rows[-1]["Id"])
elif cmd == "rm":
    r = find(a[1])
    if not r:
        sys.stderr.write("Error response from daemon: network %s not found\n" % a[1]); sys.exit(1)
    if r["Name"] in USED:
        sys.stderr.write("Error response from daemon: error while removing network: network %s id %s has active endpoints\n" % (r["Name"], r["Id"][:12])); sys.exit(1)
    if r["Name"] in ("host", "none"):
        sys.stderr.write("Error response from daemon: %s is a pre-defined network and cannot be removed\n" % r["Name"]); sys.exit(1)
    save([x for x in rows if x is not r]); print(a[1])
elif cmd == "prune":
    gone = [r for r in rows if r["Name"] not in USED and r["Name"] not in ("host", "none")]
    save([r for r in rows if r not in gone])
    if gone: print("Deleted Networks:\n" + "\n".join(r["Name"] for r in gone))
