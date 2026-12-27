"""Read the local source pins. --refresh only issues public GitHub HEAD GETs."""
import argparse
import concurrent.futures as futures
import datetime
import json
from pathlib import Path
import re
import subprocess
import sys

snapshot = Path(__file__).resolve().parents[1] / "docs" / "开源快照.json"


def latest(row):
    repo = row["repo"]
    url = f"https://api.github.com/repos/{repo}/commits/HEAD"
    command = [
        "curl", "-q", "--proto", "=https", "-fsS", "--connect-timeout",
        "5", "--max-time", "12", url,
    ]
    try:
        data = json.loads(subprocess.check_output(command))
        return dict(
            repo=repo, checkedUTC=datetime.datetime.now(datetime.timezone.utc).date().isoformat(),
            sha=data["sha"], committed=data["commit"]["committer"]["date"],
            commit=f"https://github.com/{repo}/commit/{data['sha']}",
        )
    except (KeyError, ValueError, subprocess.CalledProcessError):
        return {"repo": repo, "error": "HEAD unavailable; keep original pin"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true", help="Check public default branch HEADs online")
    parser.add_argument("repos", nargs="*", help="Subset of repository names in the pin list")
    args = parser.parse_args()
    pins = json.loads(snapshot.read_text())
    by_name = {r["repo"]: r for r in pins}
    if len(by_name) != len(pins) or set(args.repos) - by_name.keys():
        parser.error("Duplicate or unknown project")
    for name, row in by_name.items():
        sha = row["sha"]
        if not (re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", name)
                and re.fullmatch(r"[0-9a-f]{40}", sha)
                and row["commit"] == f"https://github.com/{name}/commit/{sha}"):
            parser.error("Malformed source pin")
    selected = [by_name[name] for name in args.repos] or pins
    if not args.refresh:
        for row in selected:
            print(row["repo"], row["committed"][:10], row["sha"][:8])
    else:
        with futures.ThreadPoolExecutor(max_workers=3) as pool:
            results = list(pool.map(latest, selected))
        for row in results:
            status = "ERR" if row.get("error") else (
                "=" if by_name[row["repo"]]["sha"] == row["sha"] else "CHANGED"
            )
            print(status, row["repo"], file=sys.stderr)
        print(json.dumps(results, indent=2))
        if any(r.get("error") for r in results):
            sys.exit(1)
