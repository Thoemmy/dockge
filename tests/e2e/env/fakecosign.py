# Fake cosign for the UI tests: `docker run ... cosign verify ... <repo@digest>`,
# and `verify-attestation --type slsaprovenance1` (keyless nginx: a provenance
# statement; any key: no matching attestations).
#   keyless, identity matching github.com/nginx/  verified, signed by nginx's workflow
#   keyless, any other identity                    no matching signature
#   --key with a key holding GOODKEY               verified
#   --key with any other key                       invalid signature
#   jellyfin (a Sigstore bundle)                   Sigstore unreachable (an error, not a verdict)
#   ghcrapp, keyless github.com/acme/, bundle      verified, without signer details (cosign 3)
#   keyapp, keyless, bundle                        verified (cosign 3 matched the SLSA provenance)
#   verify-attestation keyapp, keyless github.com/acme/   its provenance (acme/keyapp)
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

if "verify-attestation" in args:
    import base64
    identity = flag("--certificate-identity-regexp") or ""
    subject = "https://github.com/nginx/docker-nginx/.github/workflows/build.yml@refs/heads/main"
    repo = "https://github.com/nginx/docker-nginx"
    if "/keyapp@" in ref:
        subject = "https://github.com/acme/app/.github/workflows/release.yml@refs/tags/v1"
        repo = "https://github.com/acme/keyapp"
    if "--key" not in args and re.search(identity, subject):
        statement = {"_type": "https://in-toto.io/Statement/v1", "predicateType": "https://slsa.dev/provenance/v1",
                     "subject": [{"name": ref.split("@")[0], "digest": {"sha256": ref.split(":")[-1]}}],
                     "predicate": {"buildDefinition": {"buildType": "https://actions.github.io/buildtypes/workflow/v1",
                                                       "externalParameters": {"workflow": {"ref": "refs/heads/main", "repository": repo,
                                                                                           "path": ".github/workflows/build.yml"}},
                                                       "resolvedDependencies": [{"uri": "git+" + repo + "@refs/heads/main",
                                                                                 "digest": {"gitCommit": "0123456789abcdef0123456789abcdef01234567"}}]},
                                   "runDetails": {"builder": {"id": "https://github.com/actions/runner/github-hosted"},
                                                  "metadata": {"invocationId": "https://github.com/nginx/docker-nginx/actions/runs/123/attempts/1"}}}}
        print(json.dumps({"payloadType": "application/vnd.in-toto+json", "payload": base64.b64encode(json.dumps(statement).encode()).decode(), "signatures": [{"sig": "x"}]}))
        sys.exit(0)
    print("Error: no matching attestations: none of the expected identities matched what was in the certificate", file=sys.stderr)
    sys.exit(1)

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
# cosign 3 with a bundle prints no certificate details
if "/ghcrapp@" in ref and "--new-bundle-format=true" in args and re.search(identity, "https://github.com/acme/app/.github/workflows/release.yml@refs/tags/v1"):
    print(payload("", ""))
    sys.exit(0)
if "/keyapp@" in ref and "--new-bundle-format=true" in args:
    print(payload("", ""))
    sys.exit(0)
subject = "https://github.com/nginx/docker-nginx/.github/workflows/build.yml@refs/heads/main"
if re.search(identity, subject) and issuer == "https://token.actions.githubusercontent.com":
    print(payload(subject, issuer))
    sys.exit(0)
print("Error: no matching signatures: none of the expected identities matched what was in the certificate, got subjects [" + subject + "] with issuer https://token.actions.githubusercontent.com", file=sys.stderr)
sys.exit(1)
