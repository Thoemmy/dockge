# Fake Trivy for the UI tests: `docker run ... aquasec/trivy image ... <image ID>`
# prints a Trivy JSON report. Each image gets its own result:
#   sha256:ddd4 (localhost:5055/nginx)   findings of every severity, some fixable
#   sha256:fff6 (paperless)               the scan fails
#   sha256:aaa1 (nextcloud:29-apache)     300 findings, to page through
#   anything else                         no findings
import json
import os
import sys
import time

target = sys.argv[-1]
with open(os.path.join(os.environ["E2E_WORK"], "scan-calls.log"), "a") as log:
    log.write(" ".join(sys.argv[1:]) + "\n")
time.sleep(float(os.environ.get("FAKE_SCAN_SECONDS", "1.5")))

if target == "sha256:fff6":
    print("2026-12-07T12:00:00Z\tFATAL\tFatal error\trun error: image scan error: unable to inspect the image (sha256:fff6): no space left on device", file=sys.stderr)
    sys.exit(1)


CVSS = {"CVE-2026-1001": 9.8, "CVE-2026-1002": 7.5, "CVE-2026-1003": 8.1, "CVE-2026-1004": 5.3}


def vuln(vid, pkg, installed, fixed, severity, title):
    v = {
        "VulnerabilityID": vid, "PkgName": pkg, "InstalledVersion": installed, "FixedVersion": fixed,
        "Severity": severity, "Title": title, "PrimaryURL": f"https://avd.aquasec.com/nvd/{vid.lower()}",
    }
    if vid in CVSS:
        v["CVSS"] = {"nvd": {"V3Score": CVSS[vid]}, "redhat": {"V3Score": CVSS[vid] - 1}}
    return v


results = []
if target == "sha256:ddd4":
    results = [
        {"Target": "localhost:5055/nginx:alpine (alpine 3.20.3)", "Class": "os-pkgs", "Vulnerabilities": [
            vuln("CVE-2026-1001", "openssl", "3.3.2-r0", "3.3.2-r1", "CRITICAL", "openssl: remote code execution in TLS handshake"),
            vuln("CVE-2026-1002", "libxml2", "2.12.7-r0", "2.12.7-r1", "HIGH", "libxml2: use after free"),
            vuln("CVE-2026-1003", "curl", "8.10.1-r0", "", "HIGH", "curl: header injection"),
            vuln("CVE-2026-1004", "busybox", "1.36.1-r29", "1.36.1-r30", "MEDIUM", "busybox: out of bounds read"),
            vuln("CVE-2026-1005", "zlib", "1.3.1-r1", "", "LOW", "zlib: integer overflow"),
            # The same finding twice: shown once
            vuln("CVE-2026-1005", "zlib", "1.3.1-r1", "", "LOW", "zlib: integer overflow"),
        ]},
        {"Target": "usr/local/bin/app", "Class": "lang-pkgs", "Type": "gobinary", "Vulnerabilities": [
            vuln("GHSA-xxxx-yyyy-zzzz", "golang.org/x/net", "v0.20.0", "v0.33.0", "MEDIUM", "x/net: excessive memory use"),
        ]},
    ]
elif target == "sha256:aaa1":
    results = [{"Target": "nextcloud:29-apache (debian 12.8)", "Class": "os-pkgs", "Vulnerabilities": [
        vuln(f"CVE-2025-{2000 + i}", f"pkg{i % 40}", "1.0", "1.1" if i % 3 else "", ["HIGH", "MEDIUM", "LOW"][i % 3], f"issue {i}")
        for i in range(300)
    ]}]

print(json.dumps({
    "SchemaVersion": 2,
    "Trivy": {"Version": "0.77.0"},
    "ArtifactName": target,
    "ArtifactType": "container_image",
    "Results": results,
}))
