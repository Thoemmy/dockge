# Fake Trivy for the UI tests: `docker run ... aquasec/trivy image ... <image ID>`
# prints a Trivy JSON report. Each image gets its own result:
#   sha256:ddd4 (localhost:5055/nginx)   findings of every severity, some fixable
#   sha256:fff6 (paperless)               the scan fails
#   sha256:aaa1 (nextcloud:29-apache)     300 findings, to page through: 270
#                                         of Debian in the first two layers, 30
#                                         of npm in the third
# Layers are those of fakeimg.py's inspect: sha256:111…, 222…, 333…
#   sha256:upd1 (kontama:1.5.0)           2 critical, 2 high, 1 medium
#   localhost:5055/kontama:1.6.0          from the registry (--image-src
#                                         remote): 1 high still there, 1 new
#                                         medium, so the update fixes 4
#   anything else                         no findings
# With --list-all-pkgs each result also lists its packages; with
# --format cyclonedx or spdx-json it prints an SBOM instead.
import json
import os
import sys
import time

target = sys.argv[-1]
with open(os.path.join(os.environ["E2E_WORK"], "scan-calls.log"), "a") as log:
    log.write(" ".join(sys.argv[1:]) + "\n")
time.sleep(float(os.environ.get("FAKE_SCAN_SECONDS", "0.4")))

# A database mirror behind a proxy with its own certificate: Trivy's error
if "--db-repository" in sys.argv and "untrusted-mirror" in sys.argv[sys.argv.index("--db-repository") + 1]:
    print("2026-12-10T10:48:13Z\tFATAL\tFatal error\tinit error: DB error: failed to download vulnerability DB: OCI artifact error: failed to download vulnerability DB: failed to download artifact from untrusted-mirror.example/trivy-db:2: OCI repository error: 1 error occurred:", file=sys.stderr)
    print("\t* Get \"https://untrusted-mirror.example/v2/\": tls: failed to verify certificate: x509: certificate signed by unknown authority", file=sys.stderr)
    print("", file=sys.stderr)
    sys.exit(1)

if target == "sha256:fff6":
    print("2026-12-07T12:00:00Z\tFATAL\tFatal error\trun error: image scan error: unable to inspect the image (sha256:fff6): no space left on device", file=sys.stderr)
    sys.exit(1)


CVSS = {"CVE-2026-1001": 9.8, "CVE-2026-1002": 7.5, "CVE-2026-1003": 8.1, "CVE-2026-1004": 5.3}


def layer(n):
    return {"DiffID": "sha256:" + str(n) * 64}


def vuln(vid, pkg, installed, fixed, severity, title, at=1):
    v = {
        "VulnerabilityID": vid, "PkgName": pkg, "InstalledVersion": installed, "FixedVersion": fixed,
        "Severity": severity, "Title": title, "PrimaryURL": f"https://avd.aquasec.com/nvd/{vid.lower()}",
        "Layer": layer(at),
    }
    if vid in CVSS:
        v["CVSS"] = {"nvd": {"V3Score": CVSS[vid]}, "redhat": {"V3Score": CVSS[vid] - 1}}
    return v


results = []
if target == "sha256:upd1":
    results = [{"Target": "localhost:5055/kontama:1.5.0 (alpine 3.20.3)", "Class": "os-pkgs", "Type": "alpine", "Vulnerabilities": [
        vuln("CVE-2026-2001", "openssl", "3.3.2-r0", "3.3.2-r1", "CRITICAL", "openssl: remote code execution"),
        vuln("CVE-2026-2002", "libssh", "0.10.6-r0", "0.10.6-r1", "CRITICAL", "libssh: authentication bypass"),
        vuln("CVE-2026-2003", "curl", "8.10.1-r0", "", "HIGH", "curl: header injection"),
        vuln("CVE-2026-2004", "libxml2", "2.12.7-r0", "2.12.7-r1", "HIGH", "libxml2: use after free"),
        vuln("CVE-2026-2005", "busybox", "1.36.1-r29", "1.36.1-r30", "MEDIUM", "busybox: out of bounds read"),
    ]}]
elif target == "localhost:5055/kontama:1.6.0":
    results = [{"Target": "localhost:5055/kontama:1.6.0 (alpine 3.21.0)", "Class": "os-pkgs", "Type": "alpine", "Vulnerabilities": [
        vuln("CVE-2026-2003", "curl", "8.11.0-r0", "", "HIGH", "curl: header injection"),
        vuln("CVE-2026-2006", "musl", "1.2.5-r8", "", "MEDIUM", "musl: stack overflow in iconv"),
    ]}]
elif target == "sha256:ddd4":
    results = [
        {"Target": "localhost:5055/nginx:alpine (alpine 3.20.3)", "Class": "os-pkgs", "Type": "alpine", "Vulnerabilities": [
            vuln("CVE-2026-1001", "openssl", "3.3.2-r0", "3.3.2-r1", "CRITICAL", "openssl: remote code execution in TLS handshake"),
            vuln("CVE-2026-1002", "libxml2", "2.12.7-r0", "2.12.7-r1", "HIGH", "libxml2: use after free"),
            vuln("CVE-2026-1003", "curl", "8.10.1-r0", "", "HIGH", "curl: header injection"),
            vuln("CVE-2026-1004", "busybox", "1.36.1-r29", "1.36.1-r30", "MEDIUM", "busybox: out of bounds read"),
            vuln("CVE-2026-1005", "zlib", "1.3.1-r1", "", "LOW", "zlib: integer overflow"),
            # The same finding twice: shown once
            vuln("CVE-2026-1005", "zlib", "1.3.1-r1", "", "LOW", "zlib: integer overflow"),
        ]},
        {"Target": "usr/local/bin/app", "Class": "lang-pkgs", "Type": "gobinary", "Vulnerabilities": [
            vuln("GHSA-xxxx-yyyy-zzzz", "golang.org/x/net", "v0.20.0", "v0.33.0", "MEDIUM", "x/net: excessive memory use", at=3),
        ]},
    ]
elif target == "sha256:aaa1":
    def issue(i, pkg_name):
        return vuln(f"CVE-2025-{2000 + i}", pkg_name, "1.0", "1.1" if i % 3 else "", ["HIGH", "MEDIUM", "LOW"][i % 3], f"issue {i}",
                    at=3 if i >= 270 else 1 if i % 4 else 2)
    results = [
        {"Target": "nextcloud:29-apache (debian 12.8)", "Class": "os-pkgs", "Type": "debian",
         "Vulnerabilities": [issue(i, f"pkg{i % 40}") for i in range(270)]},
        {"Target": "var/www/html/package-lock.json", "Class": "lang-pkgs", "Type": "npm",
         "Vulnerabilities": [issue(i, f"npm-lib{i % 5}") for i in range(270, 300)]},
    ]


def pkg(name, version, license="", release=""):
    p = {"Name": name, "Version": version, "Identifier": {"PURL": f"pkg:generic/{name}@{version}"}}
    if license:
        p["Licenses"] = [license]
    if release:
        p["Release"] = release
    return p


PACKAGES = {
    "localhost:5055/nginx:alpine (alpine 3.20.3)": [
        pkg("openssl", "3.3.2-r0", "Apache-2.0"), pkg("libxml2", "2.12.7-r0", "MIT"), pkg("curl", "8.10.1-r0", "curl"),
        pkg("busybox", "1.36.1-r29", "GPL-2.0-only"), pkg("zlib", "1.3.1-r1", "Zlib"), pkg("musl", "1.2.5-r0", "MIT"),
        # Listed twice: kept once
        pkg("musl", "1.2.5-r0", "MIT"),
    ],
    "var/www/html/package-lock.json": [pkg(f"npm-lib{i}", "1.0", "MIT") for i in range(5)],
    "usr/local/bin/app": [pkg("golang.org/x/net", "v0.20.0"), pkg("stdlib", "1.22.1", "BSD-3-Clause")],
    "nextcloud:29-apache (debian 12.8)": [pkg(f"pkg{i}", "1.0") for i in range(40)] + [
        pkg("openssl", "3.0.15", "Apache-2.0", release="1~deb12u1"), pkg("libxml2", "2.9.14", "MIT"),
    ],
}
if "--list-all-pkgs" in sys.argv:
    for r in results:
        r["Type"] = r.get("Type") or ("alpine" if "alpine" in r["Target"] else "debian")
        r["Packages"] = PACKAGES.get(r["Target"], [])

fmt = sys.argv[sys.argv.index("--format") + 1]
if fmt in ("cyclonedx", "spdx-json"):
    names = [p["Name"] for r in results for p in PACKAGES.get(r["Target"], [])]
    if fmt == "cyclonedx":
        print(json.dumps({"bomFormat": "CycloneDX", "specVersion": "1.6", "metadata": {"component": {"name": target}},
                          "components": [{"type": "library", "name": n} for n in names]}))
    else:
        print(json.dumps({"spdxVersion": "SPDX-2.3", "name": target, "packages": [{"name": n} for n in names]}))
    sys.exit(0)

print(json.dumps({
    "SchemaVersion": 2,
    "Trivy": {"Version": "0.77.0"},
    "ArtifactName": target,
    "ArtifactType": "container_image",
    "Results": results,
}))
