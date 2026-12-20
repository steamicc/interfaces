"""Bundle the MicroPython libraries that are not in the STeaMi firmware.

Run it after a change of STEAMI_FIRMWARE_VERSION (init.js), with the network. It
takes the .mpy files of the micropython-steami-lib release of that firmware, checks
them against its SHA256SUMS, and writes:
- openInterface/steami/assets/lib/<library>/<file>.mpy, for the board;
- the source of these files beside them, <file>.py, for the simulator;
- openInterface/steami/assets/lib/<driver>/<package>/<file>.mpy, for the drivers of
  the V1a and V1b boards that the firmware no longer holds (the simulator has its
  own copy of them);
- openInterface/steami/assets/js/constants/main/libraries.js, their names and sha256.
check-steami.yml fails when these files are not those of the bundled firmware.
"""

import hashlib
import json
import re
import shutil
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "openInterface/steami/assets"
INIT = ASSETS / "js/constants/main/init.js"
CONSTANTS = ASSETS / "js/constants/main/libraries.js"
# Folders of lib/ in micropython-steami-lib whose .mpy files are attached to its releases
LIBRARIES = ("jacdac",)
# Drivers of the V1a and V1b boards (folder of lib/, package): bundled with the
# condition "v1ab" once the release of the firmware takes them out of it, which
# lib/<folder>/.not-frozen says at its tag. Installed on those boards only.
DRIVERS = (("apds9960", "apds9960"), ("wsen-hids", "wsen_hids"), ("wsen-pads", "wsen_pads"))
SOURCES = "https://raw.githubusercontent.com/steamicc/micropython-steami-lib"
RELEASES = "https://github.com/steamicc/micropython-steami-lib/releases/download"

TEMPLATE = """\
// Written by .github/scripts/bundle-steami-libraries.py: do not edit.
// Libraries that are not in the bundled firmware, sent to the board when a program
// imports them (SteamiLibraries.js). Their files are in assets/lib/<name>/.
const STEAMI_LIBRARIES_VERSION = {version};
const STEAMI_LIBRARIES = {libraries};

if (typeof module !== 'undefined' && module.exports) {{
    module.exports = {{ STEAMI_LIBRARIES_VERSION, STEAMI_LIBRARIES }};
}}
"""


def download(url):
    with urllib.request.urlopen(url, timeout=30) as response:
        return response.read()


def out_of_firmware(version, folder):
    """lib/<folder>/.not-frozen at the tag: True, False on a 404; any other answer stops."""
    try:
        download(f"{SOURCES}/{version}/lib/{folder}/.not-frozen")
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return False
        raise
    return True


def main():
    init = INIT.read_text(encoding="utf-8")
    version = re.search(r'^const STEAMI_FIRMWARE_VERSION = "(v[\d.]+)";$', init, re.M)[1]
    firmware = re.search(r'^const STEAMI_FIRMWARE_FILE = "([^"]+)";$', init, re.M)[1]
    lines = download(f"{RELEASES}/{version}/SHA256SUMS").decode().splitlines()
    sums = {name.lstrip("*"): sha256 for sha256, name in (line.split() for line in lines)}
    if hashlib.sha256((ASSETS / "firmware" / firmware).read_bytes()).hexdigest() != sums[firmware]:
        raise SystemExit(f"{firmware} is not the one of the release {version}")

    contents = {}
    libraries = []
    for library in LIBRARIES:
        package = json.loads(download(f"{SOURCES}/{version}/lib/{library}/package.json"))
        files = []
        for name, _ in package["urls"]:
            if not re.fullmatch(r"\w+\.mpy", name):
                raise SystemExit(f"{library}: unexpected file {name!r}")
            content = download(f"{RELEASES}/{version}/{name}")
            if hashlib.sha256(content).hexdigest() != sums[name]:
                raise SystemExit(f"{name}: not the sha256 of SHA256SUMS")
            contents[ASSETS / "lib" / library / name] = content
            source = name.replace(".mpy", ".py")
            contents[ASSETS / "lib" / library / source] = download(f"{SOURCES}/{version}/lib/{library}/{source}")
            files.append({"name": name, "size": len(content), "sha256": sums[name]})
        libraries.append({"name": library, "files": files})

    for folder, package in DRIVERS:
        if not out_of_firmware(version, folder):
            continue
        manifest = json.loads(download(f"{SOURCES}/{version}/lib/{folder}/package.json"))
        files = []
        for name, _ in manifest["urls"]:
            if not re.fullmatch(rf"{package}/\w+\.mpy", name):
                raise SystemExit(f"{folder}: unexpected file {name!r}")
            # Attached flat to the release: wsen_pads.device.mpy
            flat = name.replace("/", ".")
            content = download(f"{RELEASES}/{version}/{flat}")
            if hashlib.sha256(content).hexdigest() != sums[flat]:
                raise SystemExit(f"{flat}: not the sha256 of SHA256SUMS")
            contents[ASSETS / "lib" / package / name] = content
            files.append({"name": name, "size": len(content), "sha256": sums[flat]})
        libraries.append({"name": package, "condition": "v1ab", "files": files})

    shutil.rmtree(ASSETS / "lib", ignore_errors=True)
    for path, content in contents.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
    CONSTANTS.write_text(
        TEMPLATE.format(version=json.dumps(version), libraries=json.dumps(libraries, indent=4)),
        encoding="utf-8",
    )
    print(f"{version}: {len(contents)} files")


if __name__ == "__main__":
    main()
