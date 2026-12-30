"""Retrouver la préversion Android de TURÂTH. Python 3.9+, sans dépendance."""
import json
import sys
from urllib.request import Request, urlopen

REPO = "bayeousmane1/turath"
BRANCH = "atelier-0.9"
WORKFLOW = "build-community-android.yml"
ARTIFACT = "TURATH-Android-0.9.0-preview"


def github(path):
    request = Request(
        f"https://api.github.com/repos/{REPO}/actions/{path}",
        headers={"Accept": "application/vnd.github+json", "User-Agent": "turath-preview"},
    )
    with urlopen(request, timeout=15) as response:
        return json.load(response)


def preview(get=github):
    path = f"workflows/{WORKFLOW}/runs?branch={BRANCH}&status=success&per_page=10"
    for run in get(path)["workflow_runs"]:
        if (run["head_branch"] != BRANCH or run["conclusion"] != "success"
                or run["event"] not in ("push", "workflow_dispatch")
                or (run.get("head_repository") or {}).get("full_name") != REPO):
            continue
        artifacts = get(f"runs/{run['id']}/artifacts?per_page=100")["artifacts"]
        for item in artifacts:
            if item["name"] == ARTIFACT and not item["expired"]:
                return run, item
    return None


def main():
    try:
        result = preview()
        if not result:
            print("Aucune préversion disponible parmi les 10 derniers succès.", file=sys.stderr)
            return 1
        run, item = result
        print(f"{ARTIFACT} · {run['head_sha'][:8]} · expire le {item['expires_at']}")
        print(f"https://github.com/{REPO}/actions/runs/{run['id']}/artifacts/{item['id']}")
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"Impossible de consulter GitHub Actions : {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
