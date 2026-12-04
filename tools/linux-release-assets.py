"""Prepare desktop releases for the site's authenticated, chunked download routes."""
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path


def split_package(source, output, version, arch, extension, platform="linux"):
    digest = hashlib.sha256()
    parts = []
    with source.open("rb") as stream:
        while chunk := stream.read(24 * 1024 * 1024):
            digest.update(chunk)
            name = f"{arch}.{extension}.{hashlib.sha256(chunk).hexdigest()}.part"
            (output / name).write_bytes(chunk)
            parts.append(f"downloads/{platform}.nosync/{version}/{name}")
    return {"parts": parts, "size": source.stat().st_size, "sha256": digest.hexdigest()}


def linux_manifest(builds, output, version, archs):
    manifest = {
        "version": version,
        "at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "deb": "https://code.paimon.beer/downloads/linux/latest/deb",
        "debian": {},
    }
    for arch in archs.split():
        app_arch, deb_arch = {"arm64": ("arm64", "arm64"), "x64": ("x86_64", "amd64")}[arch]
        stem = f"Vibing-Studio-{version}-"
        manifest[arch] = split_package(builds / (stem + app_arch + ".AppImage"), output, version, arch, "AppImage")
        manifest["debian"][arch] = split_package(builds / (stem + deb_arch + ".deb"), output, version, arch, "deb")
    return manifest


if __name__ == "__main__":
    builds, output = map(Path, sys.argv[1:3])
    version, target = sys.argv[3:5]
    if target == "windows":
        installer = builds / f"Vibing-Studio-{version}-Windows-x64-Setup.exe"
        package = split_package(installer, output, version, "x64", "exe", "windows")
        package["url"] = "downloads/windows/latest/x64.exe"
        manifest = {"version": version, "x64": package}
        platform = "windows"
    else:
        manifest = linux_manifest(builds, output, version, target)
        platform = "linux"
    release = json.loads((Path(__file__).resolve().parents[1] / "ui/version.json").read_text())
    if version == release["version"] and release.get("devBuild"):
        manifest["devBuild"] = release["devBuild"]
    (output / (platform + ".json")).write_text(json.dumps(manifest) + "\n")
