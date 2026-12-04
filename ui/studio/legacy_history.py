"""Read visits saved under Studio's original localhost:8787 WebKit origin."""
import json
import sqlite3
import plistlib
import sys
from pathlib import Path


def visits():
    root = Path.home() / "Library/WebKit/beer.paimon.terminal/WebsiteData/Default"
    origin = bytes.fromhex("04000000016874747009000000016c6f63616c686f7374015322")
    for marker in root.glob("*/*/origin"):
        if marker.read_bytes() != origin * 2:
            continue
        database = marker.parent / "LocalStorage/localstorage.sqlite3"
        if not database.is_file():
            continue
        with sqlite3.connect(database.as_uri() + "?mode=ro", uri=True) as db:
            row = db.execute("SELECT value FROM ItemTable WHERE key=?", ("tsu-term-history",)).fetchone()
        if row:
            value = row[0]
            if isinstance(value, bytes):
                value = value.decode("utf-16le")
            for visit in json.loads(value):
                if isinstance(visit, dict) and isinstance(visit.get("url"), str) and isinstance(visit.get("t"), (int, float)):
                    yield visit


if __name__ == "__main__":
    with (Path(sys.argv[1]) / "Contents/Info.plist").open("rb") as info:
        official = plistlib.load(info).get("CFBundleIdentifier") == "beer.paimon.terminal"
    print(json.dumps(list(visits()) if official else []))
