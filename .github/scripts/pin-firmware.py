#!/usr/bin/env python3
"""Bundle the last release of the MicroPython firmware, for the pin bot (.github/epinglages.json).

Usage: pin-firmware.py check   prints {"ancienne": bundled version, "nouvelle": last one}
       pin-firmware.py pin     bundles it: the firmware, init.js, then bundle-steami-libraries.py

"check" prints no new version while the release has not all its files, nor when it is not newer.
The CI runs with the library of the bundled firmware (check-steami.yml reads init.js), so nothing
else is to change. Also run by hand, with "gh" signed in.
"""

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "openInterface/steami/assets"
INIT = ASSETS / "js/constants/main/init.js"
LIBRARY = "steamicc/micropython-steami-lib"
VERSION = re.compile(r'^const STEAMI_FIRMWARE_VERSION = "(v\d+\.\d+\.\d+)";$', re.M)


def file_name(version):
    return f"steami-micropython-firmware-{version}.bin"


def key(version):
    return [int(n) for n in version[1:].split(".")]


def versions():
    """(bundled version, newer one or None, sha256 of its firmware)."""
    bundled = VERSION.search(INIT.read_text(encoding="utf-8"))[1]
    release = json.loads(subprocess.check_output(["gh", "api", f"repos/{LIBRARY}/releases/latest"]))
    last = release["tag_name"]
    if not re.fullmatch(r"v\d+\.\d+\.\d+", last):
        raise SystemExit(f"unexpected version {last!r}")
    digests = {asset["name"]: asset["digest"] or "" for asset in release["assets"]}
    if key(last) <= key(bundled) or not {file_name(last), "SHA256SUMS"} <= digests.keys():
        return bundled, None, ""
    return bundled, last, digests[file_name(last)]


def pin():
    bundled, last, digest = versions()
    if not last:
        print(f"{bundled}: nothing newer")
        return
    folder = ASSETS / "firmware"
    target = folder / file_name(last)
    subprocess.run(
        ["gh", "release", "download", last, "-R", LIBRARY, "-p", target.name, "-O", str(target), "--clobber"],
        check=True,
    )
    if digest != "sha256:" + hashlib.sha256(target.read_bytes()).hexdigest():
        target.unlink()
        raise SystemExit(f"{target.name}: not the sha256 published by GitHub")
    (folder / file_name(bundled)).unlink()
    init = INIT.read_text(encoding="utf-8")
    INIT.write_text(init.replace(f'"{bundled}"', f'"{last}"').replace(file_name(bundled), target.name), encoding="utf-8")
    subprocess.run([sys.executable, str(Path(__file__).with_name("bundle-steami-libraries.py"))], check=True)


if __name__ == "__main__":
    if sys.argv[1:] == ["check"]:
        bundled, last, _ = versions()
        print(json.dumps({"ancienne": bundled, "nouvelle": last or bundled}))
    elif sys.argv[1:] == ["pin"]:
        pin()
    else:
        raise SystemExit(__doc__)
