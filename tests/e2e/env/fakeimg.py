import os
import json, sys
F = os.environ["E2E_WORK"] + "/images.jsonl"
USED = {"sha256:" + x for x in "aaa1 bbb2 ccc3 ddd4 eee5 fff6 ggg7 hhh8".split()}
rows = [json.loads(l) for l in open(F) if l.strip()]
def save(rs):
    open(F, "w").write("".join(json.dumps(r, separators=(",", ":")) + "\n" for r in rs))
cmd = sys.argv[1]
if cmd == "rm":
    ref = sys.argv[2]
    match = [r for r in rows if r["ID"] == ref or f'{r["Repository"]}:{r["Tag"]}' == ref]
    if not match:
        sys.stderr.write(f"Error response from daemon: No such image: {ref}\n"); sys.exit(1)
    iid = match[0]["ID"]
    tags = [r for r in rows if r["ID"] == iid]
    if ref != iid and len(tags) > 1:
        save([r for r in rows if not (r["ID"] == iid and f'{r["Repository"]}:{r["Tag"]}' == ref)]); print(f"Untagged: {ref}"); sys.exit(0)
    if iid in USED:
        sys.stderr.write(f'Error response from daemon: conflict: unable to remove repository reference "{ref}" (must force) - container is using its referenced image {iid[7:19]}\n'); sys.exit(1)
    save([r for r in rows if r["ID"] != iid]); print(f"Deleted: {iid}")
elif cmd == "prune":
    if "-a" in sys.argv:
        save([r for r in rows if r["ID"] in USED]); print("Total reclaimed space: 2.124GB")
    else:
        save([r for r in rows if r["Repository"] != "<none>"]); print("Total reclaimed space: 533.5MB")
