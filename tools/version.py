"""Advance the Studio UI manifest during development and publication."""
import argparse
import fcntl
import hashlib
import json
import os
import subprocess
import plistlib
import re
from datetime import datetime, timezone
from pathlib import Path


def next_patch(version):
    major, minor, patch = map(int, version.split("."))
    return f"{major}.{minor}.{patch + 1}"


def label(manifest):
    version = manifest["version"]
    return f"{version} Dev {manifest['devBuild']}" if manifest.get("devBuild") else version


def write(path, content):
    temporary = path.with_suffix(path.suffix + ".new")
    temporary.write_text(content, encoding="utf-8")
    temporary.replace(path)


def ui_digest(ui):
    digest = hashlib.sha256()
    for directory, children, files in os.walk(ui):
        children[:] = sorted(d for d in children if d not in ("downloads", "__pycache__"))
        for name in sorted(files):
            path = Path(directory) / name
            if name == ".DS_Store" or path == ui / "version.json" or name.endswith((".pyc", ".pyo")):
                continue
            digest.update(path.relative_to(ui).as_posix().encode() + b"\0")
            digest.update(hashlib.sha256(path.read_bytes()).digest())
    web = ui.parent / "web"
    for path in sorted([web / "wrangler.toml", *(web / "src").glob("*.js")]):
        if path.name != "ui-asset-versions.js":
            digest.update(path.relative_to(web.parent).as_posix().encode() + b"\0")
            digest.update(hashlib.sha256(path.read_bytes()).digest())
    return digest.hexdigest()


def version_anchor_date(target, history, date_file):
    if date_file.is_file():
        raw = date_file.read_text(encoding="utf-8").strip()
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw):
            return raw
    prefix = target + " Dev "
    days = []
    for key, stamp in history.items():
        if key == target or key.startswith(prefix):
            if isinstance(stamp, str) and len(stamp) >= 10 and re.fullmatch(r"\d{4}-\d{2}-\d{2}", stamp[:10]):
                days.append(stamp[:10])
    return min(days) if days else None


def check_daily_version(tools, ui, *, today=None, check_manifest=True):
    manifest_file = ui / "version.json"
    history_file = ui / "builds.json"
    base_file = tools / "version-base.txt"
    date_file = tools / "version-date.txt"
    today = today or datetime.now(timezone.utc).astimezone().date().isoformat()
    target = base_file.read_text(encoding="utf-8").strip()
    history = json.loads(history_file.read_text(encoding="utf-8"))
    anchor = version_anchor_date(target, history, date_file)
    if anchor and today > anchor:
        raise SystemExit(
            f"Daily version bump required: version {target} belongs to {anchor}, today is {today}. "
            f"Patch version z must be bumped to {next_patch(target)} before building."
        )
    if check_manifest and manifest_file.is_file():
        current = json.loads(manifest_file.read_text(encoding="utf-8"))
        if current.get("version") != target:
            raise SystemExit(
                f"Version mismatch: ui/version.json has {current.get('version')}, "
                f"but tools/version-base.txt has {target}."
            )
    return {"version": target, "date": anchor or today}


def stamp_notes(ui, manifest, day):
    target = manifest["version"]
    log = ui / "studio/changelog.js"
    marker = "{ pending: true, items:"
    source = log.read_text(encoding="utf-8")
    if marker not in source:
        raise SystemExit(
            f"ERROR: Missing release notes for {label(manifest)} in ui/studio/changelog.js!\n"
            'Add a `{ pending: true, items: { added/improved/fixed: [["中文", "English"]] } }` entry '
            "at the top of LOG in ui/studio/changelog.js before installing or staging an update."
        )
    pending_idx = source.index(marker)
    pending_slice = source[pending_idx:pending_idx + 4000]
    if re.search(r"^\{\s*pending:\s*true,\s*items:\s*\{\s*\}\s*\}", pending_slice) or not re.search(r'\["[^"]+"\s*,\s*"[^"]+"\]', pending_slice.split("ver:", 1)[0]):
        raise SystemExit(
            f"ERROR: Pending changelog entry for {label(manifest)} in ui/studio/changelog.js is empty!\n"
            "Fill in at least one [zh, en] entry under added / improved / fixed before delivering an update."
        )
    header = f'{{ date: "{day}", ver: "{target}", '
    if "devBuild" in manifest:
        header += f'devBuild: {manifest["devBuild"]}, '
    write(log, source.replace(marker, header + "items:", 1))
    dev_log = ui.parent / "docs/CHANGELOG.dev.md"
    notes = dev_log.read_text(encoding="utf-8")
    if "## Unreleased\n" in notes:
        write(dev_log, notes.replace("## Unreleased\n", f"## {label(manifest)} · {day}\n", 1))


def advance(command, expected, run=None, native=False, next_version=None, auto_daily=True):
    tools = Path(__file__).resolve().parent
    ui = tools.parent / "ui"
    manifest_file = ui / "version.json"
    history_file = ui / "builds.json"
    base_file = tools / "version-base.txt"
    date_file = tools / "version-date.txt"
    if command == "show":
        return json.loads(manifest_file.read_text())
    if command == "check-daily":
        check_daily_version(tools, ui)
        return json.loads(manifest_file.read_text())
    with (tools / "ui-build.txt").open("r+") as counter:
        fcntl.flock(counter, fcntl.LOCK_EX)
        current = json.loads(manifest_file.read_text())
        target = base_file.read_text().strip()
        history = json.loads(history_file.read_text())
        now = datetime.now(timezone.utc)
        day = now.astimezone().date().isoformat()
        anchor = version_anchor_date(target, history, date_file)
        if command == "verify":
            check_daily_version(tools, ui, today=day)
            if current.get("uiDigest") != ui_digest(ui):
                raise SystemExit("UI changed since version preparation. Run the normal update pipeline.")
            if run:
                subprocess.run(run, check=True)
            return current
        if command == "release":
            if anchor and day > anchor:
                raise SystemExit(
                    f"Daily version bump required before release: version {target} belongs to {anchor}, "
                    f"today is {day}. Bump z to {next_patch(target)} first."
                )
            if (not current.get("devBuild") and current["version"] == target
                    and current.get("uiDigest") == ui_digest(ui)):
                if run:
                    subprocess.run(run, check=True)
                return current
        if command == "published":
            following = next_version or next_patch(expected)
            if current.get("devBuild") and target == following and current["version"] == following:
                return current
            if current.get("devBuild") or current["version"] != expected:
                raise SystemExit(f"Cannot advance {label(current)} after publishing {expected}")
            target = following
            anchor = day
        elif command == "dev":
            if not current.get("devBuild") and current["version"] == target:
                target = next_patch(target)
                anchor = day
            elif anchor and day > anchor:
                if not auto_daily:
                    raise SystemExit(
                        f"Daily version bump required: version {target} belongs to {anchor}, today is {day}. "
                        f"Patch version z must be bumped to {next_patch(target)}."
                    )
                target = next_patch(target)
                anchor = day
        build = max(int(counter.read()), current["build"]) + 1
        manifest = dict(version=target, build=build, built=now.strftime("%Y-%m-%dT%H:%M:%SZ"))
        if command != "release":
            prefix = target + " Dev "
            previous = max((int(k[len(prefix):]) for k in history if k.startswith(prefix)), default=0)
            active = current.get("devBuild", 0) if current["version"] == target else 0
            manifest["devBuild"] = max(previous, active) + 1
        # A public release already consumed its notes. Rolling the counter
        # forward must not require or take notes from the next change.
        if command != "published":
            stamp_notes(ui, manifest, day)
        history[label(manifest)] = now.astimezone().isoformat(timespec="seconds")
        write(history_file, json.dumps(history, ensure_ascii=False, indent=0) + "\n")
        write(base_file, target + "\n")
        write(date_file, (anchor or day) + "\n")
        manifest["uiDigest"] = ui_digest(ui)
        write(manifest_file, json.dumps(manifest, separators=(",", ":")) + "\n")
        counter.seek(0)
        counter.write(str(build) + "\n")
        counter.truncate()
        counter.flush()
        if run:
            env = os.environ.copy()
            if native:
                path = tools / "app-build.txt"
                numbers = [int(path.read_text())]
                for bundle in (Path("/Applications"), Path.home() / "Applications", tools.parent,
                               Path.home() / "Library/Application Support/Vibing Studio/update"):
                    info = bundle / "Vibing Studio.app/Contents/Info.plist"
                    if info.is_file():
                        numbers.append(int(plistlib.loads(info.read_bytes())["CFBundleVersion"]))
                env["BUILD"] = str(max(numbers) + 1)
                write(path, env["BUILD"] + "\n")
            subprocess.run(run, env=env, check=True)
        return manifest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("show", "dev", "release", "published", "verify", "check-daily"))
    parser.add_argument("version", nargs="?", help="version that finished publishing")
    parser.add_argument("--native", action="store_true", help="also allocate the macOS build number")
    parser.add_argument("--no-auto-daily", action="store_true", help="fail instead of auto-bumping z on a new calendar day")
    parser.add_argument("--run", nargs=argparse.REMAINDER, help="deliver the update under the version lock")
    parser.add_argument("--next-version", help="development series after publication")
    args = parser.parse_args()
    if args.next_version and (args.command != "published" or not args.version
            or not re.fullmatch(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}", args.next_version)
            or tuple(map(int, args.next_version.split("."))) <= tuple(map(int, args.version.split(".")))):
        parser.error("--next-version must be a later three-part version for published")
    if (args.command == "published") != bool(args.version):
        parser.error("only published takes a version")
    print(label(advance(args.command, args.version, args.run, args.native, args.next_version, auto_daily=not args.no_auto_daily)))
