"""Check the ZIPs about to enter the macOS download directory."""

from pathlib import Path
import sys
import zipfile


def check_archive(archive, home_markers):
    with zipfile.ZipFile(archive) as package:
        for member in package.infolist():
            name = Path(member.filename)
            if ("__pycache__" in name.parts or "__MACOSX" in name.parts
                    or name.suffix in {".pyc", ".pyo"} or name.name == ".DS_Store"):
                raise ValueError("contains build or Finder metadata")
            # Inspect the member name as well as its uncompressed, CRC-checked data.
            data = package.read(member)
            if any(marker in member.filename.encode() or marker in data for marker in home_markers):
                raise ValueError("contains the builder's home directory")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("usage: check-mac-archive.py ARCHIVE.zip ...")
    home = str(Path.home()).rstrip("/") + "/"
    markers = [home.encode(codec) for codec in ("utf-8", "utf-16-le", "utf-16-be")]
    for arg in sys.argv[1:]:
        try:
            check_archive(arg, markers)
        except (OSError, ValueError, zipfile.BadZipFile) as error:
            sys.exit(f"{Path(arg).name}: {error}")
        print(f"Checked {Path(arg).name}")
