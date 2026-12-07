# Fake `docker run ... --mount type=bind,source=S,target=/x,readonly IMAGE sh -c SCRIPT sh REL`
import os, subprocess, sys
args = sys.argv[1:]
m = args[args.index("--mount") + 1]
opts = dict(kv.split("=", 1) for kv in m.split(",") if "=" in kv)
src = opts["source"]
if src.startswith("/hosthidden"):
    src = os.environ["E2E_WORK"] + "/hidden-root" + src[len("/hosthidden"):]
if not os.path.exists(src):
    sys.stderr.write(f"docker: Error response from daemon: invalid mount config for type \"bind\": bind source path does not exist: {src}\n")
    sys.exit(125)
i = args.index("-c")
script = args[i + 1].replace("/x/", src + "/")
sys.exit(subprocess.call(["sh", "-c", script] + args[i + 2:]))
