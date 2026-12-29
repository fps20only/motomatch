#!/usr/bin/python3 -I
"""Receive a plain tar from the MotoMatch deployment key on Linux."""

import fcntl
import os
from pathlib import Path
import re
import shutil
import sys
import tarfile
import tempfile

ROOT = Path("/srv/motomatch")
RELEASES = ROOT / "releases"
REQUIRED = (
    "index.html", "404.html", "sitemap.xml", "robots.txt",
    "bikes/index.html", "compare/index.html", "_payload.json",
)


def unpack(target):
    total = 0
    with tarfile.open(fileobj=sys.stdin.buffer, mode="r|") as archive:
        for index, item in enumerate(archive):
            total += item.size
            path = Path(item.name)
            if index >= 25000 or total > 512 * 1024**2:
                raise ValueError("Site exceeds release limits")
            if path.is_absolute() or any(p.startswith(".") for p in path.parts):
                raise ValueError("Invalid path")
            if item.isdir():
                continue
            if not item.isfile() or item.size < 0:
                raise ValueError("Only regular files are allowed")
            dest = target / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            with archive.extractfile(item) as source, dest.open("xb") as output:
                shutil.copyfileobj(source, output)
    if not all((target / name).stat().st_size for name in REQUIRED):
        raise ValueError("Incomplete site")
    if not any((target / "_nuxt").glob("*.js")) or not any((target / "images").glob("*.webp")):
        raise ValueError("Missing site assets")


def publish(sha):
    os.umask(0o022)
    with (ROOT / "deploy.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        with tempfile.TemporaryDirectory(dir=ROOT) as temp:
            site = Path(temp) / "site"
            site.mkdir()
            unpack(site)
            (site / "release.txt").write_text(sha + "\n", encoding="ascii")
            release = RELEASES / f"{sha}-{Path(temp).name}"
            site.rename(release)
            link = Path(temp) / "current"
            link.symlink_to(release)
            link.replace(ROOT / "current")
        others = [p for p in RELEASES.iterdir() if p != release and p.is_dir()]
        for old in sorted(others, key=lambda p: p.stat().st_mtime_ns, reverse=True)[2:]:
            shutil.rmtree(old)
    print(f"Published {sha}")


if __name__ == "__main__":
    command = re.fullmatch(r"publish ([a-f0-9]{40})", os.environ.get("SSH_ORIGINAL_COMMAND", ""))
    if not command:
        sys.exit("Expected publish and a commit SHA")
    publish(command[1])
