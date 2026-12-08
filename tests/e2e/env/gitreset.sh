#!/bin/bash
# Fresh test repos and no Git state in Kontama
S="${E2E_WORK:?E2E_WORK is not set}"
cd "$S" && V="env NODE_PATH=${E2E_REPO:?}/node_modules node vl.js"
for id in $($V gitRepoList | grep -o '"id": [0-9]*' | grep -o '[0-9]*'); do $V gitRemoveRepo $id >/dev/null; done
rm -rf $S/dk-stacks/gweb $S/dk-stacks/web $S/dk-stacks/db $S/outside
G=$S/gitsrv; rm -rf $G/repos $G/work; mkdir -p $G/repos/private $G/work
git init -q --bare $G/repos/homelab.git; git init -q --bare $G/repos/private/secret.git
for r in homelab.git private/secret.git; do git -C $G/repos/$r symbolic-ref HEAD refs/heads/main; done
cd $G/work && git init -q -b main && git config user.email t@t && git config user.name "Test User"
mkdir -p apps/web/config apps/db
printf 'services:\n  web:\n    image: nginx:1.27\n    ports:\n      - "8088:80"\n    volumes:\n      - ./config/nginx.conf:/etc/nginx/nginx.conf:ro\n' > apps/web/compose.yaml
echo "worker_processes 1;" > apps/web/config/nginx.conf
printf 'services:\n  db:\n    image: postgres:16\n' > apps/db/compose.yaml
echo README > README.md; echo "SECRET=fromgit" > apps/web/.env
git add -A && git commit -qm "Initial stacks"
git push -q $G/repos/homelab.git main 2>/dev/null; git push -q $G/repos/private/secret.git main 2>/dev/null
pgrep -f gitsrv/server.js >/dev/null || (nohup node $G/server.js > $G/log 2>&1 &)
echo reset
