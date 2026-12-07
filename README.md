<div align="center" width="100%">
    <img src="./frontend/public/icon.svg" width="128" alt="" />
</div>

# Houtama

A self-hosted manager for Docker `compose.yaml` stacks: easy to use, reactive and file based.

Houtama started as a fork of [Dockge](https://github.com/louislam/dockge) by Louis Lam and has grown its own look and features since.

## ⭐ Features

- 🧑‍💼 **Stacks:** create, edit, start, stop, restart, update and delete `compose.yaml` stacks. A dashboard shows every host and stack at a glance.
- ⌨️ **Editor:** YAML with an inspector beside it, a diff before you save, and output from deploys in a drawer.
- 📜 **Logs:** filter, choose services and see each in its own colour.
- 📈 **Resources:** uptime and restarts per container. CPU and memory charts for the last hour, 24 hours or 7 days.
- 🖼️ **Images:** see what each image is used by and whether an update is available. Remove unused images or prune them.
- 💾 **Volumes:** browse and edit the files in a volume. Back volumes up, restore them, and download or upload backups. You can also back up before an update.
- 🌐 **Networks:** list, create, remove and prune networks.
- 🔀 **Git sync:** load stacks from a Git repository and see when they drift from it. Auto-deploy new commits if you want.
- 🧩 **App templates:** start a stack from a Portainer or Arcane template catalog.
- 🕷️ **Several hosts:** manage stacks on several Docker hosts from one interface.
- ⌘ **Command palette** and a layout made for phones.
- 📙 **File based:** your compose files stay on your drive as usual. `docker compose` works on them as before.

## 🔧 How to Install

Requirements:
- [Docker](https://docs.docker.com/engine/install/) 20+ / Podman
- (Podman only) podman-docker (Debian: `apt install podman-docker`)
- A Linux distribution that runs Docker or Podman (Debian/Raspbian Bullseye or newer)
- Arch: armv7, arm64, amd64 (a.k.a x86_64)

Default stacks directory: `/opt/stacks`. Default port: 5001.

```bash
# Create the directories for your stacks and for Houtama itself
mkdir -p /opt/stacks /opt/houtama
cd /opt/houtama

# Download the compose.yaml
curl https://raw.githubusercontent.com/Thoemmy/houtama/master/compose.yaml --output compose.yaml

# Start the server
docker compose up -d
```

Houtama is now running on http://localhost:5001

### compose.yaml

To keep your stacks in another directory, change `HOUTAMA_STACKS_DIR` and the stacks volume.

```yaml
services:
  houtama:
    image: ghcr.io/thoemmy/houtama:1
    restart: unless-stopped
    ports:
      # Host Port:Container Port
      - 5001:5001
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - ./data:/app/data

      # Private registries: log in under Settings → Registries; the logins are kept in ./data/docker.
      # To use the logins of the host instead, share its auth file with Houtama:
      # - /root/.docker/:/root/.docker

      # Stacks Directory
      # Your stacks directory in the host (The paths inside container must be the same as the host)
      # ⚠️ If you did it wrong, your data could end up be written into a wrong path.
      # ✔️ CORRECT EXAMPLE: - /my-stacks:/my-stacks (Both paths match)
      # ❌ WRONG EXAMPLE: - /docker:/my-stacks (Both paths do not match)
      - /opt/stacks:/opt/stacks
    environment:
      # Tell Houtama where your stacks directory is
      - HOUTAMA_STACKS_DIR=/opt/stacks
      # Both PUID and PGID must be set for it to do anything
      # - PUID=1000 # Set the stack file/dir ownership to this user
      # - PGID=1000 # Set the stack file/dir ownership to this group
```

### Settings

| Variable | Default | |
|---|---|---|
| `HOUTAMA_STACKS_DIR` | `/opt/stacks` | Where your stacks live |
| `HOUTAMA_PORT` | `5001` | Port to listen on |
| `HOUTAMA_HOSTNAME` | all | Address to listen on |
| `HOUTAMA_DATA_DIR` | `./data/` | Database, backups and settings |
| `HOUTAMA_ENABLE_CONSOLE` | `false` | Allow the console in the web UI |
| `HOUTAMA_SSL_KEY`, `HOUTAMA_SSL_CERT`, `HOUTAMA_SSL_KEY_PASSPHRASE` | | Serve HTTPS |

## Coming from Dockge

Houtama keeps working with a Dockge setup:

- Change the image in your `compose.yaml` to `ghcr.io/thoemmy/houtama:1` and keep the same `data` folder: your database (`dockge.db`), settings and backups stay in use.
- The `DOCKGE_*` environment variables still work; `HOUTAMA_*` is used first when both are set.
- Links saved under `x-dockge` in your compose files keep showing.

## How to Update

```bash
cd /opt/houtama
docker compose pull && docker compose up -d
```

## 🗣️ Community and Contribution

- Bug reports: https://github.com/Thoemmy/houtama/issues
- Questions and ideas: https://github.com/Thoemmy/houtama/discussions
- Translations: see the [translation guide](./frontend/src/lang/README.md)
- Pull requests: please read the [guide](./CONTRIBUTING.md) first

## FAQ

#### Can I manage existing stacks?

Yes. Move your compose file into the stacks directory:

1. Stop your stack
2. Move your compose file into `/opt/stacks/<stackName>/compose.yaml`
3. In Houtama, choose "Scan Stacks Folder" in the menu
4. Your stack now shows in the list

#### Can I install both Houtama and Portainer?

Yes, you can.

## Credits

Houtama is based on [Dockge](https://github.com/louislam/dockge) by Louis Lam, released under the [MIT License](./LICENSE). It is built on [Compose V2](https://docs.docker.com/compose/migrate/).
