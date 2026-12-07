# Fake cosign for the UI tests: `docker run ... cosign verify ... <repo@digest>`.
#   keyless, identity matching github.com/nginx/  verified, signed by nginx's workflow
#   keyless, any other identity                    no matching signature
#   --key with a key holding GOODKEY               verified
#   --key with any other key                       invalid signature
#   jellyfin (a Sigstore bundle)                   Sigstore unreachable (an error, not a verdict)
# Every call goes to cosign-calls.log.
import json
import os
import re
import sys

args = sys.argv[1:]
with open(os.path.join(os.environ["E2E_WORK"], "cosign-calls.log"), "a") as log:
    log.write(" ".join(a if not a.startswith("COSIGN_PUBLIC_KEY=") else "COSIGN_PUBLIC_KEY=<key>" for a in args) + "\n")

ref = args[-1]
flag = lambda name: args[args.index(name) + 1] if name in args else None
env = {a.split("=", 1)[0]: a.split("=", 1)[1] for i, a in enumerate(args) if i > 0 and args[i - 1] == "-e" and "=" in a}

if "/jellyfin@" in ref:
    print("Error: getting Rekor public keys: updating local metadata and targets: error updating to TUF remote mirror: "
          "Get \"https://tuf-repo-cdn.sigstore.dev/10.root.json\": dial tcp: lookup tuf-repo-cdn.sigstore.dev: no such host", file=sys.stderr)
    print("main.go:74: error during command execution: getting Rekor public keys: dial tcp: lookup tuf-repo-cdn.sigstore.dev: no such host", file=sys.stderr)
    sys.exit(1)

payload = lambda subject, issuer: json.dumps([{
    "critical": {"identity": {"docker-reference": ref.split("@")[0]}, "image": {"docker-manifest-digest": ref.split("@")[1]},
                 "type": "cosign container image signature"},
    "optional": ({"Subject": subject, "Issuer": issuer} if subject else {}),
}])

if "--key" in args:
    if "GOODKEY" in env.get("COSIGN_PUBLIC_KEY", ""):
        print(f"\nVerification for {ref} --\nThe following checks were performed on each of these signatures:\n  - The signatures were verified against the specified public key", file=sys.stderr)
        print(payload("", ""))
        sys.exit(0)
    print("Error: no matching signatures: invalid signature when validating ASN.1 encoded signature", file=sys.stderr)
    print("main.go:74: error during command execution: no matching signatures: invalid signature when validating ASN.1 encoded signature", file=sys.stderr)
    sys.exit(1)

identity = flag("--certificate-identity-regexp") or ""
issuer = flag("--certificate-oidc-issuer") or ""
subject = "https://github.com/nginx/docker-nginx/.github/workflows/build.yml@refs/heads/main"
if re.search(identity, subject) and issuer == "https://token.actions.githubusercontent.com":
    print(payload(subject, issuer))
    sys.exit(0)
print("Error: no matching signatures: none of the expected identities matched what was in the certificate, got subjects [" + subject + "] with issuer https://token.actions.githubusercontent.com", file=sys.stderr)
sys.exit(1)
