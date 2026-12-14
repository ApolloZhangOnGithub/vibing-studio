#!/usr/bin/env python3
"""Check live GitHub release tags and issue open/closed status against docs/UPSTREAM_ISSUES.md.

Read-only helper. Uses `gh api` when available and authenticated (higher rate limit),
falling back to unauthenticated GitHub REST API via urllib.
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DOC = ROOT / "docs" / "UPSTREAM_ISSUES.md"
TIMEOUT_SECS = 10

REPO_ROW_RE = re.compile(
    r"^\|\s*[^|]*\(`([a-z0-9_-]+)`\)\s*\|\s*\[([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)\]\(https://github\.com/[^)]+\)\s*\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|"
)
ISSUE_ROW_RE = re.compile(
    r"^\|\s*\[#(\d+)\]\(https://github\.com/([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)/issues/\d+\)\s*\|\s*`(open|closed)`\s*\|"
)


def _gh_available():
    if not shutil.which("gh"):
        return False
    try:
        r = subprocess.run(["gh", "auth", "status"], capture_output=True, text=True, timeout=5)
        return r.returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def _fetch_json(api_path, use_gh, retries=2):
    last_err = None
    for attempt in range(retries + 1):
        try:
            if use_gh:
                r = subprocess.run(
                    ["gh", "api", api_path],
                    capture_output=True, text=True, timeout=TIMEOUT_SECS,
                )
                if r.returncode != 0:
                    raise RuntimeError(r.stderr.strip().splitlines()[0] if r.stderr.strip() else f"gh exit {r.returncode}")
                return json.loads(r.stdout)
            url = "https://api.github.com/" + api_path.lstrip("/")
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "vibing-studio-upstream-check", "Accept": "application/vnd.github+json"},
            )
            with urllib.request.urlopen(req, timeout=TIMEOUT_SECS) as resp:
                return json.loads(resp.read().decode())
        except (OSError, subprocess.SubprocessError, urllib.error.URLError, ValueError, RuntimeError) as exc:
            last_err = exc
            if attempt < retries:
                time.sleep(0.4 * (attempt + 1))
    raise RuntimeError(str(last_err))


def _local_cli_version(cmd):
    if not shutil.which(cmd):
        return None
    try:
        r = subprocess.run([cmd, "--version"], capture_output=True, text=True, timeout=4)
        line = (r.stdout or r.stderr or "").strip().splitlines()
        return line[0][:64] if line else None
    except (OSError, subprocess.SubprocessError):
        return None


def parse_doc(path):
    repos = []
    issues = []
    seen_issues = set()
    for line in path.read_text(encoding="utf-8").splitlines():
        rm = REPO_ROW_RE.match(line)
        if rm:
            cmd, slug, recorded_local, recorded_latest = rm.groups()
            repos.append({
                "cmd": cmd,
                "repo": slug,
                "recorded_local": recorded_local,
                "recorded_latest": recorded_latest,
            })
            continue
        im = ISSUE_ROW_RE.match(line)
        if im:
            num, slug, recorded_state = int(im.group(1)), im.group(2), im.group(3)
            key = (slug, num)
            if key not in seen_issues:
                seen_issues.add(key)
                issues.append({"repo": slug, "number": num, "recorded_state": recorded_state})
    return repos, issues


def main():
    parser = argparse.ArgumentParser(description="Check upstream connector releases and issue states.")
    parser.add_argument("--doc", type=Path, default=DEFAULT_DOC, help="Path to UPSTREAM_ISSUES.md")
    parser.add_argument("--repo", help="Filter to a single owner/repo slug")
    parser.add_argument("--only-open", action="store_true", help="Only query issues recorded as open")
    parser.add_argument("--releases-only", action="store_true", help="Only check release versions")
    parser.add_argument("--json", action="store_true", dest="as_json", help="Emit JSON summary")
    args = parser.parse_args()

    if not args.doc.is_file():
        sys.exit(f"Document not found: {args.doc}")

    repos, issues = parse_doc(args.doc)
    if args.repo:
        repos = [r for r in repos if r["repo"] == args.repo]
        issues = [i for i in issues if i["repo"] == args.repo]
    if args.only_open:
        issues = [i for i in issues if i["recorded_state"] == "open"]

    use_gh = _gh_available()
    rel_results = []
    for r in repos:
        local_ver = _local_cli_version(r["cmd"])
        try:
            data = _fetch_json(f"repos/{r['repo']}/releases/latest", use_gh)
            live_tag = data.get("tag_name") or ""
            pub = (data.get("published_at") or "")[:10]
            err = ""
        except RuntimeError as exc:
            live_tag, pub, err = "", "", str(exc)
        changed = bool(live_tag and live_tag != r["recorded_latest"])
        rel_results.append({
            **r,
            "local_now": local_ver,
            "live_latest": live_tag,
            "published": pub,
            "release_changed": changed,
            "error": err,
        })

    issue_results = []
    if not args.releases_only:
        for it in issues:
            try:
                data = _fetch_json(f"repos/{it['repo']}/issues/{it['number']}", use_gh)
                live_state = (data.get("state") or "").lower()
                reason = data.get("state_reason") or ""
                comments = int(data.get("comments") or 0)
                updated = (data.get("updated_at") or "")[:10]
                title = (data.get("title") or "")[:90]
                err = ""
            except RuntimeError as exc:
                live_state, reason, comments, updated, title, err = "", "", 0, "", "", str(exc)
            changed = bool(live_state and live_state != it["recorded_state"])
            issue_results.append({
                **it,
                "live_state": live_state,
                "state_reason": reason,
                "comments": comments,
                "updated": updated,
                "title": title,
                "state_changed": changed,
                "error": err,
            })

    if args.as_json:
        print(json.dumps({
            "transport": "gh" if use_gh else "urllib",
            "releases": rel_results,
            "issues": issue_results,
        }, ensure_ascii=False, indent=2))
        return

    print(f"Transport: {'gh api' if use_gh else 'urllib (unauthenticated)'}")
    print("\n=== Upstream Releases ===")
    for r in rel_results:
        if r["error"]:
            print(f"  [ERR]     {r['repo']:38s} ({r['error'][:60]})")
            continue
        mark = "[NEW]    " if r["release_changed"] else "[OK]     "
        local_str = r["local_now"] or "not installed"
        print(f"  {mark} {r['repo']:38s} doc={r['recorded_latest']:14s} live={r['live_latest']:14s} ({r['published']})  local={local_str}")

    if not args.releases_only:
        changed_list = [i for i in issue_results if i["state_changed"]]
        err_list = [i for i in issue_results if i["error"]]
        print(f"\n=== Tracked Issues ({len(issue_results)} checked, {len(changed_list)} changed, {len(err_list)} errors) ===")
        for i in changed_list:
            sr = f"/{i['state_reason']}" if i["state_reason"] else ""
            print(f"  [CHANGED] {i['repo']}#{i['number']}  {i['recorded_state']} -> {i['live_state']}{sr}  ({i['comments']}c, upd {i['updated']})  {i['title']}")
        for i in err_list:
            print(f"  [ERR]     {i['repo']}#{i['number']}  {i['error'][:70]}")
        if not changed_list and not err_list:
            print("  All tracked issue states match docs/UPSTREAM_ISSUES.md.")


if __name__ == "__main__":
    main()
