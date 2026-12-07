# Fake `docker login` / `docker logout` for the UI tests: checks the login
# like the fake registries would (reguser / regpass for localhost:5055 and
# localhost:5056; any password but "wrong" elsewhere) and writes config.json
# in $DOCKER_CONFIG the way Docker does.
import base64
import json
import os
import sys

HUB = "https://index.docker.io/v1/"
LOCAL = ("localhost:5055", "localhost:5056")


def config_path():
    folder = os.environ.get("DOCKER_CONFIG") or os.path.expanduser("~/.docker")
    os.makedirs(folder, exist_ok=True)
    return os.path.join(folder, "config.json")


def load():
    try:
        with open(config_path()) as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def save(config):
    with open(config_path(), "w") as f:
        json.dump(config, f, indent="\t")


def key_of(server):
    return HUB if server in ("", "docker.io", "index.docker.io") else server


def login(args):
    user, server, from_stdin = "", "", False
    i = 0
    while i < len(args):
        if args[i] in ("-u", "--username"):
            user = args[i + 1]
            i += 1
        elif args[i] == "--password-stdin":
            from_stdin = True
        else:
            server = args[i]
        i += 1
    password = sys.stdin.read().rstrip("\n") if from_stdin else ""
    good = (user == "reguser" and password == "regpass") if server in LOCAL else password not in ("", "wrong")
    if not good:
        print(f"Error response from daemon: Get \"https://{server or 'registry-1.docker.io'}/v2/\": unauthorized: incorrect username or password", file=sys.stderr)
        sys.exit(1)
    config = load()
    config.setdefault("auths", {})[key_of(server)] = {"auth": base64.b64encode(f"{user}:{password}".encode()).decode()}
    save(config)
    print("WARNING! Your password will be stored unencrypted in " + config_path() + ".", file=sys.stderr)
    print("Login Succeeded")


def logout(args):
    server = args[0] if args else ""
    config = load()
    key = key_of(server)
    if key not in config.get("auths", {}):
        print(f"Not logged in to {server}")
        return
    del config["auths"][key]
    save(config)
    print(f"Removing login credentials for {server}")


if __name__ == "__main__":
    {"login": login, "logout": logout}[sys.argv[1]](sys.argv[2:])
