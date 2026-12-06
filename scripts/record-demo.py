import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "db" / "fixtures"
PINS = json.loads((FIXTURES / "pins.json").read_text())
ADVISORY = "GHSA-xvch-5gv4-984h"
CREDENTIAL_PATH = "src/config.ts"
MASKED = 'export const serviceToken = "[REDACTED]";'
RUNTIME = "export const serviceToken = process.env.DEMO_SERVICE_TOKEN;"
GITLEAKS_VERSION = "8.30.1"
OSV_VERSION = "2.7.1"
GITLEAKS_RULES = FIXTURES / "gitleaks.toml"
OSV_RULES = FIXTURES / "osv-scanner.toml"
ADVISORY_FILE = FIXTURES / f"{ADVISORY}.json"


def run(args, *, statuses=(0,), env=None, cwd=ROOT):
    result = subprocess.run(args, cwd=cwd, capture_output=True, env=env, timeout=60)
    if result.returncode not in statuses:
        raise ValueError(f"{args[0]} exited with status {result.returncode}")
    return result.returncode, result.stdout


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def scan_snapshot(role, directory, cache):
    sha = PINS[role]
    _, archive = run(["git", "archive", f"{sha}:{PINS['directory']}"])
    directory.mkdir()
    with tarfile.open(fileobj=io.BytesIO(archive)) as snapshot:
        snapshot.extractall(directory, filter="data")

    report = directory.parent / f"{role}-gitleaks.json"
    status, _ = run([
        "gitleaks", "dir", ".", "--config", str(GITLEAKS_RULES),
        "--redact=100", "--exit-code=10", "--report-format=json",
        "--report-path", str(report),
    ], statuses=(0, 10), cwd=directory)
    hits = json.loads(report.read_bytes())
    baseline = role == "baseline"
    require(status == (10 if baseline else 0), f"Unexpected Gitleaks status for {role}")
    require(len(hits) == int(baseline), f"Unexpected Gitleaks finding count for {role}")
    credentials = []
    if baseline:
        hit = hits[0]
        require(hit["RuleID"] == "demo-service-token" and hit["File"] == CREDENTIAL_PATH,
                "Unexpected credential rule or file")
        require(hit["Secret"] == "REDACTED" and hit["Match"] == 'serviceToken = "REDACTED"',
                "Gitleaks report did not match the expected redacted fixture")
        require(hit["StartLine"] == hit["EndLine"], "Unexpected multiline credential")
        credentials.append({
            "id": "credential:demo-service-token:service-token",
            "rule": hit["RuleID"],
            "path": CREDENTIAL_PATH,
            "line": hit["StartLine"],
            "excerpt": MASKED,
        })
    else:
        require((directory / CREDENTIAL_PATH).read_text().rstrip("\n") == RUNTIME,
                "Fix source no longer matches the approved evidence")

    _, output = run([
        "osv-scanner", "scan", "source", "--offline", "--config", str(OSV_RULES),
        "--format", "json", "--all-packages", "--lockfile", "package-lock.json",
    ], statuses=(1,), cwd=directory, env={
        **os.environ, "OSV_SCANNER_LOCAL_DB_CACHE_DIRECTORY": str(cache),
    })
    result, = json.loads(output)["results"]
    require(result["source"]["type"] == "lockfile" and
            Path(result["source"]["path"]).resolve() == (directory / "package-lock.json").resolve(),
            "OSV-Scanner did not scan the root package-lock.json")
    match, = result["packages"]
    package = match["package"]
    advisory, = match["vulnerabilities"]
    group, = match["groups"]
    require(package["ecosystem"] == "npm" and package["name"] == "minimist"
            and package["version"] == "1.2.5" and advisory["id"] == ADVISORY,
            "Unexpected npm package, version or advisory")
    require(sorted(group["aliases"]) == ["CVE-2021-44906", ADVISORY],
            "Unexpected advisory aliases")
    affected, = [
        entry for entry in advisory["affected"]
        if entry["package"] == {"ecosystem": "npm", "name": "minimist"}
        and any({"introduced": "1.0.0"} in item["events"] for item in entry["ranges"])
    ]
    fixed, = [event["fixed"] for item in affected["ranges"] for event in item["events"] if "fixed" in event]
    lockfile = json.loads((directory / "package-lock.json").read_text())
    key = "node_modules/minimist"
    require(lockfile["packages"][key]["version"] == package["version"] and
            lockfile["packages"][""]["dependencies"]["minimist"] == package["version"],
            "Unexpected direct dependency in the prepared lockfile")
    return {
        "sha": sha,
        "role": role,
        "checks": {
            "committedSecrets": {
                "status": "Complete",
                "scanner": "Gitleaks",
                "version": GITLEAKS_VERSION,
                "rulesSha256": digest(GITLEAKS_RULES),
                "coverage": "Files tracked in the prepared commit snapshot",
            },
            "npmAdvisories": {
                "status": "Complete",
                "scanner": "OSV-Scanner",
                "version": OSV_VERSION,
                "rulesSha256": digest(OSV_RULES),
                "coverage": "Resolved npm packages in the repository-root package-lock.json",
                "advisorySnapshot": f"{ADVISORY}:sha256:{digest(ADVISORY_FILE)}",
            },
        },
        "credentials": credentials,
        "advisories": [{
            "id": f"npm:minimist:{ADVISORY}",
            "package": "minimist",
            "advisory": ADVISORY,
            "aliases": advisory["aliases"],
            "fixedVersion": fixed,
            "resolved": [{
                "version": package["version"],
                "path": "package-lock.json",
                "entry": key,
                "dependencyChain": [lockfile["name"], package["name"]],
            }],
        }],
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--verify", action="store_true", help="Compare with the checked-in seed")
    args = parser.parse_args()

    require(run(["gitleaks", "version"])[1].decode().strip() == GITLEAKS_VERSION,
            f"Use Gitleaks {GITLEAKS_VERSION}")
    require(run(["osv-scanner", "--version"])[1].decode().splitlines()[0] ==
            f"osv-scanner version: {OSV_VERSION}", f"Use OSV-Scanner {OSV_VERSION}")
    with tempfile.TemporaryDirectory(prefix="signal-record-demo-") as tmp:
        root = Path(tmp)
        cache = root / "cache"
        bundle = cache / "osv-scalibr" / "npm" / "all.zip"
        bundle.parent.mkdir(parents=True)
        with zipfile.ZipFile(bundle, "w") as db:
            db.writestr(zipfile.ZipInfo(ADVISORY_FILE.name), ADVISORY_FILE.read_bytes())
        baseline = scan_snapshot("baseline", root / "baseline", cache)
        compared = scan_snapshot("compared", root / "compared", cache)

    require(baseline["advisories"] == compared["advisories"], "Expected the same npm finding in both scans")
    record = {
        "repository": f"{PINS['owner']}/{PINS['repository']}",
        "scans": [baseline, compared],
        "redactedDiff": {
            "from": baseline["sha"],
            "to": compared["sha"],
            "path": CREDENTIAL_PATH,
            "removed": MASKED,
            "added": RUNTIME,
        },
    }
    output = json.dumps(record, ensure_ascii=False, indent=2) + "\n"
    target = FIXTURES / "recorded-demo.json"
    if args.verify:
        require(target.read_text() == output, "Recorded demo differs from the validated fixture")
        print("Verified both pinned scans and the redacted diff.")
    else:
        target.write_text(output)


if __name__ == "__main__":
    try:
        main()
    except (FileNotFoundError, KeyError, TypeError, ValueError, subprocess.TimeoutExpired) as error:
        # Scanner/session output and arbitrary input values are never written to logs.
        message = str(error) if type(error) is ValueError else type(error).__name__
        raise SystemExit(f"Could not record the demo: {message}") from None
