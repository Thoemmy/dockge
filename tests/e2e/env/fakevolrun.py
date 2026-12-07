# Fake `docker run ... -v NAME:/v[:ro] IMAGE sh -c SCRIPT sh ARGS`: runs the script against scratchpad/fakevols/NAME
import os, subprocess, sys
args = sys.argv[1:]
spec = args[args.index("-v") + 1]
name = spec.split(":")[0]
base = os.environ["E2E_WORK"] + "/fakevols/" + name
os.makedirs(base, exist_ok=True)
i = args.index("-c")
script = args[i + 1].replace('"/v/', '"' + base + '/').replace('"/v"', '"' + base + '"')
sys.exit(subprocess.call(["sh", "-c", script] + args[i + 2:]))
